"""Monitoramento de erros com Sentry, ligado só quando existe SENTRY_DSN."""


def iniciar_sentry(dsn, ambiente="producao", release=None):
    """Liga o Sentry se houver DSN. Devolve True se ligou, False se ficou desligado.

    O sistema guarda dados de famílias em situação de vulnerabilidade, então nada
    pessoal sai daqui (LGPD):
    - send_default_pii=False: sem IP, cookies, cabeçalhos de autenticação nem usuário;
    - max_request_body_size="never": o corpo das requisições (e-mail e senha do
      login, dados de famílias) nunca é anexado ao erro;
    - include_local_variables=False: variáveis locais da pilha, que poderiam
      conter nome ou endereço, não são enviadas;
    - traces_sample_rate=0: só erros, sem telemetria de desempenho.
    """
    if not dsn:
        return False

    import sentry_sdk
    from sentry_sdk.integrations.django import DjangoIntegration

    sentry_sdk.init(
        dsn=dsn,
        integrations=[DjangoIntegration()],
        environment=ambiente,
        release=release,
        send_default_pii=False,
        max_request_body_size="never",
        include_local_variables=False,
        traces_sample_rate=0.0,
    )
    return True
