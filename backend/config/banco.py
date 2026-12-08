"""Configuração do banco a partir de DATABASE_URL (SQLite local ou PostgreSQL/Neon)."""

import dj_database_url


def configurar_banco(url_padrao, url=None, producao=False):
    """Devolve o dict de DATABASES['default'].

    - Sem URL, usa o padrão (SQLite local).
    - Neon: a string traz sslmode=require (e às vezes channel_binding=require);
      ambos vão para as opções do driver.
    - Em produção, PostgreSQL sem sslmode recebe sslmode=require: nunca trafegar
      senha e dados sem criptografia.
    - Endereço com "-pooler" é o pooler do Neon (modo transação), que não aceita
      cursores no servidor.
    - conn_health_checks descarta conexões que o Neon derrubou ao "dormir".
    """
    config = dj_database_url.parse(
        url or url_padrao, conn_max_age=600, conn_health_checks=True
    )
    if "postgresql" in config["ENGINE"]:
        if producao:
            config.setdefault("OPTIONS", {}).setdefault("sslmode", "require")
        if "-pooler" in (config.get("HOST") or ""):
            config["DISABLE_SERVER_SIDE_CURSORS"] = True
    return config
