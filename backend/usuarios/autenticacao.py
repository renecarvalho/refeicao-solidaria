from datetime import timedelta

from django.utils import timezone
from rest_framework.authentication import TokenAuthentication
from rest_framework.exceptions import AuthenticationFailed

VALIDADE_TOKEN = timedelta(hours=12)


class TokenComValidade(TokenAuthentication):
    """Token do DRF que expira 12 h após a criação (RNF01)."""

    def authenticate_credentials(self, key):
        usuario, token = super().authenticate_credentials(key)
        if timezone.now() - token.created > VALIDADE_TOKEN:
            token.delete()
            raise AuthenticationFailed("Sessão expirada. Entre novamente.")
        return usuario, token
