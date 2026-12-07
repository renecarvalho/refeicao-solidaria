from rest_framework.permissions import SAFE_METHODS, BasePermission


class EhCoordenacao(BasePermission):
    """Só coordenação, para qualquer método."""

    message = "Esta ação é exclusiva da coordenação."

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and u.eh_coordenacao)


class LeituraOuCoordenacao(BasePermission):
    """Qualquer usuário autenticado lê; só coordenação altera."""

    message = "Esta ação é exclusiva da coordenação."

    def has_permission(self, request, view):
        u = request.user
        if not (u and u.is_authenticated):
            return False
        return request.method in SAFE_METHODS or u.eh_coordenacao
