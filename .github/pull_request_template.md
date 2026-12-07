## O que muda e por quê

<!-- Resumo curto. Se vier de feedback de voluntários, cite qual. -->

## Requisitos

Refs: RFxx, RNFxx

## Checklist de auto-revisão

- [ ] Testes novos (unitários e de integração) para o comportamento novo
- [ ] `DJANGO_TESTING=1 coverage run manage.py test && coverage report` passa, com cobertura ≥ 80%
- [ ] `makemigrations --check` sem pendências
- [ ] Validação no servidor e permissão por perfil conferidas
- [ ] Nenhum segredo, `.env` ou dado pessoal real versionado
- [ ] Commits semânticos, com `Refs:` no final
