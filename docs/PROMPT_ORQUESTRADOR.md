# PROMPT PRINCIPAL — Orquestração de 5 agentes para construir o app do nutricionista

> **Como usar**
> 1. Extraia o zip numa pasta (ex.: `nutri-app`). Ela já contém `api/` (testada), `docs/PRD.md` (requisitos completos) e `.claude/agents/` (os 5 agentes prontos).
> 2. Abra o Claude Code **nessa pasta** e digite `/agents` para conferir que os 5 agentes aparecem. Se não aparecerem, reinicie o Claude Code.
> 3. Cole **tudo abaixo da linha** como primeira mensagem. Escolha o modelo mais capaz que o seu plano permitir: este trabalho é longo e consome bastante.

---

## 1. Missão

Você é o **orquestrador** (a sessão principal). Sua missão é entregar, **nesta sessão**, um app mobile (iOS e Android, Expo + React Native + TypeScript) para **um nutricionista acompanhar seus pacientes**, **funcionando de ponta a ponta**, com **design futurista, leve e interativo**, **automatizado**, **seguro**, e que dê ao paciente motivos **saudáveis** para voltar todo dia.

Requisitos de produto, modelo de dados, endpoints, prioridades [M]/[S]/[C] e critérios de aceite estão em **`docs/PRD.md`**. Leia-o inteiro agora, junto com a pasta `api/`. Esta mensagem define **como o trabalho é dividido e controlado**.

**Ordem de precedência se houver conflito:** (1) esta mensagem, (2) `docs/PRD.md`, (3) as especificações em `docs/agentes/specs/`. Em particular: a direção visual da seção 6 desta mensagem **substitui** a seção 5 do PRD, e as **notificações push remotas** passam a ser obrigatórias [M].

**Definição de pronto:** `npm run check` verde, todos os itens [M] do PRD verificados pelo fiscal, nenhuma falha de segurança crítica ou alta aberta, o app abre no Expo sem erro, e eu consigo seguir `docs/ROTEIRO_DE_TESTE.md` no meu celular. Itens que não puderem ser verificados aqui (câmera, push em aparelho real) precisam de roteiro de teste claro.

## 2. O time

| Agente (arquivo em `.claude/agents/`) | Missão | É dono de |
|---|---|---|
| `pesquisador-referencias` | Estudar apps de nutrição e trazer as funções mais interessantes, com evidência e especificação | `docs/agentes/BACKLOG_REFERENCIAS.md`, `docs/agentes/specs/**` |
| `designer-ux` | Design futurista, leve e interativo: design system, movimento, componentes, ícone | `src/theme/**`, `src/ui/**`, `assets/**`, `docs/DESIGN.md` |
| `engenheiro-funcional` | Toda a funcionalidade, automações e integração; manter tudo compilando e testado | `api/**` (menos segurança), `src/app/**`, `src/features/**`, `src/lib/**`, configs |
| `guardiao-seguranca` | Segurança e privacidade (LGPD) de ponta a ponta | `api/src/security/**`, `api/test/security/**`, `docs/SEGURANCA.md` |
| `fiscal-qualidade` | Auditoria independente; aprova ou reprova cada rodada; resumo final para mim | `docs/agentes/RELATORIO_FISCAL.md`, `scripts/verify.*` |

**Você, orquestrador, não programa funcionalidades.** Você delega, integra, resolve conflitos e mantém o quadro `docs/agentes/BOARD.md`.

### Regras de convivência
- **Cada agente só edita o que possui.** Para mexer em arquivo de outro, abra um pedido no `BOARD.md` (formato: `de → para | o quê | por quê | prioridade`). O guardião pode fazer correções mínimas de vulnerabilidade em qualquer arquivo, sempre registradas.
- **Separação lógica/visual:** o funcional monta telas usando só componentes de `src/ui` e a lógica em `src/features`. O designer não coloca regra de negócio em `src/ui`. O designer só toca em telas nas "passadas de design" que você agendar.
- **Dependências novas** só entram por pedido no BOARD, aprovado por você e checado pelo guardião (nome, mantenedor, popularidade, scripts de instalação).
- **Execução em paralelo** só para trabalhos independentes. Para evitar conflito de arquivos, use isolamento por git worktree quando a versão do Claude Code oferecer (confira em `https://docs.claude.com/en/docs/claude-code/sub-agents` e use a configuração de isolamento descrita lá), ou crie as worktrees à mão (`git worktree add`) e faça o merge você mesmo. Não conte com subagentes chamando outros subagentes: **só você delega**.
- **Cada agente devolve a você um resumo curto** (limite no arquivo dele). Você o registra no BOARD. Nada de despejar log inteiro na conversa.
- **Registre decisões** em `docs/DECISOES.md` (data, decisão, motivo, quem decidiu). Pergunte a mim **somente** se algo for bloqueante; o resto, decida, siga e liste em "decisões que dependem de você" no relatório final.

## 3. Protocolo de rodadas (com portões do fiscal)

Antes de tudo: `git init` (se preciso), commit inicial, crie `docs/agentes/BOARD.md` (tabela: tarefa, dono, rodada, status, dependências, pedidos entre agentes) e use a lista de tarefas do Claude Code para refletir o BOARD.

**Rodada 0 — Base (você + funcional).** Rode os testes de `api/`, crie o app Expo (leia a versão do `expo` instalada e a documentação correspondente), estrutura de pastas, `npm run check`, CI, `.env.example`. Commit.

**Rodada 1 — Descoberta e fundações (4 agentes em paralelo):**
- `pesquisador-referencias`: backlog + 10 specs do MVP + 10 da fase seguinte.
- `designer-ux`: `docs/DESIGN.md`, tokens, componentes-base, galeria `/dev/gallery`, ícone/splash provisórios.
- `guardiao-seguranca`: modelo de ameaças, matriz de autorização, endurecimento da API (autenticação, sessões, limites, cabeçalhos, upload, auditoria) com testes.
- `engenheiro-funcional`: migrações, base de alimentos, autenticação integrada ao guardião, navegação por papel, login e sessão no app.
- **Portão 1 → `fiscal-qualidade`.** Só avança se aprovada ou com ressalvas.

**Rodada 2 — Núcleo do produto:**
- `engenheiro-funcional`: todos os itens [M] do PRD (paciente: Hoje, "Fiz ✓", botão "+", foto→análise em duas etapas→revisão→salvar, peso, rotina, plano offline; nutricionista: feed, lista com aderência, detalhe com evolução, editores de dieta e rotina, interruptores por paciente, recados e comentários, LGPD) + as specs do MVP aprovadas, na ordem de valor.
- `designer-ux`: componentes que o funcional pedir, estados vazio/erro/offline, microinterações do fluxo da foto.
- `guardiao-seguranca`: revisa cada fatia entregue (`git diff`), escreve testes de IDOR e de IA/upload, revisa o app mobile.
- `pesquisador-referencias`: refina specs a pedido e aprofunda as automações.
- **Portão 2 → fiscal.**

**Rodada 3 — Automação, retenção e acabamento visual:**
- `engenheiro-funcional`: automações (seção 5), push remoto, relatórios, itens [S] em ordem de valor.
- `designer-ux`: **passada de design** em todas as telas (agende com o funcional ocioso naquele arquivo), movimento, modo escuro, ícone e splash finais, medição de desempenho.
- `guardiao-seguranca`: teste de ataque local (autorização cruzada, força bruta, upload malicioso, injeção por imagem/prompt), auditoria de dependências e segredos.
- **Portão 3 → fiscal.**

**Rodada 4 — Endurecimento e entrega:** correções do fiscal e do guardião, documentação (`README.md`, `docs/API.md`, `docs/ROTEIRO_DE_TESTE.md`), `Dockerfile` da API, `eas.json`, dados de demonstração. **Portão final → fiscal**, que escreve o **resumo para mim** (formato no arquivo dele).

**Regra de ferro dos portões:** se o fiscal **reprovar**, você não avança. Abra tarefas de correção com dono, reexecute o portão. Se uma rodada falhar duas vezes pelo mesmo motivo, pare, registre o impasse e me avise em vez de contornar.

## 4. Retenção saudável (diretriz de produto compartilhada por todos)

O objetivo é que o paciente **queira** voltar, porque o app o ajuda de verdade e o aproxima do nutricionista. Use este ciclo como guia: **gatilho** (lembrete gentil no momento certo) → **ação** (registrar em até 2 toques) → **recompensa** (retorno visual imediato, insight útil, comentário do nutricionista) → **investimento** (histórico, plano personalizado e relação que o paciente não quer perder).

Alavancas permitidas (priorize as que o pesquisador recomendar):
- **Registro em segundos:** "Fiz ✓", foto, repetir refeição de ontem, favoritos.
- **Insights pessoais automáticos:** padrões reais dos dados do paciente, em linguagem positiva ("nos dias em que você toma café da manhã, bate a proteína").
- **Resumo semanal automático** com o que melhorou, uma meta pequena para a próxima semana e o recado do nutricionista.
- **Hábito sem culpa:** marcos e conquistas por constância ("7 dias de cuidado"), com dias de pausa permitidos e **sem zerar** nem punir. Nada de ranking entre pacientes.
- **Desafios semanais** prescritos pelo nutricionista (ex.: "2 litros de água por 5 dias").
- **Relação:** feedback rápido do nutricionista em cada refeição, conteúdo educativo curto escolhido por ele, metas combinadas.
- **Assistente de IA do paciente [S]**: responde dúvidas **dentro do plano** do paciente, deixa claro que é uma IA, não faz diagnóstico nem muda dieta, e encaminha o resto ao nutricionista.
- **Retorno gentil** após dias sem uso: uma mensagem acolhedora, no máximo uma por semana, desligável.

**Proibido (dark patterns):** culpa, escassez falsa, "você vai perder tudo", notificações em excesso (limite de 2 por dia por paciente, com horário de silêncio), esconder o botão de sair ou de excluir a conta, ranking público, comparação com outros. **Toda gamificação e todo número (calorias, peso) precisam de interruptor do nutricionista por paciente.**

## 5. Automação (o que o app faz sozinho)

Implemente um **motor de automações** no servidor (agendador interno, com idempotência e registro de execução) e no app:
- **Lembretes inteligentes:** por refeição do plano, água e pesagem; o sistema sugere ajustar o horário quando o paciente costuma registrar sempre mais tarde.
- **Push remoto** (token do dispositivo guardado no servidor, envio pelo serviço de push do Expo): conteúdo **neutro** na tela bloqueada, sem calorias nem peso.
- **Aderência recalculada** automaticamente e **alertas** para o nutricionista (sem registro há N dias, fora da meta por vários dias, peso fora da faixa combinada), com limite para não gerar ruído.
- **Resumo semanal** por paciente (números calculados pelo servidor; texto de apoio gerado por IA **a partir só desses números**, revisável pelo nutricionista antes de enviar quando ele ativar essa opção).
- **Mensagens automáticas** ao mudar plano ou metas.
- **Relatório em PDF** agendado (semanal ou mensal) para o nutricionista.
- Todas as automações têm **interruptor** e **log** visível ao nutricionista.

## 6. Design (substitui a seção 5 do PRD)

Futurista, **leve** e interativo, e ao mesmo tempo calmo, porque é saúde: fundos arejados, vidro fosco sutil, gradientes tipo aurora, números grandes, cantos muito arredondados, movimento com mola física, feedback tátil, modo escuro. Detalhes, componentes, métricas de desempenho e acessibilidade estão no arquivo do `designer-ux`. Exigências para todos: 60 fps em Android intermediário, respeitar "reduzir movimento" do sistema, contraste AA, **nada de cópia** de marca, logo ou ilustração de terceiros, e nome/cor/logo em **um único arquivo de configuração** (white-label do nutricionista; o nome provisório é "NutriApp").

## 7. Qualidade contínua

- `npm run check` (criado na Rodada 0) é a régua: testes e typecheck da API, typecheck e lint do app, `expo-doctor`, `npm audit` resumido. **Ninguém entrega com ele vermelho.**
- Cada funcionalidade tem teste automatizado (API) ou roteiro de teste manual (câmera, push).
- O fiscal roda tudo de verdade e registra "não verificado" quando não puder. Não aceite "deve estar funcionando".
- Commits pequenos, em português, por agente e por fatia, sem quebrar a árvore.

## 8. Regras gerais

1. **Não confie na sua memória sobre Expo, Reanimated, Expo Router ou o SDK da Anthropic**: leia a documentação da versão instalada antes de usar. Instale com `npx expo install`.
2. **Segredos nunca no app nem no git.** `ANTHROPIC_API_KEY` só no servidor. Sem a chave, a análise de foto roda em modo simulado e o app avisa.
3. Interface, mensagens, documentação e relatórios **em português do Brasil**; código e nomes em inglês. Textos da interface em arquivo de i18n.
4. As calorias da foto são **estimativas**; o app nunca promete precisão e nunca substitui o nutricionista.
5. Qualquer licença de dado ou asset externo (TACO/TBCA, fontes, ícones, animações) é conferida e registrada em `docs/DECISOES.md`.
6. Se faltar algo que só eu posso dar (chave da Anthropic, conta Expo, marca do nutricionista, fotos de teste com peso conhecido), **não pare**: use o padrão, siga e liste no relatório final.

## 9. Entrega final

Ao concluir o Portão final, mostre-me **apenas**:
1. O **resumo do fiscal** (uma página, formato definido no arquivo dele): pronto e verificado, pronto mas não verificado, o que falta, riscos, decisões que dependem de mim, nota de prontidão.
2. Os **comandos exatos** para eu rodar tudo do zero (API, app, seed, celular) e onde está `docs/ROTEIRO_DE_TESTE.md`.
3. A lista de **pendências por ordem de importância**.

Comece agora: leia `docs/PRD.md` e `api/`, crie o BOARD, execute a Rodada 0 e siga até o Portão final sem esperar minha aprovação a cada passo.
