import datetime

from django.db import IntegrityError, transaction
from django.db.models.deletion import ProtectedError
from django.test import TestCase
from django.utils import timezone

from entregas.models import Entrega
from familias.models import Familia
from usuarios.models import Usuario


class EntregaModelTests(TestCase):
    def setUp(self):
        self.familia = Familia.objects.create(nome_responsavel="Maria da Silva", endereco="Rua A, 1",
                                              bairro="jardim_progresso", num_moradores=3)
        self.ana = Usuario.objects.create_user("ana@exemplo.org", "senha-bem-longa-1", first_name="Ana")

    def entrega(self, **extra):
        return Entrega.objects.create(familia=self.familia, registrado_por=self.ana, **extra)

    def test_padroes(self):
        e = self.entrega()
        self.assertEqual(e.data_entrega, timezone.localdate())
        self.assertEqual((e.local, e.origem_registro), ("sede", "online"))
        self.assertIsNotNone(e.hora_registro)
        self.assertIsNone(e.registrado_no_aparelho_em)

    def test_banco_barra_segunda_entrega_no_mesmo_dia(self):
        self.entrega()
        with self.assertRaises(IntegrityError), transaction.atomic():
            self.entrega()

    def test_mesmo_familia_em_outro_dia_pode(self):
        self.entrega()
        self.entrega(data_entrega=timezone.localdate() - datetime.timedelta(days=7))
        self.assertEqual(self.familia.entregas.count(), 2)

    def test_outra_familia_no_mesmo_dia_pode(self):
        self.entrega()
        outra = Familia.objects.create(nome_responsavel="José Pereira", endereco="Rua B, 2",
                                       bairro="outro", num_moradores=2)
        Entrega.objects.create(familia=outra, registrado_por=self.ana)
        self.assertEqual(Entrega.objects.count(), 2)

    def test_familia_com_entrega_nao_pode_ser_excluida(self):
        self.entrega()
        with self.assertRaises(ProtectedError):
            self.familia.delete()

    def test_usuario_com_entrega_nao_pode_ser_excluido(self):
        self.entrega()
        with self.assertRaises(ProtectedError):
            self.ana.delete()

    def test_str(self):
        self.assertIn("Maria da Silva", str(self.entrega(data_entrega=datetime.date(2026, 3, 5))))
