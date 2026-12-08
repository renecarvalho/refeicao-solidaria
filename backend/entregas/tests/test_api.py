import datetime
import re
from unittest import mock

from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from entregas.models import Entrega
from entregas.views import EntregaViewSet
from familias.models import Familia
from usuarios.models import Usuario

SENHA = "senha-bem-longa-1"


class EntregasApiTests(APITestCase):
    def setUp(self):
        self.ana = Usuario.objects.create_user("ana@exemplo.org", SENHA, first_name="Ana")
        self.carlos = Usuario.objects.create_user("carlos@exemplo.org", SENHA, first_name="Carlos")
        self.maria = Familia.objects.create(nome_responsavel="Maria da Silva", endereco="Rua A, 1",
                                            bairro="jardim_progresso", num_moradores=3)
        self.url = reverse("entrega-list")

    def registrar(self, usuario=None, **dados):
        self.client.force_authenticate(usuario or self.ana)
        return self.client.post(self.url, {"familia": self.maria.pk, **dados}, format="json")

    def test_exige_login(self):
        self.assertEqual(self.client.post(self.url, {"familia": self.maria.pk}, format="json").status_code, 401)

    def test_registra_com_responsavel_vindo_do_token(self):
        r = self.registrar()
        self.assertEqual(r.status_code, 201, r.data)
        e = Entrega.objects.get()
        self.assertEqual((e.registrado_por, e.data_entrega, e.origem_registro), (self.ana, timezone.localdate(), "online"))
        self.assertEqual(r.data["registrado_por_nome"], "Ana")

    def test_responsavel_enviado_no_corpo_e_ignorado(self):
        self.registrar(registrado_por=self.carlos.pk)
        self.assertEqual(Entrega.objects.get().registrado_por, self.ana)

    def test_segunda_entrega_no_dia_devolve_409_com_quem_e_quando(self):
        self.registrar(self.ana)
        r = self.registrar(self.carlos)
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.data["codigo"], "duplicidade")
        self.assertRegex(r.data["mensagem"], r"^Esta família já recebeu hoje às \d{2}h\d{2}, registrado por Ana\.$")
        self.assertEqual(r.data["entrega"]["registrado_por_nome"], "Ana")
        self.assertEqual(Entrega.objects.count(), 1)

    def test_duplicidade_de_outra_data_cita_a_data(self):
        ontem = timezone.localdate() - datetime.timedelta(days=1)
        self.registrar(data_entrega=ontem.isoformat())
        r = self.registrar(data_entrega=ontem.isoformat())
        self.assertEqual(r.status_code, 409)
        self.assertIn(f"em {ontem:%d/%m/%Y}", r.data["mensagem"])

    def test_envio_simultaneo_so_deixa_uma_entrega_passar(self):
        # Simula dois celulares: a checagem prévia não vê a entrega que o outro acabou de gravar.
        Entrega.objects.create(familia=self.maria, registrado_por=self.carlos)
        real = EntregaViewSet._existente
        with mock.patch.object(EntregaViewSet, "_existente", side_effect=[None, real(self.maria, timezone.localdate())]):
            r = self.registrar(self.ana)
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.data["codigo"], "duplicidade")
        self.assertIn("registrado por Carlos", r.data["mensagem"])
        self.assertEqual(Entrega.objects.count(), 1)

    def test_recusa_familia_inativa(self):
        self.maria.status = "inativa"
        self.maria.save()
        r = self.registrar()
        self.assertEqual(r.status_code, 400)
        self.assertIn("familia", r.data)
        self.assertEqual(Entrega.objects.count(), 0)

    def test_recusa_familia_inexistente(self):
        self.client.force_authenticate(self.ana)
        self.assertEqual(self.client.post(self.url, {"familia": 9999}, format="json").status_code, 400)

    def test_recusa_data_futura(self):
        amanha = timezone.localdate() + datetime.timedelta(days=1)
        r = self.registrar(data_entrega=amanha.isoformat())
        self.assertEqual(r.status_code, 400)
        self.assertIn("data_entrega", r.data)

    def test_aceita_registro_offline_com_hora_do_aparelho(self):
        antes = (timezone.now() - datetime.timedelta(minutes=20)).isoformat()
        r = self.registrar(origem_registro="offline", registrado_no_aparelho_em=antes)
        self.assertEqual(r.status_code, 201, r.data)
        e = Entrega.objects.get()
        self.assertEqual(e.origem_registro, "offline")
        self.assertIsNotNone(e.registrado_no_aparelho_em)

    def test_recusa_hora_do_aparelho_no_futuro(self):
        depois = (timezone.now() + datetime.timedelta(hours=2)).isoformat()
        self.assertEqual(self.registrar(registrado_no_aparelho_em=depois).status_code, 400)

    def test_recusa_origem_e_local_invalidos(self):
        self.assertEqual(self.registrar(origem_registro="satelite").status_code, 400)
        self.assertEqual(self.registrar(local="lua").status_code, 400)

    def test_nao_ha_edicao_nem_exclusao(self):
        self.registrar()
        url = reverse("entrega-detail", args=[Entrega.objects.get().pk])
        self.assertEqual(self.client.patch(url, {"local": "sede"}, format="json").status_code, 405)
        self.assertEqual(self.client.put(url, {}, format="json").status_code, 405)
        self.assertEqual(self.client.delete(url).status_code, 405)

    def test_lista_filtrada_por_data(self):
        self.registrar()
        r = self.client.get(self.url, {"data": timezone.localdate().isoformat()})
        self.assertEqual(len(r.data), 1)
        self.assertEqual(self.client.get(self.url, {"data": "2000-01-01"}).data, [])
