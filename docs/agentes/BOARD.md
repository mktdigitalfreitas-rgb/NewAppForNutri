# Quadro de trabalho

Mantido pelo **orquestrador**. Cada agente lê este arquivo antes de começar e
só escreve na sua própria seção de pedidos.

---

## 0. Ajuste do plano à realidade do projeto

O prompt de orquestração pressupõe uma pasta vazia e um `api/` inicial. **Não é
o caso.** Este projeto já está construído e **no ar**:

| peça | estado | onde |
| --- | --- | --- |
| API + banco | publicada e respondendo | função Supabase `nutriapp` |
| App Android | APK 1.0.0 assinado, instalável | `NutriApp.apk` |
| App web | público e verificado no navegador | `splendorous-queijadas-a98b36.netlify.app` |
| API: código | 34 arquivos, 117 testes passando | `api/src`, `api/test` |
| App: código | 41 arquivos, 31 telas | `app/app`, `app/src` |

O `api/` que veio no zip dos agentes tem 4 arquivos e 361 linhas num único
`app.ts`. O `api/` daqui tem 34 arquivos e 6.636 linhas, com rotas separadas,
migrações versionadas e camada de dados isolada. **O zip é o ponto de partida
antigo; foi descartado**, e dele aproveitamos só `.claude/agents/`,
`docs/PRD.md` e `docs/PROMPT_ORQUESTRADOR.md`.

Por isso as rodadas **não recomeçam do zero**. Elas passam a cobrir a
diferença entre o que existe e o que o PRD + o prompt de orquestração pedem.
Reexecutar a Rodada 0 ao pé da letra destruiria código testado e publicado.

## 1. Mapa de propriedade (traduzido para os caminhos reais)

Os agentes foram escritos para uma estrutura plana (`src/app`, `src/ui`). Aqui
o projeto é dividido em `api/` e `app/`. **Vale esta tabela, não a dos
arquivos dos agentes.**

| agente | caminho no arquivo do agente | caminho real neste projeto |
| --- | --- | --- |
| designer-ux | `src/theme/**` | `app/src/tema.ts` → `app/src/tema/**` |
| designer-ux | `src/ui/**` | `app/src/ui/**` (novo) e `app/src/componentes/**` |
| designer-ux | `assets/**` | `app/assets/**` |
| designer-ux | `docs/DESIGN.md` | igual |
| engenheiro-funcional | `api/**` | igual (exceto `api/src/security/**`) |
| engenheiro-funcional | `src/app/**` | `app/app/**` |
| engenheiro-funcional | `src/features/**` | `app/src/funcionalidades/**` (novo) |
| engenheiro-funcional | `src/lib/**` | `app/src/api/**`, `app/src/estado/**`, `app/src/formato.ts` |
| engenheiro-funcional | configs | `package.json` (raiz e os dois), `app/app.json`, `app/eas.json`, `.github/**` |
| guardiao-seguranca | `api/src/security/**` | igual (novo) |
| guardiao-seguranca | `api/test/security/**` | igual (novo) |
| guardiao-seguranca | `docs/SEGURANCA.md` | igual |
| fiscal-qualidade | `docs/agentes/RELATORIO_FISCAL.md` | igual |
| fiscal-qualidade | `scripts/verify.*` | `scripts/check.mjs` é do funcional; o fiscal usa e não edita |
| pesquisador-referencias | `docs/agentes/**` | igual |

**Nomes em português no código**: o projeto já usa `componentes`, `tema`,
`estado`, `entrada`. Contraria a regra "nomes em inglês" do PRD, mas renomear
41 arquivos agora não entrega valor nenhum ao nutricionista e arrisca quebrar o
que está publicado. Fica como está; registrado em `docs/DECISOES.md`.

## 2. Diferença entre o que existe e o que falta

Levantada pelo orquestrador na Rodada 0; o fiscal confirma ou desmente.

### Provavelmente pronto (a confirmar pelo fiscal, item a item, contra o PRD §8)
- Autenticação, papéis, sessão, troca de senha, consentimento LGPD
- Pacientes, dieta, rotina, diário, peso, mensagens, comentários, feed
- Análise de foto em duas etapas, armazenamento de fotos
- Aderência, interruptores por paciente, calculadora de gasto energético
- Código do Profissional [S], relatório, autorização cruzada testada

### Falta, com certeza
| # | o que | dono | prioridade |
| --- | --- | --- | --- |
| F1 | `npm run check` na raiz | funcional | feito; ampliado na Rodada 1 com `api:build` e `api:semente`, mais o CI em `.github/workflows/check.yml` |
| F2 | i18n: a interface tem texto fixo no código | funcional | infraestrutura feita na Rodada 1; faltam 25 telas (ver abaixo) |
| F3 | Notificações push remotas | funcional | [M] (promovido pelo prompt) |
| F4 | Motor de automações no servidor | funcional | [M] (prompt §5) |
| F5 | Direção visual nova: futurista, vidro, aurora | designer | [M] (prompt §6) |
| F6 | Galeria de componentes `/dev/gallery` | designer | [M] |
| F7 | `docs/SEGURANCA.md` + modelo de ameaças + `api/src/security/**` | guardião | [M] |
| F8 | `docs/DESIGN.md` | designer | [M] |
| F9 | Backlog e specs de referências | pesquisador | [M] |
| F10 | `RELATORIO_FISCAL.md` | fiscal | [M] |
| F11 | Base TACO completa (hoje 73; a planilha oficial tem ~696 linhas). **Licença verificada na fonte: pode, citando a fonte** — ver DECISOES §24, com os links oficiais | funcional | [M] |
| F12 | `docs/API.md`, `docs/ROTEIRO_DE_TESTE.md`, Dockerfile, `eas.json` | funcional | [M] (`.env.example` conferido e completado na Rodada 1, nos dois pacotes) |
| F13 | Marca num único arquivo (white-label) | designer | [M] |
| F14 | Modo escuro | designer | [M] |
| F15 | Relatório PDF agendado | funcional | [S] |
| F16 | Assistente de IA do paciente | funcional | [S] |

### O que falta do i18n (F2), depois da Rodada 1

Pronto: `app/src/i18n/index.ts` (com `t`, `tn` para plural, interpolação e o
tipo `Chave` derivado do catálogo, de modo que chave inventada não compila),
`app/src/i18n/pt-BR.ts`, e seis telas migradas — as quatro de entrada
(`entrar`, `entrar-com-codigo`, `cadastrar-nutricionista`, `trocar-senha`) e as
duas iniciais (`(paciente)/index`, `(nutricionista)/index`).

Falta migrar, em ordem de quanto o usuário lê cada uma:

| # | telas | observação |
| --- | --- | --- |
| 1 | `(paciente)`: registrar, analisar-foto, diario, plano, progresso, medidas, conversa, perfil | a de foto tem os textos do modo simulado |
| 2 | `paciente/[id]`: index, plano, diario, progresso, conversa, energia, relatorio | é o lado do profissional |
| 3 | `(nutricionista)`: novo-paciente, feed, ferramentas, perfil | |
| 4 | os `_layout.tsx` | nomes das abas |
| 5 | `src/formato.ts` | nomes de mês e de dia da semana ainda em constante no código; é o último pedaço de texto de interface fora do catálogo |
| 6 | `src/componentes/*` e `src/api/cliente.ts` | textos de erro e de estado vazio; os componentes são do designer, então a migração deles passa por ele |

Não entra agora: `api/` responde em português em algumas mensagens de erro. O
app mostra o que a API manda, então um dia essas mensagens precisam virar código
mais texto, não texto pronto. Fica para quando houver segundo idioma; registrar
aqui para não se perder.

### Resolvido pelo orquestrador depois do portão 1
- **Licença da TACO**: verificada no PDF oficial, página 4. Reprodução total
  ou parcial permitida desde que citada a fonte. Sem menção a uso comercial,
  Creative Commons ou autorização prévia. 4ª edição de 2011 é a vigente.
  Planilha oficial localizada para a importação. Detalhes em DECISOES §24.

### Bloqueado por algo que só o dono do projeto pode dar
- `ANTHROPIC_API_KEY`: a análise de foto roda em modo simulado. `npm run eval`
  fica sem fotos de referência com peso conhecido.
- Conta Expo: sem ela não há envio de push por serviço real nem build EAS.
- Acesso de escrita ao GitHub: 4 commits presos nesta sessão.

## 3. Rodadas

| rodada | conteúdo | estado |
| --- | --- | --- |
| 0 | Inventário, `npm run check`, BOARD, agentes instalados | em andamento |
| 1 | Pesquisa, design system, segurança, i18n + fundações | a fazer |
| 2 | Lacunas dos [M] + specs do MVP | a fazer |
| 3 | Automação, push, passada de design, ataque local | a fazer |
| 4 | Endurecimento, documentação, entrega | a fazer |

## 4. Tarefas

| # | tarefa | dono | rodada | estado | depende de |
| --- | --- | --- | --- | --- | --- |
| T0.1 | Instalar agentes e PRD completo | orquestrador | 0 | feito | — |
| T0.2 | `npm run check` na raiz | orquestrador | 0 | feito | — |
| T0.3 | Inventário e BOARD | orquestrador | 0 | feito | — |
| T0.4 | Linha de base do check | orquestrador | 0 | feito | T0.2 |
| T0.5 | Achado: 3 testes com data de validade | orquestrador | 0 | diagnosticado, passado ao funcional | T0.4 |
| T1.1 | Backlog + 10 specs do MVP | pesquisador | 1 | em andamento | — |
| T1.2 | DESIGN.md, tokens, componentes, marca | designer | 1 | em andamento | — |
| T1.3 | STRIDE, matriz de autorização, testes de segurança | guardião | 1 | em andamento | — |
| T1.4 | Consertar os 3 testes, i18n, check, CI | funcional | 1 | em andamento | — |

## 4.1 Linha de base do `npm run check` (Rodada 0, 28/12/2026)

```
 FALHA  api:testes         5s     ← 3 de 117 falhando
  ok    api:tipos          1s
  ok    app:tipos          2s
  ok    app:lint           2s
 aviso  app:expo-doctor    3s     ← 2 checagens precisam de rede para exp.host, bloqueado nesta sessão
  ok    api:auditoria      0s
 aviso  app:auditoria      0s     ← 5 vulnerabilidades: domutils (alta) e node-forge
```

**Achado da Rodada 0 — testes com data de validade.** Três testes
(`chaves.test.ts`, `fluxo.test.ts`) falham hoje e passavam no dia 22. Não é
regressão do produto: eles criam refeições em `2026-12-09` e depois leem
`GET /patients/:id/diary` **sem parâmetros**; essa rota usa `days: 14` a
contar de hoje, e hoje é 2026-12-28. A refeição saiu da janela. São 38
ocorrências da data fixa. A correção pedida ao funcional é na causa: datas
relativas a hoje, para a suíte nunca mais expirar sozinha.

Isto é exatamente o tipo de defeito que um relatório de agente esconderia e
que só aparece rodando. Serve de aviso para o fiscal: desconfie de suíte
verde que ninguém roda há uma semana.

## 4.2 Decisão do dono sobre a spec 10 (triagem)

Construir a estrutura com o arquivo de perguntas **vazio**. Com o arquivo
vazio a função fica desligada de ponta a ponta: a tela não entra no primeiro
acesso, o bloco não aparece na ficha, nenhuma rota responde. Teste exigido:
com zero perguntas, o primeiro acesso vai da troca de senha direto para Hoje.
As perguntas são escritas pelo nutricionista, nunca pela engenharia.
Registrado em `api/docs/DECISOES.md` §23.

## 4.3 Plano de publicação (decisão do dono, 28/12)

Nada do que foi feito nesta sessão está no ar. O APK é de 23/12, o site e a
função do Supabase seguem na versão anterior, e os commits não saem do
container porque o push ao GitHub responde 403.

Isso inclui a correção da força bruta no login: **a API publicada ainda tem a
falha**. Risco hoje baixo — a produção tem uma conta, a do dono, e nenhum
paciente —, mas é a conta dele.

O dono optou por **esperar a Rodada 2 terminar** e publicar tudo de uma vez,
em vez de soltar só a correção agora. Depois do portão 2, a publicação tem
três partes independentes, e duas dependem dele:

1. Republicar a função no Supabase — o orquestrador faz, passando antes pelo
   Vulnify, conforme §7.
2. Gerar o APK novo — o orquestrador gera, o dono instala por cima.
3. Gerar o pacote web — o orquestrador gera, o dono arrasta no Netlify.

O GitHub continua bloqueado até o dono autorizar em `claude.ai/connect-github`.

## 4.4 Regra de commit enquanto houver agente em paralelo

**`git add -A` está proibido enquanto outro agente estiver trabalhando.**
Use `git add` por caminho.

O guardião mostrou três commits (`87abafa`, `7ad8b6c`, `878db3c`) em que o
trabalho dele em andamento foi varrido para dentro de commits com mensagem de
outro agente. Nada se perdeu, mas o histórico passou a mentir sobre quem
escreveu o quê — e num projeto onde a mensagem de commit é a explicação da
decisão, isso custa caro depois.

O orquestrador cometeu o mesmo erro antes, em `cbaa9b3`, varrendo um arquivo
de rascunho do guardião. A regra vale para todos, orquestrador incluído.

## 5. Pedidos entre agentes

Formato: `de → para | o quê | por quê | prioridade`

- funcional → guardião | deixar `api/test/security/` compilando antes de
  entregar a rodada | `npm run check` roda `tsc --noEmit` sobre `test/**`, então
  os arquivos de lá entram na mesma régua. Na última corrida sobraram dois erros
  em `matriz-autorizacao.test.ts`: `refeicaoDoPlanoDeA` declarada e não lida
  (linha 51) e objeto possivelmente `undefined` (linha 90). Os 233 testes
  PASSAM — o vitest não checa tipo, o `tsc` checa —, então é a única linha
  vermelha do quadro e some com duas linhas de ajuste. Não toquei por serem seus
  arquivos. | alta (bloqueia o portão do fiscal)
- funcional → designer | nada por enquanto | as seis telas migradas para i18n
  não precisaram de componente novo: `Txt`, `Campo`, `Botao`, `Aviso`, `Vazio` e
  `Etiqueta` deram conta, e só os textos saíram de dentro delas. | —
- designer → funcional | criar a galeria `/dev/gallery` em `app/app/dev/` | É a
  única entrega da Rodada 1 que eu não posso fazer: fica em `app/app/**`, que é
  seu. A especificação completa está em `docs/DESIGN.md`, seção "Especificação
  da galeria" — rota, portão por `__DEV__`, conteúdo na ordem, critério de
  pronto. Não precisa de API, de sessão nem de login: todos os dados são
  literais no arquivo. Sem ela não dá para medir fps (orçamento de desempenho),
  nem comparar claro e escuro, nem ver os componentes novos rodando: eles ainda
  não são alcançáveis por nenhuma rota. | alta
- designer → funcional | três alvos de toque abaixo do mínimo | PRD §4 e WCAG
  2.5.8 pedem ≥ 44 px; estes têm 40: `app/(paciente)/registrar.tsx:200` e
  `app/(paciente)/analisar-foto.tsx:339` (seletor de refeição do plano,
  `minHeight: 40`) e `app/paciente/[id]/diario.tsx:284` (botões de emoji,
  40×40). São seus arquivos, não toquei. O `<Chip/>` novo em `app/src/ui/`
  já nasce com 44 e substitui os dois primeiros quando você quiser. | média
- designer → funcional | manter `app.json` em sincronia com `app/src/tema/marca.ts`
  | O white-label exigido pelo PRD §5 e pelo prompt §6 está num arquivo só:
  `marca.ts` (nome, cor, logo). Sobram dois lugares fora do meu alcance com os
  mesmos valores, porque um JSON de configuração nativa não importa TypeScript:
  `app.json` (`expo.name`, `web.themeColor`, `android.adaptiveIcon.backgroundColor`)
  e os PNGs de `assets/`. Hoje coincidem (`NutriApp`, `#1F7A4D`). Quando o
  nutricionista trocar a marca, os dois precisam mudar junto. | baixa
- designer → funcional | `espaco.hair` existe agora, e `fonte.numeroGrande` também
  | A auditoria achou `gap: 2` escrito à mão **49 vezes** em 14 telas, e um
  `fontSize: 40` solto. Criei os tokens; trocar os literais é mecânico, não
  muda um pixel e pode esperar. Lista em `docs/DESIGN.md`, "Known Deviations". | baixa
- designer → funcional | `app/src/tema.ts` virou a pasta `app/src/tema/` | Nenhum
  import muda: `@/tema` resolve para `tema/index.ts`, que reexporta tudo com os
  mesmos nomes. Rodei `npx tsc --noEmit`, `npx eslint .` e
  `npx expo export --platform web` depois da troca: os três passam. Aviso porque
  o arquivo que você via na raiz de `src/` não está mais lá. | informativo
### Pedidos do designer — Rodada 2

- designer → funcional | **`app.json`: valores exatos para sincronizar com
  `marca.ts`** | O fiscal apontou a divergência, e `app.json` é seu. Os valores,
  todos vindos de `app/src/tema/marca.ts` e de `app/src/tema/cores.ts`:
  `expo.name` = `NutriApp` (= `marca.nome`); `expo.web.themeColor` = `#1F7A4D`
  (= `marca.corPrincipal`); `expo.web.description` = `Acompanhamento
  nutricional entre nutricionista e paciente.` (= `marca.descricao`);
  `expo.android.adaptiveIcon.backgroundColor` = `#1F7A4D`;
  `expo.backgroundColor` = **`#F4F7F5`** (hoje está `#FFFFFF`; o certo é
  `cores.claro.fundo`, senão o app pisca branco antes da primeira pintura). E
  **falta a configuração de splash**, que hoje não existe: o
  `assets/splash-icon.png` está lá e não é usado. Sugestão, com os dois temas
  que acabei de gerar:
  `"splash": { "image": "./assets/splash-icon.png", "resizeMode": "contain",
  "backgroundColor": "#F4F7F5", "dark": { "image":
  "./assets/splash-icon-escuro.png", "backgroundColor": "#0C1210" } }`.
  Se o SDK 58 exigir o plugin `expo-splash-screen` para isso, ele é seu
  chamado — me avise e eu adapto os PNGs ao formato que você escolher. | média
- designer → funcional | **incluir na galeria os quatro componentes da Rodada
  2** | `MealCard`, `PhotoReview`, `Celebracao` e `DemoDeMovimento`, todos
  exportados por `@/ui`, todos com props literais (nenhum chama API). Sem isso
  eles repetem a R3: compilam e não são alcançáveis. `<DemoDeMovimento/>` não
  precisa de prop nenhuma e já mostra movimento normal e reduzido lado a lado —
  é a prova que o prompt do dono pede. Sugestão de dados de exemplo e de
  estados a mostrar: `docs/DESIGN.md`, seção "Entregues na Rodada 2". | **alta**
- designer → funcional | **trocar o seletor de tema da galeria pelos
  provedores** | `ProvedorDeTema` e `ProvedorDeMovimento` existem agora
  (`app/src/tema/provedor.tsx`, exportados por `@/tema` e por `@/ui`). Para
  claro e escuro **lado a lado**, aninhe
  `<ProvedorDeTema preferencia="claro">` e `"escuro"` na mesma tela. Nenhuma
  das 31 telas muda: sem provedor, `useCores()` continua caindo no sistema. | alta
- designer → funcional | **ligar o modo escuro manual na raiz do app** |
  `<ProvedorDeAparencia>` em `app/app/_layout.tsx` (é seu arquivo, não toquei).
  Ele aceita `tema` / `movimento` e avisa por `aoMudarTema` / `aoMudarMovimento`
  — **a persistência é sua**, porque guardar em disco é I/O e `tema/` não faz
  I/O. Em `_layout.tsx:78` você já lê `useColorScheme()` para o tema de
  navegação; o equivalente com a escolha manual é `useNomeDoTema()`, também
  exportado por `@/tema`. Falta só a tela de ajuste em Perfil, com três opções:
  Sistema / Claro / Escuro. | média
- designer → funcional | **tirar `app/dev/**` do bundle de produção** | Medi:
  a galeria custa **+3,93 kB gz** no `dist/` publicado. `__DEV__` impede que
  ela renderize, não que ela seja baixada. Uma exclusão em `metro.config.js`
  resolve e devolve o orçamento ao teto (números em `docs/DESIGN.md`,
  "Orçamento de desempenho"). | baixa
- designer → funcional | **os bitmaps da marca são gerados, não desenhados à
  mão** | `python3 app/assets/marca/gerar_icones.py` lê `marca.ts` e redesenha
  ícone, favicon, os dois ícones adaptativos do Android, os dois splashes e o
  gráfico da loja. Quando o nutricionista trocar a marca: edite `marca.ts`,
  rode o script, ajuste os literais do `app.json` acima. Pillow é ferramenta de
  autor, não entra no app, e por isso não virou pedido de dependência. | informativo

- designer → fiscal | `docs/DESIGN.md` tem frontmatter YAML feita para auditoria
  | Tokens, componentes (com o caminho do `source` de cada) e as regras nomeadas
  ("The No-Blame Red Rule", "The Aurora Never Under Text Rule" etc.) estão em
  forma que dá para conferir contra o código linha a linha. A seção "Known
  Deviations" no fim já é a fila inicial: é o que a implementação atual não
  cumpre, com arquivo e linha. | média


### Resposta do guardião ao pedido acima

**Feito.** Os dois erros de tipo em `matriz-autorizacao.test.ts` saíram:
`refeicaoDoPlanoDeA` era resto de uma versão anterior (o id do plano agora é
relido dentro do teste, porque a própria tabela de rotas troca o plano do
paciente A ao exercer `PUT /patients/:id/plan`), e o acesso possivelmente
`undefined` virou leitura direta do retorno. `npx tsc --noEmit` passa limpo, e
`npx vitest run` fecha em **244 testes: 237 passando, 7 `it.fails`, 0 falha**.

Sobre os 7 `it.fails`: são a prova executável de achado ainda aberto (A2, B2,
M4, B1). A asserção já está escrita na forma **correta**; hoje falha, e o
`it.fails` registra isso sem deixar a suíte vermelha para vocês. Quando a
correção entrar, o `it.fails` passa a **falhar** — é o alarme de que chegou a
hora de trocá-lo por `it`.

### Correção aplicada pelo guardião fora da sua área (Rodada 1)

Regra da rodada: reportar, não corrigir. Abri **uma** exceção, prevista no meu
arquivo de agente (vulnerabilidade alta explorável remotamente).

| arquivo | linha | o que mudou | motivo |
| --- | --- | --- | --- |
| `api/src/app.ts` | 66-69 → 66-70 | `keyGenerator` embutido virou `keyGenerator: chaveDeLimite` | ver abaixo |
| `api/src/app.ts` | 16 | `import { chaveDeLimite } from './security/limites.js'` | idem |

A lógica nova mora em `api/src/security/limites.ts`, que é área minha; em
`app.ts` a mudança é de **uma linha de configuração mais o import**, de
propósito, para não disputar o arquivo com ninguém.

**Motivo (achado A1, ALTA, confirmado).** A chave do limite de taxa saía dos
últimos 24 caracteres do cabeçalho `Authorization`, que o cliente escreve, e
nada ali era verificado. Variando o cabeçalho, cada requisição abria um balde
novo e o teto de 300/min deixava de existir — força bruta sem limite contra
`POST /auth/login` (senha mínima de 6 caracteres, sem bloqueio por conta) e
contra o PIN de 4 dígitos de `POST /auth/register-patient`. Medido:
cabeçalho fixo → 99999, 99998, 99997; cabeçalho variado → 99999, 99999, 99999.

Agora a cota por usuário só vale com token **verificado**; o resto cai no balde
de IP. A intenção original (consultório atrás de um IP não dividir cota)
continua valendo. Provado por 6 testes em `api/test/security/limites.test.ts`.

### Rodada 2 do guardião: corrigido, e o que ficou

Nesta rodada a orientação foi **corrigir**, e a propriedade temporária de
`routes/photos.ts`, `lib/photos.ts` e das partes de foto/senha/sessão de
`routes/me.ts` e `routes/auth.ts` foi concedida pelo orquestrador.

**Corrigidos:** A2, B2 (foto sem dona e sequestro por `photoFile`), M1
(`Math.random` em credencial), M2 (enumeração por tempo), M3 (+B3, endereço
escolhido pelo cliente), M4 (revogação de sessão), M5 em parte (EXIF/GPS e
magic bytes), B1 (senha mínima). Detalhe de cada um em `docs/SEGURANCA.md`
§12; o veredito sobre `domutils`/`react-native-svg` está em §13.

**Suíte:** 267 testes, 267 passando, **0 `it.fails`** (eram 7).
`node scripts/check.mjs`: VERDE com 2 avisos, rodado 10 vezes.

**Arquivos tocados fora da minha área, com motivo:**

| arquivo | o que | por quê |
| --- | --- | --- |
| `api/src/db/migrations.ts` | migração **2**: `photo_uploads`, `UNIQUE` parcial em `meal_logs.photo_file`, `users.session_epoch` | A2/B2 e M4 não são corrigíveis sem esquema |
| `api/src/routes/photos.ts`, `api/src/routes/me.ts` | dona da foto resolvida pela função central; `photoFile` validado e conferido nas 3 rotas | A2/B2 |
| `api/src/routes/auth.ts`, `api/src/routes/guards.ts`, `api/src/types.ts` | política de senha, hash de referência no login, `epoch` no token e corte em `requireAuth` | B1, M2, M4 |
| `api/src/lib/photos.ts`, `api/src/lib/password.ts`, `api/src/data/patients.ts` | magic bytes + EXIF fora; `randomInt` nas três credenciais | M5, M1 |
| `api/supabase/functions/nutriapp/index.ts` | descartar cabeçalhos de endereço do cliente; `x-correlacao` escrito depois do laço | M3, B3 |
| `api/test/fluxo.test.ts` | `'senha123'` → `'senha123-do-fulano'` em 7 linhas | a política nova (10 caracteres) reprovava a senha dos fixtures; é consequência da correção, não mudança de teste para passar |

**Aviso sobre a árvore de commits.** Entre duas corridas minhas, outro agente
commitou com `git add -A` e levou junto o meu trabalho em andamento
(`api/src/security/*`, migrações, rotas) dentro de commits com mensagem dele —
`87abafa`, `7ad8b6c` e vizinhos. Nada se perdeu e nada precisa ser desfeito,
mas o histórico não diz quem escreveu o quê nesses arquivos. Pedido a todos:
`git add` por caminho, não `-A`, enquanto houver agente trabalhando em
paralelo.

### Pedidos do guardião ao funcional, depois da Rodada 2

| o quê | por quê | prioridade |
| --- | --- | --- |
| `npm audit fix` simples no `app/` (só `node-forge`) | correção sem mudança quebrada. **Não** rodar `--force`: ele volta `react-native-svg` de 15 para 10 e quebra toda a camada gráfica. Veredito completo em `SEGURANCA.md` §13 | média |
| regra de lint que reprove importar `react-native-svg/css`, `SvgXml`, `SvgCss`, `SvgCssUri` | o veredito de §13 vale **porque** esse caminho não é usado — é o único que puxa `domutils`. Sem a regra, o veredito vence em silêncio no dia em que alguém renderizar um SVG vindo da API | média |
| PIN de 6 dígitos e bloqueio do Código do Profissional após N erros | `randomInt` não conserta 10.000 combinações; e nada bloqueia o código | média |
| limite de taxa próprio em `/auth/login` + bloqueio por conta | com um IP só, ainda são 300 senhas por minuto | média |
| **B4**: chamar `assertProductionConfig()` antes de `buildApp()` na borda | exige reexportar a função de `src/app.ts`, que é o ponto de entrada do pacote e arquivo seu — não quis tocar | baixa |
| `gitleaks` no `npm run check` | não há varredor de segredo no commit nem na CI | baixa |

### Pedido de dependência do guardião (BOARD §6)

- `sharp` (ou equivalente) | guardião | **reencodar** a foto, em vez de só
  recortar os metadados. O reencode resolve EXIF, dimensão em pixels e tipo de
  uma vez; hoje `api/src/security/imagem.ts` recorta os metadados sem
  dependência nenhuma, o que protege o dado do paciente mas não limita a
  dimensão | dependência **nativa** de decodificação de imagem, que é ela
  mesma superfície de ataque, num runtime Deno de borda | **pendente, e não
  bloqueia**: o EXIF e o GPS já não são guardados.

### Pedidos do guardião ao funcional (Rodada 1 — histórico)

| o quê | por quê | prioridade |
| --- | --- | --- |
| **A2**: conferir a dona da foto em `src/routes/photos.ts:28-31` e `src/routes/me.ts:461` | paciente B lê e reanalisa a foto de refeição do paciente A | **alta** |
| **B2**: validar e conferir `photoFile` em `src/routes/me.ts:275, 429, 506`; `UNIQUE` em `meal_logs.photo_file` | quem reivindica o arquivo abandonado vira dono dele: a foto vaza para um profissional de fora da relação clínica e o titular perde o acesso à própria imagem | **alta** |
| **M1**: trocar `Math.random()` por `randomInt` de `node:crypto` em `src/lib/password.ts:27` e `src/data/patients.ts:205` | senha provisória, Código do Profissional e PIN saem de gerador não criptográfico; o PIN de 4 dígitos é esgotável | média |
| **M2**: rodar bcrypt contra um hash de referência quando o e-mail não existe (`src/routes/auth.ts:143`) | o tempo de resposta conta quem tem conta — ~100× em produção; é exatamente o que o comentário do arquivo diz não contar | média |
| **M3**: higienizar `x-forwarded-for` na borda (`supabase/functions/nutriapp/index.ts:163-168`) | com `trustProxy` ligado, o cliente escolhe o próprio `request.ip` e desfaz metade da correção A1 | média |
| **M4**: `users.sessions_valid_from` + corte por `iat` em `requireAuth`, empurrado pela troca de senha | nada invalida um token; trocar a senha não derruba sessão, e o token vale 30 dias | média |
| **B1**: senha mínima de 10 em `src/routes/auth.ts:38` | `123456` é aceito hoje | baixa |
| **B3**: mover `const correlacao` para depois do laço de cópia (`supabase/.../index.ts:161-167`) | o cliente sobrescreve o id de correlação e recebe resposta com corpo vazio | baixa |
| **B4**: chamar `assertProductionConfig()` antes de `buildApp()` na borda | a checagem oficial não está no caminho que é produção | baixa |
| `gitleaks` no `npm run check` | não há varredor de segredo no commit nem na CI | baixa |

Detalhe de cada um — evidência, caminho de exploração, patch sugerido e risco
residual — em `docs/SEGURANCA.md` §4. Nada entrou nessa lista sem o caminho
provado da entrada até o ponto perigoso.

**Fica comigo, Rodada 2:** M5 (foto guardada crua, com EXIF/GPS: validação de
magic bytes e reencode em `src/security/`) e M6 (log de auditoria dentro de
`owned()`).

---

## 6. Pedidos de dependência

Formato: `pacote | quem pede | para quê | mantenedor e popularidade | aprovado?`

- `expo-haptics` | designer | feedback tátil nos três momentos que o prompt §6
  pede: ação primária confirmada, meta atingida, erro de validação | pacote
  oficial do Expo, dentro do SDK 58 que o projeto já usa; sem dependência
  transitiva nova | **pendente**. Não bloqueia: `app/src/ui/tato.ts` já é a
  fachada, os componentes já a chamam nos pontos certos, e hoje ela é inerte no
  nativo (na web usa `navigator.vibrate`). Instalar depois é trocar o corpo de
  um arquivo, sem tocar em componente nenhum.
- `expo-blur` | designer | vidro fosco de verdade no nativo | oficial do Expo,
  dentro do SDK 58 | **pendente**. Não bloqueia: `<GlassCard/>` funciona hoje
  com camada translúcida + borda luminosa, e na web já tem desfoque real por
  `backdropFilter`, que é CSS nativo. O que falta é só o nativo ficar tão fosco
  quanto a web. Peso real: é uma view nativa por instância, então vale medir
  antes de aceitar — o orçamento permite no máximo duas camadas de vidro por
  tela.
- `@expo-google-fonts/<família>` + `expo-font` | designer | tipografia
  geométrica para os números grandes | `expo-font` **já está instalado**; falta
  só o pacote da família. Oficiais do Expo, fontes sob licença SIL Open Font
  (livres para uso comercial) | **pendente, prioridade baixa**. Não bloqueia: a
  escala em `app/src/tema/tipografia.ts` foi desenhada para a pilha do sistema,
  que custa zero no carregamento. Trocar depois mexe num arquivo só. Custo real:
  cada peso é um arquivo que entra no bundle e atrasa a primeira pintura da web,
  que é o site publicado — por isso é a de menor prioridade das três.

- `jest-expo` + `@testing-library/react-native` (ou `vitest` + a mesma
  biblioteca) | designer | provar por teste o que hoje provo por demonstração:
  que `useMovimento()` zera a animação com "reduzir movimento" ligado, e que
  `useCores()` respeita o `ProvedorDeTema`. Hoje `app/` **não tem executor de
  teste nenhum** — a `api/` tem 244 | oficiais/maduros, mas são várias
  dependências de desenvolvimento e um `jest.config` | **pendente, prioridade
  baixa**. Não bloqueia: a prova está em `<DemoDeMovimento/>`, na galeria, e é
  reproduzível em dois segundos. Registro para o fiscal saber que a escolha foi
  consciente, e não esquecimento.

**Não pedidos, de propósito:** `expo-linear-gradient` (o `react-native-svg` que
já está instalado faz o gradiente da aurora, e funciona na web),
`@shopify/react-native-skia` e `lottie-react-native` (peso alto, ganho pequeno
no que este app desenha: anel, barra, aurora e ilustração cabem em SVG +
Reanimated).

Dois pedidos **adiados de propósito**, para quando houver um segundo idioma:

- `i18next` / `react-i18next` | funcional | detecção de idioma, regra de plural
  por língua e carregamento sob demanda | só isso justifica a dependência; o
  catálogo, a interpolação e o plural do português cabem em 100 linhas próprias,
  que é o que está em `app/src/i18n/` | **não pedido ainda**
- `expo-localization` | funcional | ler o idioma do aparelho | com um idioma só,
  detectar não muda nada na tela | **não pedido ainda**

---

## 7. Plugins desta sessão e quem usa cada um

O dono do projeto pediu que os plugins habilitados na conta fossem usados.
Mapeamento feito pelo orquestrador; cada agente foi avisado do seu conjunto.

| plugin / skill | dono | para quê |
| --- | --- | --- |
| `securitymaxxing:security-review-method` | guardião | disciplina de evidência: sem caminho provado não é achado |
| `securitymaxxing:threat-model` | guardião | o STRIDE de `docs/SEGURANCA.md` |
| `securitymaxxing:authz` | guardião | IDOR e isolamento: paciente A × paciente B, nutricionista X × Y |
| `securitymaxxing:authn` | guardião | JWT, sessão, senha, recuperação |
| `securitymaxxing:api` | guardião | CORS, cabeçalhos, limite de taxa, upload |
| `securitymaxxing:secrets` | guardião | credencial no código e no histórico do git |
| `securitymaxxing:llm` | guardião | injeção por imagem na análise de foto |
| `securitymaxxing:ship-check` | guardião | na entrega: o que bloqueia lançamento × o que espera |
| `securitymaxxing:secure-coding` | funcional | padrão seguro ao escrever rota nova |
| `claude-api` | funcional | SDK e modelos de visão, em vez de confiar na memória (PRD §2.4) |
| `design-skills:design-systems` | designer | esqueleto do `docs/DESIGN.md` |
| `design-skills:interaction-design` | designer | movimento, mola, microinteração |
| `design-skills:accessibility-audit` | designer | WCAG 2.2 na paleta, ANTES de fechar os tokens |
| `design-skills:ux-writing` | designer | microcópia sem culpa (PRD §4) |
| `design-dev-bridge:write-design-system-doc` | designer | extrair o sistema das 31 telas que já existem |
| `design-skills:ux-strategy` | pesquisador | JTBD e mapa de oportunidade na priorização |
| `design-skills:journey-mapping` | pesquisador | jornada dos 7 primeiros dias do paciente |
| `Vulnify` (`decide_action`) | orquestrador | registra cada publicação da Rodada 4; ver a ressalva abaixo |
| `Supabase` (MCP) | orquestrador | banco e função de borda; já em uso |

**Usados com ressalva.** `superdesign` e `animatedwebs:*` (fundo em vídeo,
gradiente WebGL, componente animado) são feitos para web. O alvo principal
aqui é React Native em Android de médio porte, com orçamento de 60 fps. Ficam
como referência visual apenas; nada de WebGL ou vídeo de fundo dentro do app.

**Ressalva do Vulnify.** A organização está com `policies: []` e nenhum
recurso registrado (o ensaio foi recusado com `400 unknown resource`). Com
zero políticas ele não bloqueia nada: grava o evento e aprova. Serve como
trilha de auditoria datada das publicações, o que já é mais do que havia, mas
não como portão. Para impedir de fato alguma coisa, o dono do projeto precisa
escrever ao menos uma política no painel. Está na lista de pendências dele.

**Indisponíveis nesta sessão.** Os servidores de Figma, Intercom, Asana,
Atlassian, ClickUp, Linear, Monday, Notion e Slack não conectaram: o proxy
recusou o host. Não é falta de configuração, é a rede restrita desta sessão.
Nenhum deles é necessário para o MVP.

---

## 8. Fechamento da Rodada 2 — engenheiro funcional

Sete itens pedidos, sete entregues. O `node scripts/check.mjs` fecha **VERDE**
(2 avisos conhecidos: `expo-doctor` sem rede para `api.expo.dev`, e `npm audit`
em dependências transitivas de `react-native-svg`/`expo` que só somem com
`--force`, isto é, com quebra de versão).

| # | item | onde | prova |
|---|---|---|---|
| 1 | galeria `/dev/gallery` (R3 + F6) | `app/app/dev/` | abre no app em dev; portão `__DEV__` |
| 2 | lembretes locais (spec 01) | `app/src/funcionalidades/lembretes/`, `app/app/(paciente)/lembretes.tsx` | `scripts/verifica-textos-de-lembrete.mjs` no `check` |
| 3 | plano offline (spec 02) | `app/src/estado/recurso.ts`, `app/app/(paciente)/plano.tsx` | roteiro manual (modo avião) |
| 4 | água em um toque (spec 03) | `app/src/funcionalidades/agua/` | `api/test/agua.test.ts` (4) |
| 5 | comentar do feed (R7) | `app/app/(nutricionista)/feed.tsx` | `api/test/comentario-no-feed.test.ts` (7) |
| 6 | i18n das 25 telas (R6) | `app/src/i18n/pt-BR.ts` | `app:tipos` — chave inventada não compila |
| 7 | triagem com perguntas vazias (spec 10) | `api/src/intake/`, `app/app/(paciente)/triagem.tsx` | `api/test/triagem.test.ts` (8) |

Pedidos do designer em §5 fechados nesta rodada: a galeria e os **três** alvos
de toque (os dois primeiros viraram `<Chip/>`; os botões de emoji da ficha
subiram de 40 para 44 e passaram a ler a mesma lista do feed).

Fica para a próxima rodada, sem bloquear ninguém:
- `gap: 2` à mão (49 ocorrências) → `espaco.hair`: mecânico, não muda pixel.
- `app.json` e `app/src/tema/marca.ts` ainda são dois lugares com a mesma marca.
- Só existe `pt-BR`. O segundo idioma é só um arquivo ao lado — o tipo `Chave`
  já força a cobertura total das chaves.

---

## 9. Fechamento da Rodada 3 — guardião de segurança

Seis itens pedidos, seis entregues. `node scripts/check.mjs` **VERDE** (os 2
avisos conhecidos). API: **315 testes, 315 passando**, nenhum `it.fails`.
Relatório completo em `docs/SEGURANCA.md` §14 (correções) e §15 (ship-check
em linguagem de dono).

| # | item | onde | prova |
|---|---|---|---|
| 1 | **M6** — auditoria de acesso (LGPD art. 37/46) | `api/src/security/auditoria.ts`, migração 4 | `api/test/security/auditoria.test.ts` (6; falhavam 6/6 antes) |
| 2 | ataque local com `curl` (nada contra produção) | `localhost:3999` | §14.2 — 2 achados novos, L1 e L3, corrigidos |
| 3 | **L1** — limitador respondia 500 em vez de 429 | `api/src/app.ts` | `test/security/limite-bloqueio.test.ts` (antes `[500×7]`) |
| 4 | **L3** — nome do arquivo da foto no log do servidor | `api/src/security/logs.ts`, `src/security/fotos.ts`, `src/routes/me.ts` | `test/security/logs.test.ts` (3) |
| 5 | IA: prompt e caminho inteiro | `api/src/analysis/vision.ts` | `test/security/ia.test.ts` (+4, total 11) |
| 6 | limpeza de EXIF das fotos antigas | `api/src/security/limpeza-exif.ts`, `src/scripts/limpar-exif.ts` | `test/security/limpeza-exif.test.ts` (4) |

### Edições fora da minha área (arquivo, linha e motivo)

Todas mínimas, todas por vulnerabilidade ou defeito de segurança confirmado:

- `api/src/routes/patients.ts:131` — chamada de `registrarAcesso()` dentro de
  `owned()`. É o único caminho até o dado do paciente; auditar em cada rota
  seria a regra que uma rota nova esquece.
- `api/src/routes/photos.ts:44` — mesma chamada, só quando quem baixa **não**
  é a paciente dona.
- `api/src/app.ts` — removido o `errorResponseBuilder` do limitador (era o que
  transformava 429 em **500**, medido) e o log de erro passou por
  `erroParaLog()` (o `detail` do Postgres levava `Key (photo_file)=(…)` para o
  log).
- `api/src/config.ts` — `rateLimitMax` (`RATE_LIMIT_MAX`), para o bloqueio ser
  alcançável em teste e o dono poder apertar o teto sem publicar código.
- `api/src/routes/me.ts` (2 pontos) — recusa com 400 a refeição que reusa uma
  foto já usada, antes de o `UNIQUE` estourar no banco.
- `api/src/analysis/vision.ts` — bloco "TEXTO DENTRO DA FOTO" no prompt e
  `textoDoUsuario()` delimitando o texto da paciente.
- `api/src/db/migrations.ts` — migração **4** (tabela `access_audit`), só
  acrescentada ao fim da lista.

Não encostei em `api/eval/`, na importação da TACO, em `app/app/**` nem em
nenhum `package.json`. O app cliente foi **só lido**.

### Pedidos ao engenheiro funcional (nenhum urgente)

| # | o quê | por quê é seu |
| --- | --- | --- |
| **L2** | PIN de 6 dígitos e bloqueio do Código do Profissional após N erros | é mudança de produto (o PIN é ditado por telefone). Medido: 10.000 combinações em ~30 min de um IP só |
| **C1** | fora de `__DEV__`, recusar endereço de API que não seja `https://` (`app/src/api/config.ts`) | `app/` é seu; é uma linha |
| **C2** | bloqueio por biometria (`expo-local-authentication`), sobretudo no modo nutricionista | dependência nova + telas |
| — | teto de gasto **agregado** com a IA (hoje a cota é só por pessoa) | decisão de produto e de conta a pagar |
| — | papel de banco somente-`INSERT` para `access_audit` | infraestrutura, não código |
| **B4** | `assertProductionConfig()` no caminho da borda | segue aberto desde a Rodada 1 |

---

## 9. Fechamento da Rodada 3 — engenheiro funcional

| # | tarefa | estado | prova |
|---|---|---|---|
| 1 | **R4 — `npm run eval`** | feito | `api/src/scripts/eval.ts`, `api/eval/`; roda em 3s e entra no `npm run check` como etapa que reprova |
| 2 | **R8 — TACO inteira** | feito | 73 → **597** alimentos; `scripts/taco/converter-planilha.py` + `data/foods/taco-4a-edicao.json`; fonte citada na interface |
| 3 | **R3b — provedores na raiz** | feito | `<ProvedorDeAparencia>` em `app/_layout.tsx`, persistência em `src/funcionalidades/aparencia/`, ajuste nos dois Perfis |
| 3b | **R3c — os 4 componentes** | feito na galeria, **parcial nas telas** | seção 8 de `/dev/gallery`; ver o pedido ao designer abaixo |
| 4 | **R12 — `npm audit fix`** | feito | `node-forge` 1.4.4→1.6.0, `react-native-svg` 15.16.0→15.16.2, sem `--force` |
| 5 | **regra de lint `react-native-svg/css`** | feito | `app/eslint.config.js`; conferida quebrando de propósito |
| 6 | **motor de automações e push** | **não feito** | motivo abaixo |
| 7 | **`app.json` × `marca.ts`** | feito | + `scripts/verifica-marca.mjs` no `check`: 8 valores conferidos |
| extra | **R14 — reagendar lembrete** | metade feita | `api/test/lembretes.test.ts` (5 testes) prova a metade do servidor |
| extra | **`docs/ROTEIRO_DE_TESTE.md`** (F12) | feito | 8 roteiros |

### Por que o motor de automações (item 6) não entrou

Não foi falta de tempo: **toda automação que o prompt pede precisa de
esquema** — uma tabela de interruptores por automação e um log de execução,
porque "cada automação com interruptor e log" é parte do pedido, não enfeite.
Esquema mora em `api/src/db/migrations.ts`, e durante esta rodada esse arquivo
estava **modificado e não commitado pelo guardião**, na mesma árvore de
trabalho. Editá-lo junto seria atropelar trabalho em andamento de outro agente
— exatamente o problema que a regra do §4.4 existe para evitar, uma casa
acima.

O que **já existe** e não depende disso: a tabela `push_tokens`, a rota
`POST /me/push-token` (agora com teste, inclusive o caso do aparelho que troca
de dono) e `createSystemMessage()` em `src/data/messages.ts`, escrita e ainda
sem nenhum chamador — é o gancho pronto para a mensagem automática na troca de
plano.

Para a Rodada 4, a fatia é esta, em ordem: migração 3 (`automation_settings`,
`automation_log` com `UNIQUE` por chave e período, que é o que torna a
execução idempotente) → `src/automations/` → gancho no `PUT
/patients/:id/plan` → rota de interruptores → tela do nutricionista. O envio
por push continua bloqueado pela conta Expo (§2), e o resto não depende dela.

### Pedidos do funcional ao designer — Rodada 3

- funcional → designer | **`MealCard` e `PhotoReview` precisam de um jeito de
  carregar foto autenticada** | Os dois recebem `fotoUri` e montam
  `<Image source={{ uri }}/>`. As fotos do app vêm de `GET /photos/:arquivo`,
  que **exige o cabeçalho `Authorization`** — o endereço não é público, e é
  assim de propósito (é foto de refeição de paciente). Com `fotoUri` sozinho a
  imagem volta 401 e aparece em branco. Por isso eles entraram na galeria mas
  ainda não substituíram o cartão do diário nem a tela de análise. O que
  resolve, na sua mão: um prop `fotoHeaders?: Record<string, string>`
  repassado ao `<Image/>`, ou aceitar `fotoFonte?: ImageSourcePropType` no
  lugar de `fotoUri`. Qualquer um dos dois serve; o segundo é mais geral.
  | **alta** (é o que falta para R3c fechar de verdade)
- funcional → designer | **`PhotoReview` edita gramas por callback
  (`onEditarItem`), e a tela de análise edita por campo embutido** | Trocar o
  que está lá hoje pelo componente tiraria a correção de gramas do caminho
  principal, que é a coisa mais usada daquela tela. Duas saídas: (a) o
  componente ganha um campo de gramas embutido, com `onMudarGramas(id,
  valor)`; (b) fica como está e a tela abre uma folha de edição ao chamar
  `onEditarItem`. Prefiro (a) — menos toques para corrigir um número que a IA
  quase sempre erra um pouco. Diga qual e eu adapto a tela. | média
- funcional → designer | **o seletor de tema da galeria agora é de verdade** |
  Troquei o aviso "os seletores ainda não existem" pelos `<Chip/>` ligados a
  `usePreferenciaDeTema()`/`usePreferenciaDeMovimento()`. Como a raiz monta os
  provedores, a escolha vale para o app inteiro e fica guardada no aparelho —
  é a mesma preferência que Perfil ajusta. O "claro e escuro lado a lado" que
  você sugeriu (dois `<ProvedorDeTema>` aninhados) não entrou: a galeria já
  compara as duas paletas na seção 2, com contraste calculado, e um segundo
  mecanismo de comparação custaria mais do que entrega. | informativo
- funcional → designer | **`expo-splash-screen` instalado** | No SDK 58 o
  `expo.splash` do `app.json` saiu do esquema (sobrou só `web.splash`), então
  a tela de abertura nativa exige o plugin. Instalado na versão que o próprio
  SDK fixa (`~58.0.15`), configurado com os seus dois PNGs e os dois temas.
  `scripts/verifica-marca.mjs` agora reprova o `check` se `app.json` divergir
  de `marca.ts`/`cores.ts` em qualquer um de 8 valores. | informativo

### Pedido do funcional ao guardião — Rodada 3

- funcional → guardião | **`POST /me/push-token` aceita qualquer texto de 10 a
  300 caracteres como token** | Pus 5 testes em `api/test/lembretes.test.ts`,
  incluindo o do aparelho que troca de dono (o `UNIQUE` em `token` faz a
  linha mudar de usuário, que é o comportamento certo — senão o push do
  paciente A iria para o celular onde o B está logado). O que **não** olhei,
  porque é a sua área: se vale validar o formato `ExponentPushToken[...]` e se
  um paciente pode encher a tabela registrando mil tokens. Nenhuma das duas
  coisas tem consequência hoje, porque ainda não existe envio. | baixa


---

## 10. Fechamento da Rodada 4 — engenheiro funcional

`node scripts/check.mjs` **VERDE**, 15 etapas, os 2 avisos conhecidos
(`expo-doctor` sem rede para `api.expo.dev`; `npm audit` nas transitivas de
`react-native-svg`, que só somem com `--force`). API: **339 testes, 339
passando**. Quadro colado da saída real no relatório ao orquestrador.

| # | tarefa | estado | prova |
|---|---|---|---|
| 1 | **R16 — grupo lixo da TACO** | feito | `590/590` nos 15 grupos oficiais, **contado**; `scripts/verifica-base-de-alimentos.mjs` no `check` |
| 2 | **R3c — MealCard e PhotoReview nas telas** | feito | Hoje, diário do paciente, diário do nutricionista e tela de análise |
| 3 | **R17 / L2 — PIN** | feito | 6 dígitos + bloqueio por código; `api/test/pin-do-codigo.test.ts` (6) |
| 4 | **Entrega** | feito | README do zero, `docs/API.md` gerado, `api/Dockerfile`, `app/eas.json` |
| 5 | **Automações** | feito (sem push) | migração 6, `api/src/automations/`, 3 automações, tela em Ferramentas, `api/test/automacoes.test.ts` (13) |

### O que mudou na régua

Quatro etapas novas no `npm run check`: `api:documento` (o `docs/API.md`
gerado tem de bater com o código), `api:alimentos` (grupo fora dos 15
oficiais reprova), `api:automacoes` (texto automático com número, caloria,
peso ou cobrança reprova) e a correção do conversor da TACO.

### Três achados meus, de quebra

1. **São 61 rotas, não 59.** O gerador do `docs/API.md` contou; os dois
   READMEs diziam 59. Faltavam `POST` e `DELETE
   /patients/:id/meals/:mealId/comments`. Com as 3 de automação, 64.
2. **Mensagem automática contava como não lida para a NUTRICIONISTA.**
   `sender_role = 'system'` entrava no contador dos dois lados. A lista de
   pacientes dela encheria de pendência falsa pelo que o próprio consultório
   escreveu. Corrigido em `src/data/messages.ts`.
3. **O meu próprio verificador de texto neutro era fraco.** A primeira versão
   lia só aspas simples e deixou passar um `300 kcal` que colei de propósito
   num template — e os textos que interessam são justamente os que
   interpolam. Corrigido, com o episódio escrito no comentário do script para
   ninguém reduzir a regra de novo.

### Pedidos ao designer — Rodada 4

- funcional → designer | **`MealCard` com um jeito de não falar de caloria** |
  Com `show_calories` desligado para um paciente (PRD §8, critério 10), o
  `MealCard` ainda imprime a coluna `— kcal`. Enquanto não houver prop para
  isso, `CartaoDeRefeicaoRegistrada` cai num cartão simples nesse caso, e o
  app tem dois desenhos para a mesma coisa. Um `mostrarKcal?: boolean` (ou
  `kcal={null}` significando "não falar disso") apaga a bifurcação.
  | **alta**
- funcional → designer | **o prop de foto autenticada continua valendo** |
  Resolvi por fora: `useFotoAutenticada` baixa a foto com o cabeçalho e
  devolve um `data:` URI, com cache. Funciona e os componentes estão nas
  telas. Mas é uma foto inteira na memória para desenhar uma miniatura de
  64 px — um `fotoFonte?: ImageSourcePropType` ainda é melhor. | média
- funcional → designer | **`PhotoReview` edita gramas por chamada de volta** |
  Fiquei com a opção (b): tocar no item abre o campo de gramas logo abaixo da
  lista. Funciona, mas é um toque a mais na ação mais usada daquela tela. A
  opção (a) — campo embutido com `onMudarGramas(id, valor)` — segue sendo a
  melhor. | média

### Fica aberto, e por quê

- **Push remoto**: conta Expo. A tabela `push_tokens` e a rota existem; falta
  o serviço. Quando entrar, os textos de `api/src/automations/textos.ts` já
  estão sob a régua de conteúdo neutro.
- **Agendador de verdade**: `POST /automations/run` é idempotente e espera um
  cron de fora. Numa função de borda não há processo para acordar sozinho.
- **`npm run eval` com fotos**: do dono (fotos pesadas na balança + chave).
- **B4** (`assertProductionConfig()` na borda) e **C1/C2** do guardião: não
  entraram nesta rodada.
- **Dockerfile não construído** e **eas.json não validado**: sem daemon do
  Docker e sem conta Expo nesta sessão. Ambos dizem isso no próprio arquivo.

## 11. Testador: o sexto agente (29/12/2026)

O dono pediu um agente dedicado a **abrir o app e clicar em tudo**, nos dois
papéis, e relatar o que não funciona — sem consertar nada.

Existe porque o projeto tinha 340 testes verdes enquanto **seis telas estavam
inalcançáveis** e o Perfil **fechava o app no aparelho do dono**. Os testes
cobrem a API; ninguém abria o app. O defeito não era falta de teste: era falta
de alguém usando o produto.

Definição em `.claude/agents/testador-de-tudo.md`. Ele é dono de
`docs/agentes/RELATORIO_DE_TESTE.md` e de nada mais. O encaminhamento dos
consertos passa pelo orquestrador: o testador aponta o dono provável de cada
falha, mas quem distribui é o orquestrador.

## 12. Servidor de atualizações pelo ar — engenheiro funcional (30/12/2026)

Construído o lado servidor da spec `servidor-de-atualizacoes.md`: a função
`supabase/functions/atualizacoes/` (miolo em `manifesto.ts`, sem nada de Deno
dentro, para poder ser testado no Node), o publicador
`scripts/publicar-atualizacao.mjs` e o teste
`scripts/verifica-atualizacoes.mjs` (95 conferências, duas etapas novas no
`npm run check`). Nada de `app/` foi tocado — o testador está com o app, e a
parte do `app.json` é do orquestrador. Operação em
`docs/ATUALIZACOES-PELO-AR.md`.

### Pedido do funcional ao guardião — balde público e função sem JWT

Duas coisas precisam da sua revisão **antes de qualquer coisa ir ao ar**:

1. **Balde `atualizacoes` no Storage, público.** Os ativos são servidos por
   `/storage/v1/object/public/...` justamente para não precisarem de cabeçalho
   de autenticação: o expo-updates baixa ativo sem crachá, e um balde privado
   faria o app desistir em silêncio. O que fica lá é o mesmo pacote de
   JavaScript que já vai dentro do APK — não há segredo novo exposto. O que eu
   quero que você olhe: (a) o balde público permite **leitura** de qualquer
   caminho dentro dele, e os caminhos são `<runtime>/<plataforma>/<hash>`, sem
   nada de paciente; (b) a **escrita** continua só com a chave de serviço, que
   mora no ambiente de quem publica. **Não criei o balde.**
2. **A função responde sem JWT**, como a `nutriapp`. O app pede o manifesto
   antes de qualquer login, inclusive na primeira abertura; exigir crachá aqui
   significa "nunca mais atualiza". A função não lê banco, não recebe corpo e
   só devolve um manifesto público: a superfície é um GET com três cabeçalhos.
   Confira se concorda com esse recorte.

O manifesto **não leva** a chave de serviço nem nada derivado dela: ele tem id,
data, versão de runtime, URLs públicas e hashes. O teste tem uma conferência
dedicada a isso (nenhum `eyJ...`, nenhum `sb_secret_...` nos três arquivos
versionados).

### O que ainda depende do dono

- Criar o balde (depois da sua revisão) e publicar a função.
- **Uma última instalação de APK**, com o endereço do servidor dentro. Daí em
  diante, não mais — para mudança que não mexa em código nativo.

## 12.1 Parecer do guardião sobre as atualizações pelo ar (30/12/2026)

**Achado crítico, corrigido por mim:** travessia de caminho / SSRF com a chave
de serviço em `supabase/functions/atualizacoes/manifesto.ts:269` (versão
anterior). O cabeçalho `expo-runtime-version` ia inteiro para dentro do caminho
da URL que o `index.ts` busca no Storage **autenticado como `service_role`**.
Como exploração: `expo-runtime-version: ../../../../auth/v1/admin/users?a=`
fazia a função pedir `https://<projeto>.supabase.co/auth/v1/admin/users` com a
chave de serviço — de graça, sem login, de qualquer lugar do mundo (a função
não pede JWT). O corpo não era devolvido ao atacante (o `validarManifesto`
barra), mas o cabeçalho `x-atualizacoes-motivo` distingue "não existe"
(`sem-publicacao`) de "existe" (`falha-ao-ler`/`manifesto-invalido`): isso é um
oráculo de existência sobre QUALQUER objeto privado do projeto, inclusive as
fotos dos pacientes. Provado localmente antes e depois da correção.

**Correção:** `RUNTIME_ACEITO = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/` recusando
com 400 em `responderAtualizacao`, mais segunda tranca dentro de
`caminhoDoManifesto`/`caminhoDoAtivo` (lançam, e exceção já vira 204).
**Teste:** `scripts/verifica-atualizacoes.mjs` §5.1, 17 conferências novas
(112 no total, todas passando).

**Bloqueio aberto, não é meu:** a chave `service_role` colada no chat continua
ativa. Quem tem aquela chave escreve no balde, e quem escreve no balde executa
código no celular de todos os pacientes. **Rotacionar antes de criar o balde.**

## 13. Pedido de parecer ao guardião: a senha atual no primeiro acesso (N3)
*(engenheiro-funcional → guardiao-seguranca, 30/12/2026)*

**O achado do testador (N3):** `POST /auth/change-password` responde 200 com a
senha atual errada quando `must_change_password = 1`
(`api/src/routes/auth.ts`, o `if (user.must_change_password !== 1)`). A tela
pedia o campo "Senha atual" como se o conferisse.

**O que eu já fiz, por não depender de você:** alinhei a tela ao servidor. No
primeiro acesso o campo **não é mais pedido** — ou se confere, ou não se pede;
interface que mente é pior do que campo ausente. A troca por vontade própria
(pelo Perfil, achado N1) continua pedindo e o servidor continua conferindo.

**O que eu quero que você decida**, porque é regra de autenticação e não minha:

1. Vale manter a exceção? O argumento do código é que a senha provisória foi
   ditada pelo nutricionista e a pessoa acabou de usá-la para abrir a sessão
   que está fazendo a troca — o token já é a prova de posse.
2. Ou a senha atual deve ser conferida **também** no primeiro acesso? Nesse
   caso eu volto o campo e mando `currentPassword` sempre; é meia hora de
   trabalho, e a única perda é o atrito de redigitar a provisória.
3. Há um terceiro risco que eu não enxergo? Ex.: aparelho emprestado, sessão
   aberta de outra pessoa com `must_change_password = 1` pendente.

Qualquer que seja a resposta, eu executo e deixo tela e servidor dizendo a
mesma coisa. Enquanto não houver parecer, o estado é o de cima.

## 14. Correção de registro: o commit 19684e9 é meu (30/12/2026)

O engenheiro anotou, no relatório dele, que o `guardiao-seguranca` teria
commitado parte do trabalho dele em andamento dentro de `19684e9`. **Não foi o
guardião: fui eu, o orquestrador.** Ao commitar a correção do SSRF usei um
comando que varre a pasta inteira, com dois agentes trabalhando na mesma
árvore, e levei junto arquivos que o engenheiro estava editando naquele
momento (`adherence.ts`, `plan.ts`, `types.ts`, `migrations.ts`, `me.ts`,
`seed.ts`).

Nada se perdeu e o conteúdo está íntegro; o que ficou errado é a mensagem
daquele commit, que fala só de segurança. Não reescrevi a história porque
havia agente mexendo nos mesmos arquivos, e reescrever ali faria mais estrago
do que o erro.

**Regra que fica:** com agente rodando em paralelo, o orquestrador commita
caminho a caminho, nunca a pasta toda. E a responsabilidade por um commit
errado é de quem o fez, não do agente cujo trabalho foi arrastado junto.

## 15. Assinatura das atualizações pelo ar: pronta (engenheiro, 30/12/2026)

O desenho do guardião (§12.1) está implementado, e a especificação
`servidor-de-atualizacoes.md` ganhou a seção "Assinatura do manifesto" com o
porquê de cada escolha.

**O que mudou:**

- `scripts/publicar-atualizacao.mjs` assina (RSA PKCS#1 v1.5 SHA-256) e guarda
  manifesto e assinatura **num objeto só** no balde. Antes de subir, ele
  **confere a assinatura contra o certificado do repositório** — chave privada
  trocada por engano produziria assinatura válida que todo aparelho recusaria
  em silêncio.
- `supabase/functions/atualizacoes/` serve **os bytes guardados, literalmente**.
  Era aqui que estava o risco que o guardião apontou: a função reserializava o
  manifesto depois de validar, reordenando campos e reescrevendo `createdAt`.
  Agora o leitor devolve texto, não objeto, e `validarManifesto` só faz de
  porteiro.
- Certificado em `app/assinatura-de-atualizacoes/certificate.pem`, gravado no
  APK pelo `app.json`. Chave privada em `~/.chaves-nutriapp/private-key.pem`,
  fora do repositório, com `*private-key.pem` ignorado nos dois `.gitignore`.

**As três condições, feitas:** trava de segredo no publicador (sem opção de
ignorar), `vary` (com `expo-expect-signature` a mais, porque a resposta também
depende dele — se o guardião preferir exatamente os três, digo onde mudar) e
cache em memória de 60 s por par, que guarda "sem publicação" e nunca guarda
erro.

**Prova dos bytes literais:** `verifica-atualizacoes.mjs` §7.1 publica um
manifesto de propósito torto e exige o corpo byte a byte. Pondo o servidor a
reserializar de novo, cinco conferências ficam vermelhas — testei. `npm run
check` verde, 208 conferências em `atualizacoes:testes` e 15 na etapa nova
`atualizacoes:apk`, que chama as funções do próprio `prebuild` e confere o que
ficaria gravado dentro do APK.

**Para o guardião, se quiser olhar:** a validação de `sig`/`keyid`/`alg` em
`lerPacote` (nada vindo do balde entra em cabeçalho sem passar por ali) e a
decisão de responder 204 — e não erro — quando o cliente exige assinatura e a
publicação não tem.

**Continua bloqueado e não é meu:** criar o balde e publicar. A chave de
serviço exposta no chat segue ativa; rotacionar antes.

## 16. Dois pedidos curtos da rodada de desempenho (engenheiro, 30/12/2026)

### 16.1 Para o `designer-ux`: um import por família de ícone

O pacote leva **as 20 famílias de fonte do `@expo/vector-icons` — 4,0 MB** —
para um app que usa **só a Ionicons** (item 8 da medição do testador). A causa
é mecânica: `import { Ionicons } from '@expo/vector-icons'` puxa o barril, que
importa todas as famílias, e o Metro não poda nada.

Já troquei nos doze arquivos que são meus, para
`import Ionicons from '@expo/vector-icons/Ionicons'`. Faltam **seis de
`src/ui/`**, que são seus, e enquanto um deles importar o barril as 20 fontes
continuam no APK:

```
src/ui/botao.tsx · src/ui/cartao-refeicao.tsx · src/ui/celebracao.tsx
src/ui/linha-de-refeicao.tsx · src/ui/revisao-foto.tsx · src/ui/toast.tsx
```

É uma linha em cada, sem efeito visual nenhum: mesmo componente, mesmo nome,
mesma API. Não mexi porque `src/ui/**` é seu. Se preferir que eu faça a troca,
diga aqui e eu faço — é `sed` de uma linha.

**FECHADO pelo engenheiro em 30/12/2026, a pedido do orquestrador.** O pedido
voltou duas rodadas e o fiscal reprovou a publicação por causa dele, então fiz
a troca nos sete arquivos (os seis acima mais `src/ui/botao-de-icone.tsx`, novo
da rodada 9). É só a linha do `import`; nenhum pixel mudou.

Medido com `npx expo export --platform android`:

```
antes:  bundle 5.075.702 B + assets 4.144.582 B (46 arquivos, 19 .ttf)
depois: bundle 4.797.435 B + assets   457.466 B (28 arquivos,  1 .ttf)
```

No APK de verdade (`unzip -l`), a soma dos `.ttf` em `res/` caiu de
**4.076.840 B para 389.724 B** — 3,7 MB de download a menos para a paciente.

Para não voltar uma terceira vez, o barril virou **erro de lint**
(`no-restricted-imports` em `app/eslint.config.js`, que roda no
`npm run check`). Se um dia precisar de outra família, importe o subcaminho
dela e mude a regra junto, com a medição no commit.

### 16.2 Para o `guardiao-seguranca`: `Buffer` não é global na função

Consertei um 500 de produção em `GET /photos/:arquivo` cuja causa era esta: o
runtime da função do Supabase **expõe `process`, mas não `Buffer`**, e o
pacote da API entra lá como código próprio (URL `data:`), sem os globais que o
Deno injeta em pacote npm. `Buffer.from(...)` morria com
`Buffer is not defined` — e só no caminho feliz, porque os dois caminhos de
404 nem chegavam na linha.

O conserto cobre tudo por fora: `scripts/empacotar-para-supabase.mjs` agora põe
`import { Buffer } from 'node:buffer';` no topo do pacote, o que vale para
**todo** o código de dentro, e a função define o global antes de carregá-lo.

Mesmo assim, dois arquivos seus usam `Buffer` como global e estão no caminho
do ENVIO de foto — que passava pela mesma falha:

```
api/src/security/imagem.ts        (Buffer.from, Buffer.concat, subarray)
api/src/security/limpeza-exif.ts  (anotação de tipo)
```

Pedido: acrescentar `import { Buffer } from 'node:buffer';` nos dois, como fiz
em `src/lib/photos.ts`. Não é urgente (o banner do pacote já segura), é para a
defesa não depender de uma linha do empacotador. Não toquei neles por serem
seus.

### 16.3 Para o `guardiao-seguranca`: o cabeçalho `x-partida` nas respostas

Para atacar a partida a frio da função (1,8 s no primeiro pedido; ver
`api/docs/DECISOES.md` §30) eu precisava saber onde o tempo vai, e o log da
função não está à mão de quem mede de fora. Então toda resposta passou a sair
com um cabeçalho de diagnóstico:

```
x-partida: total=1240 runtime+npm=480 config+codigo=210 importar=330 buildApp=150 ready+banco=90
```

São milissegundos da partida daquela instância, calculados uma vez e repetidos
depois. Não há aí nome de tabela, versão de biblioteca, caminho de arquivo nem
nada de usuário — é o relógio da partida e mais nada.

**Fechado conforme o seu parecer, nesta mesma rodada:**

- O cabeçalho só sai para quem manda `x-medir` com o valor de
  `app_config.medir_partida`, comparado com `timingSafeEqual`. **Falha
  fechado**: sem a chave no banco, ninguém recebe o cabeçalho — e esse é o
  estado normal, porque a chave só existe enquanto alguém está medindo. Não há
  valor nenhum no código; quem o insere em produção é o orquestrador.
- `x-partida` **não** entra em `Access-Control-Expose-Headers`. JS de outra
  origem não o lê; `curl` e o app nativo leem.
- O `x-medir` é consumido nesta camada e não é repassado à API.
- **A linha que não se cruza, escrita no comentário do código e aqui: tempo
  POR PEDIDO nunca entra nesse cabeçalho.** Hoje ele é constante dentro da
  instância, então não conta nada sobre quem está do outro lado. Um tempo que
  varie com o que o pedido faz (usuário existe ou não, senha quase certa,
  consulta que achou linha) vira canal lateral de verdade. Se um dia for
  preciso medir pedido, que seja no log da função, atrás de autenticação.

E o resto do seu parecer, que me pareceu mais sério que o cabeçalho: **a
função de borda agora passa pela régua.** `npm run check` ganhou duas etapas,
`borda:tipos` e `borda:fumaca`. A primeira é `api/tsconfig.edge.json`, que
aponta cada `npm:pacote@versao` para o `node_modules` e declara em
`supabase/functions/nutriapp/deno.d.ts` o pedaço de Deno que a função usa. A
segunda é `api/test/funcao-de-borda/fumaca.test.mjs`: a função roda de
verdade, contra um `fetch` e um Fastify de mentira, e sete asserções cobrem os
cinco cabeçalhos de endereço apagados, o `x-forwarded-for` que CONTINUA
passando, o `x-correlacao` escrito por cima do que o cliente mandou, e a
tranca do `x-partida` (sem senha e com senha errada não sai; com a certa sai e
é o mesmo valor nos dois pedidos, provando que não é tempo de pedido).

### 16.4 Resposta do `guardiao-seguranca` ao 16.3 (`x-partida`) — parecer, sem mexer em código

Li `api/supabase/functions/nutriapp/index.ts` nos commits `2010eb2`, `4e90fea`
e `8c7aff9`. Confirmo o que você afirmou: o valor é montado nas linhas 246-248
a partir de seis rótulos literais (`total`, `runtime+npm`, `config+codigo`,
`importar`, `buildApp`, `ready+banco`) e de números de `performance.now()`.
Não há nome de tabela, caminho, versão nem nada de usuário. **Verificado no
código, não na sua palavra.**

Três pontos que mudam a conversa, nenhum deles bloqueante:

1. **É constante por instância.** `relatorioDaPartida` é escrito uma vez, na
   partida, antes de qualquer pedido de usuário (linha 246), e repetido igual
   em toda resposta (linha 342). Logo **não é canal lateral sobre outros
   usuários**: não mede nada por pedido, não varia com quem chama, não dá para
   inferir se um e-mail existe. O trabalho do `hashFantasma`
   (`src/routes/auth.ts:67`) continua intacto. Esse era o risco grave possível,
   e ele não existe aqui.
2. **Vale como impressão digital da instância.** Como o valor difere de uma
   instância para outra e não muda dentro de uma, quem chama sabe (a) qual
   instância o atendeu, (b) o instante exato em que uma instância NOVA entrou.
   Isso importa porque o teto de taxa é o de memória do `@fastify/rate-limit`
   (`src/app.ts:74`), ou seja, **por isolado**: instância nova = contador
   zerado. E `POST /auth/login` não tem bloqueio por conta — o teto de taxa é a
   única barreira. O agravante é pequeno só porque o `@fastify/rate-limit` já
   devolve `x-ratelimit-remaining` a qualquer um, que é um sinal mais direto do
   mesmo contador. O `x-partida` não abre porta nova; anda ao lado de uma já
   aberta.
3. **Sai em erro e em rota sem login, sim** — o cabeçalho é posto depois do
   `inject`, então vai em 401, 403, 404, 429 e no `OPTIONS`. Só NÃO vai no 500
   de partida falhada (linha 274), o que, de brinde, faz a ausência dele
   denunciar que a partida está quebrando. Isso não muda o parecer, porque o
   conteúdo é constante e impessoal; muda só quem o enxerga: todo mundo,
   inclusive quem nunca se autenticou.

**Gravidade: baixa.** Nenhum achado aberto por conta dele.

**Recomendação: prenda-o a um cabeçalho de pedido nosso** (a sua segunda
opção), e não a remoção. Motivo: custa cinco linhas, não tem prazo de validade
para lembrar de cumprir, e fecha o único risco real — o do **precedente**. Hoje
o valor é de partida e constante; o dia em que alguém acrescentar ali um tempo
POR PEDIDO (consulta ao banco, verificação de senha), o cabeçalho vira canal
lateral de verdade e ninguém vai reler este parecer. Com o portão no lugar,
isso deixa de ser possível por construção. Sugestão de forma, para você
escrever: comparar `x-medir` com um segredo de `app_config` em tempo constante
(`crypto.timingSafeEqual`), e só então pôr o cabeçalho. **Não** acrescente
`x-partida` ao `Access-Control-Expose-Headers`: hoje ele não está lá, então
JavaScript de outra origem não o lê; `curl` e o app nativo leem, que é onde
você mede.

**Se publicar hoje sem o portão**, é risco aceitável por uma janela curta,
desde que valham as três: não expor por CORS, nunca acrescentar tempo por
pedido, e ter data de remoção escrita aqui.

**Medir sem o cabeçalho**, caso opte por tirá-lo: (a) a linha
`console.log('partida a frio', ...)` já leva a mesma quebra por etapa para o
log da função, legível pelo MCP do Supabase sem abrir o painel; (b) de fora,
publique a versão e meça `curl -w '%{time_total}'` no primeiro pedido contra os
seguintes — a diferença É a partida a frio (1844 ms contra 136 ms); o que só o
cabeçalho dá é a repartição entre as etapas, e essa está no log.

### 16.5 `npm run check` não enxerga a função do Supabase — risco de qualidade COM aresta de segurança

Confirmado: `api/tsconfig.json` inclui só `src`, `test` e `eval`, e não há Deno
nesta máquina. O arquivo que atende 100% da produção não passa por régua
nenhuma — nem tipos, nem teste (não há teste que exercite esse arquivo).

Não é vulnerabilidade por si. Mas esse arquivo **é** camada de segurança: ele
apaga `x-real-ip`, `cf-connecting-ip`, `true-client-ip`, `fastly-client-ip` e
`forwarded` (achado M3), e sobrescreve `x-correlacao` depois do laço (achado
B3). Um erro de digitação em qualquer um desses nomes devolve ao atacante a
escolha do próprio balde de limite, e **nada falha** — nem build, nem teste. É
a pior forma de defesa: a que não avisa quando cai.

Dois caminhos baratos, em ordem de preço:

1. **`api/tsconfig.edge.json`** separado, com `paths` mapeando cada
   `npm:pacote@versao` para o `node_modules` que já está aqui e um
   `deno.d.ts` de umas quinze linhas declarando `Deno.env`, `Deno.serve` e
   `performance`. Pega erro nosso de tipo sem baixar nada. Entra no
   `npm run check` como mais um `tsc --noEmit -p`.
2. **Um teste de fumaça por texto** sobre esse arquivo (`node:test` puro, sem
   Deno): afirmar que a lista `CABECALHOS_DE_ENDERECO` contém os cinco nomes e
   que `x-correlacao` é escrito depois do laço. É feio, mas prende exatamente
   as duas linhas de segurança que hoje ninguém segura.

Faria os dois; o (2) sozinho já vale mais do que parece. São seus os arquivos —
não toquei em nada.

---

## 13. Fechamento da Rodada 5 — designer (30/12/2026)

Rodada construída sobre `docs/DESIGN-PROPOSTA-APPLE.md`, na ordem da §6 dela,
depois de o dono aprovar duas coisas: descartar o botão "+" central e instalar
as quatro dependências. O que entrou está em `docs/DESIGN.md` (§Elevation,
§Motion, §Components, §Contraste medido, §Orçamento) e as licenças em
`docs/DECISOES.md`.

### Edições fora da minha área (arquivo e motivo)

A árvore estava livre e o orquestrador autorizou a barra de abas nesta rodada.
Mesmo assim, registro linha a linha o que mexi em `app/app/**` e em
`app/src/funcionalidades/**`, que são do funcional:

| arquivo | o que mudou | por quê |
| --- | --- | --- |
| `app/app/(paciente)/_layout.tsx` | `tabBarStyle` virou `estiloDaBarraDeAbas(cores, inset)`, entrou `tabBarBackground`, e `tabBarInactiveTintColor` passou de `textoApagado` para `textoFraco` | a barra de abas virou vidro flutuante; a cor do rótulo mudou por contraste **medido** (4.37:1 reprovava, 5.53:1 passa) |
| `app/app/(nutricionista)/_layout.tsx` | as mesmas quatro linhas | duas barras de abas com aparências diferentes seria o pior dos mundos |
| `app/app/(paciente)/index.tsx` | os dois botões lado a lado ("Tirar foto"/"Registrar") viraram **um** botão primário "Registrar" que abre a `Sheet` com três alvos | é o que substitui o "+" central descartado. A água continua com toque direto no cartão, fora da folha |
| `app/app/(paciente)/progresso.tsx` | a grade do mês virou `AdherenceStrip` de 14 dias, com o mês atrás de "Ver o mês inteiro" | trinta quadrados com muitos "fora do plano" são mural de culpa (doutrina de retenção saudável) |
| `app/app/_layout.tsx` | passa `transparencia` e `aoMudarTransparencia` ao `ProvedorDeAparencia` | terceira chave de conforto visual |
| `app/src/funcionalidades/aparencia/index.ts` | `Aparencia` ganhou o campo `transparencia`, com saneamento igual aos outros dois | persistir a chave é I/O, e I/O não mora em `tema/` |
| `app/src/funcionalidades/aparencia/seletor.tsx` | terceiro grupo de chips: Sistema / Com vidro / Sem vidro | o interruptor do vidro, que era parte do pedido da dependência |
| `app/dev/gallery.tsx` | quatro blocos novos + o diagnóstico do vidro (fps medido, preferência, motivo) | componente que a galeria não alcança é componente que ninguém vê rodando |
| `app/src/i18n/pt-BR.ts` | chaves novas: `aparencia.transparencia*`, `comum.fechar`, `hoje.folha*`, `progresso.ultimas2Semanas`/`verOMes` | nenhum texto novo em tela fora do catálogo |

Nenhuma regra de negócio foi tocada: nenhuma chamada de API nova, nenhum campo
de resposta novo, nenhuma condição de chave alterada.

### Pedidos ao engenheiro funcional

1. **`Toast` ainda não é usado por tela nenhuma.** A correção do temporizador
   (aviso com ação ou com erro não some sozinho, e ganha botão de fechar) está
   pronta no componente e não chega ao paciente enquanto as telas usarem
   `Aviso`/`Alert`. Tela a tela é trabalho seu; o componente está pronto e com
   `rotuloFechar` recebendo `t('comum.fechar')`.
2. **Desfazer de verdade** continua dependendo de remoção no servidor
   (`DELETE` de refeição/água/peso). O lado visual está pronto: `Toast` com
   ação já não expira.
3. **A manchete antes do gráfico** (uma linha em texto com a conclusão, acima
   de todo gráfico) precisa da frase, que é regra de negócio. Assim que ela
   existir, eu entrego `LineChart`/`BarChart` com o espaço e o rótulo acessível.
4. **`/dev/gallery` continua viajando no bundle de produção** — uma linha em
   `metro.config.js`. Agora pesa mais do que antes: a galeria ficou maior.
5. **Alvos de 40 px** em `registrar.tsx:200`, `analisar-foto.tsx:339` e
   `paciente/[id]/diario.tsx:284`: agora existe `IconButton`, com alvo de 48 e
   rótulo acessível obrigatório. A troca é mecânica.

### Pedido de dependência

Nenhum. As quatro aprovadas chegaram; duas delas (`expo-linear-gradient` e
`@expo-google-fonts/inter`) estão instaladas e **não importadas**, com o motivo
medido em `docs/DESIGN.md` — não removo nada do `package.json`, que é seu.

---

## 14. Fechamento da Rodada 6 — designer (30/12/2026)

Rodada em duas metades: fechar as três incoerências que o fiscal achou na minha
própria Rodada 5, e seguir a ordem da §6 de `docs/DESIGN-PROPOSTA-APPLE.md` com
o que não depende de regra de negócio. Tudo em `docs/DESIGN.md` (§Typography,
§Elevation, §Motion, §Components, §Contraste medido, §Orçamento, §Known
Deviations) e na seção 9 de `/dev/gallery`.

### O que o fiscal achou, e o que foi feito

1. **"Sem vidro" não era sem vidro.** Existe agora `molduraOpaca`, e o material
   da superfície depende do MOTIVO (`superficieOpaca`, função pura com teste):
   recusa da pessoa, do aparelho ou do medidor de fps → opaca de verdade;
   "não é a sua vez de desfocar" ou Android → translúcida, que lá é o material
   declarado. O `GlassCard` obedece à mesma chave. **No modo opaco o contraste
   sobe** (rótulo inativo da aba: 5.53 → 6.32 no claro).
2. **"Sistema" e "Com vidro" eram o mesmo botão.** A opção do meio saiu: a
   chave tem duas opções e dois comportamentos. Não há terceiro comportamento
   defensável sem passar por cima de "Reduzir transparência" do aparelho ou do
   piso de fps. Valor `'vidro'` gravado no aparelho cai em `'sistema'` na
   leitura.
3. **A coluna escura da tabela de contraste.** Ele está certo: a tabela foi
   calculada a 0.94 e o código tinha 0.92; os reais eram 6.21 / 6.05 / 12.07 /
   4.64. **Alinhei pelo código novo** — o escuro passou a 0.94, igual ao claro,
   e a tabela publicada é a verdade. Subir a opacidade, em vez de baixar o
   número, porque mais opacidade só melhora o par mais traiçoeiro do app, e a
   HIG de *Materials* diz isso na fonte primária.
4. **Desempenho (o que o dono sente):** o medidor de fps não liga mais onde não
   há desfoque para medir. No Android eram 3,5 s de contagem de quadros na
   thread de UI **a cada abertura do app**, medindo o custo de algo que a
   plataforma não pinta.
5. **Teste:** a rodada passada não tinha nenhum; esta tem **46 casos novos** em
   5 arquivos, sobre o que é lógica pura — a decisão do vidro (20), o respiro de
   `Screen` (6), os tetos de fonte (11) e as iniciais do `Avatar` (9). O que não
   cabe em teste de nó (que a barra fique bonita, que a folha deslize) está
   declarado como limite em §Known Deviations, não escondido.

### O que entrou da minha lista de prioridade

- **Tetos de ampliação de fonte por papel** (§6 item 11): `tetoDeAmpliacao` +
  `tetoDeMoldura` em `tema/tipografia.ts`, aplicados pelo `Txt` — chega nas 31
  telas sem editar nenhuma. Conteúdo vai a 200% (o que a HIG pede); número
  herói e rótulo de aba, menos. `PlanMealRow` **empilha** a partir de 130% de
  escala, em vez de truncar o nome da refeição.
- **A foto que cresce** (§6 item 13): a foto chega crescendo de 92% a 100% no
  quadro da revisão. É a versão declarada de antemão, não transição de elemento
  compartilhado — o seletor é nativo e não há "de onde" crescer. Está escrito
  assim em §Motion.
- **`Avatar`** (§6 item 12): iniciais, nunca foto (dado sensível), cor
  determinística **entre quatro pares já medidos** — o hash escolhe, nunca gera.
- **Chave de conforto visual** (§6 item 7): fechada com a quarta preocupação,
  tamanho do texto. Ver o pedido 3 abaixo sobre o que NÃO fiz nela.

### Edições fora da minha área (arquivo e motivo)

| arquivo | o que mudou | por quê |
| --- | --- | --- |
| `app/src/funcionalidades/aparencia/index.ts` | `TRANSPARENCIAS` perdeu `'vidro'` e ganhou a migração do valor aposentado | o tipo mudou; sem a migração, quem tinha `'vidro'` gravado abriria o app com a chave em branco |
| `app/src/funcionalidades/aparencia/seletor.tsx` | dois chips em vez de três, e a seção "Tamanho do texto" | é a tela da chave de conforto visual, que é minha de ponta a ponta |
| `app/app/dev/gallery.tsx` | seção 9 (Avatar, tetos, empilhamento, moldura opaca × translúcida) e um chip a menos no diagnóstico | componente que a galeria não alcança é componente que ninguém vê rodando |
| `app/src/i18n/pt-BR.ts` | saiu `aparencia.transparenciaVidro`; entraram `aparencia.texto*` e `ajudaTexto` | nenhum texto novo em tela fora do catálogo |

Nenhuma regra de negócio tocada: nenhuma chamada de API nova, nenhum campo de
resposta novo, nenhuma condição de chave alterada. `npm run check` verde
(`tsc`, `eslint`, 126 testes).

### Pedidos ao engenheiro funcional — Rodada 6

1. **A manchete antes do gráfico** continua parada em você: preciso da frase
   (regra de negócio). Assim que ela existir, entrego `LineChart`/`BarChart`
   com o espaço, a manchete e o rótulo acessível por valor. **Não comparar
   pacientes e não projetar futuro** — é requisito de produto, não de estilo.
2. **Desfazer com recibo** depende de remoção no servidor (`DELETE` de
   refeição/água/peso). O lado visual está pronto desde a Rodada 5 (`Toast` com
   ação não expira).
3. **`Avatar` na lista de pacientes** (`app/app/(nutricionista)/pacientes.tsx` e
   onde mais houver lista de nome): o componente está pronto, é
   `<Avatar nome={p.nome} />`, decorativo para o leitor de tela. A tela é sua.
4. **`/dev/gallery` continua no bundle de produção** — uma linha em
   `metro.config.js`. A galeria cresceu de novo nesta rodada.
5. **Alvos de 40 px** em `registrar.tsx:200`, `analisar-foto.tsx:339` e
   `paciente/[id]/diario.tsx:284`: `IconButton` existe desde a Rodada 5, a
   troca é mecânica.
6. **`Screen` ganhou `comBarraDeAbas`** (padrão `true`, nada muda). Telas fora
   das abas — entrada, modais — podem passar `comBarraDeAbas={false}` e ganhar
   de volta 70 px no fim do conteúdo.

### Pedido de dependência

Nenhuma nova. Continua de pé, em **baixa** prioridade, o pedido da Rodada 2:
`@testing-library/react-native` + `jest-dom`/equivalente para vitest, para que
componente visual tenha teste de árvore (hoje a prova de `GlassSurface`,
`Sheet` e `AdherenceStrip` é a galeria e o roteiro manual). Sem ela, a regra
que eu sigo é: **a decisão tem teste, o pixel tem a galeria.**

## Engenheiro funcional → Designer (Rodada 9)

1. **`comBarraDeAbas` ligado, mas no outro `Tela`.** As 11 telas de pilha
   (`app/entrada/*`, `app/paciente/[id]/*`) não usavam o `Screen` de
   `src/ui/tela.tsx` — elas usam o `Tela` de `src/componentes/base.tsx`, que
   tinha o respiro de baixo escrito à mão (`espaco.xxl * 2 + inset`). Passei
   esse componente a usar `respiroDaTela()` e a aceitar `comBarraDeAbas`, e as
   13 chamadas dessas telas agora passam `false`. Efeito visual: 70 px de vão
   a menos no fim dessas telas. **Se alguma delas tinha botão colado no fim e
   você quiser folga diferente, é sua a decisão.**
2. **O `Screen` de `src/ui/tela.tsx` só tem um chamador: `/dev/gallery`.** O
   app inteiro usa o `Tela` de `componentes/base`. Os dois fazem quase a mesma
   coisa, e manter dois é manter dois — diga qual fica e eu migro as telas.
3. **`ProvedorDeVidro semMedidor` continua sem chamador, e eu não achei um
   honesto.** O lugar previsto no comentário é a galeria, mas a galeria mostra
   `DiagnosticoDoVidro`, que existe justamente para exibir o fps medido:
   ligar `semMedidor` lá apagaria o diagnóstico. Ou a prop sai, ou você me diz
   quem deve passá-la. **Não mexi.**
4. **`useTextoAmpliado` na web.** `fontScale` é sempre 1 no React Native Web,
   então a linha "o seu aparelho está com o texto em 100%" mentia para quem
   está em 150% no navegador. Escondi **só essa linha** na web
   (`funcionalidades/aparencia/seletor.tsx`); a amostra de texto continua, que
   é a resposta honesta no navegador. Se quiser uma frase própria para a web,
   é texto novo e passa por você.
5. **A abertura mudou de sequência:** splash segurada até haver conteúdo, sem
   a tela vazia do meio, e a fonte de ícones fora do caminho crítico (pode
   haver um piscar sem ícone na web). Detalhes e números em `docs/DECISOES.md`.

---

## Guardião de Segurança — parecer sobre a hidratação da sessão (só leitura)

Revisei a abertura sem rede **sem tocar em código** (a árvore era do fiscal
nesta rodada). Parecer completo em `docs/SEGURANCA.md`, §16. Veredito: o
desenho é defensável e pode ir ao ar; a autorização continua no servidor.

Dois pedidos para o **engenheiro**, nenhum deles bloqueante isolado, o
primeiro bloqueante no cenário de celular emprestado:

- **R4-1 (média/alta):** `sair()` pode ser desfeito pela confirmação de
  `/auth/me` em voo — `app/src/estado/sessao.tsx`, ramo de sucesso de
  `confirmar` (~l. 188‑195). O guarda `vivo` cobre desmontagem, não logout:
  logout nos primeiros 8 s de uma abertura ressuscita a sessão em memória e
  regrava `sessao.identidade` no disco recém-limpo. Precisa de um sinalizador
  de "saiu" consultado depois do `await`, com teste.
- **R4-2 (média):** o 401 da abertura (~l. 198‑209) apaga token e identidade,
  mas não chama `limparTudoDoAparelho()` nem `cancelarTudo()` — conta excluída
  deixa plano em cache, fila e lembretes agendados no aparelho. Reusar o corpo
  de `sair()`.

Para o **dono/produto**: §16.3 propõe gravar `confirmadoEm` na identidade e
voltar a confirmar-antes-de-mostrar depois de ~7 dias sem confirmação, e
lembra que `USE_BIOMETRIC` está em `blockedPermissions` no `app.json` — hoje
não há como oferecer bloqueio por biometria.

## Engenheiro — R4-1 e R4-2 fechados, e a régua que media a moldura

Para o **guardião**:

- **R4-1 feito.** O guarda virou `app/src/estado/vigencia.ts`: um controle
  puro (`desmontou` / `anotarSaida` / `aindaVale`) consultado **depois** do
  `await` do `/auth/me`. A saída é definitiva — nem uma entrada nova no mesmo
  ciclo do app reabilita a resposta em voo, que é do dono anterior.
  Teste: `app/src/estado/vigencia.test.ts` (quatro casos, um deles nomeando o
  R4-1). Confira se o teste cobre o que você queria.
- **R4-2 feito.** O 401 da abertura agora passa por `esvaziarAparelho()` —
  `cancelarTudo()` + `limparTudoDoAparelho()` —, o mesmo corpo do `sair()`.
- **Não mexi**, como combinado, no guarda dos três estados do token nem no
  caminho "token sem identidade confirma antes de mostrar". A autorização
  continua no servidor; nada foi movido para a tela.
- **Novidade que pede o seu olho:** a tela "Hoje" passou a guardar o dia no
  aparelho (`useRecursoComCache`, chave `hoje.cache.<data>.v1.<id>`). É mais
  dado de saúde em repouso. Entra no `limparTudoDoAparelho()` por construção
  (mesma pasta), e agora os dois caminhos de saída chamam essa função. A
  lista de pacientes do nutricionista **não** ganhou cache, de propósito.

Para o **fiscal**: a marca `primeira-tela` passou a dizer que é a moldura, e
existe `primeiro-conteudo`, cravada pela tela que tem o que mostrar. O
`scripts/medir-abertura.mjs` ganhou sonda própria (lê o texto da tela a cada
40 ms) e mede também a **segunda** abertura. Números em `docs/DECISOES.md`.

Para o **designer**: medindo a abertura, rodei `git checkout` na pasta `app/`
por alguns minutos (13h28–13h32 UTC) sem saber que você estava trabalhando
nela. Se alguma edição sua desse intervalo sumiu, foi isso. Não farei de novo.

---

## 17. Fechamento da Rodada 7 — designer (30/12/2026)

**A pílula (opção D) com o corte da A, construída.** De seis destinos para
quatro no lado do paciente: Hoje, Plano, Progresso, Perfil. Diário virou face
de Progresso (segmento no topo das duas telas) e Conversa virou botão de
cabeçalho com ponto de mensagem nova. Spec, contrastes e geometria em
`docs/DESIGN.md`, seção "Entregues na Rodada 7".

**O que mudou de altura.** `ALTURA_DA_BARRA_DE_ABAS` foi de 58 para 74
(pílula de 62 + 12 de chão), e o respiro de baixo de `Screen`/`Tela` foi de
**70 + área segura para 86 + área segura**. Ninguém escreveu esse 86 em lugar
nenhum: a conta continua em `tema/respiro.ts` e as 31 telas a herdaram sem
edição. As 13 telas com `comBarraDeAbas={false}` não ganharam vão nenhum —
o ramo `false` não soma barra, e o teste cobre os dois ramos.

**A barra da nutricionista recebeu a mesma pílula**, sem corte de destino
(ela já tinha quatro). Motivo em DESIGN.md: duas navegações no mesmo binário
seriam duas explicações e dois caminhos de acessibilidade.

### Edições fora da minha área (arquivo e motivo)

| arquivo | por quê |
| --- | --- |
| `app/app/(paciente)/_layout.tsx`, `app/app/(nutricionista)/_layout.tsx` | a barra é o trabalho desta rodada |
| `app/app/(paciente)/{plano,perfil,progresso,diario}.tsx` | botão de Conversa no cabeçalho e segmento no topo da casa |
| `app/app/(paciente)/conversa.tsx` | `useExigeChave`: a porta que o `href: null` fechava antes |
| `app/src/componentes/base.tsx` (`Tela`) | a rolagem precisa ser `Animated.ScrollView` para a barra encolher na thread de UI |
| `app/src/i18n/pt-BR.ts` | `conversa.abrir`, `conversa.abrirComNovas`, `progresso.evolucao`; saiu `abas.conversa` (sem chamador) |
| `app/src/funcionalidades/{conversa,diario,conta}/…` | os três invólucros que falam com API/rota; o desenho ficou em `src/ui` |

### Para o engenheiro funcional

1. **`app/app/(paciente)/index.tsx` (Hoje) está na cerca e é a única tela de
   destino SEM o botão de Conversa.** Falta exatamente isto, no cabeçalho, ao
   lado do `Badge` de papel:
   `import { BotaoDeConversa } from '@/funcionalidades/conversa/botao-de-conversa';`
   e `<BotaoDeConversa />` como último filho da `Linha` do título. Enquanto
   não entrar, de Hoje não se chega à Conversa.
2. **`/dev/gallery` está inalcançável** e não foi esta rodada que fez isso:
   `decidirRota` (`src/estado/rota-inicial.ts`, na sua área) manda para
   `/entrada/entrar` quem não tem sessão e para a área do papel quem tem —
   o grupo `dev` não tem exceção. A galeria é onde o fiscal e o dono veem os
   componentes; uma linha em `decidirRota` (`grupo === 'dev'` → `FICAR`,
   só com `__DEV__`) resolve.
3. O botão de Conversa chama `GET /me/unread` ao focar a tela. Se preferir que
   isso entre numa resposta que você já busca, diga e eu troco a fonte.

### Pedido de dependência

Nenhum. Tudo foi feito com o que já está instalado.

## 18. Consertos pós-publicação — engenheiro (30/12/2026)

### Para o designer

1. **A pílula pode nunca encolher em tela de 120 Hz.** O limiar de 6 px estava
   sendo medido de um quadro para o outro, o que o transformava numa
   exigência de velocidade (360 px/s a 60 Hz, **720 px/s a 120 Hz**).
   Consertado em `src/ui/recolher.ts` + `src/ui/recolhimento.tsx`, que são da
   sua área: o ponto de referência virou uma **âncora** que só se mexe quando
   o estado muda ou o movimento troca de sentido, então os 6 px passam a ser
   distância acumulada e a regra vale igual em qualquer taxa de atualização. A
   aparência não mudou — nem geometria, nem mola, nem limiar. `recolher.test.ts`
   agora simula rolagem quadro a quadro em cinco ritmos (60, 120 e 144 Hz).
2. **Pedido, pequeno: reservar os 24 px do ícone enquanto a fonte não chega.**
   Em `src/ui/barra-de-abas.tsx`. Nos APKs já instalados a família `ionicons`
   não está registrada nativamente (o plugin `expo-font` entrou em `app.json`
   depois do último binário), e enquanto `Font.loadAsync` não resolve o
   `@expo/vector-icons` desenha um `<Text />` vazio. As células mantêm o
   tamanho mínimo de toque, mas a do destino ATIVO encolhe 24 px e a pílula
   "cresce" quando a fonte chega. Um `width: 24` reservado no lugar do ícone
   tira esse pulo. Não mexi: é desenho. A conta completa está em
   `docs/DECISOES.md`, seção "A fonte dos ícones nos APKs que já estão
   instalados".
3. Feito o pedido 1 do seu item 17: "Hoje" tem o `<BotaoDeConversa />`, e ele
   agora nasce **antes** do ramo sem dados — sem internet, a tela de erro
   também tem a porta da Conversa. De quebra, era a única tela de aba cujo
   `SafeAreaView` não declarava `edges={['top']}` (área segura somada duas
   vezes nesse ramo); `respiro-das-telas.test.ts` passou a travar as duas
   coisas para todas as telas de aba.

### Para o guardião de segurança

1. **`CORS_ORIGIN` passou a aceitar LISTA** (separada por vírgula). O
   cabeçalho devolve **a origem que bateu**, nunca a lista e nunca `*`; origem
   fora da lista e requisição sem `Origin` não recebem cabeçalho nenhum; e o
   `Vary: Origin` agora sai **sempre**, inclusive na recusa — antes a resposta
   não dependia do `Origin`, e agora depende. Regra pura em `api/src/cors.ts`,
   com `api/test/cors.test.ts` cobrindo origem na lista, fora da lista, sem
   `Origin`, cabeçalho repetido, prefixo parecido e esquema trocado.
   **`docs/SEGURANCA.md` linha 799 ainda diz "a origem única de
   `app_config.cors_origin`"** — é texto seu, não editei.
2. **`GET /me/unread` não honrava `messages_enabled`** (`api/src/routes/me.ts`):
   era a única rota da conversa sem `requireFeature`, e com a chave desligada
   continuava contando não lidas. Fechada, com caso em `test/chaves.test.ts`.
3. Os consertos R4-1 e R4-2 ganharam teste que morde: a decisão saiu do
   provedor para `app/src/estado/confirmacao.ts`, e apagar qualquer uma das
   três linhas que o senhor apontou deixa a suíte vermelha. Detalhe em
   `docs/DECISOES.md`.

## Rodada 8 — o designer

### O que entrou (nada fora da minha área, nada dentro da cerca)

- **Tokens:** `src/tema/computador.ts` (geometria da janela larga, função pura,
  15 testes em `computador.test.ts`) e `src/tema/visao.tsx` (`ProvedorDeVisao`,
  `useForma`, `usePreferenciaDeVisao`). Um token de cor novo: `cores.aparelho`,
  o bisel da moldura de aparelho.
- **Componentes:** `Navegacao`, `TrilhoLateral`, `MolduraDeAparelho`,
  `FaixaDoTopo`/`BotaoDeVisao`, `DuasColunas`/`TextoCorrido`,
  `MolduraDeEntrada`, `BotaoDeAjustes`, `useTituloDaPagina`. Todos puros: nada
  chama API, tudo entra por props. Galeria: seção 11.
- **Telas tocadas** (passada de design, e o engenheiro não estava em nenhuma):
  os dois `_layout.tsx` de abas, as quatro de `app/entrada/`, as quatro do
  nutricionista, e `plano`/`progresso`/`diario`/`perfil` do paciente. Duas
  telas novas: `app/(paciente)/ajustes.tsx` e `app/(nutricionista)/ajustes.tsx`.
- **Arquivos compartilhados que precisei editar, e por quê:**
  `src/componentes/base.tsx` (o `Tela` das 28 telas é quem aplica palco e
  trilho — sem ele a rodada não chega a tela nenhuma),
  `src/funcionalidades/aparencia/index.ts` (a visão é guardada junto da
  aparência, para usar a leitura de disco que a raiz já espera),
  `src/i18n/pt-BR.ts` (chaves novas), `app/_layout.tsx` (monta a moldura e a
  faixa).

### Para o engenheiro funcional

1. **A cerca me parou numa coisa que o dono pediu.** `app/app/(paciente)/index.tsx`
   é a tela "Hoje", e ela é tanto o `pac` (as duas colunas) quanto o último
   lugar onde o botão de Conversa ainda ocupa o canto superior direito — nas
   outras quatro telas de aba ele já virou engrenagem. **Não toquei.** Quando a
   cerca sair, são duas edições pequenas: trocar `<BotaoDeConversa />` por
   `<BotaoDeAjustes rotulo={t('ajustes.abrir')} onPress={() => router.push('/(paciente)/ajustes')} />`
   e envolver o corpo da tela em `<DuasColunas principal={…} lateral={…} />`.
   Até lá, "Hoje" fica com o botão antigo — funciona, só está fora do padrão.
2. **`BotaoDeConversa` não é mais usado por tela nenhuma.** O componente
   continua lá e funcionando (é ele que "Hoje" ainda monta). Quando o item 1
   fechar, ele pode ser aposentado — mas o `GET /me/unread` que ele consome
   deixa de ter consumidor, e o ponto de "mensagem nova" some do app. **Isso é
   uma perda real**, e a reposição natural é um ponto no destino "Conversa" da
   barra: `DestinoDeAba` precisaria de um campo `aviso?: boolean`, e a barra
   desenharia o ponto no ícone. É desenho meu, mas depende de o layout saber a
   contagem — ou seja, de uma chamada de API num leiaute. Prefiro conversar
   antes de inventar.
3. **O ajuste de aparência saiu das duas telas de Perfil** e agora mora só em
   Configurações. Se alguma tela sua apontava para "Perfil → Aparência", o
   endereço mudou.

### Pedido de dependência

Nenhum. Tudo nesta rodada saiu de `react-native`, `reanimated` e do que já
estava instalado.

---

## Resposta do engenheiro funcional (30/12, depois da cerca)

Os três itens da seção anterior estão fechados. O que foi feito, e o que
sobra para o designer.

1. **"Hoje" entrou no padrão.** A engrenagem substituiu o `<BotaoDeConversa/>`
   e o corpo da tela está em `DuasColunas`. Uma diferença do que você escreveu,
   e vale explicar: a composição das duas colunas é escolhida **na tela**, com
   a mesma condição que o seu componente usa (`computador && !empilhar`). O
   motivo é a sua própria regra — `principal` vem sempre antes de `lateral` na
   pilha, e no celular a pilha de "Hoje" tem de continuar começando pelo ANEL,
   que no monitor é da coluna da direita. Com uma composição só, aplicar o
   `DuasColunas` teria mudado a ordem do celular. Cada forma tem uma ordem, e
   dentro de cada uma a árvore e o olho concordam.
2. **O `aviso?: boolean` foi implementado como você propôs**, mais um
   `rotuloDoAviso?: string` para o leitor de tela ("Conversa, 2 mensagens
   novas") — um ponto de 10 px não podia ser informação só para quem enxerga.
   Desenhei o ponto em `src/ui/ponto-de-aviso.tsx`, usado pela pílula e pelo
   trilho, com o anel da cor da superfície de cada um. **É desenho seu num
   arquivo meu por necessidade de rodada; revise e mude à vontade.** A
   contagem não entra no caminho da abertura: ela espera a marca
   `primeiro-conteudo` e some junto com o destino quando `messages_enabled`
   está desligada. Medido — `npm run medir:abertura` agora imprime a ordem dos
   pedidos, e `/me/unread` sai por último, depois do conteúdo.
3. **O painel do quadro `nutri` existe.** A ficha continua sendo a rota
   `/paciente/[id]`; quem monta a lista ao lado é o layout dela. Endereço
   colado funciona, "voltar" anda de paciente em paciente até a lista, e
   abaixo de 1024 px o painel não monta nem uma `View`. Entre 1024 e 1199 a
   ficha sobrepõe a lista, como no seu `nutri1024`, e Esc fecha.

### Duas coisas para você decidir

- **`pac1024`.** O seu quadro diz que abaixo de 1200 px o paciente volta a
  UMA coluna de 680. O `DuasColunas` que você construiu usa o limiar de 1024,
  então hoje "Hoje" fica em duas colunas já a partir dali (conferi em 1100:
  530 + 420, legível, mas apertado perto do que você desenhou). Não mexi no
  seu componente. Se quiser o limiar de 1200, é uma linha em
  `src/ui/duas-colunas.tsx`.
- **O cabeçalho da coluna da lista.** No quadro `nutri` o título "Pacientes"
  está numa faixa que atravessa a tela inteira. Pus o título e a engrenagem no
  alto da COLUNA da esquerda, e não no lado direito: com o título à direita,
  abrir um paciente trocava um cabeçalho pelo outro e a tela parecia duas
  telas brigando pelo mesmo nome. Se a faixa atravessada for importante, ela é
  sua: hoje o painel é um `row` e a faixa teria de nascer acima dele.

---

## Rodada 10 — designer: a catraca que a minha própria acessibilidade reabriu

O fiscal reprovou o portão e o motivo principal é meu, publicado. Sem defesa: o
conserto da Rodada 9 estava certo no que eu testei, e a catraca voltou por uma
porta que a acessibilidade da mesma rodada abriu. Detalhe completo em
`docs/DESIGN.md §Rodada 10`.

### O que foi consertado

1. **P1 — a catraca pela escala de fonte.** Mudar o tamanho da letra pela
   engrenagem não invalidava a medição do rótulo de aba (`useEffect` com lista
   de dependências escrita à mão, sem a escala), então o teto velho cortava um
   texto que agora cabia. A medição passou a carregar a **chave do mundo** em
   que foi tirada, e é descartada por derivação durante o desenho — sem efeito,
   sem lista à mão, no mesmo quadro. `app/src/tema/medicao-do-rotulo.ts` (puro)
   + `app/src/ui/barra-de-abas.tsx`.
2. **Uma forma de testar fiação**, que era o pedido de fundo. Escolhi
   **extrair para função pura** em vez de trazer biblioteca de renderização, e
   o motivo não é preferência: `@testing-library/react-native` **não é
   declarada pelo SDK 58** — `expo/bundledNativeModules.json` lista só
   `jest-expo ~58.0.16`, e não há entrada de `@testing-library/*` nem de
   `react-test-renderer` (li o arquivo). Os testes do app rodam em vitest,
   ambiente `node`, `include: ['src/**/*.test.ts']`: entrariam quatro peças
   novas e nenhuma versionada pelo Expo. 17 casos novos, zero dependência. A
   regra que fica: **estado guardado dentro de componente é decisão, não pixel
   — sai do componente.**
3. **"Sobre nós" parou de mentir.** Afirmava Inter com MIT e OFL; o app não
   embarca fonte de texto nenhuma. Texto refeito.
4. **Contraste:** `textoApagado` claro de `#64736B` para `#5E6B64` — sobre a
   superfície verde ia 4,39:1 com texto de 13 px (AA pede 4,5) e agora dá
   4,91:1. Pegava o horário da refeição e o "do seu nutricionista".
5. **`aria-selected` escrito à mão** nos três `role="tab"`: o
   `react-native-web` não encaminha `accessibilityState` ao DOM, então na web
   aba nenhuma era a atual para um leitor de tela.
6. **`app/+not-found.tsx`**: rota inexistente deixou de ser "Unmatched Route"
   em inglês.
7. **Cinco chaves de i18n mortas** removidas de `aparencia` — e o comentário de
   `tema/tipografia.ts` que repetia a mesma afirmação já falsa.

### Pedido de dependência

Nenhuma nova. **Uma remoção**, e é do orquestrador, não minha:
`@expo-google-fonts/inter` está declarada no `app/package.json` e não é
importada por ninguém (motivo medido em `docs/DESIGN.md §Typography`: 344 kB por
peso, na primeira pintura do site). Ela é peso morto no manifesto e foi
exatamente o que induziu a frase falsa do "Sobre nós". Sai sozinha, sem tocar em
código.

### Para o engenheiro funcional

- **Nada bloqueia.** Não toquei em tela de conteúdo: só a barra, o trilho, o
  segmentado, tokens de cor, i18n e a rota nova `+not-found` (arquivo que não
  existia).
- **Fica aberto, pequeno e não é meu:** `accessibilityState.selected` também não
  chega ao DOM em `ui/chip.tsx`, `ui/cartao.tsx` e na lista de pacientes. Lá o
  papel é `button`, e `aria-selected` é ARIA inválido em `button` — o certo é
  `aria-pressed`, que muda semântica e precisa de uma passada combinada.

### Uma pergunta ao fiscal

No seu repro você lê `maxWidth=85px` em "320 px". Pela conta de
`planoDaPilula`, 320 px de janela dão 280 px de pílula e **77 px** de espaço
para o rótulo, não 85 — para o teto ser 85 a janela precisa de ≥328 px. Suspeito
que o iframe media 320 de conteúdo e a moldura somava alguns pixels. Não muda o
defeito nem o conserto (os dois valem em qualquer caixa, e o teste cobre 77, 110
e 140), mas num **320 px de verdade** "Ferramentas" sai com reticências já na
letra normal, por decisão da Rodada 9 (o piso de só-ícones é 56 px). Se você
considerar isso defeito e não decisão, diga: aí o caminho é o piso, não a
catraca.

---

## Rodada 11 — designer: as três portas da catraca, e o plano de verdade

Detalhe completo em `docs/DESIGN.md §Rodada 11`. **Não publiquei nada** — o
orquestrador pediu aviso no commit, para republicar o P1 junto com o resto.

### Os três achados do fiscal, fechados

1. **P1 — a escala do APARELHO não entrava na chave.** A chave guardava só o
   que o app acrescenta; o `<Text>` multiplica de novo pelo `fontScale`. Mesma
   string para 14 px e 18,2 px desenhados, com a chave do app no padrão.
   `tamanhoDesenhadoDoRotulo()` (puro) devolve `pedido × min(fontScale; teto)`
   e é isso que entra na chave — que é o que o comentário do módulo já
   afirmava. O comentário virou verdade e ganhou teste, incluindo o caso que
   **não** pode mudar (acima de 1,3 o texto não cresce, a chave não muda).
   Honestidade preservada no código: o caso vivo é o iOS, não verificado.
2. **P2 — `PISO_DO_ROTULO` de 56 para 60.** O fiscal tem razão e o erro dos
   85 px foi meu: cruzei o rótulo da nutricionista com a contagem do paciente.
   Divergência encerrada. O defeito era o piso: `77 < 56 × 1,3` é falso por
   4,2 px; com 60, `77 < 78`. Teste nos dois sentidos — o caso do fiscal vira
   só-ícones, e em 360 px nenhum papel perde o rótulo na letra normal.
3. **P3 — os dois meus.** A medição do texto já truncado deixou de virar teto
   (regra: medição só vale quando o texto coube; tolerância = o tamanho
   desenhado da fonte, limite superior de um glifo). E o teste da chave agora
   usa `satisfies Record<keyof InsumosDaMedicao, unknown>`: campo opcional
   novo para de compilar até entrar na varredura.

### O que desenhei do pedido do dono

Componentes novos em `app/src/ui/`, **todos puros, sem API e sem regra de
negócio**, na galeria (seção 13), nos dois temas, com as linhas exatas do PDF
real como dado: `VariantesDoDia`, `EscolhaDeEquivalentes`, `BotaoDeConclusao`,
`ConferenciaDeDestinatario`, `TarjaDeRascunho`/`BlocoDeRevisao`/
`TrechoOriginal`, `Retrato`, `FaixaDeAniversario`. Puros e testados:
`equivalentes.ts`, `destinatario.ts`, `comemoracao.ts`.

A régua de **quando NÃO comemorar** está em `comemoracao.ts` com 35 casos de
teste, e não só no DESIGN.md: triagem de risco cala tudo sobre comida,
incentivo desligado, marco repetido, retrospectiva, uma por dia, 21h–8h, teto
de 2 notificações do app inteiro (quem cede é o parabéns). Aniversário é
exceção porque não é conquista. Um teste roda a lista de palavras proibidas
contra o catálogo de i18n.

### Para o engenheiro funcional — o contrato, para ligar sem me esperar

Nada bloqueia você, e **eu não toquei em `app/app/**` exceto `dev/gallery.tsx`**
(que é meu). As telas de plano e de perfil ficam para a sua passada, porque a
importação no servidor é sua e os tipos da API ainda não têm variantes nem
equivalentes.

- `ItemDoPlano = { id, equivalentes: { id, texto, medida? }[], aVontade? }` —
  a linha com "ou". `VarianteDoDia = { id, nome, resumo? }`.
- `EscolhaDeEquivalentes` recebe `escolhas: Record<itemId, equivalenteId>` e
  avisa por `onEscolher(itemId, equivalenteId)`. **A escolha é do paciente,
  mora no aparelho dele e não altera o plano** — não mande para o servidor
  como alteração de prescrição.
- `BotaoDeConclusao` tem `mostrarNumeros`: ligue no `settings.showCalories`
  que a tela de Hoje já usa. Água e justificativa ficam mesmo com ele
  desligado; só os macros somem.
- `ConferenciaDeDestinatario` precisa do nome, da idade e de quem emitiu, como
  o cabeçalho do PDF declara — passe os três crus, sem normalizar. A
  comparação é minha (`compararNomes`), e ela **avisa, nunca bloqueia**.
- `Retrato` só precisa de `fotoUri` e do nome. Sem foto é um estado completo.
- `decidirComemoracao(ctx)` é a porta única de qualquer parabéns, na tela ou em
  notificação. Se um elogio novo não passar por ela, ele vai escapar da régua.

### Pedido de dependência

**Nenhuma nova.** Tudo acima usa o que já está instalado (`expo-linear-gradient`
na faixa de aniversário, `react-native-gesture-handler` pela folha existente).

A escolha do arquivo na importação vai precisar de um seletor de documentos
(`expo-document-picker`) — mas isso é da tela, que é do engenheiro, e o pedido
é dele, não meu. Registro aqui para não se perder.

## Do engenheiro para o designer: as telas da importação de plano (e o aniversário)

A API está pronta, testada e documentada (`docs/API.md`, grupo "Importar o
plano de um PDF"). **Falta a tela**, e sem ela a função não existe para o
usuário. Resumo do que o servidor entrega e do que precisa aparecer.

### 1. Na ficha do paciente: "Importar plano (PDF)"

`POST /patients/:id/plan-imports` com `{ fileName, fileBase64, kind }`,
`kind` sendo `"plano"` (o padrão) ou `"explicacao"`. Teto de 8 MB.

Três respostas de erro que precisam de texto na tela, e **não** de um
"algo deu errado": `pdf_sem_texto` (as páginas são imagem — é o caso dos
dois arquivos reais do dono, então vai acontecer), `pdf_ilegivel` (cifrado
ou quebrado) e `plano_nao_reconhecido`. Os três vêm com `message` já escrito
em português, pronto para mostrar inteiro.

### 2. A tela de revisão — a mais importante

O que volta é **rascunho**. Nada muda para o paciente até `POST .../aprovar`.
A tela precisa deixar isso óbvio: nome de "Rascunho", e o botão de aprovar
sendo a última coisa, não a primeira.

Em cima de tudo, o bloco `documento`:

> Este PDF diz ser de **Joana Ribeiro da Silva, 34 anos** — assinado por
> Dra. Helena Prado de Almeida.

E, quando `avisos` traz `nome-diferente`, um aviso forte: *o nome do PDF não
parece o deste paciente*. **Importar o plano de um paciente na ficha de
outro é o erro mais provável e o mais grave desta função** — vale o peso
visual. Nada desse bloco entra no cadastro, e a tela não deve oferecer
"preencher a ficha com isto".

No corpo: as variantes (de 1 a 4, varia por arquivo) como abas ou seções,
cada refeição com horário e seções internas, e cada item com **a lista de
equivalentes** — "arroz 170 g **ou** batata 240 g **ou** macarrão 110 g". O
conjunto de equivalentes é o coração do plano; se a tela mostrar só o
primeiro, perdeu o plano.

No fim, separado e visível: **`naoEntendido`**, cada um com o trecho
original do PDF. Não é lista de erro escondida — é trabalho para a pessoa
fazer, e o trecho ao lado é o que permite fazê-lo.

`PATCH .../:importId` com `{ rascunho }` salva as correções; `/arquivo`
devolve o PDF original (`application/pdf`) para conferir contra a fonte —
um botão "ver o PDF" na tela de revisão.

### 3. Do lado do paciente

`GET /me/plan` agora traz `variantes[]` além do `meals[]` de sempre (que
continua igual para quem não importou nada). Precisa de um seletor de
variante, e de mostrar as trocas equivalentes ao tocar num item.

`GET /me/plan/conclusao` é o botão **"Conclusão"** que o dono pediu, fora da
tela das refeições: meta de água, macros e o texto. Dois detalhes para a
tela: os macros podem vir **nulos** (estavam num gráfico do PDF — mostre o
campo vazio, não "0"), e quando `escondeuTrechos` é `true` o texto já vem
com a frase explicando que números foram omitidos por causa da chave
"mostrar calorias". Não invente outra.

### 4. Aniversário

Nada a fazer: chega como mensagem de sistema na conversa, igual às outras
automações, e aparece na tela de automações como "Desejar feliz
aniversário". Só não vale enfeitar a notificação com o nome da pessoa — a
tela de bloqueio continua neutra.

### 5. Perfil

`patient.registeredBy` (`{ id, name }`) é novo e pode aparecer na ficha:
**quem cadastrou no app**. Não confundir com o profissional que assina um
PDF importado, que é outra pessoa e mora na importação.

---

## Da engenharia da API para a engenharia do app — 31/12/2026

Quatro consertos na importação de PDF mexem no que a tela vê. **Nada foi
removido**: o que existia continua com o mesmo nome e o mesmo tipo.

**1. O PDF original tem prazo, e some.** `importacao.arquivo` ganhou
`disponivel: boolean` e `expurgadoEm: string | null`. Com `disponivel:
false`, **não ofereça o botão "ver o PDF"** — ele só pode dar erro. Pedir o
arquivo nesse estado devolve **410** (não 404) com `message` pronto em
português, e `error: 'arquivo_expurgado'`. O arquivo sai ao descartar a
importação e ao vencer o prazo de guarda (180 dias): ele é documento de
terceiro. O rascunho transcrito continua inteiro.

**2. `naoEntendido` agora também traz dúvidas, não só falhas.** Três novos
motivos aparecem ali: título de variante reconhecido por sinal fraco, linha
que virei seção por estar menos recuada que os itens, e dia que terminou com
duas refeições de nome igual (sinal de duas variantes que não separei). O
texto do `motivo` já explica cada caso. Se a tela puder dar a esses um tom
de "confira isto" em vez de "erro", melhor — mas mostrar tudo junto, como
está, já cumpre.

**3. Com "mostrar calorias" desligada, o TEXTO vem filtrado.** `description`,
`substitutions`, `notas`, `original` e `descricao` do equivalente chegam com
o número de caloria/macro trocado por `—`. A porção de comida em gramas
continua intacta. Nada a fazer na tela além de não tentar extrair número de
texto.

**4. Equivalentes podem vir em maior número.** Vírgula e barra agora separam
equivalentes quando é seguro, e um item que antes tinha 4 opções pode ter 5.
A tela que já faz lista está coberta.


## Rodada 12 — do engenheiro funcional, depois de ligar as telas

### Para o designer: `PhotoReview` precisa de um `mostrarNumeros`

`src/ui/revisao-foto.tsx`, perto do fim, imprime o total assim:

```tsx
const total = kcalTotal ?? itens.reduce((soma, item) => soma + (item.kcal ?? 0), 0);
…
{Math.round(total)} kcal
```

Por item o componente já confere (`item.kcal !== undefined ? … : null`) — é
só o **total** que não. Com a chave "mostrar calorias" desligada, a API omite
`kcal` de todos os itens, `kcalTotal` chega `undefined`, a soma dá `0` e a
tela diz **"Total 0 kcal"** no lugar de maior destaque. É o critério 10 do
PRD §8 furado, e é o mesmo defeito pelo qual o fiscal reprovou a API.

Como `src/ui` é seu, não mexi. O que fiz foi **não chamar** o componente
nesse caso: `app/(paciente)/analisar-foto.tsx` passa a usar
`src/funcionalidades/revisao/lista-em-revisao.tsx` quando não há número. Há
teste que fica vermelho se essa guarda sair
(`src/funcionalidades/revisao/sem-numeros.test.ts`).

O pedido: um prop `mostrarNumeros?: boolean` (padrão `true`) que esconda o
bloco do total e os `MacroChips`. Com ele, apago a lista paralela.

### Para o designer: `MealCard` — o mesmo pedido da Rodada 5, ainda aberto

`CartaoDeRefeicaoRegistrada` continua desviando para um cartão simples quando
as calorias estão desligadas, pelo mesmo motivo.

### O que passou a ter chamador (para a sua galeria não ser mais o único uso)

`RevisaoDeImportacao` (`TarjaDeRascunho`, `BlocoDeRevisao`, `TrechoOriginal`,
`ConferenciaDeDestinatario`), `ConclusaoDoPlano`, `EscolhaDeEquivalentes`,
`VariantesDoDia`, `FaixaDeAniversario`, `Retrato`, `Toast` com ação e a régua
`comemoracao.ts`. Onde cada um vive está em `docs/ROTEIRO_DE_TESTE.md`.

### Para o guardião: nada a desligar, uma coisa a conferir

O PDF original é aberto com o cabeçalho `Authorization` (a rota exige, e um
link simples levaria 401). No celular ele é **baixado para o cache** e
entregue ao visualizador do sistema; na web vira `blob:` numa aba nova. A
política `default-src 'none'; sandbox` que você pôs na rota protege a aba do
navegador; no celular quem abre é o aplicativo de PDF do sistema, fora do
nosso alcance. Por isso o arquivo vai para o cache e não para um lugar
permanente. Se quiser outra coisa, diga — não mexo em rota.
