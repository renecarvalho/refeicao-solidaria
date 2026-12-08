"""
Configurações do Refeição Solidária.

Tudo que muda entre ambientes vem de variáveis de ambiente
(SECRET_KEY, DEBUG, ALLOWED_HOSTS, DATABASE_URL, CORS_ALLOWED_ORIGINS).
DJANGO_TESTING=1 libera uma chave local e desliga o redirect HTTPS nos testes.
"""

import os
from pathlib import Path

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

from .banco import configurar_banco
from .env import carregar_env
from .monitoramento import iniciar_sentry

BASE_DIR = Path(__file__).resolve().parent.parent

# Em desenvolvimento, lê backend/.env (nunca versionado). O ambiente real sempre vence.
# ENV_FILE aponta outro arquivo (os testes de produção usam um inexistente).
carregar_env(os.environ.get("ENV_FILE") or BASE_DIR / ".env")

TESTING = os.environ.get("DJANGO_TESTING") == "1"


def _lista(nome, padrao=""):
    return [item.strip() for item in os.environ.get(nome, padrao).split(",") if item.strip()]


DEBUG = os.environ.get("DEBUG", "False").lower() == "true"

SECRET_KEY = os.environ.get("SECRET_KEY")
if not SECRET_KEY:
    if DEBUG or TESTING:
        SECRET_KEY = "chave-local-somente-para-desenvolvimento-e-testes"
    else:
        raise ImproperlyConfigured("Defina a variável de ambiente SECRET_KEY.")

ALLOWED_HOSTS = _lista("ALLOWED_HOSTS", "localhost,127.0.0.1" if (DEBUG or TESTING) else "")
# O Render informa o próprio endereço; aceitá-lo evita erro 400 no primeiro deploy.
_host_render = os.environ.get("RENDER_EXTERNAL_HOSTNAME")
if _host_render and _host_render not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(_host_render)

# Origens (com https://) que podem enviar formulários/POST ao admin, ex.:
# CSRF_TRUSTED_ORIGINS=https://refeicao-solidaria-api.onrender.com
CSRF_TRUSTED_ORIGINS = _lista("CSRF_TRUSTED_ORIGINS")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "rest_framework.authtoken",
    "corsheaders",
    "usuarios",
    "familias",
    "entregas",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

AUTH_USER_MODEL = "usuarios.Usuario"

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

# Banco: PostgreSQL (Neon) via DATABASE_URL; sem ela, SQLite local.
DATABASES = {
    "default": configurar_banco(
        url_padrao=f"sqlite:///{BASE_DIR / 'db.sqlite3'}",
        url=os.environ.get("DATABASE_URL"),
        producao=not (DEBUG or TESTING),
    )
}

# Senhas: Argon2 como padrão, PBKDF2 como reserva (RNF01).
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 10},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "pt-br"
TIME_ZONE = "America/Sao_Paulo"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# Em produção o WhiteNoise serve os estáticos (admin, DRF) já comprimidos e com
# hash no nome. Em desenvolvimento e testes fica o armazenamento padrão, que
# não exige rodar collectstatic.
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {
        "BACKEND": (
            "django.contrib.staticfiles.storage.StaticFilesStorage"
            if (DEBUG or TESTING)
            else "whitenoise.storage.CompressedManifestStaticFilesStorage"
        )
    },
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# CORS: só as origens do front liberadas por variável de ambiente.
CORS_ALLOWED_ORIGINS = _lista("CORS_ALLOWED_ORIGINS")

# Cabeçalhos e cookies seguros (RNF02). Em produção, tudo sobre HTTPS.
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
SECURE_REFERRER_POLICY = "same-origin"
if not (DEBUG or TESTING):
    SECURE_SSL_REDIRECT = True
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True

# DRF: tudo exige login, exceto login e saúde (RNF01).
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["usuarios.autenticacao.TokenComValidade"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_THROTTLE_RATES": {"login": "5/min"},
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
}

# O e-mail (USERNAME_FIELD) é único por UniqueConstraint(Lower("email")), que
# também barra duplicados só na caixa (Ana@x.org / ana@x.org). O Django não
# reconhece restrição por expressão e exigiria unique=True no campo; a garantia
# real está na constraint do banco e é testada em usuarios/tests/.
SILENCED_SYSTEM_CHECKS = ["auth.E003"]

# Sentry: só liga se SENTRY_DSN existir (sem ele, nada é enviado a lugar nenhum).
iniciar_sentry(
    os.environ.get("SENTRY_DSN"),
    ambiente=os.environ.get("SENTRY_ENVIRONMENT", "producao"),
    release=os.environ.get("RENDER_GIT_COMMIT"),
)
