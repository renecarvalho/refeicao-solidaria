from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from config.texto import normalizar_busca
from familias.models import Familia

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


class DistribuicaoView(APIView):
    """GET /api/distribuicao/ — lista do dia: quem falta receber e quem já recebeu.

    ?busca= filtra as duas listas pelo nome (sem acento). Os contadores contam o dia
    todo, não só o resultado da busca, para o voluntário saber quanto falta.
    """

    def get(self, request):
        hoje = timezone.localdate()
        familias = Familia.objects.filter(status=Familia.Status.ATIVA)
        busca = normalizar_busca(request.query_params.get("busca"))

        entregas = {
            e.familia_id: e
            for e in Entrega.objects.filter(data_entrega=hoje).select_related("registrado_por")
        }
        total = familias.count()
        if busca:
            familias = familias.filter(nome_busca__contains=busca)

        faltam, receberam = [], []
        for f in familias:
            item = {
                "id": f.pk,
                "nome_responsavel": f.nome_responsavel,
                "bairro": f.bairro,
                "bairro_nome": f.get_bairro_display(),
                "num_moradores": f.num_moradores,
            }
            e = entregas.get(f.pk)
            if e is None:
                faltam.append(item)
            else:
                hora = timezone.localtime(e.hora_registro)
                item.update(
                    hora=f"{hora:%H}h{hora:%M}",
                    registrado_por_nome=e.registrado_por.first_name,
                    origem_registro=e.origem_registro,
                )
                receberam.append(item)

        return Response({
            "data": hoje,
            "faltam_receber": faltam,
            "ja_receberam": receberam,
            "contadores": self._contadores(total, entregas, hoje),
        })

    @staticmethod
    def _contadores(total_ativas, entregas, hoje):
        # Só conta entregas de famílias ativas (uma família inativada depois de receber não entra).
        ativas_que_receberam = Familia.objects.filter(
            status=Familia.Status.ATIVA, pk__in=entregas.keys()
        ).count()
        return {
            "total": total_ativas,
            "ja_receberam": ativas_que_receberam,
            "faltam_receber": total_ativas - ativas_que_receberam,
        }
