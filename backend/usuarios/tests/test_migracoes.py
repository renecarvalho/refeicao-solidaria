from django.db import IntegrityError, connection, transaction
from django.db.migrations.executor import MigrationExecutor
from django.test import TestCase, TransactionTestCase

from usuarios.models import Usuario


class RestricaoEmailTests(TestCase):
    def test_banco_barra_email_duplicado_so_na_caixa(self):
        Usuario.objects.create_user("ana@exemplo.org", "senha-bem-longa-1", first_name="Ana")
        # bulk_create não chama save(): só a constraint do banco protege aqui.
        with self.assertRaises(IntegrityError), transaction.atomic():
            Usuario.objects.bulk_create([Usuario(email="ANA@Exemplo.org", first_name="Outra")])


class MigracaoNormalizaEmailsTests(TransactionTestCase):
    antes = [("usuarios", "0001_initial")]
    depois = [("usuarios", "0002_normaliza_emails_existentes")]

    def _migrar(self, alvo):
        executor = MigrationExecutor(connection)
        executor.migrate(alvo)
        return executor.loader.project_state(alvo).apps

    def tearDown(self):
        # Deixa o banco de teste no estado final para os próximos testes.
        executor = MigrationExecutor(connection)
        executor.migrate(executor.loader.graph.leaf_nodes())

    def test_normaliza_emails_existentes(self):
        apps = self._migrar(self.antes)
        U = apps.get_model("usuarios", "Usuario")
        U.objects.create(email="  Ana@Exemplo.ORG ", first_name="Ana", password="x")
        U.objects.create(email="carlos@exemplo.org", first_name="Carlos", password="x")

        apps = self._migrar(self.depois)
        U = apps.get_model("usuarios", "Usuario")
        self.assertEqual(
            sorted(U.objects.values_list("email", flat=True)),
            ["ana@exemplo.org", "carlos@exemplo.org"],
        )

    def test_para_com_mensagem_clara_se_normalizar_gera_duplicado(self):
        apps = self._migrar(self.antes)
        U = apps.get_model("usuarios", "Usuario")
        U.objects.create(email="Ana@exemplo.org", first_name="Ana", password="x")
        U.objects.create(email="ana@exemplo.org ", first_name="Ana 2", password="x")

        with self.assertRaisesMessage(RuntimeError, "ficariam iguais"):
            self._migrar(self.depois)

        # Nada foi alterado: os e-mails originais continuam como estavam.
        apps = MigrationExecutor(connection).loader.project_state(self.antes).apps
        emails = sorted(apps.get_model("usuarios", "Usuario").objects.values_list("email", flat=True))
        self.assertEqual(emails, ["Ana@exemplo.org", "ana@exemplo.org "])

        # Limpa os duplicados para o tearDown conseguir migrar até o estado final.
        apps.get_model("usuarios", "Usuario").objects.all().delete()
