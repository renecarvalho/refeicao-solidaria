from django.urls import reverse
from rest_framework.test import APITestCase

from familias.models import Familia
from usuarios.models import Usuario

SENHA = "senha-bem-longa-1"
DADOS = {
    "nome_responsavel": "José Pereira",
    "telefone": "(16) 99999-0000",
    "endereco": "Rua das Acácias, 25",
    "bairro": "parque_ribeirao",
    "num_moradores": 5,
    "observacao_social": "Mora com idosos.",
}


def criar(nome="Maria da Silva", **extra):
    base = dict(nome_responsavel=nome, endereco="Rua A, 1", bairro="jardim_progresso", num_moradores=3,
                telefone="(16) 98888-0000", observacao_social="Só a coordenação vê.")
    base.update(extra)
    return Familia.objects.create(**base)


class FamiliasApiTests(APITestCase):
    def setUp(self):
        self.coord = Usuario.objects.create_user("coord@exemplo.org", SENHA, first_name="Coord",
                                                 perfil=Usuario.Perfil.COORDENACAO)
        self.vol = Usuario.objects.create_user("ana@exemplo.org", SENHA, first_name="Ana")
        self.url = reverse("familia-list")

    def como(self, usuario):
        self.client.force_authenticate(usuario)

    def test_exige_login(self):
        self.assertEqual(self.client.get(self.url).status_code, 401)

    def test_coordenacao_cadastra_e_ve_tudo(self):
        self.como(self.coord)
        r = self.client.post(self.url, DADOS, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["telefone"], "(16) 99999-0000")
        self.assertEqual(Familia.objects.count(), 1)

    def test_voluntario_nao_cadastra_nem_edita(self):
        f = criar()
        self.como(self.vol)
        self.assertEqual(self.client.post(self.url, DADOS, format="json").status_code, 403)
        self.assertEqual(self.client.patch(reverse("familia-detail", args=[f.pk]), {"num_moradores": 9}, format="json").status_code, 403)

    def test_voluntario_nao_ve_telefone_nem_observacao_social(self):
        f = criar()
        self.como(self.vol)
        for r in (self.client.get(self.url), self.client.get(reverse("familia-detail", args=[f.pk]))):
            corpo = r.data[0] if isinstance(r.data, list) else r.data
            self.assertNotIn("telefone", corpo)
            self.assertNotIn("observacao_social", corpo)
            self.assertEqual(corpo["nome_responsavel"], "Maria da Silva")

    def test_voluntario_so_ve_familias_ativas(self):
        criar("Ativa")
        inativa = criar("Inativa", status="inativa")
        self.como(self.vol)
        nomes = [f["nome_responsavel"] for f in self.client.get(self.url).data]
        self.assertEqual(nomes, ["Ativa"])
        self.assertEqual(self.client.get(reverse("familia-detail", args=[inativa.pk])).status_code, 404)
        self.como(self.coord)
        self.assertEqual(len(self.client.get(self.url).data), 2)

    def test_busca_sem_acento_e_sem_diferenciar_maiusculas(self):
        criar("Antônia Lima")
        criar("Carla Mendes")
        self.como(self.vol)
        for termo in ("antonia", "ANTÔNIA", "  Antonia L "):
            with self.subTest(termo=termo):
                r = self.client.get(self.url, {"busca": termo})
                self.assertEqual([f["nome_responsavel"] for f in r.data], ["Antônia Lima"])
        self.assertEqual(self.client.get(self.url, {"busca": "zzz"}).data, [])

    def test_nao_ha_delete(self):
        f = criar()
        self.como(self.coord)
        self.assertEqual(self.client.delete(reverse("familia-detail", args=[f.pk])).status_code, 405)
        self.assertTrue(Familia.objects.filter(pk=f.pk).exists())

    def test_coordenacao_edita_e_inativa(self):
        f = criar()
        self.como(self.coord)
        url = reverse("familia-detail", args=[f.pk])
        self.assertEqual(self.client.patch(url, {"status": "inativa"}, format="json").status_code, 200)
        self.assertEqual(self.client.put(url, {**DADOS, "nome_responsavel": "Maria S."}, format="json").status_code, 200)
        f.refresh_from_db()
        self.assertEqual((f.status, f.nome_responsavel, f.nome_busca), ("inativa", "Maria S.", "maria s."))

    def test_recusa_sinais_de_marcacao_e_dados_invalidos(self):
        self.como(self.coord)
        r = self.client.post(self.url, {**DADOS, "nome_responsavel": "<b>José</b>"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("nome_responsavel", r.data)
        self.assertEqual(self.client.post(self.url, {**DADOS, "num_moradores": 0}, format="json").status_code, 400)
        self.assertEqual(self.client.post(self.url, {**DADOS, "nome_responsavel": "   "}, format="json").status_code, 400)
        self.assertEqual(self.client.post(self.url, {**DADOS, "bairro": "marte"}, format="json").status_code, 400)
        self.assertEqual(Familia.objects.count(), 0)

    def test_aviso_de_cadastro_repetido_e_confirmacao(self):
        self.como(self.coord)
        self.client.post(self.url, DADOS, format="json")
        repetida = {**DADOS, "nome_responsavel": "JOSE PEREIRA", "endereco": "rua das acacias, 25"}
        r = self.client.post(self.url, repetida, format="json")
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.data["codigo"], "possivel_repetida")
        self.assertEqual(Familia.objects.count(), 1)
        r = self.client.post(self.url, {**repetida, "confirmar_repetida": True}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(Familia.objects.count(), 2)

    def test_mesmo_nome_em_outro_endereco_nao_e_repetida(self):
        self.como(self.coord)
        self.client.post(self.url, DADOS, format="json")
        r = self.client.post(self.url, {**DADOS, "endereco": "Outra rua, 1"}, format="json")
        self.assertEqual(r.status_code, 201)
