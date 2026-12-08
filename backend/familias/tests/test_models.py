from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.test import TestCase

from config.texto import normalizar_busca
from familias.models import Familia


def nova(**extra):
    dados = dict(nome_responsavel="Maria da Silva", endereco="Rua das Flores, 10",
                 bairro=Familia.Bairro.JARDIM_AEROPORTO, num_moradores=4)
    dados.update(extra)
    return Familia.objects.create(**dados)


class FamiliaModelTests(TestCase):
    def test_padroes(self):
        f = nova()
        self.assertTrue(f.ativa)
        self.assertEqual(f.status, "ativa")
        self.assertIsNotNone(f.data_cadastro)
        self.assertEqual(f.telefone, "")

    def test_save_guarda_nome_para_busca_sem_acento(self):
        f = nova(nome_responsavel="  Antônia Lima ")
        self.assertEqual(f.nome_responsavel, "Antônia Lima")
        self.assertEqual(f.nome_busca, "antonia lima")

    def test_banco_recusa_menos_de_um_morador(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            nova(num_moradores=0)

    def test_validacao_recusa_menos_de_um_morador(self):
        f = Familia(nome_responsavel="X", endereco="Rua", bairro="outro", num_moradores=0)
        with self.assertRaises(ValidationError) as e:
            f.full_clean()
        self.assertIn("num_moradores", e.exception.message_dict)

    def test_recusa_sinais_de_marcacao_nos_textos(self):
        for campo in ("nome_responsavel", "endereco", "observacao_social", "telefone"):
            with self.subTest(campo=campo):
                f = Familia(nome_responsavel="Ana", endereco="Rua A", bairro="outro", num_moradores=1)
                setattr(f, campo, "<script>x</script>")
                with self.assertRaises(ValidationError) as e:
                    f.full_clean()
                self.assertIn(campo, e.exception.message_dict)

    def test_str_e_ordenacao_por_nome_sem_acento(self):
        nova(nome_responsavel="Zélia")
        nova(nome_responsavel="Álvaro")
        nova(nome_responsavel="Bruna")
        self.assertEqual([f.nome_responsavel for f in Familia.objects.all()], ["Álvaro", "Bruna", "Zélia"])
        self.assertEqual(str(Familia.objects.first()), "Álvaro (Jardim Aeroporto)")


class NormalizarBuscaTests(TestCase):
    def test_remove_acento_caixa_e_espacos(self):
        self.assertEqual(normalizar_busca("  José PEREIRA "), "jose pereira")
        self.assertEqual(normalizar_busca("Conceição"), "conceicao")
        self.assertEqual(normalizar_busca(None), "")
