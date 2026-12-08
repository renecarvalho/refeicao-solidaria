import datetime

from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from entregas.models import Entrega
from familias.models import Familia
from usuarios.models import Usuario

SENHA = "senha-bem-longa-1"


def familia(nome, bairro="jardim_progresso", **extra):
    return Familia.objects.create(nome_responsavel=nome, endereco=f"Rua de {nome}, 1", bairro=bairro,
                                  num_moradores=extra.pop("num_moradores", 3), **extra)


class DistribuicaoApiTests(APITestCase):
    def setUp(self):
        self.ana = Usuario.objects.create_user("ana@exemplo.org", SENHA, first_name="Ana")
        self.maria = familia("Maria da Silva")
        self.jose = familia("José Pereira", "parque_ribeirao", num_moradores=5)
        self.antonia = familia("Antônia Lima", "jardim_aeroporto")
        self.url = reverse("distribuicao")
        self.client.force_authenticate(self.ana)

    def entregar(self, fam, **extra):
        return Entrega.objects.create(familia=fam, registrado_por=self.ana, **extra)

    def test_exige_login(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(self.url).status_code, 401)

    def test_separa_quem_falta_de_quem_ja_recebeu_com_contadores(self):
        self.entregar(self.jose)
        r = self.client.get(self.url)
        self.assertEqual(r.status_code, 200)
        self.assertEqual([f["nome_responsavel"] for f in r.data["faltam_receber"]], ["Antônia Lima", "Maria da Silva"])
        self.assertEqual([f["nome_responsavel"] for f in r.data["ja_receberam"]], ["José Pereira"])
        self.assertEqual(r.data["contadores"], {"total": 3, "ja_receberam": 1, "faltam_receber": 2})
        self.assertEqual(r.json()["data"], timezone.localdate().isoformat())

    def test_quem_ja_recebeu_traz_hora_e_responsavel(self):
        self.entregar(self.jose, origem_registro="offline")
        item = self.client.get(self.url).data["ja_receberam"][0]
        self.assertRegex(item["hora"], r"^\d{2}h\d{2}$")
        self.assertEqual(item["registrado_por_nome"], "Ana")
        self.assertEqual(item["origem_registro"], "offline")

    def test_cartao_traz_nome_bairro_e_moradores(self):
        itens = {f["nome_responsavel"]: f for f in self.client.get(self.url).data["faltam_receber"]}
        item = itens["Maria da Silva"]
        self.assertEqual((item["bairro"], item["bairro_nome"], item["num_moradores"]), ("jardim_progresso", "Jardim Progresso", 3))

    def test_nao_expoe_telefone_nem_observacao_social(self):
        familia("Carla Mendes", telefone="(16) 90000-0000", observacao_social="Sigilo.")
        corpo = str(self.client.get(self.url).data)
        self.assertNotIn("telefone", corpo)
        self.assertNotIn("observacao_social", corpo)
        self.assertNotIn("90000", corpo)

    def test_so_conta_entregas_de_hoje(self):
        self.entregar(self.maria, data_entrega=timezone.localdate() - datetime.timedelta(days=7))
        r = self.client.get(self.url)
        self.assertEqual(len(r.data["faltam_receber"]), 3)
        self.assertEqual(r.data["ja_receberam"], [])

    def test_familia_inativa_nao_aparece_nem_conta(self):
        familia("Inativa", status="inativa")
        r = self.client.get(self.url)
        self.assertEqual(r.data["contadores"]["total"], 3)
        self.assertNotIn("Inativa", str(r.data))

    def test_familia_inativada_depois_de_receber_sai_dos_contadores(self):
        self.entregar(self.maria)
        self.maria.status = "inativa"
        self.maria.save()
        r = self.client.get(self.url)
        self.assertEqual(r.data["contadores"], {"total": 2, "ja_receberam": 0, "faltam_receber": 2})

    def test_busca_filtra_as_duas_listas_sem_acento(self):
        self.entregar(self.antonia)
        r = self.client.get(self.url, {"busca": "ANTONIA"})
        self.assertEqual(r.data["faltam_receber"], [])
        self.assertEqual([f["nome_responsavel"] for f in r.data["ja_receberam"]], ["Antônia Lima"])

    def test_contadores_ignoram_a_busca(self):
        self.entregar(self.antonia)
        r = self.client.get(self.url, {"busca": "maria"})
        self.assertEqual(len(r.data["faltam_receber"]), 1)
        self.assertEqual(r.data["contadores"], {"total": 3, "ja_receberam": 1, "faltam_receber": 2})

    def test_fluxo_completo_registrar_e_ver_na_lista(self):
        r = self.client.post(reverse("entrega-list"), {"familia": self.maria.pk}, format="json")
        self.assertEqual(r.status_code, 201)
        r = self.client.get(self.url)
        self.assertEqual(r.data["contadores"]["ja_receberam"], 1)
        self.assertIn("Maria da Silva", [f["nome_responsavel"] for f in r.data["ja_receberam"]])

    def test_lista_vazia(self):
        Familia.objects.all().delete()
        self.assertEqual(self.client.get(self.url).data["contadores"], {"total": 0, "ja_receberam": 0, "faltam_receber": 0})

    def test_poucas_consultas_ao_banco(self):
        for i in range(30):
            familia(f"Familia {i}")
        self.entregar(self.maria)
        # entregas do dia, total de ativas, lista de famílias e contagem de quem já recebeu.
        with self.assertNumQueries(4):
            self.client.get(self.url)
