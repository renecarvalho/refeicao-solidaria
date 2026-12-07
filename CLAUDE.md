# CLAUDE.md – Refeição Solidária

Contexto do projeto para o Claude Code. Leia este arquivo inteiro antes de escrever código. Ele resume decisões já tomadas e validadas nas etapas anteriores do trabalho; não as altere sem perguntar.

## 1. O que é o projeto

MVP acadêmico (disciplina Projeto de Software, Experiência Prática III) para a **Cozinha Solidária da ONG Reação**, em Ribeirão Preto/SP.

- A ONG distribui refeições para **cerca de 80 famílias (≈250 pessoas/semana)** nos bairros Jardim Aeroporto, Parque Ribeirão, Jardim Progresso e comunidades próximas.
- **8 a 10 voluntários** por dia de distribuição (15 cadastrados) + coordenação.
- **Problema real (entrevista):** dados espalhados entre fichas, planilha Excel e WhatsApp; famílias já receberam duas vezes enquanto outras ficaram sem; perda de perecíveis por vencimento; estoque controlado "de forma aproximada".
- **ODS 2 – Fome Zero** (meta 2.1), com apoio na meta 12.3 do ODS 12 (desperdício).
- **Diferencial do MVP:** registrar a entrega no celular, com um toque, **mesmo sem internet**, com **aviso imediato de duplicidade**, sem custo para a ONG.

### Usuários
- **Voluntário(a)** (usuário direto principal): idades variadas, inclusive 60+, pouca familiaridade digital, celular Android simples, usa em pé, com fila, às vezes ao ar livre sob sol, internet instável.
- **Coordenação:** usa com mais calma, no celular ou computador da sede; cadastra famílias, estoque, relatórios.

## 2. Stack (obrigatória)

O padrão tecnológico principal autorizado pela faculdade é **Python**. Não troque.

| Camada | Tecnologia |
|---|---|
| Back-end / regras | Python 3.12, Django 5.2 LTS, Django REST Framework 3.17 |
| Autenticação | `rest_framework.authtoken` + classe própria `TokenComValidade` (12 h) |
| Hash de senha | Argon2 (`argon2-cffi`), PBKDF2 como reserva |
| Banco | PostgreSQL (Neon em produção); SQLite só local; `dj-database-url` |
| CORS | `django-cors-headers` |
| Relatório PDF | ReportLab (incremento futuro) |
| Front-end (apoio) | Angular 22 como **PWA** (`@angular/pwa`, Service Worker) + Dexie.js (IndexedDB) para entregas offline |
| Testes | Django `TestCase` / DRF `APITestCase` + `coverage` |
| CI | GitHub Actions |
| Hospedagem prevista | API no Render, front no Cloudflare Pages, banco no Neon (planos gratuitos) |

Arquitetura: **cliente-servidor em camadas**, back-end **monolito modular** (apps Django por assunto). Regras de negócio ficam no servidor; o banco reforça com constraints. O front nunca acessa o banco.

## 3. Estrutura do repositório

```
refeicao-solidaria/
├── backend/
│   ├── config/          settings (lidos de variáveis de ambiente), urls
│   ├── usuarios/        Usuario (perfil), login/logout, TokenComValidade, permissões
│   ├── familias/        Familia + API
│   ├── entregas/        Entrega + API + distribuição do dia
│   └── estoque/         (a criar) ItemEstoque + Movimentacao
├── frontend/            (a criar) Angular PWA
├── docs/prototipo/      HTML/PNG das 3 telas (referência visual obrigatória)
└── .github/workflows/ci.yml, pull_request_template.md
```

## 4. Estado atual (já implementado e testado)

- Configurações por ambiente: `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, `DATABASE_URL`, `CORS_ALLOWED_ORIGINS`. Variável `DJANGO_TESTING=1` libera chave local e desliga o redirect HTTPS nos testes.
- `usuarios`: modelo `Usuario(AbstractUser)` com login por e-mail e `perfil` (`voluntario`/`coordenacao`); `POST /api/auth/login/` (erro genérico "E-mail ou senha inválidos.", throttle 5/min, novo token a cada login); `POST /api/auth/logout/` apaga o token; permissões `EhCoordenacao` e `LeituraOuCoordenacao`.
- `familias`: `GET/POST/PUT/PATCH /api/familias/` (sem DELETE); busca `?busca=` sem acento/maiúsculas; voluntário vê só ativas e **sem** `telefone` e `observacao_social`; recusa `<` e `>`; aviso de cadastro repetido.
- `entregas`: `POST /api/entregas/` (responsável = usuário do token; 409 com `codigo: "duplicidade"` e mensagem "Esta família já recebeu hoje às HHhMM, registrado por NOME."; trata `IntegrityError` de envio simultâneo; recusa família inativa e data futura; aceita `origem_registro=offline` e `registrado_no_aparelho_em`); `GET /api/distribuicao/` com `faltam_receber`, `ja_receberam` e `contadores`.
- `GET /api/saude/` para aquecer a API.
- 31 testes, cobertura ≈94%. CI com PostgreSQL 16 e `coverage report --fail-under=80`.

Branches: `main` (estrutura), `feat/configuracao-e-autenticacao` (PR #1), `feat/familias-e-entregas` (PR #2, empilhado sobre o #1).

## 5. Modelo de dados

- **Usuario**: email (único), first_name, password (hash Argon2), perfil, is_active. Inativar, não excluir.
- **Familia**: nome_responsavel (obrig., ≤120), telefone (opc.), endereco (obrig.), bairro (choices), num_moradores (≥1, CheckConstraint), observacao_social (só coordenação), status ativa/inativa, data_cadastro. **Não coletar** CPF, RG, renda nem nome de cada morador (minimização/LGPD).
- **Entrega**: familia (FK, PROTECT), data_entrega, hora_registro (auto), registrado_no_aparelho_em, registrado_por (FK Usuario), local (sede/ponto_bairro), origem_registro (online/offline). **UniqueConstraint(familia, data_entrega)**.
- **ItemEstoque** (a criar): nome, categoria (nao_perecivel/perecivel), unidade (kg/litro/unidade/pacote), quantidade_atual (decimal, ≥0, nunca editada diretamente), estoque_minimo, data_validade (obrig. para perecível), ativo.
- **Movimentacao** (a criar): item (FK), tipo (entrada/saida/perda), quantidade (>0), data, origem_doacao (opc.), registrado_por, observacao. Atualiza `quantidade_atual` na mesma `transaction.atomic`; saída/perda não pode exceder o saldo; só coordenação registra perda; não editar nem excluir (correção = nova movimentação).

## 6. Requisitos funcionais

| ID | Prioridade | Resumo | Estado |
|---|---|---|---|
| RF01 | Obrigatório | Login por e-mail/senha com funções por perfil | feito (API) |
| RF02 | Obrigatório | Coordenação cadastra/edita famílias | feito (API) |
| RF03 | Obrigatório | Lista do dia com busca e abas "Faltam receber"/"Já receberam" | feito (API) |
| RF04 | Obrigatório | Registrar entrega com um toque | feito (API) |
| RF05 | Obrigatório | Bloquear 2ª entrega no mesmo dia e informar quem/quando | feito (API) |
| RF06 | Obrigatório | Registrar offline (pendente) e sincronizar sozinho | API pronta; falta front |
| RF07 | Obrigatório | Entrada de doações no estoque (item, qtd, data, origem, validade) | a fazer |
| RF08 | Obrigatório | Saída de alimentos, saldo nunca negativo | a fazer |
| RF09 | Desejável | Alerta: validade ≤ 7 dias ou abaixo do mínimo | a fazer |
| RF10 | Desejável | Perda (só coordenação) | a fazer |
| RF11 | Desejável | Relatório PDF de famílias e pessoas atendidas por período e bairro (pessoas = soma de num_moradores) | a fazer |

Ordem incremental: 1º RF01–RF05 (feito) → 2º RF06 (front offline) → 3º RF07–RF08 → 4º RF09–RF11.

**Fora do escopo:** pagamento/portal de doações, integração com WhatsApp, app nativo e escala de voluntários.

## 7. Requisitos não funcionais

- **RNF01 – Autenticação:** todas as rotas exigem login (exceto login e saúde); permissão verificada no servidor; senha ≥10 caracteres com validadores nativos; Argon2; nunca texto limpo, MD5 ou SHA-1; token no cabeçalho (nunca na URL), 12 h, apagado no logout; throttle 5/min; erro genérico.
- **RNF02 – OWASP Top 10:2025:** validação no servidor (serializers); só ORM (nada de SQL concatenado); Angular sem `innerHTML`/`bypassSecurityTrust`; recusar `<`/`>` em textos; CSP e `nosniff`; permissão por operação e objeto; `DEBUG=False` e mensagens genéricas em produção; segredos só em variáveis de ambiente; dependências fixadas; `pip-audit`/`npm audit`/Dependabot.
- **RNF03 – Desempenho/portabilidade:** tela de distribuição com 80 famílias: LCP ≤ 3 s na 1ª visita e ≤ 1,5 s nas seguintes (Lighthouse mobile, 4G lento, CPU 4x, mediana de 5); confirmação de entrega ≤ 2 s; suporte a Chrome Android 10+, Safari iOS 16+, Chrome/Edge desktop; Dockerfile e README para reproduzir.
- **RNF04 – Acessibilidade (WCAG 2.2 AA):** alvos de toque ≥ 48×48 px com 8 px de espaço (botão "Registrar entrega" com 56 px de altura e largura total); contraste de texto ≥ 4,5:1 e de componentes ≥ 3:1; texto base 16 px, zoom de 200% sem rolagem horizontal a partir de 320 px; **estado nunca só por cor** (ícone + texto + cor; vibração curta no sucesso e dupla no alerta); rótulos visíveis e associados (`<label for>`); mensagens de erro dizem o problema e a correção; `aria-live`/`role="status"` e `role="alert"`; foco visível; Lighthouse Acessibilidade ≥ 90 e zero falhas críticas no axe.

## 8. Interface (seguir o protótipo em docs/prototipo/)

Paleta:
- Verde-sálvia `#4A7C59`: botões principais, com texto branco (4,9:1)
- Laranja `#E87A3E`: **só ícones, bordas e destaques**, nunca fundo de texto pequeno (branco sobre ele dá 2,9:1)
- Creme `#F7F3EB`: fundo
- Azul-marinho `#243B53`: cabeçalho e todo o texto
- Foco: `#1A5FB4`

Telas obrigatórias (mobile first, 360 px):
1. **Entrada e menu**: login (E-mail, Senha com mostrar/ocultar, "Entrar"); menu com status Online/Offline (ícone + palavra), saudação, botão destaque "Distribuição do dia" com contador, botão "Estoque", "Sair". Voluntário não vê "Famílias" nem "Relatórios".
2. **Distribuição do dia**: voltar, título, selo de conexão, instrução "Busque o nome e toque em Registrar entrega", campo "Buscar família pelo nome" com rótulo, contador Faltam/Já receberam, abas, cartões (nome, bairro, moradores, botão "Registrar entrega").
3. **Resultados**: Sucesso (etiqueta "Sucesso", visto, "Entrega registrada", "Próxima família"); Duplicidade (etiqueta "Atenção", triângulo, "Esta família já recebeu hoje", quem e quando, "Nenhuma nova entrega foi registrada", "Voltar à lista" e "Chamar coordenação"); Offline (etiqueta "Pendente", nuvem com relógio, borda tracejada, "Salvo no aparelho", lista de pendentes).

Rótulos que devem ser idênticos em todo o app: "Distribuição do dia", "Registrar entrega", "Faltam receber", "Já receberam".

Offline: lista do dia em cache; entrega sem rede vai para o IndexedDB como pendente e é reenviada ao voltar a conexão; resposta 409 na sincronização vira aviso ao voluntário.

## 9. Regras de trabalho (avaliadas na disciplina)

- **Commits semânticos** (Conventional Commits, em português): `feat:`, `fix:`, `test:`, `docs:`, `ci:`, `chore:`, `refactor:`. Corpo do commit explica o porquê e termina com `Refs: RFxx, RNFxx`.
- **Uma funcionalidade por branch** (`feat/...`, `fix/...`) e entrada na `main` **só por Pull Request**, usando o template com checklist de auto-revisão. Nunca commitar direto na `main`.
- **Todo comportamento novo vem com testes**: unitários (regras e funções) e de integração (API ponta a ponta). Manter cobertura ≥ 80% (CI falha abaixo disso).
- Front-end: adicionar ao CI um job para `npm ci`, `ng build`, testes do Angular e auditoria de acessibilidade quando possível.
- **Nunca** versionar `.env`, senhas, chaves ou dados pessoais reais. Usar apenas dados fictícios (ex.: Maria da Silva, José Pereira, Antônia Lima, Carla Mendes, voluntária Ana, voluntário Carlos, e-mails `@exemplo.org`).
- Rodar os testes antes de cada commit: `cd backend && DJANGO_TESTING=1 coverage run manage.py test && coverage report`.
- Validação com a comunidade: haverá **duas rodadas** de teste com voluntários reais. Ajustes vindos do feedback devem entrar em branches `fix/` ou `feat/` próprios, com PR que cite o feedback que motivou a mudança.

## 10. Próximos passos sugeridos

1. Fazer push do repositório e abrir/mergear os PRs #1 e #2.
2. `feat/estoque`: app `estoque` (RF07, RF08) com testes.
3. `feat/frontend-pwa`: Angular PWA com as 3 telas, login, distribuição e resultados, consumindo a API; job de CI do front.
4. `feat/modo-offline`: Service Worker + Dexie, fila de pendentes e sincronização (RF06).
5. `feat/alertas-estoque`, `feat/perdas`, `feat/relatorio-pdf` (RF09–RF11), se houver tempo.
6. Deploy (Render + Neon + Cloudflare Pages) e medições de RNF03/RNF04 (Lighthouse, axe) para as evidências.
