from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.response import Response

from .models import Entrega
from .serializers import EntregaSerializer


def mensagem_duplicidade(existente, data_pedida):
    """'Esta família já recebeu hoje às 14h32, registrado por Ana.'"""
    hora = timezone.localtime(existente.hora_registro)
    quando = "hoje" if data_pedida == timezone.localdate() else f"em {data_pedida:%d/%m/%Y}"
    return (
        f"Esta família já recebeu {quando} às {hora:%H}h{hora:%M}, "
        f"registrado por {existente.registrado_por.first_name}."
    )


class EntregaViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin,
                     viewsets.GenericViewSet):
    """/api/entregas/ — voluntário e coordenação registram; não há edição nem exclusão."""

    serializer_class = EntregaSerializer

    def get_queryset(self):
        qs = Entrega.objects.select_related("familia", "registrado_por")
        data = self.request.query_params.get("data")
        return qs.filter(data_entrega=data) if data else qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        familia = serializer.validated_data["familia"]
        data = serializer.validated_data.get("data_entrega") or timezone.localdate()

        existente = self._existente(familia, data)
        if existente:
            return self._duplicidade(existente, data)
        try:
            with transaction.atomic():
                entrega = serializer.save(registrado_por=request.user)
        except IntegrityError:
            # Dois celulares enviaram no mesmo instante: o banco deixou só um passar.
            existente = self._existente(familia, data)
            if existente:
                return self._duplicidade(existente, data)
            raise
        return Response(self.get_serializer(entrega).data, status=status.HTTP_201_CREATED)

    @staticmethod
    def _existente(familia, data):
        return Entrega.objects.select_related("registrado_por").filter(familia=familia, data_entrega=data).first()

    @staticmethod
    def _duplicidade(existente, data):
        return Response(
            {
                "codigo": "duplicidade",
                "mensagem": mensagem_duplicidade(existente, data),
                "entrega": {
                    "id": existente.pk,
                    "hora_registro": existente.hora_registro,
                    "registrado_por_nome": existente.registrado_por.first_name,
                },
            },
            status=status.HTTP_409_CONFLICT,
        )
