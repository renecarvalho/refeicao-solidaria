# Frontend – Refeição Solidária

App em **Angular 22** (componentes standalone, signals, Vitest) para voluntários e coordenação da Cozinha Solidária da ONG Reação. Mobile first (360 px), seguindo o protótipo em `docs/prototipo/`.

## Telas e rotas

| Rota | Tela | Protótipo |
|---|---|---|
| `/login` | Entrada: e-mail e senha (mostrar/ocultar) | Tela 1A |
| `/home` | Menu: status Online/Offline, saudação, "Distribuição do dia" com contador, Estoque, Sair | Tela 1B |
| `/distribuicao` | Distribuição do dia: busca, contadores, abas "Faltam receber" / "Já receberam", "Registrar entrega" | Tela 2 |
| `/entregas/resultado` | Resultado do registro: Sucesso, Atenção (duplicidade) ou Pendente (sem internet) | Tela 3A, 3B, 3C |

Todas exigem login, exceto `/login`. O voluntário não vê "Famílias" nem "Relatórios" no menu.

## Como rodar

Requer **Node 24** (`.nvmrc`). O Angular 22 não aceita versões ímpares do Node, como a 25.

```bash
cd frontend
nvm use                 # ou outra forma de usar o Node 24
npm ci
npm start               # http://localhost:4200
```

O `npm start` encaminha `/api` para o Django em `http://127.0.0.1:8000` (`proxy.conf.json`). Em outro terminal:

```bash
cd backend && python manage.py runserver
```

Para usar a API publicada, ajuste `src/environments/environment.development.ts`.

## Testes

```bash
npx ng test --watch=false     # Vitest: telas, serviços, acessibilidade (axe) e contraste
npx ng build                  # build de produção (orçamento: 500 kB iniciais)
```

- **Unitários e de integração:** serviços (sessão, fila de pendentes, interceptor) e as quatro telas com `HttpTestingController`.
- **Acessibilidade (RNF04):** `acessibilidade.spec.ts` roda o axe em todas as telas e estados; `contraste.spec.ts` calcula a razão WCAG das cores usadas.
- O CI (`.github/workflows/ci.yml`, job `frontend`) roda `npm ci`, testes, build e `npm audit`.

## Decisões

- **Token** em `localStorage` com validade de 12 h (o servidor é quem manda), enviado só no cabeçalho `Authorization`, nunca na URL.
- **Sem `innerHTML`** nem `bypassSecurityTrust`: ícones são SVG fixos em templates, e nomes de famílias entram só por interpolação.
- **Estado nunca só por cor:** ícone + texto + borda (contínua ou tracejada) em Sucesso, Atenção e Pendente; vibração curta no sucesso e dupla no alerta.
- **Sem internet (parcial):** a entrega é gravada no aparelho (`localStorage`), aparece como "Pendente" e é reenviada sozinha ao voltar a conexão (evento `online` e nova tentativa a cada 30 s). Um 409 no reenvio vira aviso ao voluntário. O Service Worker, o cache da lista do dia e o IndexedDB (Dexie) ficam para a branch `feat/modo-offline` (RF06).
- **Servidor dormindo:** a hospedagem gratuita responde 502/503/504 enquanto acorda. O app trata isso como "sem conexão" e acorda a API ao abrir (`/api/saude/`).

## Pendências conhecidas

- Telefone da coordenação: `telefoneCoordenacao` em `src/environments/` está vazio. Sem ele, "Chamar coordenação" orienta a procurar a pessoa no local; preenchido, vira um link `tel:`.
- Estoque, Famílias e Relatórios aparecem desativados ("chegam em breve").
- O laranja `#E87A3E` do ícone do relógio dá 2,9:1 sobre branco (abaixo de 3:1). É decorativo e acompanha texto; registrado como exceção em `contraste.spec.ts`.
