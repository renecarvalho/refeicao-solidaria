from django.conf import settings
from django.db import models
from django.utils import timezone

from familias.models import Familia


class Entrega(models.Model):
    """Uma entrega de refeições a uma família em um dia. No máximo uma por família por dia."""

    class Local(models.TextChoices):
        SEDE = "sede", "Sede"
        PONTO_BAIRRO = "ponto_bairro", "Ponto no bairro"

    class Origem(models.TextChoices):
        ONLINE = "online", "Online"
        OFFLINE = "offline", "Offline (sincronizada depois)"

    familia = models.ForeignKey(Familia, on_delete=models.PROTECT, related_name="entregas")
    data_entrega = models.DateField("data da entrega", default=timezone.localdate)
    hora_registro = models.DateTimeField("registrada no servidor em", auto_now_add=True)
    registrado_no_aparelho_em = models.DateTimeField(
        "registrada no aparelho em", null=True, blank=True,
        help_text="Quando o voluntário tocou no botão, se foi sem internet.",
    )
    registrado_por = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="entregas_registradas"
    )
    local = models.CharField(max_length=15, choices=Local.choices, default=Local.SEDE)
    origem_registro = models.CharField(max_length=10, choices=Origem.choices, default=Origem.ONLINE)

    class Meta:
        verbose_name = "entrega"
        verbose_name_plural = "entregas"
        ordering = ["-data_entrega", "-hora_registro"]
        constraints = [
            # A regra central do sistema: duas entregas no mesmo dia são impossíveis,
            # mesmo com dois celulares enviando no mesmo instante.
            models.UniqueConstraint(fields=["familia", "data_entrega"], name="entrega_unica_por_familia_dia"),
        ]

    def __str__(self):
        return f"{self.familia.nome_responsavel} em {self.data_entrega:%d/%m/%Y}"
