from django.contrib.auth import authenticate
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from .serializers import LoginSerializer, UsuarioSerializer

ERRO_LOGIN = "E-mail ou senha inválidos."


class LoginThrottle(AnonRateThrottle):
    scope = "login"


class LoginView(APIView):
    """POST /api/auth/login/ — devolve um token novo a cada login."""

    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [LoginThrottle]

    def post(self, request):
        dados = LoginSerializer(data=request.data)
        if not dados.is_valid():
            # Mesma mensagem para qualquer falha: não revela o que está errado.
            return Response({"detail": ERRO_LOGIN}, status=status.HTTP_400_BAD_REQUEST)
        usuario = authenticate(
            request,
            username=dados.validated_data["email"].lower(),
            password=dados.validated_data["password"],
        )
        if usuario is None:
            return Response({"detail": ERRO_LOGIN}, status=status.HTTP_400_BAD_REQUEST)
        Token.objects.filter(user=usuario).delete()
        token = Token.objects.create(user=usuario)
        return Response({"token": token.key, "usuario": UsuarioSerializer(usuario).data})


class LogoutView(APIView):
    """POST /api/auth/logout/ — apaga o token usado na requisição."""

    def post(self, request):
        request.auth.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
