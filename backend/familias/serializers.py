from rest_framework import serializers

from .models import Familia

CAMPOS_PUBLICOS = ["id", "nome_responsavel", "endereco", "bairro", "num_moradores", "status", "data_cadastro"]
CAMPOS_COORDENACAO = CAMPOS_PUBLICOS + ["telefone", "observacao_social"]


class FamiliaSerializer(serializers.ModelSerializer):
    """Visão completa, só para a coordenação."""

    class Meta:
        model = Familia
        fields = CAMPOS_COORDENACAO
        read_only_fields = ["id", "data_cadastro"]

    def validate_nome_responsavel(self, valor):
        valor = valor.strip()
        if not valor:
            raise serializers.ValidationError("Informe o nome do responsável.")
        return valor


class FamiliaPublicaSerializer(serializers.ModelSerializer):
    """Visão do voluntário: sem telefone e sem observação social (minimização)."""

    class Meta:
        model = Familia
        fields = CAMPOS_PUBLICOS
        read_only_fields = fields
