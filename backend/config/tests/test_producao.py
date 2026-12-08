import os
import secrets
import subprocess
import sys
from pathlib import Path

from django.test import SimpleTestCase

BACKEND = Path(__file__).resolve().parents[2]


def _rodar(*args, **env_extra):
    # Ambiente limpo: nada do .env local nem do shell interfere no resultado.
    env = {k: v for k, v in os.environ.items() if k in ("PATH", "HOME", "LANG")}
    env["ENV_FILE"] = "/nao/existe/.env"
    env.update(env_extra)
    return subprocess.run(
        [sys.executable, "manage.py", *args],
        cwd=BACKEND, env=env, capture_output=True, text=True, timeout=120,
    )


PRODUCAO = {
    "DEBUG": "False",
    "ALLOWED_HOSTS": "api.exemplo.org",
    "CSRF_TRUSTED_ORIGINS": "https://api.exemplo.org",
    "CORS_ALLOWED_ORIGINS": "https://app.exemplo.org",
    "DATABASE_URL": "postgresql://u:p@ep-x-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require",
}


class ProducaoTests(SimpleTestCase):
    def test_check_deploy_sem_alertas_com_variaveis_de_producao(self):
        r = _rodar("check", "--deploy", "--fail-level", "WARNING",
                   SECRET_KEY=secrets.token_urlsafe(64), **PRODUCAO)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_producao_sem_secret_key_recusa_iniciar(self):
        r = _rodar("check", **PRODUCAO)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("SECRET_KEY", r.stderr)

    def test_debug_e_falso_por_padrao(self):
        r = _rodar("shell", "-c", "from django.conf import settings; print(settings.DEBUG)",
                   SECRET_KEY=secrets.token_urlsafe(64), ALLOWED_HOSTS="x.org")
        self.assertEqual(r.stdout.strip().splitlines()[-1], "False", r.stderr)
