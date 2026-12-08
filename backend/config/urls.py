from django.contrib import admin
from django.urls import include, path

from .views import saude

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/saude/", saude, name="saude"),
    path("api/auth/", include("usuarios.urls")),
    path("api/", include("familias.urls")),
    path("api/", include("entregas.urls")),
]
