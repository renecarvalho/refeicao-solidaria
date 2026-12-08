from collections import defaultdict

from django.db import migrations


def normalizar_emails(apps, schema_editor):
    """Põe os e-mails já cadastrados em forma canônica (sem espaços, minúsculas).

    Se dois cadastros colidirem depois de normalizar (ex.: Ana@x.org e ana@x.org),
    a migração para antes de alterar qualquer linha, para a coordenação decidir
    qual conta manter (inativando a outra) em vez de perder dados no escuro.
    """
    Usuario = apps.get_model("usuarios", "Usuario")
    grupos = defaultdict(list)
    for pk, email in Usuario.objects.values_list("pk", "email"):
        grupos[(email or "").strip().lower()].append(email)

    conflitos = {novo: antigos for novo, antigos in grupos.items() if len(antigos) > 1}
    if conflitos:
        detalhe = "; ".join(f"{novo!r} <- {antigos!r}" for novo, antigos in sorted(conflitos.items()))
        raise RuntimeError(
            "Não foi possível normalizar os e-mails: há cadastros que ficariam iguais "
            f"depois de remover espaços e maiúsculas ({detalhe}). "
            "Corrija ou remova os duplicados e rode a migração de novo."
        )

    for usuario in Usuario.objects.all():
        novo = (usuario.email or "").strip().lower()
        if novo != usuario.email:
            Usuario.objects.filter(pk=usuario.pk).update(email=novo)


class Migration(migrations.Migration):
    dependencies = [
        ("usuarios", "0001_initial"),
    ]

    operations = [
        # Sem reversão possível: o e-mail original (com espaço ou maiúscula) não é guardado.
        migrations.RunPython(normalizar_emails, migrations.RunPython.noop),
    ]
