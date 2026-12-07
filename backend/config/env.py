"""Leitor mínimo de arquivo .env (sem dependências externas)."""

import os
from pathlib import Path


def carregar_env(caminho):
    """Lê linhas CHAVE=VALOR e preenche os.environ sem sobrescrever o que já existe.

    Variáveis já definidas no ambiente (CI, produção, linha de comando) sempre vencem.
    Linhas vazias e comentários (#) são ignorados. Devolve quantas chaves foram aplicadas.
    """
    caminho = Path(caminho)
    if not caminho.is_file():
        return 0
    aplicadas = 0
    for linha in caminho.read_text(encoding="utf-8").splitlines():
        linha = linha.strip()
        if not linha or linha.startswith("#") or "=" not in linha:
            continue
        chave, valor = linha.split("=", 1)
        chave, valor = chave.strip(), valor.strip()
        if len(valor) >= 2 and valor[0] == valor[-1] and valor[0] in "\"'":
            valor = valor[1:-1]
        if chave and chave not in os.environ:
            os.environ[chave] = valor
            aplicadas += 1
    return aplicadas
