from rest_framework.routers import DefaultRouter

from django.urls import path

from .views import DistribuicaoView, EntregaViewSet

router = DefaultRouter()
router.register("entregas", EntregaViewSet, basename="entrega")

urlpatterns = [path("distribuicao/", DistribuicaoView.as_view(), name="distribuicao")] + router.urls
