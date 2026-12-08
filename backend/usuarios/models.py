from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.db.models.functions import Lower


def normalizar_email(email):
    """Tira espaços das pontas e põe em minúsculas (o e-mail é o login)."""
    return (email or "").strip().lower()


class UsuarioManager(BaseUserManager):
    use_in_migrations = True

    def _criar(self, email, password, **extra):
        email = normalizar_email(email)
        if not email:
            raise ValueError("O e-mail é obrigatório.")
        usuario = self.model(email=email, **extra)
        usuario.set_password(password)
        usuario.save(using=self._db)
        return usuario

    def create_user(self, email, password=None, **extra):
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._criar(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        extra.setdefault("perfil", Usuario.Perfil.COORDENACAO)
        return self._criar(email, password, **extra)


class Usuario(AbstractUser):
    """Voluntário ou coordenação. Login por e-mail; inativar, nunca excluir."""

    class Perfil(models.TextChoices):
        VOLUNTARIO = "voluntario", "Voluntário(a)"
        COORDENACAO = "coordenacao", "Coordenação"

    username = None
    email = models.EmailField("e-mail")
    first_name = models.CharField("nome", max_length=150)
    perfil = models.CharField(
        max_length=20, choices=Perfil.choices, default=Perfil.VOLUNTARIO
    )

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["first_name"]

    objects = UsuarioManager()

    class Meta:
        verbose_name = "usuário"
        verbose_name_plural = "usuários"
        constraints = [
            # Unicidade sem diferenciar maiúsculas: protege o banco mesmo que o
            # save() seja contornado (bulk_create, SQL direto, importação).
            models.UniqueConstraint(Lower("email"), name="usuario_email_unico_ci"),
        ]

    def save(self, *args, **kwargs):
        self.email = normalizar_email(self.email)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.first_name} <{self.email}>"

    @property
    def eh_coordenacao(self):
        return self.perfil == self.Perfil.COORDENACAO
