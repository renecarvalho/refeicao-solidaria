from django.db import IntegrityError, transaction
from django.test import TestCase

from usuarios.models import Usuario


class UsuarioModelTests(TestCase):
    def test_cria_voluntario_por_padrao_com_senha_argon2(self):
        u = Usuario.objects.create_user("ana@exemplo.org", "senha-bem-longa-1", first_name="Ana")
        self.assertEqual(u.perfil, Usuario.Perfil.VOLUNTARIO)
        self.assertFalse(u.eh_coordenacao)
        self.assertTrue(u.password.startswith("argon2"))
        self.assertTrue(u.check_password("senha-bem-longa-1"))

    def test_email_e_normalizado_em_minusculas(self):
        u = Usuario.objects.create_user("Carlos@Exemplo.ORG", "senha-bem-longa-1", first_name="Carlos")
        self.assertEqual(u.email, "carlos@exemplo.org")

    def test_email_e_normalizado_com_espacos_no_manager(self):
        u = Usuario.objects.create_user("  Carlos@Exemplo.ORG \n", "senha-bem-longa-1", first_name="Carlos")
        self.assertEqual(u.email, "carlos@exemplo.org")

    def test_save_normaliza_email_alterado_depois(self):
        u = Usuario.objects.create_user("ana@exemplo.org", "senha-bem-longa-1", first_name="Ana")
        u.email = "  ANA.Silva@Exemplo.org "
        u.save()
        u.refresh_from_db()
        self.assertEqual(u.email, "ana.silva@exemplo.org")

    def test_email_somente_com_espacos_e_recusado(self):
        with self.assertRaises(ValueError):
            Usuario.objects.create_user("   ", "senha-bem-longa-1", first_name="X")

    def test_email_obrigatorio(self):
        with self.assertRaises(ValueError):
            Usuario.objects.create_user("", "senha-bem-longa-1", first_name="X")

    def test_email_unico(self):
        Usuario.objects.create_user("ana@exemplo.org", "senha-bem-longa-1", first_name="Ana")
        with self.assertRaises(IntegrityError), transaction.atomic():
            Usuario.objects.create_user("ana@exemplo.org", "outra-senha-longa-2", first_name="Outra")

    def test_superusuario_e_coordenacao(self):
        u = Usuario.objects.create_superuser("coord@exemplo.org", "senha-bem-longa-1", first_name="Coord")
        self.assertTrue(u.eh_coordenacao)
        self.assertTrue(u.is_staff and u.is_superuser)

    def test_str(self):
        u = Usuario(email="ana@exemplo.org", first_name="Ana")
        self.assertEqual(str(u), "Ana <ana@exemplo.org>")
