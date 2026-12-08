from django.contrib import admin

from .models import Familia


@admin.register(Familia)
class FamiliaAdmin(admin.ModelAdmin):
    list_display = ("nome_responsavel", "bairro", "num_moradores", "status", "data_cadastro")
    list_filter = ("bairro", "status")
    search_fields = ("nome_responsavel", "endereco")
    # Sem exclusão: inativar, nunca apagar (o histórico de entregas depende da família).

    def has_delete_permission(self, request, obj=None):
        return False
