import datetime

from django.utils import timezone
from rest_framework import serializers

from familias.models import Familia

from .models import Entrega


class EntregaSerializer(serializers.ModelSerializer):
    familia_nome = serializers.CharField(source="familia.nome_responsavel", read_only=True)
    registrado_por_nome = serializers.CharField(source="registrado_por.first_name", read_only=True)

    class Meta:
        model = Entrega
        fields = [
            "id", "familia", "familia_nome", "data_entrega", "hora_registro",
            "registrado_no_aparelho_em", "registrado_por_nome", "local", "origem_registro",
        ]
        read_only_fields = ["id", "hora_registro", "familia_nome", "registrado_por_nome"]
        # A unicidade (família, dia) é tratada na view, com a mensagem de quem/quando.
        validators = []

    def validate_familia(self, familia):
        if familia.status != Familia.Status.ATIVA:
            raise serializers.ValidationError(
                "Esta família está inativa. Fale com a coordenação antes de registrar."
            )
        return familia

    def validate_data_entrega(self, data):
        if data > timezone.localdate():
            raise serializers.ValidationError("A data da entrega não pode ser no futuro.")
        return data

    def validate_registrado_no_aparelho_em(self, momento):
        if momento and momento > timezone.now() + datetime.timedelta(minutes=5):
            raise serializers.ValidationError("A hora do aparelho está no futuro. Confira o relógio do celular.")
        return momento
