from django.contrib import admin

from .models import Entrega


@admin.register(Entrega)
class EntregaAdmin(admin.ModelAdmin):
    list_display = ("familia", "data_entrega", "hora_registro", "registrado_por", "local", "origem_registro")
    list_filter = ("data_entrega", "local", "origem_registro")
    search_fields = ("familia__nome_responsavel",)
    # Registro de auditoria: só leitura, sem edição nem exclusão.

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
