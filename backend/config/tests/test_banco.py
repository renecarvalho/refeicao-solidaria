from django.test import SimpleTestCase

from config.banco import configurar_banco

SQLITE = "sqlite:////tmp/teste.sqlite3"
NEON = "postgresql://u:p%40ss@ep-cool-123.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
NEON_POOLER = "postgresql://u:p@ep-cool-123-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require"
SEM_SSL = "postgresql://u:p@db.exemplo.org/banco"


class ConfigurarBancoTests(SimpleTestCase):
    def test_sem_url_usa_o_padrao_sqlite(self):
        c = configurar_banco(SQLITE)
        self.assertIn("sqlite3", c["ENGINE"])

    def test_aceita_string_do_neon_com_sslmode_e_senha_codificada(self):
        c = configurar_banco(SQLITE, NEON, producao=True)
        self.assertIn("postgresql", c["ENGINE"])
        self.assertEqual(c["PASSWORD"], "p@ss")
        self.assertEqual(c["OPTIONS"]["sslmode"], "require")
        self.assertEqual(c["OPTIONS"]["channel_binding"], "require")
        self.assertTrue(c["CONN_HEALTH_CHECKS"])

    def test_producao_exige_ssl_mesmo_sem_sslmode_na_url(self):
        self.assertEqual(configurar_banco(SQLITE, SEM_SSL, producao=True)["OPTIONS"]["sslmode"], "require")

    def test_desenvolvimento_nao_forca_ssl(self):
        self.assertNotIn("sslmode", configurar_banco(SQLITE, SEM_SSL, producao=False).get("OPTIONS", {}))

    def test_nao_sobrescreve_sslmode_da_url(self):
        url = SEM_SSL + "?sslmode=verify-full"
        self.assertEqual(configurar_banco(SQLITE, url, producao=True)["OPTIONS"]["sslmode"], "verify-full")

    def test_pooler_do_neon_desliga_cursores_no_servidor(self):
        self.assertTrue(configurar_banco(SQLITE, NEON_POOLER, producao=True)["DISABLE_SERVER_SIDE_CURSORS"])
        self.assertFalse(configurar_banco(SQLITE, NEON, producao=True)["DISABLE_SERVER_SIDE_CURSORS"])
