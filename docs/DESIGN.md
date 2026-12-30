---
name: NutriApp
description: Acompanhamento nutricional entre nutricionista e paciente — futurista, leve e calmo.
source:
  - app/src/tema/index.ts
  - app/src/tema/cores.ts
  - app/src/tema/medidas.ts
  - app/src/tema/tipografia.ts
  - app/src/tema/movimento.ts
  - app/src/tema/marca.ts
  - app/src/tema/contexto.ts
  - app/src/tema/provedor.tsx
  - app/src/tema/vidro.tsx
  - app/src/tema/decisao-do-vidro.ts
  - app/src/tema/respiro.ts
  - app/src/tema/pilula.ts
  - app/src/tema/acessibilidade.ts
  - app/src/tema/provedor-de-acessibilidade.tsx
generatedAt: "2026-12-28"
updatedAt: "2026-12-30 (Rodada 9)"

marca:
  arquivo: app/src/tema/marca.ts
  nome: "NutriApp"
  corPrincipal: "#1F7A4D"
  corAcento: "#9A5616"

colors:
  claro:
    fundo: "#F4F7F5"
    fundoAurora: "#EAF4EE"
    cartao: "#FFFFFF"
    cartaoVidro: "rgba(255,255,255,0.72)"
    molduraVidro: "rgba(255,255,255,0.94)"
    molduraOpaca: "#FFFFFF"
    borda: "#E3E8E4"
    bordaForte: "#7E8C85"
    bordaVidro: "rgba(255,255,255,0.85)"
    texto: "#101A14"
    textoFraco: "#55635B"
    textoApagado: "#5E6B64"
    principal: "#1F7A4D"
    principalFraco: "#E8F3EC"
    principalTexto: "#FFFFFF"
    acento: "#9A5616"
    acentoFraco: "#FBF0E4"
    alerta: "#B4451F"
    alertaFraco: "#FBEDE7"
    aviso: "#7A5D10"
    avisoFraco: "#FBF4E2"
    sucesso: "#1F7A4D"
    sucessoFraco: "#E8F3EC"
    neutroFraco: "#F2F4F2"
    foco: "#1F7A4D"
    auroraA: "#CFE9DC"
    auroraB: "#DCEBF2"
    auroraC: "#F3E6D6"
  escuro:
    fundo: "#0C1210"
    fundoAurora: "#101A16"
    cartao: "#151B18"
    cartaoVidro: "rgba(32,41,36,0.72)"
    molduraVidro: "rgba(21,27,24,0.94)"
    molduraOpaca: "#151B18"
    borda: "#28302C"
    bordaForte: "#5F6D65"
    bordaVidro: "rgba(118,150,132,0.28)"
    texto: "#E9F0EB"
    textoFraco: "#A3B0A7"
    textoApagado: "#8A9890"
    principal: "#55BE86"
    principalFraco: "#17291F"
    principalTexto: "#06140C"
    acento: "#E8A165"
    acentoFraco: "#2B1E12"
    alerta: "#F08A62"
    alertaFraco: "#2E1A12"
    aviso: "#E3BE62"
    avisoFraco: "#2B2411"
    sucesso: "#55BE86"
    sucessoFraco: "#16291D"
    neutroFraco: "#1E2420"
    foco: "#55BE86"
    auroraA: "#15302A"
    auroraB: "#172A33"
    auroraC: "#2E2318"

typography:
  familia: "sistema (San Francisco / Roboto / system-ui)"
  heroi:        { fontSize: 56, fontWeight: 700, letterSpacing: -1.6, tabular: true }
  numeroGrande: { fontSize: 40, fontWeight: 700, letterSpacing: -1.0, tabular: true }
  numero:       { fontSize: 30, fontWeight: 700, letterSpacing: -0.4, tabular: true }
  titulo:       { fontSize: 28, fontWeight: 700, letterSpacing: -0.6 }
  secao:        { fontSize: 19, fontWeight: 700, letterSpacing: -0.2 }
  corpo:        { fontSize: 16, fontWeight: 400 }
  corpoForte:   { fontSize: 16, fontWeight: 600 }
  legenda:      { fontSize: 13, fontWeight: 400 }
  micro:        { fontSize: 11, fontWeight: 600, letterSpacing: 0.6 }
  # Teto de ampliação por papel (Rodada 6). Vira `maxFontSizeMultiplier`.
  tetoDeAmpliacao:
    { heroi: 1.4, numeroGrande: 1.5, numero: 1.7, titulo: 1.8, secao: 1.9,
      corpo: 2.0, corpoForte: 2.0, legenda: 2.0, micro: 1.7 }
  # Teto de texto de MOLDURA, que vive em caixa de tamanho fixo.
  tetoDeMoldura: { aba: 1.3, faixa: 1.4, folha: 1.8 }
  escalaQueEmpilha: 1.3

spacing: { hair: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48, enorme: 64 }

radius: { sm: 10, md: 16, lg: 22, xl: 28, xxl: 36, cheio: 999 }

shadows:
  - { name: sombra,      purpose: "nível 1 — cartão em lista, campo", value: "preto 6% / raio 10 / y 2 (claro) · preto 40% (escuro) · elevation 2" }
  - { name: sombraMedia, purpose: "nível 2 — cartão de destaque, toast, folha", value: "verde-escuro 8% / raio 20 / y 6 (claro) · preto 50% (escuro) · elevation 6" }
  - { name: brilho,      purpose: "nível 3 — realce de ação primária, meta atingida", value: "principal 14% / raio 24 / y 0 (claro) · principal 22% / raio 28 (escuro)" }

motion:
  duracao: { instantaneo: 90, rapido: 140, normal: 220, lento: 360, contagem: 900, anel: 1100 }
  curva:
    - { name: saida,  value: "bezier(0.2, 0, 0, 1)",   purpose: "tudo que entra na tela" }
    - { name: entrada, value: "bezier(0.4, 0, 1, 1)",  purpose: "tudo que sai da tela" }
    - { name: suave,  value: "bezier(0.4, 0, 0.2, 1)", purpose: "troca de cor e opacidade" }
  mola:
    - { name: mola,        damping: 18, stiffness: 180, mass: 1.0,  purpose: "padrão" }
    - { name: molaSuave,   damping: 26, stiffness: 120, mass: 1.0,  purpose: "anel, barras de macro" }
    - { name: molaViva,    damping: 13, stiffness: 260, mass: 0.9,  purpose: "botão +, celebração" }
    - { name: molaPressao, damping: 20, stiffness: 400, mass: 0.7,  purpose: "escala 0.97 na pressão" }
  reducaoDeMovimento: "useMovimento() resolve useReducedMotion() do Reanimated; componentes recebem a config pronta"

breakpoints:
  - { name: compacto, value: "< 480px",   purpose: "telefone — coluna única (alvo principal)" }
  - { name: medio,    value: "480–839px", purpose: "telefone grande / tablet retrato — grade de 2" }
  - { name: amplo,    value: "≥ 840px",   purpose: "tablet paisagem / web — conteúdo centrado em 720px" }

icons:
  set: "@expo/vector-icons/Ionicons@15"
  source: "app/src/componentes/base.tsx, app/src/ui/**"
  sizes: { sm: 16, md: 19, lg: 24, xl: 44 }
  style: { variant: outline, filledParaSelecionado: true }
  color: currentColor

components:
  Screen:
    source: "app/src/ui/tela.tsx"
    backgroundColor: "{colors.fundo}"
    padding: "{spacing.lg}"
    states: [padrao, atualizando]
  Aurora:
    source: "app/src/ui/aurora.tsx"
    paradas: ["{colors.auroraA}", "{colors.auroraB}", "{colors.auroraC}"]
    states: [padrao]
  Card:
    source: "app/src/ui/cartao.tsx"
    backgroundColor: "{colors.cartao}"
    borderColor: "{colors.borda}"
    radius: "{radius.lg}"
    padding: "{spacing.lg}"
    states: [padrao, pressionado, selecionado]
  GlassCard:
    source: "app/src/ui/cartao-vidro.tsx"
    backgroundColor: "{colors.cartaoVidro}"
    backgroundColorOpaco: "{colors.cartao}"
    borderColor: "{colors.bordaVidro}"
    radius: "{radius.xl}"
    states: [padrao, pressionado, opaco]
  GlassSurface:
    source: "app/src/ui/superficie-de-vidro.tsx"
    backgroundColor: "{colors.molduraVidro}"
    backgroundColorOpaco: "{colors.molduraOpaca}"
    borderColor: "{colors.bordaVidro}"
    camadas: [moldura, folha]
    intensidadeDoDesfoque: { moldura: 28, folha: 42 }
    states: [desfocada, translucida, opaca]
  Sheet:
    source: "app/src/ui/folha.tsx"
    radius: "{radius.xl}"
    states: [oculta, visivel, arrastando, confirmandoFechamento]
  AdherenceStrip:
    source: "app/src/ui/faixa-de-aderencia.tsx"
    dias: 14
    formaPorEstado: { full: "disco cheio", partial: "meio disco", missed: "contorno", no_data: "traço" }
    states: [padrao, comHoje, tocavel]
  IconButton:
    source: "app/src/ui/botao-de-icone.tsx"
    minHeight: 48
    variants: [suave, contorno, fantasma, principal]
    states: [padrao, pressionado, desabilitado]
  Avatar:
    source: "app/src/ui/avatar.tsx"
    tintas: [principal, acento, aviso, neutro]
    tamanhoPadrao: 48
    foto: false
    states: [padrao]
  Button:
    source: "app/src/ui/botao.tsx"
    radius: "{radius.md}"
    minHeight: 48
    paddingHorizontal: "{spacing.xl}"
    variants: [principal, secundario, suave, texto]
    states: [padrao, pressionado, foco, desabilitado, carregando]
  Chip:
    source: "app/src/ui/chip.tsx"
    radius: "{radius.cheio}"
    minHeight: 44
    states: [padrao, selecionado, desabilitado]
  ProgressRing:
    source: "app/src/ui/anel.tsx"
    trilho: "{colors.neutroFraco}"
    arco: "{colors.principal}"
    arcoAcima: "{colors.aviso}"
    states: [vazio, parcial, completo, acima]
  MacroBars:
    source: "app/src/ui/barras-macro.tsx"
    trilho: "{colors.neutroFraco}"
    states: [vazio, parcial, completo, acima]
  AnimatedNumber:
    source: "app/src/ui/numero-animado.tsx"
    typography: "{typography.numeroGrande}"
    states: [padrao]
  Skeleton:
    source: "app/src/ui/esqueleto.tsx"
    backgroundColor: "{colors.neutroFraco}"
    radius: "{radius.sm}"
    states: [pulsando, estatico]
  EmptyState:
    source: "app/src/ui/vazio.tsx"
    states: [primeiroUso, semResultado, erro]
  Toast:
    source: "app/src/ui/toast.tsx"
    radius: "{radius.xl}"
    variants: [ok, erro, atencao, info]
    states: [entrando, visivel, saindo]
  Badge:
    source: "app/src/ui/badge.tsx"
    radius: "{radius.cheio}"
    variants: [neutro, principal, aviso, alerta]
    states: [padrao]
  LogoMarca:
    source: "app/src/ui/logo-marca.tsx"
    color: currentColor
    states: [padrao]
  MealCard:
    source: "app/src/ui/cartao-refeicao.tsx"
    backgroundColor: "{colors.cartao}"
    radius: "{radius.lg}"
    origens: [taco, ia, manual]
    states: [padrao, pressionado, carregando, semTotal, origensMisturadas]
  PhotoReview:
    source: "app/src/ui/revisao-foto.tsx"
    confianca: [alta, media, baixa]
    states: [analisando, pronto, semItens, erro, salvando]
  Celebracao:
    source: "app/src/ui/celebracao.tsx"
    radius: "{radius.xxl}"
    duracaoTotalMs: 1100
    states: [oculta, visivel, visivelComAcao, movimentoReduzido]
  DemoDeMovimento:
    source: "app/src/ui/demo-movimento.tsx"
    uso: "somente galeria — prova visual de 'reduzir movimento'"
    states: [normal, reduzido]

providers:
  ProvedorDeTema:
    source: "app/src/tema/provedor.tsx"
    preferencias: [sistema, claro, escuro]
    padrao: sistema
    controlado: "props `preferencia` + `aoMudar`; sem elas, estado interno"
  ProvedorDeMovimento:
    source: "app/src/tema/provedor.tsx"
    preferencias: [sistema, normal, reduzido]
    padrao: sistema
  ProvedorDeVidro:
    source: "app/src/tema/vidro.tsx"
    preferencias: [sistema, opaco]
    padrao: sistema
    pisoDeFps: 55
    decisao: "app/src/tema/decisao-do-vidro.ts (pura, com teste)"
  ProvedorDeAparencia:
    source: "app/src/tema/provedor.tsx"
    uso: "os três juntos, para a raiz do app"
---

# Design System: NutriApp

Direção visual, tokens, movimento e componentes. Autoridade única para decisões
visuais do app. **Substitui a seção 5 do PRD** (ver `PROMPT_ORQUESTRADOR.md` §6).

A frontmatter acima é a parte normativa e legível por máquina. O texto abaixo é
para pessoas: dá o porquê e as regras nomeadas que uma auditoria consegue
aplicar linha a linha.

**Escopo da Rodada 1:** tokens (`app/src/tema/**`), componentes novos
(`app/src/ui/**`), marca white-label, e a especificação da galeria. As 31 telas
em `app/app/**` **não foram tocadas** — pertencem ao agente funcional. A mudança
visual chega nelas pelos *valores* dos tokens, que elas já importam.

---

## Visão geral

**Creative North Star: "A clínica ao amanhecer."**

Uma sala clara de manhã cedo, antes do movimento: muita luz indireta, vidro,
plantas, nada de ruído. É o oposto da academia às seis da tarde. A pessoa que
abre este app pode estar orgulhosa do dia ou envergonhada dele; o app tem de
receber as duas do mesmo jeito. Futurismo aqui é a **limpeza** de um ambiente
bem projetado — profundidade, luz e movimento físico — e não neon, nem painel
de nave, nem placar.

O caráter vem de três coisas e só três: **fundo arejado com uma lavagem de
aurora**, **vidro translúcido com borda luminosa**, e **um número grande que
conta**. Tudo o mais é tipografia e respiro.

**Antirreferências — o que este app não pode parecer:**
- Aplicativo de treino: preto, vermelho, sans condensada, "NO PAIN".
- Painel de produtividade: densidade alta, KPI colorido, seta para cima.
- Gamificação infantil: confete, medalha, mascote, "parabéns!!!".
- Dispositivo médico: cinza clínico, tabela, cara de laudo.
- Dark pattern de assinatura: contagem regressiva, urgência, "última chance".

**Características-chave:**
- Verde-sálvia como única cor de marca; um acento quente, usado com parcimônia.
- Cantos muito arredondados (16–36 px) e sombras de raio longo, quase sem preto.
- Aurora de baixa saturação, **sempre atrás de vidro ou de cartão, nunca sob texto**.
- Número tabular, grande, contando até o valor com mola.
- Contraste AA medido, não estimado (§Contraste medido).

---

## Princípios

1. **Calma antes de futurismo.** É saúde. O visual não julga. Não existe
   vermelho de alarme para caloria.
2. **Leve, não vazio.** Uma informação dominante por cartão, muito respiro. O
   futurismo vem de profundidade e movimento, não de enfeite.
3. **O número é o herói.** Toda tela de acompanhamento tem um número grande e
   tabular. O resto é suporte.
4. **Cor nunca sozinha.** Todo estado tem cor **e** palavra.
5. **Movimento é resposta, não enfeite.** Toda animação responde a algo que a
   pessoa fez, ou revela algo que chegou. Nada se mexe sozinho em laço.
6. **Acessível por construção**, com número medido (§Contraste medido).
7. **Web é cidadã de primeira classe.** O site publicado *é* o build web. Nada
   entra que não funcione lá.

---

## Colors

Duas paletas completas, com as mesmas chaves; `useCores()` escolhe pelo
`useColorScheme()`. Arquitetura em três camadas, no padrão W3C:

| camada | onde | exemplo |
| --- | --- | --- |
| **referência** (valores crus) | `tema/cores.ts`, constante `paleta` | `verde600: '#1F7A4D'` |
| **semântica** (papel) | `claro` / `escuro` | `principal: paleta.verde600` |
| **componente** | dentro de cada componente de `ui/` | `trilho: cores.neutroFraco` |

Nenhum componente escreve um valor cru. Nenhuma tela escreve cor nenhuma.

### Marca
- **Verde-sálvia profundo** (`#1F7A4D` claro / `#55BE86` escuro) — a cor do app.
  Ação primária, arco do anel, ícone de aba ativa, confirmação. É a única cor
  saturada que aparece em quantidade.
- **Terracota queimado** (`#9A5616` claro / `#E8A165` escuro) — `acento`. O tom
  quente da direção criativa, para energia e destaque não-crítico. Raro de
  propósito.

### Superfície
- **Cinza-menta claríssimo** (`#F4F7F5`) — `fundo`. Arejado, com um sopro de
  verde, para o branco do cartão ter de onde se destacar.
- **Branco** (`#FFFFFF`) / **Grafite-musgo** (`#151B18`) — `cartao`.
- **Branco translúcido 72%** / **grafite translúcido 72%** — `cartaoVidro`. A
  camada de vidro. 0.72 não é estético: é o mínimo de opacidade em que o texto
  apagado ainda passa AA sobre qualquer parada da aurora (§Contraste medido).

### Estrutura
- **`borda`** (`#E3E8E4`) — separação decorativa, 1 px. Não delimita controle.
- **`bordaForte`** (`#7E8C85` / `#5F6D65`) — **borda de controle**: campo de
  texto, chip não selecionado, anel de foco. Existe porque 1.4.11 exige 3:1 para
  o contorno de um componente de interface, e `borda` dá 1.24:1.
- **`foco`** — anel de foco de teclado, 2 px, afastado 2 px do elemento.

### Orientação (os quatro estados de aderência)

| estado | cor | rótulo |
| --- | --- | --- |
| `full` | `sucesso` (verde) | "Em dia" |
| `partial` | `aviso` (âmbar) | "Em parte" |
| `missed` | `alerta` (terracota) | "Fora do plano" |
| `no_data` | `textoApagado` (**cinza**) | "Sem registro" |

**The No-Blame Red Rule.** `alerta` só aparece em erro de sistema e em ação
destrutiva. Excesso de meta usa `aviso`; ausência de registro usa cinza. Nenhum
componente pinta de `alerta` um dado nutricional do paciente.

**The One Warm Accent Rule.** `acento` ocupa no máximo um elemento por tela.
Se dois elementos disputam o acento, nenhum dos dois é especial.

**The Aurora Never Under Text Rule.** `Aurora` é fundo e só fundo. Texto fica
sobre `Card` ou `GlassCard`, nunca direto sobre o gradiente — medido: sobre a
aurora crua, `textoApagado` dá 3.88:1 e reprova; sobre o vidro a 72% dá 4.67:1 e
passa. Por isso o componente é `pointerEvents="none"` e nunca aceita filhos.

### Contraste medido

Fórmula WCAG 2.1 (luminância relativa, `(L1+0.05)/(L2+0.05)`), calculada sobre
os valores exatos da frontmatter. Mínimos: **4.5:1** texto normal (1.4.3),
**3:1** texto grande e elemento de interface (1.4.11).

| par | claro | escuro |
| --- | --- | --- |
| `texto` / `fundo` | 16.50 | 16.34 |
| `texto` / `cartao` | 17.80 | 15.08 |
| `textoFraco` / `fundo` | 5.86 | 8.40 |
| `textoApagado` / `cartao` | 4.99 | 5.80 |
| `textoApagado` / `fundo` | 4.63 | 6.29 |
| `textoApagado` / `neutroFraco` | 4.52 | 5.3 |
| `principal` / `cartao` | 5.32 | 7.57 |
| `principalTexto` / `principal` | 5.32 | 8.17 |
| `acento` / `cartao` | 5.65 | 8.09 |
| `acento` / `acentoFraco` | 5.03 | 7.49 |
| `aviso` / `avisoFraco` | 5.63 | 8.66 |
| `alerta` / `alertaFraco` | 4.82 | 6.69 |
| `sucesso` / `sucessoFraco` | 4.67 | 6.64 |
| `bordaForte` / `cartao` (1.4.11) | 3.51 | 3.21 |
| `bordaForte` / `fundo` (1.4.11) | 3.26 | 3.48 |
| `foco` / `fundo` (1.4.11) | 4.93 | 8.20 |
| `principal` / `neutroFraco` — arco vs. trilho (1.4.11) | 5.10 | 6.1 |
| pior caso em `GlassCard` sobre aurora (`textoApagado`) | 4.67 | 4.89 |

**Pares novos da Rodada 5** — a moldura de vidro. O fundo efetivo aqui é
`molduraVidro` **composto sobre o pior conteúdo possível** (uma foto preta
deslizando sob a barra no tema claro; uma foto branca no escuro), porque é esse
o par que muda conforme a pessoa rola. Calculado com composição alfa antes da
fórmula de contraste:

> **Rodada 7:** as duas linhas de "rótulo da aba" abaixo são **história**. A
> barra de abas deixou de ser moldura de vidro e virou pílula **opaca** — o
> par que vale hoje está em "A pílula de navegação", mais abaixo. Quem ainda
> usa moldura de vidro é a `Sheet`.

| par (fundo = moldura sobre o pior conteúdo) | claro | escuro |
| --- | --- | --- |
| `texto` / moldura de vidro | 15.58 | 12.84 |
| `textoFraco` / moldura — rótulo inativo da aba (até a Rodada 7) | 5.53 | 6.60 |
| `principal` / moldura — rótulo ativo da aba (até a Rodada 7) | 4.65 | 6.44 |
| `textoApagado` / moldura — **reprovado, não usar na moldura** | 4.37 | 4.94 |
| `principal` / `cartao` — disco "em dia" da faixa (1.4.11) | 5.32 | 7.57 |
| `bordaForte` / `cartao` — contorno "fora do plano" e traço "sem registro" (1.4.11) | 3.51 | 3.21 |
| `borda` / `cartao` — **reprovado (1.24:1), por isso a faixa usa `bordaForte`** | 1.24 | 1.29 |

**Correção da Rodada 6 — a coluna escura estava medida num valor que o código
não tinha.** A tabela acima foi calculada com a moldura a **0.94** nos dois
temas; o código tinha `rgba(21,27,24,0.92)` no escuro. Recalculado a 0.92, o
escuro real era 12.07 / 6.21 / 6.05 / 4.64 — **nada reprovava no AA**, mas o
documento prometia uma margem que o código não entregava, e isso é pior do que
um número ruim: é um número em que ninguém pode confiar. **Alinhei pelo código
novo:** o escuro passou a 0.94, igual ao claro, e a tabela acima é a verdade.
Escolhi subir a opacidade, e não baixar o número da tabela, por três razões —
a tabela publicada já afirmava isso; mais opacidade só melhora o par mais
traiçoeiro do app (texto de moldura sobre o conteúdo que rola por baixo); e a
HIG de *Materials* diz, na fonte primária, que "thicker materials, which are
more opaque, can provide better contrast for text and other elements with fine
features". Claro e escuro passam a ter a mesma espessura de material, que é uma
frase a menos para explicar.

**A moldura OPACA (`molduraOpaca`, Rodada 6).** É o material que a chave de
conforto visual entrega. Aqui não há composição: a superfície é sólida, então o
contraste não depende do que passa por baixo — que é justamente a vantagem para
quem pediu menos transparência.

| par (fundo = `molduraOpaca`) | claro | escuro |
| --- | --- | --- |
| `texto` / moldura opaca | 17.80 | 15.08 |
| `textoFraco` / moldura opaca — ícone de destino em repouso | 6.32 | 7.76 |
| `principal` / moldura opaca — ícone e rótulo do destino ativo | 5.32 | 7.57 |
| `textoApagado` / moldura opaca | 4.99 | 5.80 |

Nenhum par piora: quem escolhe "Sem vidro" ganha contraste, não perde. É a
prova de que a chave não é uma degradação — é um material diferente.

**As quatro tintas do `Avatar` (Rodada 6).** O hash do nome escolhe **entre
estas quatro**, e não gera cor: cor gerada por algoritmo é a forma clássica de
furar o AA sem perceber. O pior caso do Avatar é 4.67:1, no claro.

| par (inicial sobre o disco) | claro | escuro |
| --- | --- | --- |
| `principal` / `principalFraco` | 4.67 | 6.62 |
| `acento` / `acentoFraco` | 5.03 | 7.49 |
| `aviso` / `avisoFraco` | 5.63 | 8.66 |
| `texto` / `neutroFraco` | 16.10 | 13.65 |

`alerta` fica de fora de propósito: vermelho não identifica pessoa (The
No-Blame Red Rule).

Foi essa medição que mudou duas coisas no código, e vale registrar o antes:

| o que | era | virou | por quê |
| --- | --- | --- | --- |
| `tabBarInactiveTintColor` | `textoApagado` | `textoFraco` | 4.37:1 sobre o pior conteúdo reprovava no AA; 5.53:1 passa |
| superfície da moldura | 0.82 (desenho inicial) | **0.94 nos dois temas** (o escuro era 0.92 até a Rodada 6; ver a correção abaixo) | a 0.82 o rótulo inativo dava 3.27:1 e o ativo 3.49:1 |

**Três correções em relação ao tema publicado hoje**, todas invisíveis para as
telas (só mudam valores de token):

| token | era | virou | por quê |
| --- | --- | --- | --- |
| `textoApagado` (claro) | `#8A9890` → **2.92:1, reprovado** | `#64736B` → 4.99:1 (e `#5E6B64` → 5,58:1 na Rodada 10, ver abaixo) | era o `placeholderTextColor` de **todos** os campos do app: a pior falha de acessibilidade do tema |
| `aviso` (claro) | `#8A6A12` | `#7A5D10` → 5.63:1 | folga sobre `avisoFraco` |
| `neutroFraco` (claro) | `#EEF0EE` → 4.36:1 sob legenda | `#F2F4F2` → 4.52:1 | é o fundo do chip "Sem registro", que leva texto apagado |

`bordaForte` e `foco` são tokens **novos**: antes não havia nada com 3:1 para
contorno de controle nem para foco de teclado.

---

## Typography

**Família:** pilha do sistema — San Francisco (iOS), Roboto (Android),
`system-ui` (web).

**Rodada 5: `@expo-google-fonts/inter@0.4.3` está instalado e NÃO foi ligado.**
O motivo é um número medido, não uma preferência: cada peso pesa **344 kB** no
disco (`Inter_600SemiBold.ttf` 343.632 B, `Inter_700Bold.ttf` 344.072 B), e
fonte TTF comprime mal. Dois pesos são ~0,7 MB entrando na primeira pintura do
build web, que é o site publicado, contra um orçamento de 2,5 s em 3G rápido —
e a raiz do app já **bloqueia** a primeira pintura esperando a fonte de ícones,
então a espera seria somada, não paralela.

O caminho honesto para ligá-la tem duas pernas, e nenhuma cabia nesta rodada:
subconjunto da fonte (só dígitos e latim básico, o que derruba o peso para
dezenas de kB, mas exige ferramenta que esta rede não alcança) **ou** carregar
Inter sem bloquear e aceitar que número e título troquem de forma depois da
primeira pintura. Enquanto isso a pilha do sistema continua: é geométrica o
bastante, custa zero e não arrisca a legibilidade do texto que a pessoa lê de
verdade. Trocar depois mexe num arquivo só: `tema/tipografia.ts`.

### Hierarquia

| token | tamanho / peso | uso |
| --- | --- | --- |
| **heroi** | 56 / 700 / −1.6 | número herói da tela (calorias do dia, peso) |
| **numeroGrande** | 40 / 700 / −1.0 | número de cartão |
| **numero** | 30 / 700 / −0.4 | número em linha |
| **titulo** | 28 / 700 / −0.6 | título de tela |
| **secao** | 19 / 700 / −0.2 | cabeçalho de seção |
| **corpo** | 16 / 400 | texto |
| **corpoForte** | 16 / 600 | rótulo, botão |
| **legenda** | 13 / 400 | apoio |
| **micro** | 11 / 600 / +0.6 | sobretítulo curto (≤ 3 palavras) |

**The Tabular Numbers Rule.** `heroi`, `numeroGrande` e `numero` carregam
`fontVariant: ['tabular-nums']`. Sem isso um número que muda de valor "dança" —
e com `AnimatedNumber` ele muda dezenas de vezes por segundo.

**The No Fixed Height Rule.** Nenhum container de texto tem `height`. Botões e
campos usam `minHeight`. Fonte ampliada do sistema cresce sem cortar nada.

### The Ceiling Per Role Rule (Rodada 6)

Cada papel de texto declara **até onde pode crescer** quando a pessoa amplia a
fonte do aparelho. Até a Rodada 5 todos cresciam igual, e a 200% o número herói
virava 112 px — sozinho ele ocupa a tela e empurra para fora justamente o texto
que a pessoa ampliou a fonte para ler. (56 × 2 não cabe em 320 px de largura sem
quebrar em duas linhas.)

Duas frases da fonte primária, lidas na HIG *Typography* nesta rodada:

> "Be sure to maintain the relative hierarchy and visual distinction of text
> elements when people adjust text sizes."

> "Not all content is equally important. When someone chooses a larger text
> size, they typically want to make the content they care about easier to read;
> they don't always want to increase the size of every word on the screen. For
> example, when people increase text size to read the content in a tabbed
> window, they don't expect the tab titles to increase in size."

E a HIG *Accessibility*: "Ideally, give people the option to enlarge text by at
least 200 percent". Por isso **o conteúdo vai a 200%** e o que é moldura, não.

| papel | teto | no teto | por quê |
| --- | --- | --- | --- |
| `heroi` | 1.4 | 78 px | acima disso o número sozinho é a tela |
| `numeroGrande` | 1.5 | 60 px | já é enorme em repouso; é lido de relance |
| `numero` | 1.7 | 51 px | |
| `titulo` | 1.8 | 50 px | |
| `secao` | 1.9 | 36 px | |
| `corpo` · `corpoForte` · `legenda` | **2.0** | 32 / 32 / 26 px | é onde o conteúdo mora: os 200% da HIG |
| `micro` | 1.7 | 19 px | caixa alta ampliada vira grito, e nunca carrega conteúdo |
| moldura: `aba` | 1.3 | — | o exemplo da própria HIG |
| moldura: `faixa` | 1.4 | — | inicial do dia, em 14 colunas |
| moldura: `folha` | 1.8 | — | é conteúdo, mas a folha tem teto de altura |

**A regra que o teste trava:** a ordem de tamanho dos papéis no teto é a mesma
da ordem em repouso. Um teto baixo demais no herói faria o corpo ampliado
ultrapassá-lo, e a hierarquia inverteria — exatamente o defeito contra o qual a
HIG avisa. Ver `app/src/tema/tipografia.test.ts`.

**Como isto chega às 31 telas sem editar nenhuma:** `Txt` (em
`src/componentes/base.tsx`) passa o teto do papel para
`maxFontSizeMultiplier`. Os quatro valores que estavam escritos à mão em
componentes (`1.3`, `1.4`, `1.6`, `1.8`) viraram `tetoDeMoldura`.

**The Stack Before Truncate Rule (Rodada 6).** HIG *Typography*: "When font size
increases in a horizontally constrained context, inline items (like glyphs and
timestamps) and container boundaries can crowd text and cause truncation or
overlapping. To improve readability, consider using a stacked layout where text
appears above secondary items." A partir de **130%** de escala de fonte
(`ESCALA_QUE_EMPILHA`), `PlanMealRow` deixa de ser linha: o nome da refeição
ganha a largura inteira e duas linhas, e horário e calorias descem. A 130%, num
celular de 360 px, "Lanche da tarde" virava "Lanche da…".

**O que NÃO entrou: uma chave de "texto maior" dentro do app.** A proposta
previa uma. Ela não entra, e o motivo é honesto: multiplicar a escala do
aparelho pela escala do app soma duas ampliações — quem já pôs 200% no sistema
receberia 260% e perderia conteúdo em vez de ganhar. Além disso, `fonte` é um
objeto estático importado por 31 telas; torná-lo reativo cobriria `Txt` e
deixaria de fora todo `<Text>` que usa o token direto, e meia escala é pior que
nenhuma. O app **acompanha** o aparelho, com teto por papel, e a tela de
Aparência mostra em que escala o aparelho está, com amostra no tamanho real e a
indicação de onde se muda.

`micro` é o único token em caixa alta, e só até 3 palavras — além disso a
legibilidade cai e vira grito.

---

## Spacing e Radius

**Espaço** — base 4, nomes atuais preservados, três novos:

`hair 2 · xs 4 · sm 8 · md 12 · lg 16 · xl 24 · xxl 32 · xxxl 48 · enorme 64`

`hair: 2` não é um valor novo no app — é o `gap: 2` que já aparece **49 vezes**
nas telas, colado entre um número e sua unidade. A auditoria o encontrou sem
nome; aqui ele ganha um (ver Known Deviations).

**Raio** — é o que mais muda o caráter. Nomes antigos, valores maiores:

| token | antes | agora | uso |
| --- | --- | --- | --- |
| `sm` | 8 | **10** | esqueleto, chip pequeno |
| `md` | 12 | **16** | campo, botão, cartão padrão |
| `lg` | 16 | **22** | cartão de destaque |
| `xl` | — | **28** | GlassCard, folha |
| `xxl` | — | **36** | cartão herói |
| `cheio` | 999 | 999 | pílula, avatar |

Este é o ponto exato em que as 31 telas mudam de cara sem uma linha editada
nelas: todas já importam `raio`.

---

## Elevation

Profundidade por **luz difusa**, não por sombra dura. Três níveis, e um teto.

| token | claro | escuro |
| --- | --- | --- |
| `sombra` (1) | preto 6%, raio 10, y 2 | preto 40%, raio 10, y 2 |
| `sombraMedia` (2) | verde-escuro 8%, raio 20, y 6 | preto 50%, raio 20, y 6 |
| `brilho` (3) | principal 14%, raio 24, y 0 | principal 22%, raio 28, y 0 |

No escuro a sombra quase não existe: a profundidade vem da diferença de
luminância entre `fundo` e `cartao` e da `bordaVidro`.

**The Glass Belongs To The Frame Rule (Rodada 5 — substitui a regra de duas
camadas).** Vidro é material de **moldura**: barra de abas, cabeçalho, folha.
Conteúdo é **sólido**. Translucidez é informação — ela diz "há conteúdo
passando por baixo de mim" —, e quando todo cartão é translúcido essa
informação some e sobra complexidade. Até a Rodada 4 nós fazíamos o contrário:
`GlassCard` era cartão de conteúdo e a moldura era opaca. Inverteu.

Uma exceção, declarada: o **cartão herói** de uma tela que tenha `Aurora` pode
ser `GlassCard`. É um por tela, e é o único lugar onde `cartaoVidro` (72%)
continua valendo.

**The One Blurred Surface Rule (Rodada 5 — o cinto de segurança).** No máximo
**uma** superfície desfocada visível por vez, decidido num ponto só
(`app/src/tema/vidro.tsx`), nunca por quem escreve a tela:

1. quem registra primeiro na camada ganha o desfoque; as demais caem para a
   camada translúcida opaca, que não custa GPU nenhuma;
2. uma folha aberta **toma** o desfoque da moldura — a barra está atrás do
   escurecimento e desfocá-la seria pagar GPU por pixel que ninguém vê;
3. o provedor **mede** o fps na thread de UI por ~3 s enquanto houver vidro na
   tela. Abaixo de **55 fps**, o desfoque sai do app inteiro pelo resto da
   sessão. O número medido aparece na galeria;
4. nunca atrás de lista longa: `FlatList`/`ScrollView` com muitos itens não
   recebe moldura desfocada por cima a não ser a barra de abas, que é uma só;
5. "reduzir transparência" do sistema (iOS) e a chave de conforto visual do app
   (Perfil → Aparência → Transparência) desligam o vidro em qualquer
   plataforma.

**The Opaque Means Opaque Rule (Rodada 6).** "Sem vidro" tem de ser **sem
vidro**. Até a Rodada 5 o ramo sem desfoque pintava `molduraVidro` — que é
translúcido a 94% —, então quem escolhia "Sem vidro" no app, ou ligava "Reduzir
transparência" no aparelho, continuava com a barra deixando o conteúdo passar.
O documento prometia opaca e o código entregava translúcida. Agora o material
depende do **motivo**, e a escolha é uma função pura com teste
(`superficieOpaca`, em `app/src/tema/decisao-do-vidro.ts`):

| motivo | material | por quê |
| --- | --- | --- |
| a pessoa escolheu "Sem vidro" | `molduraOpaca` | foi isso que ela pediu |
| "Reduzir transparência" do aparelho | `molduraOpaca` | ajuste de acessibilidade, não sugestão |
| o medidor reprovou o aparelho (< 55 fps) | `molduraOpaca` | o app fica opaco pelo resto da sessão, como o documento sempre disse |
| outra superfície tem o desfoque (`ocupado`) | `molduraVidro` | continua sendo vidro: só não é a que desfoca |
| plataforma que não pinta desfoque (Android) | `molduraVidro` | lá a moldura é translúcida e fosca **por cor**; é escolha declarada, não degradação |

O `GlassCard` (o cartão herói sobre a aurora) obedece à mesma chave: com menos
transparência ele fica sólido, e o `backdrop-filter` da web sai junto. Seria
estranho a barra de abas obedecer e o cartão da primeira tela ignorar.

**A chave tem DUAS opções, e não três (Rodada 6).** Eram Sistema / Com vidro /
Sem vidro, e as duas primeiras eram o mesmo botão: a preferência só era
consultada para `'opaco'`. Três rótulos com dois comportamentos ensinam a
pessoa a desconfiar da tela. E não existe um terceiro comportamento defensável:
"Com vidro" só teria sentido se ignorasse "Reduzir transparência" do aparelho
(passar por cima de um ajuste de acessibilidade) ou o piso de fps (deixar o app
travar a pedido). Nenhum dos dois entra. Quem tinha `'vidro'` gravado no
aparelho cai em `'sistema'`, que é o que o valor sempre significou na prática.

**O vidro do NutriApp é fosco, não cristalino, e isso é contraste medido, não
gosto.** A superfície da moldura é `molduraVidro` — 94% nos dois temas, alinhados
nesta rodada (o escuro estava em 92%, e a tabela prometia 94%). A 82%, que era mais bonito, o rótulo inativo da aba dava 3.27:1 sobre
uma foto preta deslizando por baixo e reprovava no AA. A sensação de vidro vem
de **flutuar** (forma arredondada, sombra, conteúdo deslizando sob a borda) e
do fosco, não de transparecer.

**Android não desfoca, e é de propósito.** Em `expo-blur@58.0.7` o desfoque
real no Android exige `blurMethod` + `blurTarget` apontando para uma
`BlurTargetView` que envolva o conteúdo, e a própria biblioteca avisa do custo
em SDK ≤ 30 (lido em `node_modules/expo-blur/build/BlurView.js` e no README da
versão instalada — `docs.expo.dev` está fora da rede desta sessão). Sem
`blurTarget` ela cai sozinha para uma camada translúcida, que é exatamente o
padrão que queremos. No Android a moldura é translúcida e fosca por cor; o
desfoque de GPU fica para iOS e web.

**The Flat List Rule.** Item de lista longa não recebe `sombraMedia` nem vidro —
só `sombra` nível 1. Elevação é para o que está acima do fluxo.

Na web tudo vira `boxShadow`; `elevation` do Android segue em paralelo porque o
RN web ignora `elevation` e o Android antigo ignora `shadow*`.

---

## Motion

Implementação em Reanimated 4 (instalado, com `react-native-worklets`), em
worklets na thread de UI.

### Durações e limiares de resposta

| token | ms | uso |
| --- | --- | --- |
| `instantaneo` | 90 | realce de toque, opacidade |
| `rapido` | 140 | chip, badge, troca de ícone |
| `normal` | 220 | entrada de cartão, toast |
| `lento` | 360 | transição de tela, folha |
| `contagem` | 900 | `AnimatedNumber` percorrer o valor |
| `anel` | 1100 | `ProgressRing` preencher |

Limiares que mandam no resto: abaixo de **100 ms** a pessoa sente como
instantâneo e nada precisa de indicador; acima de **1 s** sem retorno nenhum a
interface parece quebrada — por isso `Skeleton` entra **imediatamente**, não
depois de um tempo de carência. Nada passa de 1200 ms.

### Curvas

- **`saida`** — `bezier(0.2, 0, 0, 1)`: desacelera forte no fim. Tudo que **entra**.
- **`entrada`** — `bezier(0.4, 0, 1, 1)`: acelera. Tudo que **sai**.
- **`suave`** — `bezier(0.4, 0, 0.2, 1)`: simétrica. Cor e opacidade.

### Molas

Mola física em tudo que a pessoa tocou ou arrastou: ela responde ao gesto, uma
curva com duração fixa não.

| token | damping | stiffness | mass | caráter | uso |
| --- | --- | --- | --- | --- | --- |
| `mola` | 18 | 180 | 1.0 | firme, sem passar do ponto | padrão |
| `molaSuave` | 26 | 120 | 1.0 | assenta devagar | anel, barras de macro |
| `molaViva` | 13 | 260 | 0.9 | leve exagero | botão +, celebração |
| `molaPressao` | 20 | 400 | 0.7 | reação imediata | escala 0.97 na pressão |

**The Six Percent Rule.** `molaViva` é o limite do app: nada ultrapassa ~6% do
valor final. É saúde, não um jogo.

**The Never Block Input Rule.** Nenhuma animação impede o toque seguinte.
Animação de entrada não atrasa o `onPress`; a pessoa pode tocar num cartão que
ainda está chegando.

**The Nothing Loops Rule.** Zero animação em laço infinito, com uma exceção
declarada: o `Skeleton` — que para no instante em que o conteúdo chega.

**The Diminishing Feedback Rule.** Celebração de fim de dia acontece **uma vez
por dia**, não a cada registro. O que encanta na primeira vez irrita na
centésima.

### Reduzir movimento

Todo componente passa por `useMovimento()`, que resolve `useReducedMotion()` do
Reanimated e devolve a configuração **já pronta** — nenhum componente consulta a
flag por conta própria, para que não exista um esquecido. Com a opção ligada:

- molas e temporizações viram `duration: 0` — o estado final aparece de uma vez;
- `AnimatedNumber` mostra o valor direto, sem contar;
- `ProgressRing` e `MacroBars` desenham já preenchidos;
- `Skeleton` fica estático (a pulsação é o caso mais incômodo para sensibilidade
  vestibular, e é justo o único laço infinito do sistema);
- a celebração de fim de dia **aparece pronta**, sem halo e sem mola. Decisão
  revista na Rodada 2: a versão anterior deste documento dizia que ela "não
  acontece". Está errado — quem pede menos movimento não pede menos
  informação. O que sai é o movimento, não a notícia de que o dia fechou.

**A prova, não a promessa (Rodada 2).** Dizer que o código respeita a
preferência não é prova. `<DemoDeMovimento/>`
(`app/src/ui/demo-movimento.tsx`, na galeria) roda a **mesma** barra, com a
**mesma** linha `withSpring(1, movimento.mola())`, sob dois
`<ProvedorDeMovimento/>` lado a lado: à esquerda ela desliza, à direita já
está no lugar, e cada coluna imprime o `movimento.ms(220)` que recebeu —
`220` e `0`. Não há um `if` sequer no componente da barra: a diferença inteira
vem de `useMovimento()`, o ponto único por onde toda animação do app passa. A
mesma tela mostra, em texto, o que o APARELHO pediu, que é o que vale quando
não há provedor nenhum.

Por que uma demonstração e não um teste automatizado: `app/` não tem executor
de teste, e trazer um (`jest-expo` ou `vitest` + `@testing-library/react-native`)
é uma dependência de peso que eu não instalo por conta própria. Ficou como
pedido de baixa prioridade no BOARD §6; até lá, a prova é visual e
reproduzível em dois segundos.

### The Photo Arrives Rule (Rodada 6)

A foto do prato **cresce** no quadro onde vai viver, em vez de aparecer do nada:
escala de 92% a 100% com `molaSuave`, opacidade junto, uma vez por foto.

**O problema é de produto, não de enfeite.** A pergunta de quem acabou de
fotografar é "será que pegou?". Quando a imagem reaparece sem transição, a
pessoa não tem como saber se é *aquela* foto — e a resposta dela a essa dúvida é
fotografar de novo, o que vira registro duplicado no diário da nutricionista.

**O que isto não é, dito com todas as letras:** não é transição de elemento
compartilhado. A foto vem de um seletor nativo em tela cheia, que não é um
elemento desta árvore — não existe um "de onde" para crescer. Esta é a "versão
barata declarada de antemão" da proposta §5.4, e é a que cabe no orçamento:
`transform` e `opacity` na thread de UI, sem animar leiaute e sem animar a
imagem por quadro. Com movimento reduzido não há escala nenhuma, só um
aparecimento de 140 ms — HIG *Accessibility*: "Replacing transitions in x-, y-,
and z-axes with fades to avoid motion".

### The Nothing Important Expires Rule (Rodada 5)

Visualização que se descarta sozinha é problemática para quem precisa de mais
tempo para ler e para quem navega com tecnologia assistiva, que gasta mais
tempo só para chegar até ela. Então **temporizador só em aviso puramente
confirmatório**. O `Toast` desliga o próprio temporizador quando:

- traz uma **ação** (um "Desfazer" que some em 3 s é um Desfazer que não existe
  para metade das pessoas);
- tem tom **`erro`** — o motivo da falha é informação necessária, e quem
  precisa dela é justamente quem não conseguiu fazer a coisa funcionar;
- quem chama pede `persistente`.

Nesses casos aparece um botão de fechar de 48 px: descartar vira ação
explícita, e ação explícita precisa de alvo. A `Celebracao` mantém o
temporizador — ela não carrega informação necessária.

### Feedback tátil

`app/src/ui/tato.ts` é a fachada: `tato.leve() / .medio() / .sucesso()`. Desde a
Rodada 5 ela fala com `expo-haptics@58.0.8` de verdade — e a promessa de que
instalar seria "trocar o corpo de um arquivo" se confirmou: nenhum componente
mudou. Por plataforma: Android usa `performAndroidHapticsAsync` (`Virtual_Key`,
`Reject`, `Confirm`), porque a própria biblioteca desaconselha `impactAsync` lá
— ele passa pelo `Vibrator` e exigiria a permissão `VIBRATE`, que não vamos
pedir para fazer um botão responder; iOS usa `impactAsync`/`notificationAsync`;
a web fica com o que a biblioteca já resolve (`navigator.vibrate`, e o truque do
interruptor oculto no Safari do iPhone). Tudo disparado e esquecido: aparelho
sem motor tátil não pode derrubar uma interação.

Onde vibra: ação primária (leve), meta atingida (sucesso), erro de validação
(médio). Onde **não** vibra: rolagem, troca de aba, cada dígito de um número
contando. Vocabulário curto de propósito — três sinais, sem dialeto.

---

## Responsive / Layout

| ponto | largura | comportamento |
| --- | --- | --- |
| `compacto` | < 480 px | coluna única, `padding: lg`. Alvo principal |
| `medio` | 480–839 px | grade de 2 para cartões de métrica |
| `amplo` | ≥ 840 px | conteúdo centrado com largura máxima de 720 px |

O build web não vira painel largo: a mesma coluna, centrada. Um app de saúde
lido no notebook continua sendo um app de saúde.

Reflow a 320 px (zoom 400%) sem rolagem horizontal: nenhum componente de `ui/`
declara largura fixa; todos crescem por `flex`.

---

## Components

`app/src/ui/**` não conhece API nem regra de negócio — tudo entra por props.
Assim o agente funcional liga os componentes sem risco. O código em `source` é a
verdade; aqui ficam só o propósito, as variantes e os estados.

### Entregues nesta rodada

| componente | arquivo | propósito (uma frase) |
| --- | --- | --- |
| `Screen` | `tela.tsx` | fundo, aurora opcional, área segura e puxar-para-atualizar |
| `Aurora` | `aurora.tsx` | lavagem de gradiente em SVG, três paradas, sem dependência nova |
| `Card` | `cartao.tsx` | cartão sólido, raio `lg`, pressionável com mola |
| `GlassCard` | `cartao-vidro.tsx` | o cartão herói sobre a aurora — **exceção** declarada à regra de vidro na moldura (Rodada 5) |
| `Button` | `botao.tsx` | ação, em quatro variantes, com escala na pressão e tato |
| `Chip` | `chip.tsx` | escolha de uma entre poucas, em pílula |
| `ProgressRing` | `anel.tsx` | progresso de uma meta como arco que preenche |
| `MacroBars` | `barras-macro.tsx` | proteína, carboidrato e gordura lado a lado |
| `AnimatedNumber` | `numero-animado.tsx` | número que conta até o valor, tabular |
| `Skeleton` | `esqueleto.tsx` | forma do conteúdo que está chegando |
| `EmptyState` | `vazio.tsx` | ausência de conteúdo com um caminho de saída |
| `Toast` | `toast.tsx` | confirmação efêmera que não interrompe |
| `Badge` | `badge.tsx` | contagem ou rótulo curto preso a outro elemento |
| `LogoMarca` | `logo-marca.tsx` | a marca, desenhada, acompanhando a cor do texto |
| `tato` | `tato.ts` | fachada de feedback tátil sem dependência |

Os de `app/src/componentes/**` (`base.tsx`, `grafico.tsx`, `nutrientes.tsx`)
continuam valendo e herdam o visual pelos tokens. `Cartao`, `Botao`, `Vazio` e
`Tela` de lá são os equivalentes em português já usados pelas 31 telas; os de
`ui/` são a geração seguinte, com movimento. **Nenhum dos dois conjuntos foi
apagado** — apagar `base.tsx` quebraria as 31 telas de uma vez.

### Buttons
- **Forma:** raio `md` (16 px), `minHeight` 48, padding horizontal `xl` (24).
- **Variantes (4):** `principal` (fundo `principal`, texto `principalTexto`),
  `secundario` (fundo `cartao`, borda `bordaForte`), `suave` (fundo
  `principalFraco`), `texto` (sem fundo).
- **Pressão:** escala 0.97 com `molaPressao` + `tato.leve()`.
- **Foco:** anel de 2 px em `foco`, afastado 2 px. Sobre botão `principal` o
  afastamento é preenchido com `fundo`, para o anel ter 3:1 contra os dois lados.
- **Carregando:** `ActivityIndicator` no lugar do rótulo, `accessibilityState.busy`,
  largura preservada para o botão não encolher.
- **Desabilitado:** opacidade 0.5 + `accessibilityState.disabled`. Nunca só
  opacidade: o leitor de tela precisa ouvir o estado.

### Cards / Containers
- **Card:** raio `lg`, `cartao`, borda `borda` de 1 px capilar, padding `lg`,
  sombra nível 1. Pressionável: escala 0.985, `molaPressao`.
- **GlassCard:** raio `xl`, `cartaoVidro`, borda `bordaVidro` de 1 px, sombra
  nível 2. Na web adiciona `backdropFilter: blur(18px)`; no nativo fica só a
  camada translúcida (ver §Dependências). Só sobre `Aurora` — sobre fundo liso
  vira um cartão desbotado.

### Inputs
- **Forma:** raio `md`, `minHeight` 48, borda `bordaForte` de 1 px.
- **Foco:** borda vira `foco` com 2 px (1.4.11 e 2.4.7).
- **Erro:** borda `alerta` **e** texto de erro abaixo, com `role="alert"`. Cor
  nunca sozinha.
- **Rótulo visível sempre.** `placeholder` não substitui rótulo.

### ProgressRing
- **Forma:** círculo SVG, espessura 10, pontas arredondadas, trilho
  `neutroFraco`, arco `principal`.
- **Acima da meta:** o arco passa a `aviso` e um segundo arco fino marca o
  excedente. **Nunca `alerta`** (The No-Blame Red Rule).
- **Centro:** `AnimatedNumber` + unidade em `legenda`.
- **Acessibilidade:** `accessibilityRole="progressbar"` com
  `accessibilityValue={{min, max, now, text}}`, onde `text` é a frase completa
  ("1.480 de 1.900 kcal") — o leitor de tela não enxerga arco.

### Máquina de estados dos componentes assíncronos

Todo componente que depende de dados segue a mesma máquina. Quem liga os dados é
o agente funcional; o contrato é este:

```
[ocioso] --carrega--> [carregando] --ok----> [com dados]
                                   --erro--> [erro] --tentar de novo--> [carregando]
                                   --vazio-> [vazio] --acao--> [ocioso]
[com dados] --atualiza--> [carregando (mantendo o conteúdo na tela)]
```

Atualizar **não** volta para esqueleto: o conteúdo antigo fica, esmaecido, até o
novo chegar. Trocar conteúdo por esqueleto a cada "puxar para atualizar" faz a
tela piscar.

### Estados obrigatórios de tela

| estado | o quê |
| --- | --- |
| carregando | `Skeleton` com a forma do conteúdo — nunca spinner solto numa tela cheia |
| vazio | `EmptyState` com ação |
| erro | aviso em `alerta` + botão "Tentar de novo" |
| offline | `Badge` de aviso no topo + conteúdo em cache a 60% de opacidade |
| sucesso | `Toast` + `tato.sucesso()` |

### Entregues na Rodada 2

| componente | arquivo | propósito (uma frase) |
| --- | --- | --- |
| `MealCard` | `cartao-refeicao.tsx` | refeição na lista do diário, com a ORIGEM de cada número à vista |
| `PhotoReview` | `revisao-foto.tsx` | revisar a análise da foto antes de salvar, dizendo que é estimativa |
| `Celebracao` | `celebracao.tsx` | fecho discreto de fim de dia, ~1,1 s, sem confete |
| `DemoDeMovimento` | `demo-movimento.tsx` | prova em tela de que "reduzir movimento" é respeitado (só galeria) |

#### `MealCard` — a origem do número é informação, não rodapé

Um valor da **Tabela TACO** e um valor **estimado por foto** não valem a mesma
coisa, e o PRD §5 exige que a pessoa distinga os dois sem abrir nada. Três
regras saíram daqui:

- **The Estimate Always Says So Rule.** Todo número estimado leva `≈` e a
  palavra "Estimativa". Vale no item, no total da refeição e no `PhotoReview`.
  Um único `≈` esquecido transforma uma estimativa em afirmação.
- **Origem única no topo, origens misturadas por item.** Se a refeição tem um
  item de tabela e outro estimado, o cartão **não** carimba "TACO" no total —
  desce a etiqueta para cada linha. Rotular um total meio estimado como
  verificado é o tipo de pequena mentira que derruba a confiança no app inteiro
  quando a pessoa descobre.
- **Nada anima no cartão** (`The Flat List Rule`): é item de lista, e contagem
  de número por cartão é o caminho mais rápido para perder fps na rolagem do
  Android intermediário. O movimento fica no toque.

Vocabulário de origem, num lugar só (`origemDoItem`): `TACO` → "Valor da Tabela
TACO"; `Estimativa` → "Estimativa da análise de foto"; `Você informou` →
"Valor informado por você". Dizer o nome da fonte vale mais do que dizer
"verificado", porque a pessoa pode conferir.

Cor: TACO usa a cor da marca; estimativa e manual ficam em neutro. **Âmbar e
vermelho continuam reservados para orientação sobre a meta** — a procedência de
um número nunca é um alerta.

#### `PhotoReview` — a tela onde o app admite que chutou

Ordem deliberada: a foto, **o aviso**, a lista, o total, as ações. O aviso vem
antes da lista e não num rodapé em cinza; quem lê só o topo já sabe o que está
olhando.

| onde | texto | por quê |
| --- | --- | --- |
| aviso | "Confira antes de salvar" | diz a ação, não o estado ("Atenção") |
| aviso | "Estes valores são uma estimativa a partir da foto. Porções e ingredientes escondidos costumam sair errados. O que você ajustar aqui é o que vai para o diário." | admite o limite e explica o que o ajuste muda |
| confiança | "Reconhecido com clareza" / "Confira a porção" / "Pode estar errado" | três níveis em palavras. "87% de confiança" soaria a medida exata, e não é |
| sem itens | "Não reconheci os alimentos" | o sujeito do erro é o APP. Nunca "foto ruim" |
| erro | "Não consegui analisar agora" + "A foto continua aqui" | diz que nada se perdeu antes de pedir para tentar de novo |
| ação | "Salvar no diário" | o botão diz o que vai acontecer; "Confirmar" não diz nada |
| total | "Total estimado ≈ 620 kcal" | o rótulo muda de "Total" para "Total estimado" quando há qualquer item da IA |

Acessibilidade: a confiança **nunca** é só cor (1.4.1) — o texto diz o mesmo;
cada linha é um alvo de 44 px com rótulo em frase inteira; "Analisando a foto"
é região viva (`accessibilityLiveRegion`), senão quem usa leitor de tela fica
diante de um silêncio de alguns segundos.

#### `Celebracao` — o fecho do dia

A pergunta que desenhou o componente: o que esta pessoa ganha ao fechar o dia?
Não ganha ponto nem medalha. Ganha a confirmação de que o dia está registrado e
de que amanhã começa limpo. A celebração diz isso, e só isso.

- Dois halos que se abrem **uma vez** e um sinal de confirmado. Sem confete,
  sem mascote, sem som. Sequência inteira: ~1,1 s, e termina parada
  (`The Nothing Loops Rule`).
- **Não pontua a pessoa.** O texto padrão fala do dia registrado, não de "meta
  batida": quem não bateu a meta também fechou o dia e merece o mesmo fecho. É
  a regra "cor de orientação, não de punição" aplicada ao elogio.
- **Nunca bloqueia.** Some sozinha em 3,6 s e qualquer toque fecha antes. Se
  houver botão, ela **não** some sozinha — um botão que foge é inútil.
- Custo: três `transform`/`opacity` em três views. Sem sombra, blur ou leiaute
  animados.
- `The Diminishing Feedback Rule` continua valendo: quem dispara é a tela, uma
  vez por dia fechado. O componente não sabe que dia é hoje — isso é regra de
  negócio, e `ui/` não tem nenhuma.

#### Contraste dos pares novos da Rodada 2

Medidos com a mesma fórmula WCAG 2.x usada na Rodada 1 (relativa, sobre a
superfície real em que o texto cai — não sobre branco por reflexo).

| par | claro | escuro | AA |
| --- | --- | --- | --- |
| etiqueta TACO: `principal` sobre `principalFraco` | 4,67:1 | 6,62:1 | passa |
| etiqueta de origem neutra: `textoApagado` sobre `neutroFraco` | 4,52:1 | 5,25:1 | passa |
| "Confira a porção": `aviso` sobre `cartao` | 6,18:1 | 9,82:1 | passa |
| "Pode estar errado": `acento` sobre `cartao` | 5,65:1 | 8,09:1 | passa |
| legenda de item: `textoApagado` sobre `cartao` | 4,99:1 | 5,80:1 | passa |

O menor par novo é 4,52:1, em texto `micro` de 11 px. Abaixo de 18 pt não há
exceção de tamanho no AA, e por isso nenhum destes pares usa a faixa de 3:1.

### Entregues na passada de layout (referência do dono do projeto)

O dono do projeto mandou capturas de um anúncio de um produto de terceiro
(FIIA) dizendo "a intenção é o layout ficar assim". **Nada da marca dele entrou
aqui**: nome, logotipo, tipografia de marca e a identidade azul-escura são de
terceiro e continuam sendo. O que foi aproveitado é **padrão de layout** —
anel em vez de barra, linha compacta em vez de cartão alto, etiqueta sobre a
foto, barra de adesão por pessoa. A identidade do NutriApp segue a mesma:
verde, clara, arejada (ver `src/tema/marca.ts`).

| componente | arquivo | propósito (uma frase) |
| --- | --- | --- |
| `ProgressBar` | `barra-progresso.tsx` | uma medida de uma pessoa contra o plano DELA, com rótulo e valor |
| `MacroChips` | `chips-de-macro.tsx` | proteína / carbo / gordura em pílulas, onde não há meta |
| `PlanMealRow` | `linha-de-refeicao.tsx` | uma refeição do plano em UMA linha, com marcação à esquerda |
| `rotuloDeAba` | `rotulo-de-aba.tsx` | rótulo de aba que quebra em duas linhas em vez de virar "Pro…" |

#### Por que anel e não barra em "Hoje"

A barra responde "quanto falta" comparando duas pontas; o anel responde "quanto
já" com o número no centro, que é a pergunta de um segundo. O anel conta kcal
quando há meta de kcal, e refeições cumpridas quando a exibição de calorias
está desligada — ele nunca some, e nenhum número aparece só porque ele existe.
Acima da meta o arco vira âmbar, **nunca vermelho** (regra do no-blame red).

#### Por que a barra de adesão não é classificação

A referência mostra porcentagem por pessoa. O PRD proíbe ranking público e
comparação entre pacientes, e a barra respeita isso por construção:

- é **uma** barra por cartão, do paciente com o plano **dele** — nunca duas
  lado a lado para comparar;
- a lista **não** é ordenada por ela (a ordem continua sendo: quem pediu para
  entrar, quem está sem resposta, quem está sem registro, depois nome);
- o texto diz "Adesão ao plano nesta semana", não "desempenho" nem "nota";
- sem registro na semana, não há barra: aparece a frase "Sem registro nesta
  semana para calcular a adesão", em vez de um zero que parece reprovação.

#### Etiquetas sobre a foto

Pílula **opaca** (cor de cartão), no máximo quatro com "+N", escondidas do
leitor de tela porque repetem a lista logo abaixo. O aviso de que o valor é
**estimativa** continua ACIMA da lista, e o total continua com `≈` — exigência
do PRD §2.4, que nenhum arranjo visual tem permissão de remover.

#### O rótulo de aba cortado ("Me…", "Diá…", "Pro…", "Co…") — história

> **Superado na Rodada 7.** `src/ui/rotulo-de-aba.tsx` não existe mais:
> `rotuloDeAba` e `abaOculta` saíram junto com a barra antiga, porque a pílula
> desenha os próprios itens e só conhece DESTINOS — rota sem destino
> simplesmente não aparece, sem precisar se esconder. O registro abaixo fica
> porque explica por que o problema existiu, e porque a lição ("a largura
> sumia em itens invisíveis") é o motivo de a lista de destinos ser hoje
> explícita, e não deduzida das rotas.

**A causa não era a fonte: era a largura, e a largura sumia em abas
invisíveis.** Medido no DOM do build web (Chrome headless, CDP, barra do
paciente aberta com dados reais), a barra tinha **onze** itens e não seis: as
cinco telas sem aba própria (`registrar`, `analisar-foto`, `medidas`,
`lembretes`, `triagem`) usavam `tabBarButton: () => null`, que não desenha o
botão mas **deixa o invólucro `flex: 1` no leiaute**. Em 400 px isso dá 36 px
por aba em vez de 66 px — e "Progresso", que ocupa 49 px a 10 px de fonte, não
cabia.

Correção, em `src/ui/rotulo-de-aba.tsx`:

| peça | o que faz |
| --- | --- |
| `abaOculta` | `tabBarButton: () => null` **e** `tabBarItemStyle: { display: 'none' }` — o primeiro mantém a rota viva, o segundo tira o item do leiaute |
| `rotuloDeAba` | rótulo próprio: UMA linha, 10 px, teto de ampliação de fonte em 1,3× |
| margem `-5` | devolve ao texto os 5 px de respiro que o item reserva de cada lado (`tabVerticalUiKit`, `padding: 5`, não configurável), sem passar da borda da aba |
| `maxWidth: 9999` | só por causa da web: o `Text` de uma linha ganha `max-width: 100%` no RNW, que anularia a margem negativa. No nativo esse limite não existe |

Medição depois da correção (sem corte em nenhuma largura, uma linha em todas):

| largura da janela | item | maior rótulo | cortado? |
| --- | --- | --- | --- |
| 320 px | 53 px | "Progresso", 49 px | não |
| 360 px | 60 px | "Progresso", 49 px | não |
| 400 px | 67 px | "Progresso", 49 px | não |

Duas linhas foram tentadas antes e **descartadas**: quebravam a palavra ao meio
("Progr/esso"), que é pior do que o corte. A barra ficou com `58 + inset` de
altura (28 do ícone + 13 do rótulo + 10 de respiro, com folga para fonte
ampliada) — alvo de toque bem acima dos 44 px do WCAG 2.5.8. "Meu plano" virou
"Plano" só no rótulo da aba; o título da tela continua "Meu plano".

### Entregues na Rodada 5 (a passada do padrão Apple)

Ordem de construção: a da proposta `docs/DESIGN-PROPOSTA-APPLE.md` §6, da que
muda mais percepção por menos trabalho para a mais cara.

| peça | arquivo | o que mudou |
| --- | --- | --- |
| `tato` sobre `expo-haptics` | `app/src/ui/tato.ts` | a fachada deixou de ser inerte no nativo. No Android usa `performAndroidHapticsAsync` (o próprio pacote desaconselha `Vibrator`, que ainda exigiria a permissão `VIBRATE`); no iOS, `impactAsync`/`notificationAsync`; na web, o que a biblioteca já resolve. Vocabulário de três sinais, inalterado |
| `Toast` que não expira | `app/src/ui/toast.tsx` | regra `The Nothing Important Expires Rule`, acima |
| `IconButton` | `app/src/ui/botao-de-icone.tsx` | alvo de 48/56, quatro variantes, **`rotulo` obrigatório no tipo** — botão sem nome acessível não compila. `FileiraDeIcones` dá o respiro de 12 px entre vizinhos |
| `GlassSurface` | `app/src/ui/superficie-de-vidro.tsx` | o vidro da moldura, com o cinto inteiro por dentro. Nenhuma tela chama `<BlurView/>` direto |
| Barra de abas de vidro | `app/src/ui/barra-de-abas.tsx` + os dois `_layout.tsx` | a barra flutua (`position: absolute`) e o conteúdo desliza por baixo. É a maior mudança de percepção da rodada. **O vidro dela caiu na Rodada 7** (virou pílula opaca); o flutuar ficou |
| `Sheet` + `ItemDeFolha` | `app/src/ui/folha.tsx` | folha com arrasto (`react-native-gesture-handler`, já instalado), alça, botão de fechar visível, toque fora e confirmação opcional quando há alteração não salva |
| `AdherenceStrip` | `app/src/ui/faixa-de-aderencia.tsx` | catorze dias, quatro estados por **forma** antes de cor, sem contagem de sequência |
| Chave de conforto visual | `app/src/tema/vidro.tsx` + Perfil → Aparência | terceira chave, ao lado de tema e movimento. Nasceu com três opções; virou duas na Rodada 6, porque duas delas faziam o mesmo |

### O botão "+" central: descartado, e o que entrou no lugar

Decisão do dono, sobre a recomendação de `DESIGN-PROPOSTA-APPLE.md` §3.4. A
barra de abas é **navegação**, não lugar de ação, e um menu radial no centro é
gesto personalizado — caro para leitor de tela e para controle por
acionamento. O que ficou no lugar:

- a barra de abas ganhou vidro e flutua (de onde vem quase toda a sensação que
  o leque prometia);
- **"Registrar"** virou botão primário largo e rotulado na tela "Hoje", que é
  onde o paciente já está;
- ele abre a `Sheet` com alvos de 56 px empilhados: foto do prato, escrever o
  que comi, medidas;
- **a água não entrou na folha**: ela já tem toque direto no cartão de água da
  mesma tela, e esconder um toque atrás de dois seria piorar o que estava bom.

### Entregues na Rodada 6

| peça | arquivo | o que mudou |
| --- | --- | --- |
| `molduraOpaca` e a regra do material por motivo | `app/src/tema/cores.ts`, `app/src/ui/superficie-de-vidro.tsx`, `app/src/ui/cartao-vidro.tsx` | "Sem vidro" passou a ser sem vidro (The Opaque Means Opaque Rule). O contraste **sobe** nesse modo |
| a chave de transparência com duas opções | `app/src/tema/decisao-do-vidro.ts` + Perfil → Aparência | três rótulos com dois comportamentos viraram dois rótulos honestos |
| a decisão do vidro em função pura, **com teste** | `app/src/tema/decisao-do-vidro.ts` + `.test.ts` | 20 casos: quem manda no desfoque, qual superfície pinta, quando a superfície fica opaca, quando o medidor liga |
| o medidor de fps não roda onde não há desfoque | `app/src/tema/vidro.tsx` | no Android eram 3,5 s de contagem de quadros a cada abertura do app, medindo o custo de algo que a plataforma não pinta |
| tetos de ampliação de fonte por papel | `app/src/tema/tipografia.ts` + `.test.ts`, `app/src/componentes/base.tsx` | The Ceiling Per Role Rule, acima. Chega nas 31 telas por `Txt`, sem editar nenhuma |
| leiaute que empilha com texto grande | `app/src/ui/linha-de-refeicao.tsx` | The Stack Before Truncate Rule |
| o respiro de `Screen` em função pura, **com teste** | `app/src/tema/respiro.ts` + `.test.ts`, `app/src/ui/tela.tsx` | o respiro de baixo deixou de ser `espaco.xxl * 2` e passou a referenciar a altura da barra de abas, que é quem o exige |
| a foto que chega crescendo | `app/src/ui/revisao-foto.tsx` | escala de 92% a 100% com mola suave quando a foto entra na revisão (ver §Motion) |
| `Avatar` | `app/src/ui/avatar.tsx` + `iniciais.ts` + `.test.ts` | iniciais, nunca foto; cor determinística **entre quatro pares medidos** |
| seção 9 da galeria | `app/app/dev/gallery.tsx` | os quatro itens acima, lado a lado, nos dois temas |

### Entregues na Rodada 7 — o corte, e a pílula de navegação

A queixa do dono foi uma frase: a barra de baixo **"está muito poluída"**. Ele
viu nove telas de proposta (`docs/barra-de-abas-opcoes.html`) e escolheu a
**opção D, a pílula flutuante**. A recomendação era "D apoiada no corte da A",
e é isso que está construído: **nenhum truque visual conserta seis destinos**,
então o corte veio primeiro.

#### O corte: de seis destinos para quatro

| antes | depois | por quê |
| --- | --- | --- |
| Hoje, Plano, Diário, Progresso, Conversa, Perfil | **Hoje, Plano, Progresso, Perfil** | HIG e Material falam a mesma coisa: de três a cinco destinos. Em 390 px, seis davam 65 px por aba |
| Diário era aba | **face de Progresso**, num segmento de 48 px no topo das duas telas | são a mesma casa: "o que eu comi" e "no que deu". A rota continua existindo e endereçável; a barra acende "Progresso" nas duas (`tambem: ['diario']`) |
| Conversa era aba | **botão redondo no cabeçalho** de todas as quatro telas de destino, com ponto quando há mensagem nova | quem paga o corte é quem usa o app para conversar, e o ponto é a compensação. O botão lê `GET /me/unread` e some quando a chave de mensagens está desligada |

O que se perde, dito sem maquiagem: **os rótulos dos destinos inativos** (só o
ativo mostra o nome) e **um toque a mais** para quem chegava direto no Diário.
Quem paga é o paciente novo — menos do que pagaria na opção "só ícone", porque
o item em que ele está sempre diz o próprio nome.

A porta de uma função desligada continua fechada: `useExigeChave`
(`app/src/funcionalidades/conta/chave-obrigatoria.ts`) devolve quem abrir
`/diario` ou `/conversa` sem a chave. Era o `href: null` da aba que fazia isso
antes, e ele saiu com a barra antiga.

#### A geometria, num lugar só

Tudo em `app/src/tema/respiro.ts`, que é também de onde sai o respiro que as
31 telas reservam no fim do conteúdo. **Um número só, duas pontas** — foi por
isso que a altura da barra pôde mudar sem editar tela nenhuma.

| medida | valor | constante |
| --- | --- | --- |
| altura da pílula aberta | 62 px (50 do item + 6 + 6) | `ALTURA_DA_PILULA` |
| altura encolhida | 56 px (44 do item + 12) — **era 54, corrigido na Rodada 8** | `ALTURA_DA_PILULA_ENCOLHIDA` |
| largura encolhida | 194 px com quatro destinos; `n × 44 + 12` se houver mais | `larguraEncolhidaDaPilula()` |
| largura aberta | janela − 2 × 20, com teto de 420 px | `larguraDaPilula()` |
| margem lateral | 20 px | `MARGEM_LATERAL_DA_PILULA` |
| respiro interno | 6 px | `RESPIRO_DA_PILULA` |
| chão (acima da área segura) | 12 px | `FOLGA_ABAIXO_DA_PILULA` |
| **espaço que a barra ocupa** | **74 px** (62 + 12) | `ALTURA_DA_BARRA_DE_ABAS` |
| folga entre conteúdo e barra | 12 px | `FOLGA_ACIMA_DA_BARRA` |
| **respiro de baixo de `Screen`/`Tela`** | **86 px + área segura** (era 70 + área segura) | `respiroDaTela()` |

**O respiro segue a pílula ABERTA, de propósito.** Ela encolhe ao rolar, mas se
o respiro encolhesse junto o fim de toda lista daria um salto a cada rolagem.
Há teste para isso (`respiro.test.ts`), e também para o piso de toque e para o
teto de largura.

As **11 telas que passam `comBarraDeAbas={false}`** (as quatro da entrada e as
sete da ficha de um paciente, relatório incluído) não reservam nada disso: a
conta só soma a barra no ramo `true`, e o teste cobre os dois ramos. Nenhuma
delas ganhou vão de uma barra que ali não existe.

> **Correção da Rodada 8 (achado do fiscal).** Este parágrafo dizia **13**, e
> são **11**: a entrada tem quatro telas, não cinco, e a de relatório já estava
> contada entre as sete da ficha. O número vinha de contar OCORRÊNCIAS da prop
> (duas telas a passam em dois ramos) em vez de arquivos. Desde a Rodada 8 a
> mesma prop também decide se a tela reserva a largura do trilho lateral — ela
> virou a fronteira "dentro ou fora das abas", e vale a pena estar certa.

#### Contraste da pílula — medido, não estimado

| par | onde | medido | AA |
| --- | --- | --- | --- |
| `#1F7A4D` sobre `#E8F3EC` | cápsula do destino ativo, claro | **4,67:1** | passa |
| `#55BE86` sobre `#17291F` | cápsula do destino ativo, escuro | **6,62:1** | passa |
| `#55635B` sobre `#FFFFFF` | ícone em repouso, claro | **6,32:1** | passa |
| `#A3B0A7` sobre `#151B18` | ícone em repouso, escuro | **7,76:1** | passa |
| `#1F7A4D` sobre `#FFFFFF` | rótulo do ativo, claro | **5,32:1** | passa |
| `#7E8C85` sobre `#FFFFFF` | borda da pílula (1.4.11, elemento) | **3,51:1** | passa |
| `#B4451F` sobre `#FFFFFF` | ponto de mensagem nova | **5,51:1** | passa |
| `#1F7A4D` sobre `#CFE9DC` | verde ativo sobre a **aurora crua** (sem material por cima) | **4,14:1** | reprova |
| `#1F7A4D` sobre a aurora **com o vidro de moldura** (0,94) | pílula translúcida de verdade, faixa menta | **4,72:1** | passa |
| idem, faixa água/areia da aurora | pílula translúcida de verdade, pior e melhor caso | **4,72–4,83:1** | passa |

> **Correção da Rodada 8 (achado do fiscal).** Até aqui este documento (e o
> comentário no código, e o de `cores.ts`) atribuía os **4,14:1** à "pílula
> translúcida", e isso estava errado: 4,14 é o verde sobre a aurora **crua**,
> sem material nenhum por cima. Com vidro de verdade — o material da moldura, a
> 0,94 de opacidade — a medição dá **4,72:1 a 4,83:1**, conforme a faixa da
> aurora, e **passa** no AA. O motivo publicado estava superestimado.
>
> **A decisão de ir opaca continua certa**, por três razões que não dependem
> daquele número:
>
> 1. **4,67:1 em qualquer fundo.** A pílula flutua sobre conteúdo que a pessoa
>    rola — e por baixo dela pode passar foto de comida, não só a aurora. 4,72
>    é o número do melhor caso conhecido; opaca não tem pior caso.
> 2. **Idêntica no Android**, onde não há desfoque. Uma superfície que depende
>    de desfoque tem dois desenhos, dois números e duas explicações.
> 3. **É a única superfície do app sem escolha de vidro a fazer.** Uma coisa a
>    menos para a pessoa configurar e para o código decidir.
>
> O que mudou, então, foi só a honestidade da frase: a pílula não é opaca
> porque o vidro reprovaria; é opaca porque opaca é garantida.

#### Alvos de toque

| estado | alvo por item |
| --- | --- |
| aberta, destino ativo | a largura do próprio conteúdo (ícone + rótulo), com teto para não espremer os outros × 50 px |
| aberta, destinos em repouso | ≥ 44 px × 50 px (`minWidth: toque.minimo`) |
| encolhida | 45,5 px × **44 px** — as duas dimensões no piso, nunca abaixo (**era 42 px; corrigido na Rodada 8**) |
| engrenagem no cabeçalho | 48 × 48 px (`toque.confortavel`). **Na Rodada 8 ela tomou o lugar do botão de Conversa**, que voltou a ser destino da barra |
| botão de trocar o leiaute (faixa do topo) | 44 × ~150 px — discreto no PESO, nunca no alvo |

#### Movimento: encolhe, não some

| o quê | valor |
| --- | --- |
| mola | `molaDaBarra` — `damping: 30, stiffness: 300, mass: 1`, **≈ 260 ms** até o repouso visual, menos de 1% de ultrapassagem |
| histerese | 6 px na mesma direção para mudar de estado (`PASSO_DE_ROLAGEM`) |
| sempre aberta perto do topo | até 24 px de rolagem (`LIMIAR_DE_TOPO`), o que inclui o repique de "puxar para atualizar" |
| rótulo | só no destino ativo; some animando a **largura medida** até zero, em vez de virar reticências |

**Na web, quem responde é `prefers-reduced-motion`, e isso foi medido.** O
React Native Web devolve **`true`** para `isScreenReaderEnabled()` — ele não
tem como saber, e erra para o lado cauteloso. Descobri isso vendo a pílula se
recusar a encolher no build web: do jeito ingênuo, o site publicado ficaria
sem o recolher para todo mundo, sem ninguém ter pedido. Por isso
`useLeitorDeTela` só pergunta no nativo; no navegador a decisão fica com
`prefers-reduced-motion`, que é a preferência que o navegador sabe responder
de verdade.

**Nada recolhe com "reduzir movimento" ou com leitor de tela ligado**
(`useBarraParada`): nos dois casos a pílula fica **aberta e parada**. O motivo
do segundo caso é concreto — um elemento que muda de tamanho enquanto o leitor
percorre os itens faz o foco escapar da mão de quem navega.

**A pílula encolhe, mas nunca some.** Foi a diferença entre a opção D e a
opção C (barra que desaparece): num app de saúde, com gente mais velha e gente
usando o celular com uma mão só, ficar sem navegação visível e ter de
descobrir um gesto para trazê-la de volta não vale os 82 px ganhos.

#### A barra da nutricionista também mudou

**Sim, ela recebe a mesma pílula** — e a decisão é deliberada. O corte de seis
para quatro era do lado do paciente; a barra dela já tinha quatro destinos
(Pacientes, Atividade, Ferramentas, Perfil), então **nenhum destino dela foi
cortado**: mudou só a forma. Duas navegações diferentes no mesmo binário
seriam duas explicações para o dono, dois caminhos de acessibilidade para
manter e dois lugares para um erro se esconder — e a profissional e o paciente
precisam conseguir falar do mesmo app ao telefone.

#### Arquivos

| peça | arquivo | papel |
| --- | --- | --- |
| geometria + respiro | `app/src/tema/respiro.ts` (+ `.test.ts`) | a altura da barra e o vão das telas saem do MESMO número |
| a pílula | `app/src/ui/barra-de-abas.tsx` | puro: recebe destinos, qual está ativo e um aviso de toque |
| tipo de destino e qual item acende | `app/src/ui/destinos.ts` (+ `.test.ts`) | `tambem: ['diario']`; tela de dentro não acende item nenhum |
| regra de encolher | `app/src/ui/recolher.ts` (+ `.test.ts`) | função pura e *worklet*: encolhe descendo, abre subindo, não pisca |
| fio rolagem → barra | `app/src/ui/recolhimento.tsx` | contexto com valor compartilhado; manipulador de rolagem na thread de UI |
| "a barra fica parada" | `app/src/tema/leitor-de-tela.ts` + `useBarraParada` | movimento reduzido **ou** leitor de tela |
| mola | `app/src/tema/movimento.ts` (`molaDaBarra`) | ≈ 260 ms |
| segmento | `app/src/ui/segmento.tsx` + `app/src/funcionalidades/diario/segmento-da-casa.tsx` | o puro e o que sabe navegar |
| botão de Conversa | `app/src/ui/botao-de-icone.tsx` (variante `moldura` + `aviso`) + `app/src/funcionalidades/conversa/botao-de-conversa.tsx` | o desenho e o que lê `/me/unread` |
| porta de função desligada | `app/src/funcionalidades/conta/chave-obrigatoria.ts` | o que o `href: null` fazia |
| os dois leiautes | `app/app/(paciente)/_layout.tsx`, `app/app/(nutricionista)/_layout.tsx` | declaram destinos; a barra não conhece rota, conhece destino |
| telas tocadas | `plano`, `perfil`, `progresso`, `diario`, `conversa` do paciente | cabeçalho com o botão, segmento no topo da casa, porta de chave |
| galeria | `app/app/dev/gallery.tsx`, seção 10 | pílula aberta e encolhida, segmento e botão com ponto, nos dois temas |

**O que saiu:** `app/src/ui/rotulo-de-aba.tsx` inteiro (`rotuloDeAba`,
`abaOculta`), `FundoDeAbasDeVidro`, `estiloDaBarraDeAbas`, `ALTURA_DA_BARRA`,
`corDeIcone` e a chave `abas.conversa`. Todos ficaram sem um único chamador
quando a barra passou a desenhar destinos em vez de rotas, e código sem
chamador é peso que a próxima pessoa lê achando que vale.

#### Desempenho desta rodada

| o que | como ficou |
| --- | --- |
| cálculo do recolher | **thread de UI**, `useAnimatedScrollHandler` + worklet puro: rolar não custa travessia de ponte por quadro |
| travessias de ponte | **uma por recolhimento** (`useAnimatedReaction` → `setState`), para trocar a regra de leiaute dos itens; nenhuma por quadro |
| propriedades animadas | `width`, `height` e `opacity`. Largura e altura não são as mais baratas, mas são o efeito pedido, e são duas views por barra — não uma lista |
| o que foi verificado aqui | `expo export --platform web` constrói; a pílula foi renderizada em Chrome sem janela a 420 px, nos dois temas, aberta e encolhida (prints no relatório da rodada); `tsc`, `eslint` e 172 testes verdes |
| o que **não** foi medido | fps num Android intermediário com o dedo na tela. Este ambiente não tem aparelho; o orçamento de 60 fps continua sendo a régua, e a medição fica para quem rodar o APK. Se travar, o plano B já está escrito: animar só a largura e deixar a altura fixa em 62 |

### Ainda não entregues (Rodada 8 em diante)

`LineChart`/`BarChart` com a manchete em texto (depende da frase, que é regra
de negócio do agente funcional), Desfazer de verdade (depende de remoção no
servidor), transição de elemento compartilhado de verdade entre telas, e a
fonte própria (ver §Typography). O `Avatar` existe, mas ainda não aparece na
lista de pacientes: a tela é do agente funcional (pedido no BOARD).

---

## Tema e movimento em tempo de execução (Rodada 2)

Os dois temas existiam desde a Rodada 1; faltava **a máquina que troca**. Ela é
`app/src/tema/provedor.tsx`, e tem três peças:

| peça | o que faz |
| --- | --- |
| `app/src/tema/contexto.ts` | dois contextos sem dependência nenhuma, para que `cores.ts` possa LÊ-LOS e `provedor.tsx` ESCREVÊ-LOS sem ciclo de import |
| `ProvedorDeTema` | preferência `sistema` (padrão) / `claro` / `escuro`, controlada ou interna |
| `ProvedorDeMovimento` | o mesmo para `sistema` / `normal` / `reduzido` |

Quatro decisões que valem registro:

1. **Sem provedor, nada muda.** `useCores()` e `useMovimento()` caem no
   aparelho quando o contexto está vazio. É o que permitiu ligar isto sem
   tocar numa linha das 31 telas existentes.
2. **`'sistema'` publica `null`, não o tema resolvido.** Assim cada consumidor
   continua lendo `useColorScheme()` direto e a tela acompanha o aparelho em
   tempo real, sem depender de o provedor se re-renderizar primeiro.
3. **Dá para ter dois temas na MESMA tela.** Provedores aninhados — é
   exatamente o que a galeria precisa para mostrar claro e escuro lado a lado,
   e era impossível enquanto o tema saía de um hook global.
4. **Persistência não mora aqui.** Guardar a escolha é I/O, e `tema/`/`ui/`
   não fazem I/O (BOARD §1). O provedor aceita `preferenciaInicial` e avisa por
   `aoMudar`; quem guarda é o agente funcional, na raiz do app. Pedido no
   BOARD §5.

A preferência do sistema **ganha por padrão** nos dois casos. O override de
movimento existe para dois usos legítimos: demonstrar o efeito na galeria, e
deixar a pessoa desligar animação mesmo com o sistema permitindo. Nunca o
contrário por conta do app.

---

## Icons

**Set:** Ionicons, de `@expo/vector-icons` (já no projeto, usado pelas 31 telas).
**Tamanhos:** `sm 16` (em linha), `md 19` (botão, padrão), `lg 24` (aba),
`xl 44` (ilustração de estado vazio). **Cor:** herda a cor do texto; nenhum
ícone recebe cor literal.

**The One Set Rule.** Um conjunto só. Não misturar outra biblioteca de ícones.
**The Outline Default Rule.** Contorno por padrão; preenchido só para "ativo"
(aba selecionada), onde o preenchimento é o sinal de estado.

Significados fixos: excluir → `trash-outline` · atenção → `alert-circle` ·
informação → `information-circle` · confirmado → `checkmark-circle` ·
câmera → `camera` · água → `water-outline` · peso → `scale-outline`.

### Ícone do app, splash e loja (Rodada 2)

O logo do app é **desenhado** (`LogoMarca`, SVG). O launcher, a loja e o
favicon, porém, exigem bitmap, e um PNG não importa TypeScript. Em vez de
manter cor e nome à mão em dois lugares, os bitmaps são **gerados a partir de
`marca.ts`**:

```
python3 app/assets/marca/gerar_icones.py
```

O script lê `nome`, `corPrincipal`, `corPrincipalEscuro` e `descricao` de
`app/src/tema/marca.ts` e redesenha as mesmas curvas de Bézier do
`logo-marca.tsx`. Trocar a marca do nutricionista continua sendo editar **um**
arquivo, mais um comando.

| arquivo | tamanho | o quê |
| --- | --- | --- |
| `assets/icon.png` | 1024 | fundo em degradê da marca, folha branca com vinco |
| `assets/favicon.png` | 48 | o mesmo, com a folha maior (48 px perdoa pouco) |
| `assets/android-icon-foreground.png` | 1024 | folha branca em 520 px, dentro da zona segura de 66% do ícone adaptativo |
| `assets/android-icon-monochrome.png` | 1024 | silhueta sem vinco, para o tema dinâmico do Android |
| `assets/splash-icon.png` | 512 | folha na cor da marca, fundo transparente |
| `assets/splash-icon-escuro.png` | 512 | a mesma no verde clareado, para o splash do tema escuro |
| `assets/loja/grafico-destaque.png` | 1024×500 | gráfico de destaque da loja |

**Licença e origem.** Tudo original, desenhado para este projeto: nenhum traço
veio de marca, logo, ícone ou ilustração de terceiros. A única fonte externa é
a **Inter** (SIL Open Font License 1.1, livre para uso comercial), usada
**somente** no gráfico da loja, que é imagem — nenhum arquivo de fonte entra no
app. Pillow é ferramenta de autor, roda fora do bundle e por isso não é pedido
de dependência.

No vinco da folha há uma diferença deliberada entre SVG e bitmap: no SVG a
nervura é da cor da folha e escapa pela ponta; no ícone ela fica **dentro** da
folha, na cor do fundo. Em 48 px a versão que escapa vira um risco solto.

**`app.json` precisa acompanhar** — é do agente funcional, e os valores exatos
estão no BOARD §5.

---

## UX Writing (microcópia dos estados)

A escrita é parte do design aqui, porque é onde um app de saúde machuca ou
acolhe. Regras aplicáveis uma a uma:

**The No-Blame Copy Rule.** Nenhum texto do app atribui falha à pessoa. Proibido
no código: "você estourou", "você falhou", "meta não cumprida", "inválido",
"erro do usuário", "você não registrou". Permitido: descrever o fato e oferecer
o passo seguinte.

**The Dead End Rule.** Nenhuma mensagem de erro sem caminho de saída. Erro
sempre é `[o que aconteceu]. [por quê]. [o que fazer]`.

**The No Urgency Rule.** Sem contagem regressiva, "última chance", "só hoje", ou
botão de recusa escondido. Nada neste app pressiona ninguém.

| situação | texto | em vez de |
| --- | --- | --- |
| acima da meta | "Acima do combinado hoje: 2.310 de 1.900 kcal." | "Você estourou a meta!" |
| sem registro no dia | "Não há registro deste dia — o que não quer dizer que você não cumpriu." | "Dia perdido" |
| diário vazio (1º uso) | "Seu diário começa aqui. Toque em Registrar para anotar a primeira refeição." | "Nenhum registro" |
| sem resultado na busca | "Nada encontrado para "abacax". Tente outro nome ou escreva de forma mais simples." | "0 resultados" |
| erro de rede | "Não deu para carregar. A conexão caiu no caminho. Toque em Tentar de novo." | "Erro 500" |
| offline | "Sem conexão. Mostrando o que foi salvo da última vez." | "Falha de rede" |
| salvo | "Refeição registrada." | "Sucesso!" |
| estimativa de foto | "Estimativa a partir da foto. Ajuste as quantidades se precisar." | "Análise concluída" |
| exclusão | "Excluir este registro? Ele sai do seu diário e do histórico que o nutricionista vê." | "Tem certeza?" |

Medidas: título de estado vazio ≤ 6 palavras; corpo em frases de 8–14 palavras;
rótulo de botão com verbo no infinitivo ou imperativo, 2–4 palavras
("Tentar de novo", "Registrar refeição"), nunca "OK" nem "Enviar".

Toda mensagem de estado carrega `accessibilityRole="alert"` ou `aria-live`, para
que o leitor de tela anuncie o que mudou.

---

## Do's and Don'ts

### Do
- **Do** referenciar `useCores()` para qualquer cor, sempre.
- **Do** usar `raio.xl` (28) ou maior em superfície de vidro.
- **Do** dar rótulo **e** cor a todo estado.
- **Do** animar apenas `transform`, `opacity` e atributos de SVG.
- **Do** usar `minHeight` em qualquer coisa tocável, com piso de 48 px.
- **Do** passar a animação por `useMovimento()`.
- **Do** anunciar progresso com `accessibilityValue.text` em frase completa.

### Don't
- **Don't** escrever hex, `rgb()` ou número de espaçamento cru em tela ou
  componente — hoje o app tem **zero** e esse número precisa continuar zero.
- **Don't** usar `alerta` para dado nutricional do paciente.
- **Don't** pôr texto diretamente sobre `Aurora`.
- **Don't** empilhar mais de duas camadas de vidro.
- **Don't** animar `width`, `height`, `padding` ou `margin` (dispara leiaute).
- **Don't** usar laço infinito de animação fora do `Skeleton`.
- **Don't** trocar o conteúdo por esqueleto num "puxar para atualizar".
- **Don't** dar `height` fixa a container de texto.
- **Don't** depender de gesto sem alternativa visível (2.5.7).
- **Don't** usar confete, mascote, medalha, placar ou "parabéns!!!".

---

## Dependências (Rodada 5: as quatro foram instaladas)

O dono aprovou e o orquestrador instalou, nas versões que o próprio SDK 58.1.2
declara compatíveis (lidas em `node_modules/expo/bundledNativeModules.json`,
porque `npx expo install` precisa de `api.expo.dev` e a rede desta sessão o
bloqueia). Licenças em `docs/DECISOES.md`.

| pacote | versão | usado onde | estado |
| --- | --- | --- | --- |
| `expo-haptics` | 58.0.8 | `app/src/ui/tato.ts` | **em uso** |
| `expo-blur` | 58.0.7 | `app/src/ui/superficie-de-vidro.tsx` | **em uso** (iOS e web; no Android a moldura é translúcida, ver §Elevation) |
| `expo-linear-gradient` | 58.0.4 | — | **instalado e não usado.** A `<Aurora/>` em SVG resolve, inclusive na web. Trocar renderia poucos nós de SVG; não vale mexer no que funciona |
| `@expo-google-fonts/inter` | 0.4.3 | — | **instalado e não ligado.** Ver §Typography: 344 kB por peso, medido no disco |

**A documentação lida foi a da versão instalada, não a memória.** `docs.expo.dev`
está fora da rede desta sessão, então as fontes foram os tipos e o código em
`node_modules/expo-blur/build/**`, `node_modules/expo-haptics/build/**` e os
`README.md`/`LICENSE` de cada pacote. Dois achados que mudaram o código: o
Android do `expo-haptics` pede `performAndroidHapticsAsync` em vez de
`impactAsync` (que usa `Vibrator` e exige permissão), e o Android do
`expo-blur` só desfoca com `blurTarget`.

**Procedência e licença.** Nenhum código, asset, logo ou ilustração de terceiros
foi copiado para o projeto nesta rodada. Tudo em `app/src/ui/**` e
`app/src/tema/**` é original. Os plugins de design do ambiente
(`design-skills:*`, `design-dev-bridge:write-design-system-doc`) foram usados
como **método** — estrutura do documento, checklist WCAG 2.2, enquadramento de
microinteração e de microcópia — e não contribuíram com código nem com arte.
`animatedwebs:*` e `superdesign:superdesign` **não** foram usados: são voltados
para web (WebGL, vídeo de fundo) e o alvo é React Native em Android intermediário
com orçamento de 60 fps; vídeo e WebGL não entram neste app. Registrado aqui por
decisão, não por esquecimento.

---

## Orçamento de desempenho

Alvo: **60 fps em Android intermediário** (referência: Snapdragon 6xx, 4 GB,
Android 11+) e build web fluido num notebook de 2019.

| item | orçamento |
| --- | --- |
| quadro perdido em animação de toque | 0 |
| animações simultâneas numa tela | ≤ 3 |
| nós SVG animados por tela | ≤ 60 |
| camadas de vidro visíveis | ≤ 2 |
| primeira pintura (web, 3G rápido) | ≤ 2.5 s |
| peso acrescido ao bundle web por esta rodada | ≤ 15 kB comprimido |
| memória extra por tela com anéis | ≤ 4 MB |

Regras que sustentam o orçamento: §Motion (`The Never Block Input Rule`,
`The Nothing Loops Rule`), §Elevation (`The Two Glass Layers Rule`,
`The Flat List Rule`) e os dois "Don't" sobre propriedades animáveis.

Dois detalhes de implementação que valem registro:
- `AnimatedNumber` anima um `SharedValue` e escreve o texto por
  `useAnimatedProps` sobre `TextInput` — caminho que não atravessa a ponte a
  cada quadro. Na web cai para `requestAnimationFrame` limitado a 30 Hz, porque
  `useAnimatedProps` em texto não é suportado lá.
- `ProgressRing` anima `strokeDashoffset`, um atributo, e não o `d` do caminho:
  recalcular geometria por quadro é o que derruba fps em SVG.
- **O medidor de fps só roda onde há desfoque para medir (Rodada 6).** Ele
  existe para decidir se o desfoque cabe neste aparelho; no Android o desfoque
  **nunca** é pintado (ver §Elevation), e mesmo assim o `useFrameCallback`
  contava quadros por 3,5 s a cada abertura do app — custo na thread de UI
  exatamente no momento mais sensível do app, a partida, para medir uma coisa
  que não existe. A condição virou função pura com teste (`deveMedirFps`), e o
  Android não entra nela. Isto não torna a partida rápida sozinho, mas tira um
  trabalho que era inteiramente inútil de cima dela.

**Como medir** (roteiro, a executar na passada de design da Rodada 3, quando a
galeria existir):

1. `npx expo start --android` em aparelho real → *Show Perf Monitor*. Percorrer
   a galeria e as telas de progresso; anotar UI fps e JS fps. **Reprovado se UI
   fps < 55** em qualquer tela.
2. Android Studio Profiler no mesmo percurso, para separar quadro perdido de
   jank de GC.
3. Web: DevTools → Performance, 10 s percorrendo a galeria. **Reprovado se
   houver long task > 50 ms durante animação.**
4. `npx expo export --platform web` antes e depois; comparar o tamanho de
   `dist/`.
5. Registrar os números aqui, com aparelho e data.

### O que já foi medido

#### Rodada 1 (28/12/2026) — e a correção da Rodada 2

A Rodada 1 registrou **+6,6 kB gz** para `src/ui/**`. O número estava certo e a
medição estava errada de método: ela usou um `import * from '@/ui'` temporário,
removido em seguida, e o DESIGN.md dizia isso por escrito. O fiscal (R3) tirou
a conclusão correta: naquele bundle **nenhuma tela importava `@/ui`**, então o
custo real era **0 kB — porque o design system não entrava**. Treze componentes
num arquivo não são treze componentes num produto. Fica o registro; o número
abaixo substitui o de 6,6 kB.

#### Rodada 2 (28/12/2026) — com a galeria no lugar

Agora `/dev/gallery` existe e `app/(paciente)/lembretes.tsx` usa `Chip`: o
design system é alcançável e **entra no bundle de verdade**.

Método: duas cópias da árvore de trabalho em `/tmp`, uma intacta e outra sem
`app/dev/**` e sem o único import de `@/ui` numa tela de produção; em cada uma,
`npx expo export --platform web --clear`; comparação da soma de todos os `.js`
de `dist/`, concatenados e comprimidos com `gzip -9`. O `--clear` **não é
opcional**: sem ele as duas cópias compartilham o cache do Metro e produzem
bytes idênticos — foi o que aconteceu na primeira tentativa, e o resultado
igual foi o que denunciou o erro.

| item | orçamento | medido | observação |
| --- | --- | --- | --- |
| total do JS web, sem o design system | — | **741.282 B gz** | 741,3 kB |
| total do JS web, com ele | — | **756.604 B gz** | 756,6 kB |
| **diferença total** | ≤ 15 kB gz | **+15,3 kB gz** | **estoura o orçamento por 0,3 kB** |
| └ design system no chunk comum | — | **+11,97 kB gz** | 347.372 → 359.341 B |
| └ rota `/dev/gallery` | — | **+3,93 kB gz** | 13.924 B brutos, só a tela |
| build web continua exportando | obrigatório | **passou** | `exit=0` nas duas cópias |
| `npx tsc --noEmit` / `npx eslint .` em `src/tema` e `src/ui` | obrigatório | **passou, 0 erro e 0 aviso** | |

**Leitura honesta do estouro.** Os 11,97 kB do design system cabem no
orçamento com folga. Quem estoura é a **galeria**, que é ferramenta de
desenvolvimento e hoje viaja no bundle de produção: `__DEV__` impede que ela
**renderize**, não que ela seja **baixada**. A correção é uma linha de
`metro.config.js` excluindo `app/dev/**` do build de produção — arquivo do
agente funcional, pedido no BOARD §5. Feito isso, o número que importa volta a
ser 11,97 kB gz, dentro do teto.

**O que este número ainda NÃO cobre.** A galeria foi escrita antes dos quatro
componentes da Rodada 2, e importa só os treze da Rodada 1. `MealCard`,
`PhotoReview`, `Celebracao` e `DemoDeMovimento` **não estão no bundle medido** —
estão exatamente onde os outros estavam antes: compiláveis e inalcançáveis.
Pedido no BOARD §5 para incluí-los na galeria; o número será refeito depois
disso, e deve subir alguns kB.

**Os números de fps continuam não existindo.** Não houve aparelho Android nesta
rodada tampouco. Escrever "60 fps" sem ter medido seria inventar, e isso não
mudou entre a Rodada 1 e a Rodada 2. O roteiro acima continua válido e
executável agora que há uma tela que exercita todos os componentes de uma vez.

#### Rodada 5 (30/12/2026) — vidro, folha e o cinto de segurança

**O que foi medido de verdade nesta rodada, e com que método.**

*1. Peso no bundle web.* Mesmo método da Rodada 2, agora limpo: duas árvores,
uma em `HEAD` (via `git archive HEAD app`, com `node_modules` ligado por
symlink) e a de trabalho, cada uma com `npx expo export --platform web
--clear`; soma de todos os `.js` de `dist/`, concatenados e comprimidos com
`gzip -9`.

| árvore | JS web (gz) |
| --- | --- |
| `HEAD`, sem esta rodada | **778.165 B** |
| com esta rodada | **785.894 B** |
| **diferença** | **+7.729 B gz (+7,5 kB)** |

Dentro do orçamento de ≤ 15 kB por rodada, e isso inclui `expo-blur`,
`expo-haptics`, quatro componentes novos, o provedor de vidro e a folha.
`expo-linear-gradient` e `@expo-google-fonts/inter` estão instalados e **não
importados**: custam 0 B, o que este número confirma. O build exportou com
`exit=0` nas duas árvores.

*2. Contraste.* Calculado, não estimado: composição alfa seguida da fórmula
WCAG 2.1, sobre os valores exatos dos tokens. Números na tabela §Contraste
medido. Foi a medição que trocou o rótulo inativo da aba de `textoApagado` para
`textoFraco` e a superfície da moldura de 0.82 para 0.94 (nos dois temas, desde
a correção da Rodada 6).

*3. fps: o que existe e o que não existe.* **Continua não havendo aparelho
Android em nenhuma rodada deste projeto, e esta não é exceção.** Em vez de
escrever um número que eu não medi, o cinto foi para dentro do app: o provedor
de vidro conta quadros na thread de UI (`useFrameCallback` do Reanimated) por
~3 s enquanto houver vidro na tela, descartando o primeiro meio segundo de
montagem, e **abaixo de 55 fps o desfoque sai do app inteiro pelo resto da
sessão**. O número medido aparece em `/dev/gallery`, bloco "GlassSurface", ao
lado da preferência em vigor e do motivo de o desfoque estar ou não pintado.

Ou seja: o alvo de 60 fps em Android intermediário deixou de depender da
palavra do designer e passou a depender do aparelho da pessoa, que é quem sabe.
Três coisas reduzem o risco antes mesmo da medida: no Android não há desfoque
de GPU nenhum (§Elevation), só uma superfície desfoca por vez, e nada da
rodada anima leiaute — a folha anima `translateY`, a barra não anima.

O roteiro de medição em aparelho real continua válido e continua pendente; o
que mudou é que agora, se o aparelho reprovar, o app se corrige sozinho em vez
de ficar bonito e travado.

---

## Especificação da galeria `/dev/gallery`

**Criada na Rodada 2 pelo agente funcional**, a partir desta especificação
(`app/app/dev/gallery.tsx`, 652 linhas). O texto abaixo continua valendo como
contrato do que a tela deve conter. Esta é a especificação para ele implementar — a galeria é o
que torna o orçamento mensurável e as duas paletas comparáveis.

**Rota:** `app/app/dev/gallery.tsx` + `app/app/dev/_layout.tsx`.

**Ausente em produção.** Portão único, no `_layout.tsx` de `dev/`:

```tsx
import { Redirect, Stack } from 'expo-router';
export default function LayoutDev() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Stack screenOptions={{ title: 'Galeria' }} />;
}
```

`__DEV__` é `false` no build de produção, inclusive em `expo export --platform
web`: a rota existe no bundle mas nunca renderiza. Para tirá-la também do
bundle é preciso excluir `app/dev/**` no `metro.config.js` — decisão do
funcional, não bloqueia a galeria.

**Sem autenticação e sem rede.** A galeria não chama a API, não usa
`useSessao()` e não exige login: o objetivo é abrir e ver. Todos os dados são
literais no próprio arquivo.

**Conteúdo, nesta ordem:**

1. **Cabeçalho fixo:** nome do tema ativo, seletor "Claro / Escuro / Sistema" e
   seletor "Movimento: normal / reduzido".
2. **Cor:** as duas paletas em grade; cada amostra com nome do token, valor hex
   e contraste contra `fundo` e contra `cartao`.
3. **Tipografia:** os nove tokens, um sob o outro, com nome e tamanho.
4. **Espaço e raio:** barras e quadrados com os valores rotulados.
5. **Elevação:** os três níveis lado a lado, nos dois temas.
6. **Componentes**, um bloco cada, com **todas** as variantes e **todos** os
   estados — incluindo desabilitado, carregando, erro, texto longo que quebra em
   duas linhas, e número de 5 dígitos: `Button` · `Chip` · `Badge` · `Card` ·
   `GlassCard` sobre `Aurora` · `ProgressRing` em 0%, 42%, 100% e 130% ·
   `MacroBars` · `AnimatedNumber` · `Skeleton` · `EmptyState` · `Toast` ·
   `LogoMarca`.
7. **Os cinco estados de tela**, cada um numa moldura de 320×480.
8. **Botão "Repetir animações"** no rodapé, que remonta a árvore por `key`.
9. **Seção 9 (Rodada 6):** `Avatar` nas quatro tintas, a tabela de tetos de
   ampliação com a escala de fonte do aparelho em tempo real, `PlanMealRow`
   lado a lado × empilhado, e as duas molduras — translúcida e opaca — uma ao
   lado da outra, para que "Sem vidro" seja uma coisa que se vê e não uma frase
   que se promete. O diagnóstico do vidro (preferência, motivo, fps medido)
   continua no cabeçalho.

**Os dois overrides que faltavam estão entregues (Rodada 2):** `ProvedorDeTema`
e `ProvedorDeMovimento`, em `app/src/tema/provedor.tsx`, exportados por
`@/tema` e também por `@/ui`. A galeria pode agora:

- trocar entre Claro / Escuro / Sistema no cabeçalho
  (`usePreferenciaDeTema()`), e
- renderizar os dois temas **lado a lado**, aninhando
  `<ProvedorDeTema preferencia="claro">` e `"escuro"` na mesma tela, e
- mostrar movimento normal e reduzido lado a lado — pronto, em
  `<DemoDeMovimento/>`, que é só posicionar.

**Falta incluir na galeria** (pedido no BOARD §5): `MealCard`, `PhotoReview`,
`Celebracao` e `DemoDeMovimento`. Enquanto não entrarem, esses quatro são
código inalcançável — a mesma dívida R3 que os treze primeiros acabaram de
sair.

**Critério de pronto:** abre em `npx expo start --web` e em Android, rola do
começo ao fim sem erro no console, e o Perf Monitor marca UI fps ≥ 55 durante a
rolagem.

---

## Governança

Modelo **híbrido**, adequado a um time de agentes com donos de caminho:

- **designer-ux** é dono das fundações: `app/src/tema/**`, `app/src/ui/**`,
  `app/src/componentes/**`, `app/assets/**`, este arquivo.
- **engenheiro-funcional** é dono das telas (`app/app/**`) e as **compõe** a
  partir dos componentes. Não cria estilo novo: se falta um componente, abre
  pedido no BOARD §5.
- **fiscal-qualidade** audita este arquivo contra a implementação (a frontmatter
  é feita para isso) e registra o resultado em `RELATORIO_FISCAL.md`.

**Ciclo de vida de um componente:** proposto → especificado aqui → implementado
em `ui/` → usado em 2+ telas → documentado na tabela de componentes. Critérios
de aceitação: propósito claro, AA atendido com número medido, estados definidos,
comportamento com movimento reduzido definido, e nenhuma dependência nova sem
aprovação no BOARD §6.

**Convenção de nome.** Token em português (decisão do BOARD §1, que mantém o
português no código deste projeto). Arquivo em português. **Nome de componente
exportado em inglês** (`Button`, `Card`), porque o PRD §5 e o prompt §6 os citam
assim nominalmente. É uma inconsistência consciente: ela existe para que o
agente funcional encontre o componente pelo nome que o PRD usa.

Nome por estrutura, nunca por conteúdo: `Card`, não `CartaoDeRefeicao`;
`ProgressRing`, não `AnelDeCalorias`.

---

## Known Deviations (regras não cumpridas pela implementação atual)

> Esta seção **não é normativa**. É o que a auditoria de 28/12/2026 encontrou no
> código já publicado, fora do que estes tokens conseguem corrigir sozinhos. É a
> fila inicial do fiscal. A maior parte está em `app/app/**`, que **não é do
> designer** — por isso virou pedido no BOARD §5 em vez de correção aqui.

- **Alvo de toque abaixo de 44 px em três controles** (regra: `minHeight` ≥ 48,
  piso 44 / WCAG 2.5.8 / PRD §4 — real: 40 px / 3 ocorrências / classificação:
  corrigir, dono: funcional)
  - `app/app/(paciente)/registrar.tsx:200` — seletor de refeição do plano,
    `minHeight: 40`, `accessibilityRole="radio"`.
  - `app/app/(paciente)/analisar-foto.tsx:339` — mesmo seletor, `minHeight: 40`.
  - `app/app/paciente/[id]/diario.tsx:284` — botões de emoji do comentário,
    `40×40`.
  - (`app/app/(nutricionista)/feed.tsx:70` tem um círculo de 36 px, mas é
    **decorativo** dentro de um `Pressable` grande — não é alvo, não conta.)
- **`gap: 2` sem token** (regra: todo espaçamento vem de `espaco` — real: literal
  `2` / **49 ocorrências** em 14 telas / classificação: sistematizado nesta
  rodada). O token `espaco.hair = 2` passa a existir; trocar os 49 literais é
  tarefa do funcional, de baixa prioridade, e não muda um pixel.
- **`fontSize` e `lineHeight` crus** (regra: tipografia vem de `fonte` — real:
  `fontSize: 16` ×2, `fontSize: 40` ×1, `lineHeight: 19/22` ×3 / classificação:
  corrigir, baixa prioridade). O `fontSize: 40` é um número herói escrito à mão
  antes de existir o token `numeroGrande`.
- **Ausência de anel de foco de teclado** (regra: 2.4.7, anel de 2 px com 3:1 —
  real: nada / classificação: corrigir). O token `foco` passa a existir e os
  componentes de `ui/` o usam; `base.tsx` e as telas ainda não. Importa
  sobretudo na web, que é o build publicado.
- **`accessibilityLabel` em 8 de 35 arquivos** (regra: todo controle sem texto
  visível tem rótulo — real: 8 arquivos / classificação: auditar item a item,
  dono: funcional). Não é necessariamente falha: a maioria dos controles tem
  texto visível, que já serve de nome acessível. Precisa de varredura, não de
  conserto cego.

### Acrescentado na Rodada 2

- **Quatro componentes novos ainda não alcançáveis** (regra: componente
  entregue é componente que alguma rota alcança — real: `MealCard`,
  `PhotoReview`, `Celebracao` e `DemoDeMovimento` não são importados por
  nenhuma tela / classificação: corrigir, dono: funcional, pedido no BOARD §5).
  É a R3 do fiscal, reaberta em escala menor, e registrada aqui de propósito:
  a lição da Rodada 1 foi que isto precisa estar escrito, não subentendido.
- **`/dev/gallery` viaja no bundle de produção** (regra: ferramenta de
  desenvolvimento não pesa no app publicado — real: +3,93 kB gz no `dist/` /
  classificação: corrigir, dono: funcional). `__DEV__` impede a renderização,
  não o download. Uma linha em `metro.config.js` resolve.
- **`app.json` fora de sincronia com `marca.ts`** (regra: white-label num
  arquivo só — real: falta a configuração de `splash`, e `backgroundColor` é
  `#FFFFFF` em vez do `fundo` do tema / classificação: corrigir, dono:
  funcional, valores exatos no BOARD §5).
- **Sem executor de teste em `app/`** (regra: comportamento acessível se prova,
  não se promete — real: a prova de movimento reduzido é visual, na galeria /
  classificação: aceito por ora, pedido de baixa prioridade no BOARD §6).

### Acrescentado na Rodada 5

- **Nenhum número de fps medido em aparelho** (regra: 60 fps em Android
  intermediário — real: nenhum aparelho Android em cinco rodadas /
  classificação: mitigado, não cumprido). O app agora mede sozinho e desliga o
  desfoque abaixo de 55 fps; o roteiro em aparelho real continua pendente, e
  depende do dono ter um aparelho.
- **Sem desfoque de GPU no Android** (regra: "vidro fosco de verdade no
  nativo" — real: no Android a moldura é translúcida, não desfocada /
  classificação: aceito e declarado). Ligar exigiria `BlurTargetView`
  envolvendo o conteúdo de cada tela e traria o custo que a própria biblioteca
  avisa. A troca foi consciente: legibilidade e quadro acima do efeito.
- **`@expo-google-fonts/inter` instalado e não usado** (regra: dependência
  instalada é dependência em uso — real: 344 kB por peso contra o orçamento de
  primeira pintura / classificação: adiado, com o caminho escrito em
  §Typography).
- **A grade do mês continua nas telas da nutricionista** (regra: faixa de 14
  dias como peça padrão — real: `app/app/paciente/[id]/progresso.tsx` e
  `relatorio.tsx` seguem com `CalendarioDeAderencia` / classificação: aceito).
  Trinta quadrados na tela do PACIENTE são um mural de culpa; na tela da
  profissional são histórico clínico, que é outra coisa. Se o fiscal discordar,
  a troca é de uma linha.
- **O `Toast` ainda não é chamado por tela nenhuma** (regra: componente
  entregue é componente em uso — real: só a galeria o monta / classificação:
  corrigir, dono: funcional). A correção do temporizador está feita no
  componente; ela só chega ao paciente quando as telas passarem a usá-lo.

**O que a auditoria encontrou em boa forma, e vale preservar:** **zero** cor
literal (hex, `rgb`, `hsl`) fora de `tema.ts` em 35 arquivos, e **zero**
`borderRadius` cru. Disciplina rara, e é o que permitiu que esta rodada mudasse
raio e paleta sem tocar numa única tela.

### Acrescentado na Rodada 6

- **O que é desenho continua sem teste automatizado** (regra: mudança que toca
  todas as telas tem rede — real: 5 arquivos de teste novos, todos de lógica
  pura / classificação: parcial, e é o teto do método). O fiscal apontou com
  razão que a Rodada 5 inteira não tinha um teste. Nesta rodada ganharam teste
  as decisões que **são** lógica: a do vidro (`decisao-do-vidro.test.ts`, 20
  casos), o respiro de `Screen` (`respiro.test.ts`, 6), os tetos de fonte
  (`tipografia.test.ts`, 11) e as iniciais do `Avatar` (`iniciais.test.ts`, 9).
  O que **não** ganhou, e não vai ganhar por este caminho: que a barra fique
  bonita, que a folha deslize, que o contraste seja confortável. Montar a árvore
  do Expo num runner de nó custa caro e cobre pouco (o motivo está em
  `app/vitest.config.ts`), e um teste de renderização que afirma "a cor é
  `#FFFFFF`" só repete o token. A estratégia é: **a decisão tem teste, o pixel
  tem a galeria e o roteiro manual.** Um teste de árvore (`@testing-library/
  react-native`) continua pedido de baixa prioridade no BOARD §6.
- **Nenhum número de fps medido em aparelho, ainda** (vem da Rodada 5). Mudou
  uma coisa: o medidor deixou de cobrar 3,5 s de contagem de quadros na partida
  do Android, onde não havia desfoque para medir. O roteiro em aparelho real
  continua dependendo de o dono ter um aparelho.
- **O `Avatar` está entregue e não está em tela nenhuma** (regra: componente
  entregue é componente em uso — real: só a galeria o monta / classificação:
  corrigir, dono: funcional). A lista de pacientes é dele; pedido no BOARD.

---

## Rodada 8 — o app no computador

O dono abriu o site publicado num monitor de 1440 × 900 e disse o que estava na
cara: *"preciso que mude o layout para quem acessar o site via PC, pois está o
mesmo layout do app"*. Em seguida pediu, por cima: *"adiciona um botão no topo,
bem sutil, para trocar o layout de Desktop, para Smartphone"*, e depois a
moldura de aparelho, a engrenagem e a volta do chat à barra de baixo.

### A promessa que vem antes de tudo: abaixo de 1024 px nada muda

A tela pequena é a tela de quem paga a conta. **Nenhum número desta seção vale
abaixo de 1024 px de largura**, e isso não é uma intenção escrita num
documento: é `tema/computador.ts`, função pura, e o primeiro teste de
`computador.test.ts` percorre 320, 360, 390, 412, 430, 768, 834 e 1023 px e
exige trilho nenhum, palco de 720 e botão nenhum — inclusive quando a visão de
telefone está gravada no aparelho. Se alguém mexer num limiar e a tela pequena
mudar de forma, o teste quebra antes da tela.

### `largura` — o teto de 1120 px, e o texto parando em 68 caracteres

| medida | valor | constante |
| --- | --- | --- |
| corte do computador | 1024 px | `LIMIAR_DO_COMPUTADOR` |
| corte do rótulo no trilho | 1200 px | `LIMIAR_DO_ROTULO` |
| palco de conteúdo | **1120 px** | `PALCO` |
| ~~exceção: gráfico e calendário~~ | ~~1320 px~~ | apagada na Rodada 9 — ver abaixo |
| texto corrido | **620 px** (≈ 68 caracteres no corpo de 16) | `MEDIDA_DO_TEXTO` |
| largura do modo telefone | 412 px (referência Android) | `LARGURA_DE_TELEFONE` |
| faixa do topo | 48 px | `FAIXA_DO_TOPO` |

**Por que 1120 e não 1280 ou "tudo".** (1) Em 1440 — a largura que o dono usou
— 1440 − 240 de trilho − 2 × 32 de respiro dá 1136; 1120 é esse número
arredondado para baixo, então em 1440 o leiaute preenche a tela e só acima
disso começa a centralizar (há teste: a folga é menor que 32 px). (2) 1120
divide bem nas duas colunas que as telas usam: 360 + 24 + 736 na nutricionista,
676 + 24 + 420 no paciente — nenhuma abaixo de 360, que é a largura de um
celular. (3) Acima de ~1200 px de palco o olho perde a linha ao voltar da
direita para a esquerda.

**Largura de palco não é largura de linha.** Qualquer bloco de texto corrido —
a orientação da nutricionista, as explicações, a descrição de uma refeição —
para em 620 px, independente do palco, com `<TextoCorrido/>`.

**Onde isso entrou:** em `Tela` (`src/componentes/base.tsx`) e em `Screen`
(`src/ui/tela.tsx`). As 28 telas do app usam `Tela`, e **nenhuma precisou ser
editada** para ganhar palco, trilho e faixa do topo — o mesmo método da Rodada
7, em que o respiro da pílula chegou às telas sem tocar em nenhuma.

### `nav` — a pílula vira trilho lateral

| largura da janela | navegação |
| --- | --- |
| < 1024 px | pílula flutuante no rodapé, exatamente como hoje |
| 1024–1199 px | trilho de **76 px**, só ícone |
| ≥ 1200 px | trilho de **240 px**, ícone + rótulo |

A pílula é um gesto de polegar; no computador o polegar não existe, e o mouse
teria de descer até o rodapé da janela para trocar de tela. O trilho fica
parado à esquerda: nada recolhe, nada aparece ao passar o mouse.

A largura do meio é a que não tinha resposta óbvia. Entre 1024 e 1199 px
(notebook pequeno, janela em metade da tela) um trilho de 240 come um quinto da
largura; 76 px com só ícone resolve, ao custo de o rótulo virar `accessibilityLabel`
em vez de texto visível.

**O trilho tem sombra, e isso é decisão, não enfeite.** A superfície dele é
`cartao` (branco) sobre `fundo` (#F4F7F5): 1,08:1, invisível. A borda de meio
pixel dá 1,15:1 e não resolve. Subir a borda para `bordaForte` (3,26:1)
resolveria e foi descartado — uma régua escura de ponta a ponta é o tipo de
linha dura que este design não usa. O que separa o trilho do conteúdo é a
elevação: ele é uma superfície ACIMA da página, como a pílula era.

**O que se perde:** duas formas de navegação no mesmo código, com dois
conjuntos de estado para testar. `Navegacao` (`src/ui/navegacao.tsx`) existe
para que a escolha esteja num arquivo só, e não espalhada nos dois leiautes de
abas.

### `entrada` — a tela dividida

Em 1440 px o formulário ocupava os 1440 inteiros: o campo de e-mail com um
metro de comprimento, o olho perdendo a linha. Agora, a partir de 1024 px:
faixa calma à esquerda com a aurora, a marca e uma frase sóbria do que o app é;
formulário à direita, **400 px**, centrado. No celular `MolduraDeEntrada` não
desenha nada — a tela é exatamente o que era.

A faixa da esquerda é inteira `accessibilityElementsHidden`: quem chega com
leitor de tela quer o formulário, e o nome do app já está no título da página.

### `pac` — o dia e o acompanhamento lado a lado

`<DuasColunas/>` está pronto e demonstrado na galeria: no computador a coluna
da AÇÃO à esquerda (o plano de hoje, refeição por refeição) e a do
ACOMPANHAMENTO à direita (o anel, a semana, o peso); no celular, a pilha de
sempre, **na mesma ordem de árvore** — leitor de tela e navegação por Tab veem
a mesma sequência nas duas formas, que é o erro clássico deste leiaute. Empilha
também com fonte ampliada, não só em tela estreita.

**A tela "Hoje" ainda não o usa.** `app/app/(paciente)/index.tsx` está sob
cerca do engenheiro nesta rodada; o arranjo é de uma linha e espera a cerca
sair. Nenhum pedido ao lado funcional: `/me/today` já devolve o plano do dia,
os totais, o peso e o resumo da semana numa resposta só.

### `papeis` — as duas camadas que entraram, e a que ficou de fora

O dono usa a conta de nutricionista e a de paciente no mesmo navegador. No
celular é um app, uma conta, a tela inteira diferente; no navegador são duas
abas parecidas, o mesmo endereço, a mesma cor — e um clique errado é anotar na
pessoa errada.

1. **Identidade fixa no rodapé do trilho.** Avatar, nome e a palavra do papel,
   sempre no mesmo canto, lidos como um grupo só pelo leitor de tela ("Ana
   Freitas, Nutricionista").
2. **O título da aba do navegador** (`useTituloDaPagina`): "Pacientes · Ana
   (nutri) — NutriApp" e "Hoje · Marcos — NutriApp". Custo quase zero e é o que
   mais evita erro no dia a dia.
3. **Troca de conta com um clique: não.** Duas sessões vivas no mesmo
   navegador é a maior fonte possível de dado trocado — cache de um papel
   aparecendo no outro, ação indo para o token errado, "sair" derrubando só
   metade. Enquanto não houver troca de conta de verdade, o caminho seguro é
   duas janelas (ou uma anônima).

**Nenhuma cor diferente por papel.** Tingir a nutricionista de outra cor parece
esperto, quebra o tema escuro e invalida os contrastes medidos. A diferença é a
palavra escrita.

### O botão de trocar o leiaute

**A forma escolhida:** uma pílula de 44 px de altura na faixa do topo, alinhada
à direita, com ícone de 18 px e uma palavra. Em repouso: sem preenchimento, sem
sombra, texto em `textoFraco` (5,86:1 sobre o fundo claro, 8,40:1 no escuro) e
contorno de meio pixel que só dá forma. Ao passar o mouse ou receber o foco do
teclado: superfície `cartao`, contorno `bordaForte` (3,26:1) e texto cheio
(17,8:1). **Sutileza é peso visual, não tamanho de alvo** — o alvo continua com
os 44 px de sempre.

**O rótulo diz para onde leva, não onde se está:** "Ver em celular" quando o
leiaute é o do computador, "Ver em computador" quando não é. É a regra que
evita o clássico "o botão diz celular e eu já estou no celular".

**Por que uma faixa que reserva 48 px, em vez de um botão flutuante.** O canto
superior direito de toda tela já tem a engrenagem; flutuando, um cobriria o
outro. A faixa reserva 48 px no topo da janela (`forma.faixaDoTopo`, com teste)
e o cabeçalho da tela começa abaixo dela. **No modo telefone a faixa fica fora
do aparelho desenhado e não reserva nada** — a pré-visualização precisa ser a
tela de celular inteira.

**Ele é lembrado entre visitas.** A escolha é guardada junto da aparência
(`src/funcionalidades/aparencia/`), na MESMA leitura de disco que a raiz já
espera antes de desenhar — por isso ninguém vê o leiaute piscar de um para o
outro na abertura. Ela é apagada no logout, como o resto daquela chave; é
preferência de largura, não dado de saúde, e a entrada é justamente a tela em
que o leiaute de computador mais vale. Se incomodar, o conserto é tirar a chave
de `limparTudoDoAparelho()`.

**Só na web e só ≥ 1024 px.** Num celular "ver em celular" não quer dizer nada.
O trilho, esse, não depende da web: um tablet Android deitado em 1280 px ganha
o mesmo trilho, porque ali a razão é a largura, não o navegador.

#### As duas perguntas que mexiam em expectativa

**1. O que ocupa o resto da tela: moldura de aparelho.** O dono escolheu, e ela
veio com três regras para não virar brinquedo. (a) **Nada de falso**: sem botão
de volume desenhado, sem entalhe de câmera, sem reflexo, sem barra de status
inventada com horário e bateria — o que parece aparelho sem ser aparelho
convida a tocar no que não funciona. (b) **Não rouba contraste**: o bisel é um
cinza-esverdeado de **1,40:1** sobre o fundo no claro e **1,29:1** no escuro,
abaixo de qualquer coisa que o olho leia como conteúdo; quem ganha o olho é o
app lá dentro. (c) **O conteúdo dentro é a tela de celular inteira** — por isso
a moldura envolve o app todo (abas, pílula, telas), montada na raiz, e não o
conteúdo de uma tela: envolver só a tela deixaria a pílula flutuando no rodapé
da janela, longe do aparelho. O resto da janela recebe a mesma lavagem de
aurora do app, sem esticar nada.

**2. É pré-visualização do que o paciente vê? Não — e o botão PODE ser mal
entendido como ela.** O modo telefone muda a largura, e nada mais: mesma
sessão, mesma conta, mesmos dados, mesmas chaves. A nutricionista vendo a
própria conta num leiaute estreito não está vendo a conta de um paciente — não
está nem vendo o app do papel paciente. O risco de mal-entendido é real e foi
tratado só com palavras, que é o que cabe aqui: o rótulo nunca diz "ver como
paciente", e a dica de acessibilidade (e o `title` do navegador) diz
literalmente *"Muda só a largura do leiaute. Você continua na sua conta."* Ver a
conta de outra pessoa é uma funcionalidade inteira, com autorização no
servidor, e não existe — nem deve nascer por acidente, de um botão de leiaute.

### A engrenagem, e o chat de volta à barra

O dono pediu as duas coisas no mesmo recado: engrenagem no canto superior
direito, no lugar do ícone do chat, e o chat "na barra de tarefas junto as
outras opções".

**A tensão.** A Conversa tinha saído da barra na Rodada 7 justamente para
cortar de seis destinos para quatro, porque a queixa dele foi *"está muito
poluída"*. Com ela de volta seriam cinco. E "Configurações" ao lado de "Perfil"
é redundância de verdade: em muitos apps são a mesma tela.

**A saída, e ela não foi recusar nem engolir.** Com configurações e
acessibilidade atrás da engrenagem, o que sobra no Perfil é *a sua conta*:
nome, e-mail, senha, privacidade, sair, excluir. Isso se abre três ou quatro
vezes por ano — não merece um quarto da barra de navegação. Então:

| onde | o quê |
| --- | --- |
| barra do paciente (4) | Hoje · Plano · Progresso · **Conversa** |
| barra da nutricionista (3) | Pacientes · Atividade · Ferramentas |
| engrenagem (os dois papéis) | **Sua conta** (abre o Perfil) · Aparência (tema, movimento, transparência) · Acessibilidade · versão |

O ajuste de aparência **saiu** das duas telas de Perfil quando chegou em
Configurações: a mesma coisa em dois lugares é a definição de interface que
confunde, e uma das duas sempre fica para trás quando muda.

A Conversa só é destino quando o profissional deixou as mensagens ligadas, e
enquanto as chaves não chegam ela não aparece — um destino que some depois de
aparecer é pior do que um que chega um instante atrasado. Com isso a pílula
pode ter 3 ou 4 destinos conforme o caso, e por isso a largura encolhida dela
deixou de ser a constante 194 e virou `larguraEncolhidaDaPilula(n)`: foi um
susto de verdade nesta rodada, porque 194 px divididos por cinco dariam alvos de
38,8 px, abaixo do piso de 44, e nada acusaria.

**Objeção registrada, construída mesmo assim.** Eu continuo achando que o
*tamanho do texto* não deve virar controle dentro do app (ele está no aparelho,
em Acessibilidade; um segundo controle multiplica o primeiro e leva a letra a
tamanhos que nenhuma tela comporta). Em Configurações ele aparece como
INFORMAÇÃO — "o texto agora está em 1,25× o normal" — e não como botão. Se o
dono quiser o controle, é uma tela a mais e uma conversa sobre o teto.

### Desempenho

Orçamento desta rodada: **zero animação nova em leiaute**. Nada aqui anima
largura, altura, posição ou o que a tela faz com elas:

- o trilho e a faixa do topo são estáticos; o único movimento é a mola de
  pressão de 2–3% que `Card`, `Button` e `IconButton` já usavam, e que some com
  "reduzir movimento";
- trocar de visão é uma re-renderização só, disparada por um `useState` no
  provedor — não há transição entre os dois leiautes, de propósito: animar o
  app inteiro mudando de forma seria bonito uma vez e caro todas as outras;
- `formaDaJanela()` é função pura memoizada por largura: redimensionar a janela
  não aloca nada por quadro;
- no celular **nada disto existe na árvore**. `MolduraDeAparelho` devolve os
  filhos crus, `FaixaDoTopo` devolve `null`, `MolduraDeEntrada` devolve os
  filhos crus, e `Navegacao` monta a mesma pílula de antes.

Como foi medido: contraste calculado pela fórmula da WCAG sobre os hex dos
tokens (não estimado a olho), e as formas da janela cobertas por 15 casos de
teste. Quadro por segundo em aparelho continua sem número medido — é a mesma
lacuna das rodadas anteriores, e ela não aumentou aqui porque esta rodada não
acrescentou animação nenhuma.

### O que ficou de fora, de propósito

- **`nutri` — a lista e a ficha do paciente juntas no painel.** É a peça mais
  cara da proposta (qual paciente está aberto vira estado, tem de funcionar com
  o botão "voltar" do navegador e com link copiado) e a única que precisa do
  lado funcional. Não começada.
- **A engrenagem na tela "Hoje" do paciente**, que ainda mostra o botão de
  Conversa no cabeçalho: `app/app/(paciente)/index.tsx` está sob cerca.
- **Troca de conta no mesmo navegador** (camada 3 de `papeis`).

---

## Rodada 9 — a pílula consertada, as gavetas e a acessibilidade de verdade

Três assuntos, nesta ordem de urgência: um defeito que estava **no ar**, as
quatro gavetas que o dono pediu na engrenagem, e as quatro chaves de
acessibilidade que ele listou — incluindo uma que este documento tinha
recusado.

### 1. O defeito da barra: não era largura, era uma catraca

O dono fotografou a barra da nutricionista no Android dele: o ícone de
"Atividade" aparecendo **por baixo** da cápsula verde de "Ferramentas", ícone e
rótulo vazando da bolha. *"Os nomes ficaram saindo da bolha."*

A primeira hipótese — barra estreita demais — está **errada**, e o fiscal
mediu o componente de verdade, dentro de um iframe da largura exata, lendo o
DOM do build publicado:

| em 390 px | valor |
| --- | --- |
| pílula | 350 px |
| item ativo | 125 px |
| cada um dos outros dois | 104,5 px |
| sobra | zero negativo — **cabia com folga** |

A causa real estava em `ItemDaPilula` (`app/src/ui/barra-de-abas.tsx`):
`larguraDoRotulo` era medido **uma vez** pelo `onLayout` do `<Text>` e usado
como `width` fixa do invólucro — `interpolate(r, [0, 1], [larguraDoRotulo, 0])`.
A partir daí o `onLayout` só podia reportar o número já pregado, e a guarda
`if (medida !== larguraDoRotulo)` nunca mais disparava. **O que foi medido
errado na primeira vez ficava errado para sempre:**

- **medido pequeno** (o caso comum) → rótulo cortado: o fiscal leu
  **"Pacient…"** no build publicado, em 320 *e* em 390 px. Era o que estava no
  ar para todo mundo;
- **medido grande** → a foto: primeira medição numa largura maior (rotação,
  tela dividida, o modo telefone do computador) ou **no quadro em que a fonte
  de ícones ainda não carregou** — aí o ícone mede 0 e o rótulo mede solto. O
  invólucro ficava pregado maior do que a caixa comporta e, com `flexShrink: 0`
  em todo o caminho, nada encolhia: a sobra virava transbordo para os dois
  lados.

Duas defesas que existiam **não defendiam nada**: `larguraMaximaDoAtivo` limita
a *caixa*, não o conteúdo; e `numberOfLines={1}` não corta coisa alguma quando
o invólucro tem largura fixa maior que o espaço.

#### O conserto, em quatro partes

1. **A medida deixou de ser `width` de leiaute e virou `maxWidth`.** Teto maior
   que o conteúdo não estica nada; teto menor produz reticências. Nos dois
   casos quem decide o leiaute volta a ser o conteúdo.
2. **`flexShrink: 1` e `minWidth: 0` no caminho inteiro** — item, `Pressable`,
   cápsula e invólucro do rótulo. É o que faz o aperto CHEGAR ao texto, que é o
   único elemento capaz de responder a ele.
3. **O espaço do rótulo passou a ser calculado, e não descoberto**, por
   `planoDaPilula()` em `app/src/tema/pilula.ts` — função pura, sem React.
4. **Abaixo de um piso de rótulo, só ícones**, nos dois papéis. E re-medição
   quando o mundo muda (rótulo, escala de fonte, tamanho do ícone, espaço
   disponível): sem isso a catraca continuaria, só que mais discreta.

#### A conta, escrita

```
largura de janela necessária = rótulo + 44 × (destinos − 1) + 111
111 = 2×20 (margem lateral) + 2×6 (respiro da pílula)
    + 2×14 (respiro da cápsula) + 7 (vão) + 24 (ícone)
```

Com os piores rótulos de cada papel, medidos no DOM do build publicado
(`PIOR_ROTULO`: "Ferramentas" = 85 px, "Progresso" = 69 px):

| papel | escala 1,0 | escala 1,3 |
| --- | --- | --- |
| nutricionista (3 destinos) | 284 px | **310 px** |
| paciente (4 destinos) | 312 px | **333 px** |

E é aqui que aparece **o segundo defeito, que não era bug nenhum**: num Android
em "tamanho de exibição: maior" a largura útil é 320 dp, e o paciente precisa de
333. Sem o modo só-ícones a barra dele simplesmente não cabia naquele aparelho,
com ou sem catraca.

O que o app faz em cada largura (ícone de 24 px):

| papel | 320 px | 360 px | 390 px | 412 px |
| --- | --- | --- | --- | --- |
| nutricionista, escala 1,0 | rótulo inteiro | inteiro | inteiro | inteiro |
| nutricionista, escala 1,3 | inteiro | inteiro | inteiro | inteiro |
| paciente, escala 1,0 | inteiro | inteiro | inteiro | inteiro |
| paciente, escala 1,3 | **reticências** (77 px de espaço) | inteiro | inteiro | inteiro |

Com o ícone em 32 px (acessibilidade no máximo) e a escala em 1,3, o paciente
em 320 px passa de reticências para **só ícones** — 69 px de espaço contra um
piso de 72,8. É o pior caso real, e ele degrada por etapas em vez de
transbordar.

#### Os testes que faltavam

Nenhum dos 25 arquivos de teste do app renderiza componente, e a conta "o que o
leiaute precisa × o que a pílula tem" não existia em lugar nenhum — foi por aí
que o defeito chegou ao ar e lá ficou. `app/src/tema/pilula.test.ts` são 73
casos: as quatro larguras × dois papéis × duas escalas, cada combinação
afirmando que (a) a largura pregada nunca passa do espaço disponível —
inclusive com uma medição absurda de 600 px entrando de propósito, que é a
catraca simulada; (b) o conteúdo somado nunca é maior do que a caixa; (c)
faltando espaço, a saída é reticências dentro da bolha; (d) cada vizinho mantém
os 44 px de alvo. Mais o piso de rótulo e o pior caso real (ícone grande + letra
grande juntos).

### 2. As quatro gavetas da engrenagem

*"Na engrenagem quero gavetas: Sua conta, Aparência, Acessibilidade, sobre
nós."* Era uma lista corrida de cartões; viraram quatro `<Gaveta/>`
(`app/src/ui/gaveta.tsx`), com título, uma linha de resumo visível com a gaveta
fechada, e seta que diz o estado por **forma** (deitada/em pé), não por cor.

Decisões que valem registro:

- **Gaveta só serve aqui.** Esconder conteúdo atrás de um toque é quase sempre
  ruim. Em Configurações o balanço se inverte: as seções são independentes
  (quem veio trocar o tema não quer rolar por cinco controles de
  acessibilidade) e cada uma é uma pergunta inteira, não um item. Fechadas, as
  quatro cabem na primeira tela sem rolagem — inclusive com a letra em "muito
  maior".
- **Abrem independentes, não em acordeão.** Comparar Aparência com
  Acessibilidade é a coisa mais provável de se querer fazer, e fechar a
  anterior viraria vaivém.
- **Sem animação de altura.** A seta gira com mola e o conteúdo aparece. Animar
  altura exigiria medir conteúdo que cresce com a fonte do sistema — exatamente
  o tipo de medição que produziu o defeito da barra nesta mesma rodada.
- **Uma tela para os dois papéis**
  (`app/src/funcionalidades/ajustes/tela-de-ajustes.tsx`): as duas rotas de
  Configurações são cascas de três linhas, e a única diferença é para onde "Sua
  conta" leva.
- **"Sobre nós" não existia.** Entrou com o que se procura numa tela dessas: o
  que é o app (nome vindo da marca, white-label), a ressalva de que ele não
  diagnostica nem substitui a consulta, a versão instalada, a citação da TACO
  (exigência da licença: "é permitida a reprodução desde que citada a fonte"),
  as licenças do software livre que usamos (MIT e SIL OFL) e o caminho real de
  suporte — a nutricionista. **Nenhuma marca de terceiro na tela, nenhum e-mail
  inventado.**

### 3. Acessibilidade: quatro chaves que mudam o app, não quatro frases

#### Tamanho das letras — a recusa, e como ela foi resolvida

Este documento tinha **recusado** a chave de texto maior, na Rodada 6, com o
argumento certo: multiplicar a escala do app pela do aparelho soma duas
ampliações, e quem já está em 200% chegaria a 260%, perdendo conteúdo
justamente por ter pedido para ler melhor. O dono pediu assim mesmo. A saída
não foi ignorar a soma, foi **mudar a operação**:

> O controle do app é um **piso** da escala combinada, nunca um fator.
> `combinada = min(2,0 ; max(escalaDoAparelho ; escalaEscolhida))`

| aparelho | escolha no app | combinada | o app acrescenta |
| --- | --- | --- | --- |
| 1,0 | Maior (1,15) | 1,15 | +15% |
| 1,0 | Muito maior (1,3) | 1,3 | +30% |
| 1,3 | Muito maior (1,3) | 1,3 | nada — já estava lá |
| 2,0 | Muito maior (1,3) | 2,0 | nada |
| 2,4 | qualquer | 2,0 (teto por papel de texto) | nada |

Ninguém passa do teto combinado e ninguém **encolhe** por mexer aqui. Os dois
valores oferecidos (1,15 e 1,3) não são arbitrários: 1,3 é o mesmo ponto em que
o leiaute já empilha (`ESCALA_QUE_EMPILHA`) e o teto do texto de moldura
(`tetoDeMoldura.aba`) — é a maior ampliação que o leiaute inteiro já sabe
absorver, com teste. Oferecer 1,6 no app seria oferecer um tamanho que só a
configuração do sistema sustenta.

O fator chega às 31 telas por `Txt` (o mesmo caminho dos tetos por papel) e a
tela de Acessibilidade mostra **os dois números** — "em vigor" e "no aparelho"
—, porque "mexi e não mudou nada" é a pergunta que esta chave inevitavelmente
cria.

#### Tamanho dos ícones — e por que ele entra na conta da barra

24 → 28 → 32 px. O teto não é estético: **32 é o maior ícone com que a barra
ainda cabe no aparelho mais estreito com a letra grande junto**, e é isso que o
teste "o pior caso real" verifica, nos dois papéis e nas quatro larguras. O
alvo de toque não muda com o ícone (já era 44/48/56); aumentar o desenho não
aproxima um botão do outro.

#### Alto contraste — paleta inteira, não enfeite

`temasDeAltoContraste` em `app/src/tema/cores.ts`. O que ele muda, medido pela
fórmula da WCAG sobre os hex (não estimado a olho):

Todos os valores abaixo são sobre o `fundo` do próprio tema:

| papel | claro normal | claro em alto contraste | escuro em alto contraste |
| --- | --- | --- | --- |
| `texto` | 16,5:1 | **21:1** (#000000) | **21:1** (#FFFFFF) |
| `textoFraco` | 5,9:1 | **14,8:1** | **17,9:1** |
| `textoApagado` | 4,6:1 | **11,7:1** | 13,8:1 (12,1:1 sobre `cartao`) |
| `principal` | 4,9:1 | **8,1:1** | **13,8:1** |
| `borda` | 1,2:1 | **6,0:1** | 13,8:1 |
| `alerta` | 5,1:1 | **8,7:1** | 10,4:1 |
| `aviso` | 5,7:1 | **8,6:1** | 13,6:1 |
| `acento` | 5,2:1 | **8,3:1** | 11,5:1 |

Mais três coisas: **nada translúcido** (vidro vira opaco e as três faixas da
aurora viram a cor do fundo, então o gradiente desaparece em vez de variar o
contraste do que está por cima — era a única parte do app em que o contraste
dependia do pixel de baixo); **borda desenhada em tudo** (cartão, campo e
pílula ganham limite, e não só sombra); e **nenhuma mudança de matiz** — o
verde continua verde, porque alto contraste não é trocar a marca.

O que ele **não** muda: tamanho, posição, espaçamento e movimento. É só cor, de
propósito, para quem liga e desliga não precisar reaprender a tela.

#### Destacar o foco

Contorno de 3 px na cor `foco`, com 2 px de afastamento, em botões, chips, abas
e gavetas (`app/src/ui/foco.ts`). Três detalhes que fazem diferença:

- é `outline`, e não borda: **ligar o modo não desloca um pixel**. De quebra,
  isso conserta um defeito antigo — `botao.tsx` e `trilho.tsx` usavam
  `borderWidth: 2` sobre `borderWidth: 0`, então focar um botão empurrava o
  conteúdo dele;
- com o modo **desligado**, o anel continua fino e só na web, como sempre foi;
  com o modo **ligado**, ele vale também no celular, onde o Acesso por Switch e
  um teclado Bluetooth movem foco de verdade;
- é uma chave, e não sempre ligado, porque um anel permanente em volta de cada
  chip deixa a interface nervosa para quem não precisa dele. Quem precisa, liga
  uma vez — e aí ele é grosso de propósito.

O **assistente por voz** da lista do dono não é desta entrega: é do agente
funcional, e a decisão dele (ler só o que a pessoa tocar) entra na mesma
gaveta.

### 4. As duas sobras do fiscal, decididas

**`PALCO_LARGO` foi apagado.** Era exportado, testado e **usado por nenhuma
tela** — uma promessa que o app nunca cumpriu. Entre aplicar e apagar, apaguei:
(a) o gráfico não mora sozinho no palco, mora num cartão dentro de uma das duas
colunas, e alargar o palco para 1320 alargaria a coluna da ação junto, quebrando
a leitura "causa à esquerda, efeito à direita"; (b) "mais dias visíveis" não é
a mesma coisa que "mais pixels" — quem precisa de mais dias precisa de outra
janela de tempo, que é um controle, não 200 px. Se um dia existir um gráfico de
tela cheia, ele volta como prop de `Screen`, com a tela que o usa no mesmo
commit.

**`DuasColunas` em 1024, e não em 1200: fica como está, e aqui está o porquê.**
A proposta falava em "uma coluna abaixo de 1200", mas 1200 é o limiar do
**rótulo no trilho**, não o da segunda coluna. O que importa é nenhuma das duas
colunas cair abaixo de 360 px (a largura de um celular), e a conta fecha desde
1024:

| janela | trilho | respiro | conteúdo | lateral | principal |
| --- | --- | --- | --- | --- | --- |
| 1024 px | 76 (só ícone) | 16 + 32 | 900 | 420 | **456** |
| 1200 px | 240 (com rótulo) | 16 + 32 | 912 | 420 | **468** |
| 1440 px | 240 | 16 + 32 | 1120 (palco) | 420 | **676** |

Entre 1024 e 1199 o trilho é estreito justamente porque ali a largura é
disputada, e é isso que mantém a coluna principal em 456 px — mais folgada do
que a de um celular. Empilhar nessa faixa desperdiçaria 400 px de tela por um
limiar que fala de outra coisa. (A segunda condição de empilhamento continua
sendo a fonte ampliada, que agora conta a escala **combinada**: quem escolheu
letra grande dentro do app recebe o leiaute empilhado junto, e não texto grande
com leiaute de texto pequeno.)

### Orçamento de desempenho desta rodada

- **Nenhuma animação nova em tela cheia.** A gaveta anima rotação e opacidade,
  duas propriedades que não disparam leiaute, e fica parada com "reduzir
  movimento".
- **A barra ficou mais barata, não mais cara:** saiu uma animação de `width`
  (que recalcula leiaute a cada quadro) e entrou uma de `maxWidth` sobre
  conteúdo que já tem tamanho próprio, mais opacidade. O cálculo que decide o
  desenho virou função pura, chamada uma vez por render, e não um `onLayout`
  disparando `setState` em cadeia.
- **O alto contraste custa zero por quadro:** é outra tabela de cores, escolhida
  na renderização; não há filtro, camada nem recomposição.
- **Como foi medido:** contraste pela fórmula da WCAG sobre os hex dos tokens; a
  geometria da barra por 86 casos de teste puro em 320/360/390/412. Quadro por
  segundo em aparelho continua sem número medido — é a mesma lacuna das rodadas
  anteriores, e ela não aumentou aqui.

### O que ficou de fora, de propósito

- **Preferência de acessibilidade some no logout.** Ela é guardada na mesma
  chave da aparência, que `limparTudoDoAparelho()` apaga. Para tema e
  transparência isso é inofensivo; para quem depende de alto contraste,
  incomoda. O conserto é uma linha em `estado/`, que é do agente funcional —
  registrado, não feito aqui.
- **Nenhum teste renderiza componente, ainda.** O conserto da barra é testado
  pela conta pura e visto na galeria (seção 12, as duas barras em 320/360/390 na
  mesma tela); um teste de árvore continua pedido no BOARD.


---

## Rodada 10 — a catraca que voltou pela porta da acessibilidade

A Rodada 9 consertou a catraca do rótulo de aba, provou o conserto com 73 casos
de teste e **publicou um defeito pior do que o que consertou**. Este capítulo
existe para que a causa não se perca na linha de código, porque a linha é o
menor dos dois problemas.

### 1. O que foi ao ar (P1, nos dois papéis)

Reproduzido pelo fiscal no build publicado:

```
nutricionista, 320 px, aba Ferramentas (rótulo 85 px, maxWidth 85 px)
→ engrenagem → Acessibilidade → "Muito maior" (só a letra)
→ tocar Ferramentas na própria barra, SEM recarregar:
      fs=18px  maxWidth=85px  texto=85  CORTADO (110/85)
→ depois de recarregar: maxWidth=110px, texto 109,8, inteiro
```

Paciente em 390 px: `CORTADO (89/69)`. **Havia espaço de sobra nos dois casos.**

A causa, em três passos: a medição de 85 px foi tirada com a letra a 14 px; a
chave de acessibilidade levou a letra a 18 px; o `useEffect` que invalidava a
medição tinha uma lista de dependências **escrita à mão** em que a escala não
entrava — e ela também não entrava por tabela, porque `espacoParaORotulo` não
depende da escala. O teto velho continuou valendo como `maxWidth`, o texto
cortou **dentro** do teto, e o `onLayout` reportou de volta o mesmo 85: a guarda
`medida !== largura` nunca mais disparou. Recarregar o app era a única forma de
a medição valer de novo.

Pior do que o defeito original por um motivo de produto: o caminho é
exatamente o de quem precisa de letra maior. O controle de acessibilidade
quebrava o que ele existe para arrumar.

### 2. O conserto: sem lista escrita à mão e sem efeito

A medição passou a carregar a **chave do mundo em que foi tirada**
(`app/src/tema/medicao-do-rotulo.ts`, puro):

```
chave = rótulo ∥ tamanhoDaFonte ∥ tamanhoDoIcone ∥ espacoParaORotulo ∥ soIcones
```

`tamanhoDaFonte` é o `fontSize` em pixels de fato aplicado — não a escala crua
—, porque é ele que o `<Text>` recebe. Chave diferente, medição descartada, e
**no mesmo quadro**: `medicaoVigente()` é derivação durante o desenho, não
efeito. Enquanto ninguém mediu no mundo novo, o teto é a caixa inteira, que é
justamente o que faltava no caso do fiscal.

### 3. A lição: como se testa fiação neste projeto

O defeito **nunca morou na aritmética** — os 73 casos de `pilula.test.ts`
estavam certos e continuam certos, e os 6 mutantes que o fiscal plantou neles
morreram todos. Morava no `useState` do componente, e nenhum componente deste
app tem teste.

As duas saídas postas na mesa, e a escolha:

| saída | custo | decisão |
| --- | --- | --- |
| `@testing-library/react-native` | **não é declarada pelo SDK 58** — `expo/bundledNativeModules.json` lista só `jest-expo ~58.0.16`, e nenhuma entrada de `@testing-library/*` nem de `react-test-renderer` (conferido no arquivo, não chutado). Os testes do app rodam em **vitest**, ambiente `node`, `include: ['src/**/*.test.ts']`: entrariam a biblioteca, o `react-test-renderer`, transformação de `.tsx` e uma ponte jest→vitest | **não agora** |
| extrair a decisão para função pura | um arquivo de 9 funções sem React, 17 casos, zero dependência | **feita** |

A regra que fica escrita, e que é mais estreita que a anterior ("a decisão tem
teste, o pixel tem a galeria"): **estado guardado dentro de componente é
decisão, não pixel — sai do componente e vai para função pura com teste.** O
componente guarda o valor e desenha; quem decide se o valor ainda vale é código
testável.

O caso que teria pego este defeito antes de publicar está escrito como teste e
não depende de ninguém lembrar de nada: ele percorre **os campos do próprio
tipo** de insumos e exige que cada um mude a chave. Acrescentar um insumo e
esquecê-lo na chave passa a quebrar o teste.

O pedido de `@testing-library/react-native` continua de pé, em **baixa**
prioridade, para o dia em que o que quebrar for gesto, foco ou ordem de
montagem — coisas que só existem na árvore.

### 4. Contraste: `textoApagado` reprovava sobre a superfície verde

Medido: `#64736B` sobre `principalFraco` (`#E8F3EC`) dá **4,39:1**, e o AA pede
4,5 para texto de 13 px. Não era caso de borda — pegava o **horário da próxima
refeição** e o selo **"do seu nutricionista"**, duas das coisas mais lidas do
app.

| texto | sobre | era | virou |
| --- | --- | --- | --- |
| `textoApagado` 13 px | `principalFraco` `#E8F3EC` | 4,39:1 ❌ | **4,91:1** ✅ |
| `textoApagado` 13 px | `bruma` `#F4F7F5` | 4,63:1 | 5,17:1 |
| `textoApagado` 13 px | `brumaVerde` `#EAF4EE` | 4,44:1 | 4,96:1 |
| `textoApagado` 13 px | branco | 4,99:1 | 5,58:1 |
| `textoApagado` 13 px | `cartaoVidro` 0,72 | 4,67:1 | 5,22:1 |

`textoApagado` (claro) passou de `#64736B` para **`#5E6B64`**. Só a cor mudou.
A hierarquia de três níveis sobrevive — `textoFraco` dá 5,56:1 sobre a mesma
superfície verde, acima do apagado —, que era a única condição para consertar
isto com cor em vez de com tamanho. O modo escuro já passava (`gizApagado`
sobre `verde950`: 5,08:1) e não foi tocado.

### 5. `aria-selected`: na web, nenhuma aba era a atual

`react-native-web` **não encaminha `accessibilityState` para o DOM** — o
`forwardedProps` dele lista `aria-selected` e o antigo `accessibilitySelected`,
e nenhum `accessibilityState`. Resultado publicado: quatro `[role="tab"]` sem
`aria-selected` nenhum, isto é, um leitor de tela na web em que aba nenhuma é a
atual. No nativo funcionava.

`aria-selected` passou a ser escrito explicitamente nos três lugares com
`role="tab"`: a pílula (`ui/barra-de-abas.tsx`), o trilho do computador
(`ui/trilho.tsx`) e o segmentado (`ui/segmento.tsx`). Os dois convivem: o React
Native aceita `aria-selected` desde a 0.71 e os dois dizem a mesma coisa.

> **Fica aberto, menor:** `accessibilityState.selected` também não chega ao DOM
> em `ui/chip.tsx`, `ui/cartao.tsx` e na lista de pacientes. Lá o papel é
> `button`, e `aria-selected` é ARIA **inválido** em `button` — o certo é
> `aria-pressed`, que é mudança de semântica e não cabia no portão desta
> rodada.

### 6. Duas telas que mentiam

- **"Sobre nós"** afirmava que o app usa a tipografia **Inter**, com MIT e SIL
  OFL. Falso nos três pontos: nenhuma fonte de texto é carregada, nenhuma entra
  no pacote (a única é a dos ícones) e a licença citada não se aplicava a nada
  dentro do app. A Inter aparece **só** no gráfico da loja, que é imagem, e isso
  já está registrado em *Icons* acima. O texto passou a dizer o que o pacote tem
  e o que ele não tem. Citar licença de software que não existe, justamente na
  tela que existe para não inventar, é o pior lugar possível para esse erro.
- **Rota inexistente** mostrava a tela padrão do expo-router — *"Unmatched
  Route / Page could not be found"*, em inglês, sem o desenho do app, há muitas
  rodadas. Agora há `app/+not-found.tsx`: mesmo `EmptyState` dos outros estados
  de ausência (figura "busca"), texto em português que não acusa a pessoa (link
  velho é quase sempre do app, não dela) e saída por `replace`, para o endereço
  morto sair do histórico.

### 7. Cinco chaves de i18n mortas, e mentindo

`aparencia.texto`, `textoEscalaAtual`, `ajudaTexto`, `textoAmostraTitulo` e
`textoAmostraCorpo` não eram usadas por ninguém, e o texto delas afirmava que
"o app não tem chave própria de ampliação" — o oposto do que a Rodada 9
publicou. Saíram, e o parágrafo de `tema/tipografia.ts` que dizia o mesmo foi
corrigido junto. Texto de interface que ninguém lê e que mente é pior do que
texto nenhum: a próxima pessoa a abrir o arquivo acredita nele.

### 8. Pedido de dependência

Nenhuma nova. Uma **remoção** pedida ao orquestrador, porque `package.json` não
é meu: `@expo-google-fonts/inter` está declarada e não é importada por ninguém
(a decisão de não ligá-la está em *Typography*, com os 344 kB por peso medidos).
Com o "Sobre nós" corrigido, ela deixou de ter qualquer leitura possível a
favor — é peso morto no manifesto e foi exatamente o que induziu a frase falsa.

---

## Rodada 11 — o plano de verdade, o retrato, e a régua do elogio

Duas frentes: fechar as três portas que o fiscal achou na pílula de navegação,
e desenhar o que o dono pediu depois de mandar o PDF de um plano real.

### 1. P1 — a catraca do rótulo, pela terceira porta: a escala do APARELHO

A Rodada 10 pôs o tamanho da letra na chave da medição e chamou o campo de "o
`fontSize` em pixels de fato aplicado ao texto". **Não era.** O campo guardava
`round(14 × fatorDoTextoDoApp)` — só o que o app acrescenta. O `<Text>`
multiplica isso **de novo** pelo `fontScale` do sistema, limitado por
`maxFontSizeMultiplier={1.3}`. Com a chave do app em "Do aparelho", que é o
padrão, o fator do app é 1 e o campo ficava preso em 14 para qualquer ampliação
feita nos Ajustes do sistema. A sonda do fiscal:

```
sistema=1,00 -> fonte=14  DESENHADO=14,00  chave igual a 1,0? SIM
sistema=1,30 -> fonte=14  DESENHADO=18,20  chave igual a 1,0? SIM
sistema=2,00 -> fonte=14  DESENHADO=18,20  chave igual a 1,0? SIM
```

Mesma string de chave para 14 px e para 18,2 px desenhados — a catraca inteira
de novo, por outro caminho.

**O conserto é a definição, não um remendo.** `tamanhoDesenhadoDoRotulo()`
(puro, em `tema/medicao-do-rotulo.ts`) devolve `pedido × min(fontScale; teto)`,
e é isso que entra na chave. O comentário do módulo passou a dizer a verdade, e
há um teste que prende cada linha da sonda, incluindo a que **não** pode mudar:
acima do teto de 1,3 o texto não cresce mais, então a chave também não pode
mudar — invalidar ali jogaria fora uma medição ainda válida.

**Onde isto vive, com honestidade.** Na web o `fontScale` é sempre 1; no
Android mudar a fonte do sistema costuma recriar a Activity e a árvore remonta
sozinha. O caso vivo é o **iOS**, onde a mudança chega ao app rodando — e é o
caso que não temos aparelho para conferir. A conta é a mesma nos três, e agora
é a mesma conta.

A lição da Rodada 10 continua valendo e ganhou um corolário: **estado guardado
dentro de componente é decisão, não pixel — e um comentário que afirma o que o
código faz é código**. Este custou uma republicação porque ninguém releu a
afirmação depois que a acessibilidade mudou o mundo embaixo dela.

### 2. P2 — o piso do rótulo: 56 → 60

O fiscal tinha razão sobre o defeito e eu estava errado sobre o número: cruzei
o rótulo da barra da nutricionista ("Ferramentas", 85 px, 3 destinos, 121 px de
espaço) com a contagem do paciente (4 destinos, 77 px). Em 320 px limpos
"Ferramentas" mede 85 e **não** sai cortado na letra normal. Divergência
encerrada: o erro foi meu.

**Mas o defeito existe, e é no piso.** Paciente, 320 px, "Muito maior":
`Progresso fs=18px maxW=77px CORTADO=true`. A conta de `soIcones` exigia
`77 < 56 × 1,3 = 72,8` — falso por 4,2 px — e o resultado era a pior das três
saídas possíveis: um rótulo que existe, custa 77 px dos vizinhos e não se deixa
ler. Com o piso em **60**, `77 < 78` e a barra assume o modo só-ícones.

Por que 60 e não 64: o piso a 1,0 vira 60 px, e nenhum papel em 360 px ou mais
chega perto disso (o paciente tem 97 px em 360). Subir mais começaria a apagar
rótulo onde ele ainda informa. Há teste nos dois sentidos — o caso do fiscal
vira só-ícones, e **em 360 px nenhum papel perde o rótulo na letra normal**.

### 3. P3 — a medição que encolhia, e o teste que não via campo novo

**(a) A medição do texto já truncado.** 77 px ao vivo contra 73 px recarregado,
na mesma tela. O `onLayout` de um `<Text numberOfLines={1}
ellipsizeMode="tail">` não reporta a largura natural do texto: reporta a linha
desenhada, que já veio com reticências. Esse número menor virava teto, e o teto
só sabia descer.

A regra nova: **uma medição só diz a largura do texto quando o texto coube.**
Se a linha desenhada chegou a menos de uma letra da borda da caixa, ela está
encostada nela e não informa nada — o teto volta a ser a caixa inteira. A
tolerância é o tamanho desenhado da fonte, que é o limite superior da largura
de um glifo. Custo do erro nesta direção: uma cápsula no máximo uma letra mais
larga do que o necessário. Custo do erro na direção contrária: texto cortado
com espaço sobrando, para sempre.

**(b) O teste que percorria a constante, não o tipo.** `Object.keys(BASE)`
varre os campos do objeto; um insumo **opcional** novo em `InsumosDaMedicao`
passava por 17 testes e pelo `tsc` sem entrar na chave. `satisfies
Record<keyof InsumosDaMedicao, unknown>` resolve: `keyof` inclui o opcional,
`Record` o torna obrigatório, e a constante **para de compilar** até que ele
entre — entrando ali, entra na varredura.

### 4. O plano alimentar de verdade: quatro variantes e o "ou"

O PDF que o dono mandou mudou o que o app precisa saber. Ele não é uma lista de
refeições: é um plano com **quatro variantes do dia** ("Dia a dia opção 1",
"Dia a dia opção 2", "2 refs (jejum)", "Dia de ref livre") e, dentro de cada
refeição, **cada linha é um conjunto de alternativas ligadas por "ou"**:

> 2 escumadeiras médias cheias de arroz tipo 1 cozido (170 g) **ou** 4 colheres
> de arroz cheias, picada de batata-inglesa assada (240 g) **ou** 4 unidades
> pequenas de batata cozida (280 g) **ou** 4 fatias médias de batata doce
> cozida (280 g) **ou** 6 fatias pequenas de batata doce assada (240 g) **ou**
> 1 pegador de macarrão cozido (110 g)

Seis alternativas, numa linha, numa refeição de quatro linhas. O almoço inteiro
escrito assim passa de 600 caracteres.

#### O seletor de variantes: fileira rolável, não segmentado

O `Segmento` do app é uma `row` de larguras iguais para duas ou três faces
curtas. Quatro nomes por extenso em 320 px dão 70 px por face: as quatro
sairiam como "Dia…". Abreviar por conta própria ("Opção 1", "Jejum") seria o
app reescrevendo a prescrição. Então: **fileira horizontal de pílulas com o
nome inteiro**, respiro à direita para o recorte da próxima ser visível, e uma
**linha de resumo** da variante escolhida logo abaixo — sem ela, trocar de
pílula e ver a lista encolher de quatro refeições para duas parece defeito.

#### O "ou": uma linha, uma escolha, e a folha

A linha mostra **uma** alternativa — a que vale agora — e, em legenda,
"ou mais 5 opções" com o ícone de troca. Tocar abre uma folha com as
alternativas como lista de alvos grandes (`radio`, 56 px, marca por forma *e*
cor), uma por linha. Escolher fecha. A escolha de ontem é a sugestão de hoje:
quem come arroz todo dia nunca abre a folha.

Três regras que sustentam isso, e estão no código e não só aqui:

1. **O "ou" é visível sem abrir nada.** Uma linha que parece uma ordem quando é
   uma escolha tira do paciente a liberdade que a nutricionista escreveu.
2. **Escolher não altera o plano.** A escolha vive no aparelho do paciente e
   não vira prescrição. Há uma frase dizendo isso no rodapé da folha.
3. **Não escolher não custa nada.** Sem escolha, vale a primeira alternativa —
   que no PDF real é sempre a mais comum. Não existe contador de pendência,
   não existe "faltam 3 escolhas", não existe cor de alerta.

Descartados, com motivo: *acordeão* (empurra o resto da refeição para fora da
tela e a pessoa volta rolando atrás de onde estava), *carrossel horizontal de
alternativas* (esconde quantas são e é hostil a teclado e acionamento), *picker
nativo* (trunca "4 fatias médias de batata doce cozida (280 g)" em qualquer
aparelho), *só um ícone de troca* (não diz quantas opções há, e é o número que
convida a abrir).

### 5. "Conclusão": um botão, e a chave de esconder números

Pedido explícito do dono — separado do plano, atrás de um botão. A razão de
produto e a de desenho coincidem: o plano é consultado **em pé, no mercado,
dez vezes por semana**; a conclusão é lida **uma vez, sentado**. Um texto de
leitura única no topo de uma tela de consulta diária é um pedágio, e a pessoa
aprende a rolar por cima dele — e do que vier junto.

A folha tem três partes: **meta de água**, **a justificativa da nutricionista**
(texto corrido, assinado — picotar em marcadores transformaria a voz dela em
bula) e **os macros** (2022 kcal, 252,6 g de carboidratos, 145 g de proteínas,
46,3 g de lipídios, 46,8 g de fibra no exemplo).

**Com `mostrarNumeros` desligado:** os macros somem inteiros — nem cinza, nem
borrados, nem "toque para ver". Água e justificativa **ficam**: são orientação,
não medida. O botão também fica, com o mesmo nome — um botão que some conforme
a configuração dá uma tela diferente para cada paciente, e aí a nutricionista
não sabe mais o que o paciente vê. Fecha a folha uma frase que impede o número
de virar nota: *"Estes valores descrevem o plano montado para você. Não são uma
nota a tirar no fim do dia."*

### 6. Importar plano por arquivo: a revisão é a experiência

O resultado da importação é **rascunho**. Não entra em vigor sozinho, não
aparece para o paciente, não substitui nada. Um leitor automático que troque
"100 g" por "1000 g" numa linha de carne e publique prescreveu sozinho.

Por isso a tela não é "importamos, confirme" — é "leia o que entendemos, ao
lado do que estava escrito":

- **O trecho original fica junto do entendido, sempre**, e não só no que deu
  errado: conferir é comparar, e esconder a fonte atrás de um "ver original"
  faz a pessoa aceitar por cansaço. No celular, "ao lado" é logo abaixo, com
  barra de citação à esquerda e fundo próprio.
- **O que o leitor não entendeu aparece por inteiro, com o texto cru.** Um
  campo vazio com "não reconhecido" obriga a voltar ao PDF.
- **Nada é vermelho.** Dúvida é âmbar, não-entendido é neutro com contorno, e
  os dois dizem em palavra o que são. Oito blocos vermelhos fazem a pessoa
  querer sair da tela.
- **A tarja de rascunho não fecha.** Enquanto for rascunho, ela fica: dá para
  sair e voltar duas horas depois sabendo, sem procurar, que aquilo não vale.

#### O erro de pasta, e a única exceção ao "nada de vermelho"

O layout do PDF é sempre o mesmo, mas o arquivo pode vir de outro consultório —
outro logotipo, outro nutricionista, outro paciente no cabeçalho. O erro mais
provável do mundo real **não é de leitura, é de pasta**: dois PDFs de nomes
parecidos nos downloads. Nenhum cadastro muda por causa de um arquivo (trancado
no servidor), mas plano trocado é comida errada, com a autoridade de uma
prescrição.

`ConferenciaDeDestinatario` põe os dois nomes **juntos, no topo, antes de
qualquer refeição** — "o arquivo diz ser de" e "importando para a ficha de" —
mais a idade e quem emitiu, que o cabeçalho do PDF traz. Lado a lado é o único
arranjo em que a diferença salta.

`compararNomes()` (puro, com teste) devolve três estados. `igual` depois de
normalizar acento, caixa, pontuação e as partículas do português ("de", "da",
"dos"); `parecido` quando compartilham só o primeiro ou só o último nome — dois
irmãos, "Maria Silva" × "Maria Silva Costa" —; `diferente` quando não
compartilham nada. O teste que importa é o do **falso negativo**: avisar à toa
custa um toque, deixar passar custa um plano trocado.

Quando é `diferente`, o aviso é **forte**: tom `alerta`, título em negrito,
ícone de alerta, e o botão de trocar a ficha de destino. É a única vez em que o
app usa `alerta` fora de erro de sistema, e a exceção se justifica: quem lê é a
profissional, não o paciente, e o risco é clínico. A regra "nada de vermelho de
alarme" existe para o paciente não ser julgado pelo que comeu — não para
suavizar um aviso de segurança para quem prescreve.

E **não bloqueia**, em nenhum dos três estados. Apelido, nome social, nome de
casada, abreviação, plano trazido de outro consultório: todos legítimos, e o
app não os conhece. Avisar alto e sair da frente.

### 7. Retrato no perfil — e a recusa do `Avatar`, que continua de pé

O `Avatar` recusa foto por escrito ("não é uma omissão, é a decisão"). O dono
pediu foto. A recusa continua certa **onde foi escrita** e errada no perfil —
por isso a foto não entrou no `Avatar`: entrou em `Retrato`, com a fronteira
explícita.

**A fronteira:** o retrato é do dono do perfil, na tela dele. **A lista de
pacientes da nutricionista continua de iniciais.** Vinte rostos numa lista é um
mural de pacientes que aparece em qualquer tela aberta perto de outra pessoa; e
a foto não ajuda a achar ninguém mais rápido que as iniciais.

**Sem foto não falta nada:** o padrão são as iniciais, que já são um desenho
acabado — não um ícone cinza de pessoa, não um vazio pedindo para ser
preenchido. O convite é discreto e nunca um estado de erro.

**O corte é circular e central** (`cover`). Um editor de corte próprio é uma
tela inteira a mais para um ganho que o círculo entrega em quase toda foto de
rosto, e o `expo-image-picker` já traz o recorte do sistema. Um aro de
`bordaForte` (3,51:1) por cima: foto clara sobre fundo claro perde a borda e o
círculo deixa de existir — 1.4.11 pede 3:1 no contorno.

Data de nascimento e nutricionista responsável são campos de leitura vindos do
servidor; o perfil ganha as duas linhas e a frase de que a foto só é vista pelo
paciente e pelo seu nutricionista.

### 8. Feliz aniversário — sem confete e sem número

Três decisões:

1. **Nenhum número.** Nem idade, nem "3º aniversário no app", nem tempo de
   acompanhamento. Num app em que a nutricionista pode ter escondido peso e
   caloria porque números pesam para aquele paciente, o aniversário é o último
   lugar onde cabe um. "Feliz aniversário, Daniel" é a mensagem inteira.
2. **Nenhum confete.** É a animação mais cara e mais barulhenta que existe —
   dezenas de elementos animados, exatamente o que derruba o Android
   intermediário —, e contraria a diretriz de celebração discreta. O que há é
   um gradiente de aurora **quente** (duas paradas, um shader) que aparece com
   um esmaecimento de 400 ms e fica parado. Com movimento reduzido, aparece
   pronto.
3. **Fecha, e não volta no dia.** Um desejo que não se pode dispensar vira
   obstáculo na tela que a pessoa abriu para outra coisa.

A cor é o acento quente e não o verde: o verde é a cor do plano, do progresso e
da aderência, e usá-lo aqui faria o aniversário parecer mais uma métrica
cumprida. A areia da aurora não significa nada em lugar nenhum do app — que é
exatamente o que se quer dela.

### 9. A régua do elogio: quando comemorar, e **quando calar**

O dono pediu comemoração de rotina cumprida e de metas pequenas. É legítimo, e
é o padrão escuro mais fácil de cometer sem perceber neste app inteiro.
Incentivo e cobrança são o mesmo mecanismo visto de dois ângulos: a tela que
diz "você registrou o almoço!" diz, no dia seguinte, "você não registrou o
almoço" — e ninguém precisou escrever a segunda frase para a pessoa ouvi-la.

Por isso a régua é **código puro e testado** (`src/ui/comemoracao.ts`), e não
uma recomendação neste documento: uma frase num documento não impede ninguém de
acrescentar um confete na sexta-feira; uma função que devolve
`'em_triagem_de_risco'` impede.

**A régua, em uma frase:** comemora-se *o que a pessoa fez*, uma vez, no dia em
que ela fez, sem número, sem comparação e sem continuação. Tudo o mais é
silêncio — e o silêncio é o padrão, não a falha.

**Quando NÃO comemorar**, em ordem de gravidade (a ordem das guardas é a ordem
desta lista, para que o motivo mais grave seja o diagnosticado):

| motivo | o que acontece |
| --- | --- |
| `em_triagem_de_risco` | A triagem de risco alimentar acendeu. **Nada sobre comida é comemorado** — nem marco, nem dia fechado. Para quem a triagem apontou, "parabéns por cumprir o plano" é reforço de controle alimentar, que é o que a triagem existe para detectar. |
| `desligado_pela_pessoa` | A chave de incentivo está desligada. Fim da conversa. |
| `ja_comemorado` | Marco já comemorado. Marco não se repete. |
| `fora_do_dia` | O que a pessoa fez ontem não se comemora hoje. Retrospectiva é cobrança disfarçada, e quase sempre chega junto com "faz tempo que você não aparece". |
| `ja_comemorou_hoje` | Uma por dia. Duas já é insistência. |
| `fora_da_janela_de_silencio` | Entre 21h e 8h o app não acende o celular de ninguém. Vale só para notificação: quem abriu o app de madrugada quis abrir. |
| `teto_de_notificacoes` | Teto de **2 notificações por dia** do app inteiro, somando lembrete e comemoração. Quem cede é o parabéns: lembrete de refeição é serviço combinado, parabéns não. |

Além disso, e por herança da spec 04: **nada de corrente**. Sem sequência, sem
"não deixe acabar", sem recorde, sem comparação com outro paciente nem com o
próprio passado. Corrente é a forma mais pura de transformar hábito em dívida.

**O aniversário é a exceção, e é exceção porque não é conquista.** Não passa
pelo teto de comemoração, não compete com marco e não é desligado pela chave de
incentivo — é um "feliz aniversário", não um prêmio por comportamento. Respeita
só a noite e o teto de notificações. Tem caso de teste com *tudo* contra
(triagem acesa, incentivo desligado, já comemorou hoje) e ainda assim comemora.

**A trava de texto.** `PALAVRAS_PROIBIDAS_NA_COMEMORACAO` roda contra o
catálogo de i18n no `check`: nenhum texto de marco, de aniversário ou de
comemoração pode conter "falhou", "perdeu", "estourou", "pendente", "você não",
"sequência", "não deixe", "recorde", "ranking", "ainda dá tempo". Não é filtro
em tempo de execução — é um teste que cai antes do commit.

### 10. Componentes entregues nesta rodada

| componente | arquivo | o que faz |
| --- | --- | --- |
| `VariantesDoDia` | `ui/variantes-do-dia.tsx` | as quatro variantes do dia, nome inteiro, fileira rolável |
| `EscolhaDeEquivalentes` | `ui/escolha-de-equivalentes.tsx` | a linha com "ou", uma alternativa à vista e a folha de troca |
| `BotaoDeConclusao` | `ui/conclusao-do-plano.tsx` | a conclusão atrás de um botão, com a chave de esconder números |
| `ConferenciaDeDestinatario` | `ui/revisao-de-importacao.tsx` | "de quem este arquivo diz ser", com o aviso forte e sem bloqueio |
| `TarjaDeRascunho`, `BlocoDeRevisao`, `TrechoOriginal` | `ui/revisao-de-importacao.tsx` | a revisão do importado ao lado do original |
| `Retrato` | `ui/retrato.tsx` | foto de perfil, com as iniciais como estado completo |
| `FaixaDeAniversario` | `ui/faixa-de-aniversario.tsx` | o desejo do dia, sem confete e sem número |

Puros, testáveis e sem lógica: `ui/equivalentes.ts` (a estrutura do "ou"),
`ui/destinatario.ts` (a comparação de nomes), `ui/comemoracao.ts` (a régua) e
`tema/medicao-do-rotulo.ts` (o tamanho desenhado). **Nenhum componente novo
chama API nem conhece regra de negócio** — tudo entra por props, e é o que
permite ao engenheiro ligá-los sem me esperar.

Todos aparecem na seção 13 da galeria (`/dev/gallery`), nos dois temas, com as
**linhas exatas do PDF real** como dado de teste: um componente de escolha
provado com "Opção A / Opção B" não prova nada; o que precisa caber na tela é
"4 fatias médias de batata doce cozida (280 g)" seis vezes.

### 11. Orçamento de desempenho desta rodada

| peça | o que anima | custo |
| --- | --- | --- |
| `EscolhaDeEquivalentes` | nada em repouso; o fundo do `Pressable` muda sem animação | 0 |
| folha de equivalentes | a folha existente (`translateY` + `opacity`), mais rolagem | igual ao `Sheet` de hoje |
| `VariantesDoDia` | `Chip`, que já interpola duas cores por troca | 2 valores, só no toque |
| `FaixaDeAniversario` | uma `opacity` de 400 ms, uma vez, e para | 1 valor |
| `ConferenciaDeDestinatario`, revisão | nada | 0 |
| `Retrato` | nada | 0 |

Nada desta rodada anima leiaute, sombra ou desfoque, e nada fica em laço. A
régua do elogio é a razão: a comemoração mais cara que o app pode ter é a que
ele decide **não** mostrar.

**Como medi:** contagem de valores animados por componente e inspeção do que
cada um toca (`transform`/`opacity` × leiaute/sombra), que é o critério que o
orçamento deste documento usa desde a Rodada 2. Não há medição em aparelho
nesta rodada — nenhum componente novo anima em laço nem durante rolagem, que é
onde as medições anteriores acharam problema.

### 12. O que ficou de fora, de propósito

- **Ligar os componentes novos nas telas.** As telas de plano e de perfil estão
  sendo editadas pelo engenheiro nesta mesma rodada (a importação no servidor é
  dele), e os tipos da API ainda não têm variantes nem equivalentes. Entregar
  componentes puros com contrato escrito e deixá-lo ligar é o caminho que não
  quebra nada — a regra de `ui/` existe exatamente para isto.
- **Editor de corte de foto.** O recorte do sistema, via `expo-image-picker`, é
  melhor do que eu faria aqui.
- **Foto na lista de pacientes.** Decisão mantida, com o motivo acima.
- **Marcar "comi isto" por linha de equivalente.** É registro, não plano, e
  misturar as duas coisas na mesma linha faria o plano parecer uma lista de
  tarefas — que é o começo da cobrança.
