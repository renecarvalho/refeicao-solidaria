# Refeição Solidária

MVP para a Cozinha Solidária da ONG Reação (Ribeirão Preto/SP). O sistema centraliza o cadastro das famílias atendidas e o registro das entregas de refeições, impedindo que uma família receba duas vezes no mesmo dia e permitindo registrar entregas mesmo sem internet.

Projeto acadêmico da disciplina de Projeto de Software, ligado ao **ODS 2 – Fome Zero e Agricultura Sustentável** (meta 2.1).

## Estrutura do repositório

```
refeicao-solidaria/
├── backend/                 API em Python 3.12 + Django 5.2 LTS + Django REST Framework
│   ├── config/              configurações do projeto (lidas de variáveis de ambiente)
│   ├── usuarios/            usuário personalizado (perfis voluntário e coordenação)
│   ├── familias/            cadastro de famílias atendidas
│   └── entregas/            registro de entregas com bloqueio de duplicidade
├── frontend/                PWA em Angular (telas de entrada, distribuição e resultados)
├── docs/                    protótipo das telas e decisões de arquitetura
└── .github/workflows/       pipeline de integração contínua (GitHub Actions)
```

## Como rodar o backend localmente

Pré-requisitos: Python 3.12.

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # no Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # ajuste os valores se necessário
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Sem a variável `DATABASE_URL`, o projeto usa SQLite local. Em produção, `DATABASE_URL` aponta para o PostgreSQL.

## Testes

```bash
cd backend
coverage run manage.py test
coverage report
```

Os mesmos testes rodam automaticamente no GitHub Actions a cada push e pull request.

## Variáveis de ambiente

| Variável | Uso |
|---|---|
| `SECRET_KEY` | chave secreta do Django (obrigatória em produção) |
| `DEBUG` | `True` só em desenvolvimento |
| `ALLOWED_HOSTS` | domínios aceitos pela API, separados por vírgula |
| `DATABASE_URL` | conexão com o PostgreSQL |
| `CORS_ALLOWED_ORIGINS` | endereço do app (frontend), separado por vírgula |

Nenhum segredo deve ser versionado. O arquivo `.env` está no `.gitignore`.

## Padrão de commits

O histórico segue o padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/):

- `feat:` nova funcionalidade
- `fix:` correção
- `test:` testes
- `docs:` documentação
- `ci:` pipeline
- `chore:` configuração e manutenção

Cada funcionalidade é desenvolvida em um branch próprio (`feat/...`) e entra na `main` por Pull Request revisado.
