from rest_framework import serializers

from .models import Usuario, normalizar_email


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(trim_whitespace=False, style={"input_type": "password"})

    def validate_email(self, valor):
        return normalizar_email(valor)


class UsuarioSerializer(serializers.ModelSerializer):
    class Meta:
        model = Usuario
        fields = ["id", "first_name", "email", "perfil"]
        read_only_fields = fields
