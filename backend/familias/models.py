from django.core.validators import MinValueValidator
from django.db import models

from config.texto import normalizar_busca, sem_marcacao


class Familia(models.Model):
    """Família atendida. Só o mínimo necessário (LGPD): sem CPF, RG, renda nem moradores."""

    class Bairro(models.TextChoices):
        JARDIM_AEROPORTO = "jardim_aeroporto", "Jardim Aeroporto"
        PARQUE_RIBEIRAO = "parque_ribeirao", "Parque Ribeirão"
        JARDIM_PROGRESSO = "jardim_progresso", "Jardim Progresso"
        OUTRO = "outro", "Outra comunidade próxima"

    class Status(models.TextChoices):
        ATIVA = "ativa", "Ativa"
        INATIVA = "inativa", "Inativa"

    nome_responsavel = models.CharField("nome do responsável", max_length=120, validators=[sem_marcacao])
    telefone = models.CharField(max_length=20, blank=True, validators=[sem_marcacao])
    endereco = models.CharField("endereço", max_length=200, validators=[sem_marcacao])
    bairro = models.CharField(max_length=20, choices=Bairro.choices)
    num_moradores = models.PositiveSmallIntegerField(
        "número de moradores", validators=[MinValueValidator(1)]
    )
    observacao_social = models.TextField("observação social", blank=True, validators=[sem_marcacao])
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.ATIVA)
    data_cadastro = models.DateField("data de cadastro", auto_now_add=True)
    # Nome sem acento e em minúsculas, para a busca funcionar igual em qualquer banco.
    nome_busca = models.CharField(max_length=120, editable=False, db_index=True, default="")

    class Meta:
        verbose_name = "família"
        verbose_name_plural = "famílias"
        ordering = ["nome_busca", "id"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(num_moradores__gte=1), name="familia_moradores_minimo_1"
            ),
        ]

    def save(self, *args, **kwargs):
        self.nome_responsavel = self.nome_responsavel.strip()
        self.endereco = self.endereco.strip()
        self.nome_busca = normalizar_busca(self.nome_responsavel)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.nome_responsavel} ({self.get_bairro_display()})"

    @property
    def ativa(self):
        return self.status == self.Status.ATIVA
