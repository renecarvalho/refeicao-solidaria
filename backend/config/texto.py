"""Funções de texto compartilhadas entre os apps."""

import unicodedata

from django.core.exceptions import ValidationError


def normalizar_busca(texto):
    """Minúsculas, sem acento e sem espaços nas pontas: 'José ' -> 'jose'."""
    texto = unicodedata.normalize("NFKD", (texto or "").strip())
    return "".join(c for c in texto if not unicodedata.combining(c)).lower()


def sem_marcacao(valor):
    """Recusa < e > nos textos (RNF02), para nada virar HTML em tela ou relatório."""
    if valor and ("<" in valor or ">" in valor):
        raise ValidationError("Não use os sinais < e >. Escreva só letras, números e pontuação comum.")
