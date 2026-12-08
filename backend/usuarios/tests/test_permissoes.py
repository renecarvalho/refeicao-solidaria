from django.test import RequestFactory, SimpleTestCase
from rest_framework.request import Request

from usuarios.models import Usuario
from usuarios.permissoes import EhCoordenacao, LeituraOuCoordenacao


def _req(metodo, usuario):
    req = Request(RequestFactory().generic(metodo, "/"))
    req.user = usuario
    return req


class PermissoesTests(SimpleTestCase):
    def setUp(self):
        self.vol = Usuario(email="ana@exemplo.org", first_name="Ana", perfil=Usuario.Perfil.VOLUNTARIO)
        self.coord = Usuario(email="c@exemplo.org", first_name="C", perfil=Usuario.Perfil.COORDENACAO)

    def test_eh_coordenacao(self):
        p = EhCoordenacao()
        self.assertTrue(p.has_permission(_req("GET", self.coord), None))
        self.assertFalse(p.has_permission(_req("GET", self.vol), None))

    def test_leitura_ou_coordenacao(self):
        p = LeituraOuCoordenacao()
        self.assertTrue(p.has_permission(_req("GET", self.vol), None))
        self.assertFalse(p.has_permission(_req("POST", self.vol), None))
        self.assertTrue(p.has_permission(_req("POST", self.coord), None))

    def test_anonimo_nao_passa(self):
        from django.contrib.auth.models import AnonymousUser

        anon = AnonymousUser()
        self.assertFalse(EhCoordenacao().has_permission(_req("GET", anon), None))
        self.assertFalse(LeituraOuCoordenacao().has_permission(_req("GET", anon), None))
