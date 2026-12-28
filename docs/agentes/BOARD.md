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
| F11 | Base TACO completa (hoje são 73 alimentos) | funcional | [M] |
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

## 6. Pedidos de dependência

Formato: `pacote | quem pede | para quê | mantenedor e popularidade | aprovado?`

_(vazio)_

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
