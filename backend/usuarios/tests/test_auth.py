from datetime import timedelta

from django.core.cache import cache
from django.test import SimpleTestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from usuarios.models import Usuario
from usuarios.serializers import LoginSerializer

SENHA = "senha-bem-longa-1"


class AutenticacaoTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.ana = Usuario.objects.create_user("ana@exemplo.org", SENHA, first_name="Ana")
        self.url_login = reverse("login")

    def _login(self, email="ana@exemplo.org", senha=SENHA):
        return self.client.post(self.url_login, {"email": email, "password": senha}, format="json")

    def test_login_valido_devolve_token_e_usuario(self):
        r = self._login()
        self.assertEqual(r.status_code, 200)
        self.assertTrue(Token.objects.filter(key=r.data["token"], user=self.ana).exists())
        self.assertEqual(r.data["usuario"]["perfil"], "voluntario")
        self.assertNotIn("password", r.data["usuario"])

    def test_login_aceita_email_em_maiusculas(self):
        self.assertEqual(self._login("ANA@Exemplo.org").status_code, 200)

    def test_login_aceita_email_com_espaco_e_maiusculas(self):
        # Rodada 1, P1: e-mail digitado com espaço no final era recusado.
        for digitado in ("ana@exemplo.org ", " ana@exemplo.org", "  Ana@Exemplo.ORG  ", "\tANA@exemplo.org\n"):
            with self.subTest(digitado=digitado):
                cache.clear()
                r = self._login(email=digitado)
                self.assertEqual(r.status_code, 200)
                self.assertEqual(r.data["usuario"]["email"], "ana@exemplo.org")

    def test_erro_generico_para_senha_errada_e_email_inexistente(self):
        r1 = self._login(senha="errada-errada-1")
        r2 = self._login(email="ninguem@exemplo.org")
        self.assertEqual(r1.status_code, 400)
        self.assertEqual(r1.data, r2.data)
        self.assertEqual(r1.data["detail"], "E-mail ou senha inválidos.")

    def test_corpo_incompleto_tem_a_mesma_mensagem(self):
        r = self.client.post(self.url_login, {"email": "ana@exemplo.org"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.data["detail"], "E-mail ou senha inválidos.")

    def test_usuario_inativo_nao_entra(self):
        self.ana.is_active = False
        self.ana.save()
        self.assertEqual(self._login().status_code, 400)

    def test_cada_login_gera_token_novo(self):
        t1 = self._login().data["token"]
        t2 = self._login().data["token"]
        self.assertNotEqual(t1, t2)
        self.assertEqual(Token.objects.filter(user=self.ana).count(), 1)

    def test_throttle_apos_cinco_tentativas_por_minuto(self):
        for _ in range(5):
            self._login(senha="errada-errada-1")
        self.assertEqual(self._login().status_code, 429)

    def test_logout_apaga_o_token(self):
        token = self._login().data["token"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token}")
        self.assertEqual(self.client.post(reverse("logout")).status_code, 204)
        self.assertFalse(Token.objects.filter(key=token).exists())
        self.assertEqual(self.client.post(reverse("logout")).status_code, 401)

    def test_logout_sem_login_e_recusado(self):
        self.assertEqual(self.client.post(reverse("logout")).status_code, 401)

    def test_token_expira_apos_12_horas(self):
        token = Token.objects.create(user=self.ana)
        Token.objects.filter(pk=token.pk).update(created=timezone.now() - timedelta(hours=12, minutes=1))
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
        r = self.client.post(reverse("logout"))
        self.assertEqual(r.status_code, 401)
        self.assertFalse(Token.objects.filter(pk=token.pk).exists())

    def test_token_dentro_da_validade_funciona(self):
        token = Token.objects.create(user=self.ana)
        Token.objects.filter(pk=token.pk).update(created=timezone.now() - timedelta(hours=11))
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
        self.assertEqual(self.client.post(reverse("logout")).status_code, 204)

    def test_token_na_url_nao_autentica(self):
        token = self._login().data["token"]
        self.client.credentials()
        r = self.client.post(reverse("logout") + f"?token={token}")
        self.assertEqual(r.status_code, 401)


class LoginSerializerTests(SimpleTestCase):
    def test_validate_email_tira_espacos_e_poe_minusculas(self):
        s = LoginSerializer(data={"email": "  Ana@Exemplo.ORG ", "password": "x"})
        self.assertTrue(s.is_valid(), s.errors)
        self.assertEqual(s.validated_data["email"], "ana@exemplo.org")

    def test_validate_email_direto(self):
        self.assertEqual(LoginSerializer().validate_email(" A@B.org\t"), "a@b.org")


class SaudeTests(APITestCase):
    def test_saude_e_publica(self):
        r = self.client.get(reverse("saude"))
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data, {"status": "ok"})
