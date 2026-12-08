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
├── frontend/                app Angular 22 (login, menu, distribuição e resultados)
├── docs/                    protótipo das telas e decisões de arquitetura
├── render.yaml              blueprint do deploy da API no Render
└── .github/workflows/       pipeline de integração contínua (GitHub Actions)
```

## Como rodar o backend localmente

Pré-requisitos: Python 3.12.

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # no Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # já traz DEBUG=True para desenvolvimento
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Sem a variável `DATABASE_URL`, o projeto usa SQLite local. Em produção, `DATABASE_URL` aponta para o PostgreSQL.

## Como rodar o frontend localmente

Veja `frontend/README.md` (Node 24, `npm ci`, `npm start`, com a API local em `:8000`).

## Testes

```bash
cd backend
python manage.py test            # o .env local (DEBUG=True) basta
coverage run manage.py test && coverage report
```

Os mesmos testes rodam automaticamente no GitHub Actions a cada push e pull request.

## Variáveis de ambiente

Em desenvolvimento elas vêm do `backend/.env` (copie de `.env.example`; nunca versionado). Variáveis já definidas no ambiente têm prioridade sobre o arquivo.

| Variável | Obrigatória em produção | Uso |
|---|---|---|
| `SECRET_KEY` | sim | chave secreta do Django; sem ela, com `DEBUG=False`, a API se recusa a iniciar |
| `DEBUG` | não | `True` só em desenvolvimento; o padrão é `False` |
| `ALLOWED_HOSTS` | sim | domínios aceitos pela API, sem `https://`, separados por vírgula |
| `CSRF_TRUSTED_ORIGINS` | sim | origens com `https://` aceitas em formulários e no admin |
| `DATABASE_URL` | sim | conexão com o PostgreSQL (Neon); sem ela, usa SQLite local |
| `CORS_ALLOWED_ORIGINS` | sim | endereço do app (front), com `https://`, separado por vírgula |
| `SENTRY_DSN` | não | liga o monitoramento de erros; sem ela, nada é enviado |
| `SENTRY_ENVIRONMENT` | não | nome do ambiente no Sentry (padrão `producao`) |

Nenhum segredo deve ser versionado. O arquivo `.env` está no `.gitignore`.

## Deploy e monitoramento

A API roda como *web service* Python no **Render**, com o banco PostgreSQL no **Neon**. O arquivo `render.yaml` descreve o serviço (diretório `backend`, build `./build.sh`, start `gunicorn config.wsgi:application`).

### 1. Banco no Neon

1. Crie um projeto no [Neon](https://neon.tech) e copie a *connection string*.
2. Ela deve terminar com `?sslmode=require` (o Neon já entrega assim). Em produção a API exige SSL mesmo que a string venha sem ele.
3. Pode usar o endereço com `-pooler`; a API ajusta o driver sozinha.

### 2. Serviço no Render

1. No Render, escolha **New → Blueprint** e aponte para este repositório. O `render.yaml` cria o serviço `refeicao-solidaria-api`.
2. Preencha no painel as variáveis marcadas como obrigatórias na tabela acima. `SECRET_KEY` é gerada pelo Render e `DEBUG` já vai como `False`:

   | Variável | Exemplo |
   |---|---|
   | `DATABASE_URL` | `postgresql://usuario:senha@ep-xxxx-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require` |
   | `ALLOWED_HOSTS` | `refeicao-solidaria-api.onrender.com` |
   | `CSRF_TRUSTED_ORIGINS` | `https://refeicao-solidaria-api.onrender.com` |
   | `CORS_ALLOWED_ORIGINS` | `https://refeicao-solidaria.pages.dev` |

3. A cada deploy, o `build.sh` instala as dependências, roda `collectstatic --noinput` e aplica as migrações (`migrate`) no Neon.
4. Para criar o primeiro usuário da coordenação, abra o *Shell* do serviço no Render e rode `python manage.py createsuperuser`.

Os arquivos estáticos (admin e página do DRF) são servidos pelo WhiteNoise, sem servidor extra.

### 3. Verificação de segurança

Com as variáveis de produção, o comando abaixo não deve apontar nenhum alerta (um teste automatizado garante isso):

```bash
cd backend
python manage.py check --deploy
```

### 4. Monitor de disponibilidade

A rota **`GET /api/saude/`** é pública, não exige login e responde `{"status": "ok"}`. Use-a em:

- **Verificação de saúde do Render** (já configurada no `render.yaml`);
- **Monitor externo** (por exemplo UptimeRobot ou Better Stack), apontando para `https://<seu-servico>.onrender.com/api/saude/` a cada 5 minutos. Além de avisar quando a API cai, isso evita que o plano gratuito "durma" por inatividade, o que deixaria o primeiro acesso do dia lento para os voluntários.

### 5. Monitoramento de erros (Sentry)

1. Crie um projeto Django no [Sentry](https://sentry.io) e copie o DSN.
2. Defina `SENTRY_DSN` no Render. Sem essa variável, o Sentry fica desligado e nada é enviado.

Por se tratar de dados de famílias em situação de vulnerabilidade, a integração **não envia dados pessoais**: `send_default_pii=False`, o corpo das requisições (que no login traz e-mail e senha) nunca é anexado, as variáveis locais da pilha ficam de fora e não há telemetria de desempenho. Só chegam o erro, a pilha e o ambiente.

## Padrão de commits

O histórico segue o padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/):

- `feat:` nova funcionalidade
- `fix:` correção
- `test:` testes
- `docs:` documentação
- `ci:` pipeline
- `chore:` configuração e manutenção

Cada funcionalidade é desenvolvida em um branch próprio (`feat/...`) e entra na `main` por Pull Request revisado.
