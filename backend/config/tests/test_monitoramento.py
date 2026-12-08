from unittest import mock

import sentry_sdk
from django.test import SimpleTestCase

from config.monitoramento import iniciar_sentry

DSN = "https://chave@o0.ingest.sentry.io/1"


class SentryTests(SimpleTestCase):
    def tearDown(self):
        # Desliga o cliente para não vazar para os outros testes.
        sentry_sdk.get_global_scope().set_client(None)

    def test_sem_dsn_fica_desligado_e_nao_chama_o_sdk(self):
        with mock.patch("sentry_sdk.init") as init:
            self.assertFalse(iniciar_sentry(None))
            self.assertFalse(iniciar_sentry(""))
            init.assert_not_called()

    def test_com_dsn_liga_sem_enviar_dados_pessoais(self):
        self.assertTrue(iniciar_sentry(DSN, ambiente="teste", release="abc123"))
        o = sentry_sdk.get_client().options
        self.assertIs(o["send_default_pii"], False)
        self.assertEqual(o["max_request_body_size"], "never")
        self.assertIs(o["include_local_variables"], False)
        self.assertEqual(o["traces_sample_rate"], 0.0)
        self.assertEqual(o["environment"], "teste")
        self.assertEqual(o["release"], "abc123")

    def test_integracao_django_ativada(self):
        iniciar_sentry(DSN)
        nomes = {type(i).__name__ for i in sentry_sdk.get_client().integrations.values()}
        self.assertIn("DjangoIntegration", nomes)
