import os
import tempfile
from pathlib import Path
from unittest import mock

from django.test import SimpleTestCase

from config.env import carregar_env


class CarregarEnvTests(SimpleTestCase):
    def _arquivo(self, texto):
        pasta = tempfile.mkdtemp()
        caminho = Path(pasta) / ".env"
        caminho.write_text(texto, encoding="utf-8")
        return caminho

    def test_le_chaves_ignorando_comentarios_e_linhas_vazias(self):
        caminho = self._arquivo('# comentario\n\nA_TESTE=1\nB_TESTE="dois"\nC_TESTE=a=b\nsem_igual\n')
        with mock.patch.dict(os.environ, {}, clear=False):
            for k in ("A_TESTE", "B_TESTE", "C_TESTE"):
                os.environ.pop(k, None)
            self.assertEqual(carregar_env(caminho), 3)
            self.assertEqual(os.environ["A_TESTE"], "1")
            self.assertEqual(os.environ["B_TESTE"], "dois")
            self.assertEqual(os.environ["C_TESTE"], "a=b")

    def test_ambiente_real_nao_e_sobrescrito(self):
        caminho = self._arquivo("D_TESTE=do-arquivo\n")
        with mock.patch.dict(os.environ, {"D_TESTE": "do-ambiente"}):
            self.assertEqual(carregar_env(caminho), 0)
            self.assertEqual(os.environ["D_TESTE"], "do-ambiente")

    def test_arquivo_inexistente_e_ignorado(self):
        self.assertEqual(carregar_env("/caminho/que/nao/existe/.env"), 0)
