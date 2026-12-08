from django.db import transaction
from rest_framework import status, viewsets
from rest_framework.response import Response

from config.texto import normalizar_busca
from usuarios.permissoes import LeituraOuCoordenacao

from .models import Familia
from .serializers import FamiliaPublicaSerializer, FamiliaSerializer


class FamiliaViewSet(viewsets.ModelViewSet):
    """/api/familias/ — leitura para todos os logados; escrita só da coordenação. Sem DELETE."""

    permission_classes = [LeituraOuCoordenacao]
    http_method_names = ["get", "post", "put", "patch", "head", "options"]

    def get_serializer_class(self):
        if self.request.user.eh_coordenacao:
            return FamiliaSerializer
        return FamiliaPublicaSerializer

    def get_queryset(self):
        qs = Familia.objects.all()
        if not self.request.user.eh_coordenacao:
            qs = qs.filter(status=Familia.Status.ATIVA)
        busca = normalizar_busca(self.request.query_params.get("busca"))
        if busca:
            qs = qs.filter(nome_busca__contains=busca)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        confirmou = str(request.data.get("confirmar_repetida", "")).lower() in ("1", "true", "sim")
        if not confirmou:
            repetida = self._possivel_repetida(serializer.validated_data)
            if repetida:
                return Response(
                    {
                        "codigo": "possivel_repetida",
                        "mensagem": (
                            f"Já existe uma família chamada {repetida.nome_responsavel} "
                            f"neste endereço. Confira antes de cadastrar de novo."
                        ),
                        "familia_id": repetida.pk,
                    },
                    status=status.HTTP_409_CONFLICT,
                )

        with transaction.atomic():
            familia = serializer.save()
        return Response(self.get_serializer(familia).data, status=status.HTTP_201_CREATED)

    @staticmethod
    def _possivel_repetida(dados):
        nome = normalizar_busca(dados["nome_responsavel"])
        endereco = normalizar_busca(dados["endereco"])
        for f in Familia.objects.filter(nome_busca=nome):
            if normalizar_busca(f.endereco) == endereco:
                return f
        return None
