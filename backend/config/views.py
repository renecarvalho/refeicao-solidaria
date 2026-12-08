from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def saude(request):
    """Rota pública só para aquecer a API (hospedagem gratuita dorme)."""
    return Response({"status": "ok"})
