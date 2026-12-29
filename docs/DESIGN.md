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
generatedAt: "2026-12-28"
updatedAt: "2026-12-28 (Rodada 2)"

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
    borda: "#E3E8E4"
    bordaForte: "#7E8C85"
    bordaVidro: "rgba(255,255,255,0.85)"
    texto: "#101A14"
    textoFraco: "#55635B"
    textoApagado: "#64736B"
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
    borderColor: "{colors.bordaVidro}"
    radius: "{radius.xl}"
    states: [padrao, pressionado]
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
  ProvedorDeAparencia:
    source: "app/src/tema/provedor.tsx"
    uso: "os dois juntos, para a raiz do app"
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

**Três correções em relação ao tema publicado hoje**, todas invisíveis para as
telas (só mudam valores de token):

| token | era | virou | por quê |
| --- | --- | --- | --- |
| `textoApagado` (claro) | `#8A9890` → **2.92:1, reprovado** | `#64736B` → 4.99:1 | era o `placeholderTextColor` de **todos** os campos do app: a pior falha de acessibilidade do tema |
| `aviso` (claro) | `#8A6A12` | `#7A5D10` → 5.63:1 | folga sobre `avisoFraco` |
| `neutroFraco` (claro) | `#EEF0EE` → 4.36:1 sob legenda | `#F2F4F2` → 4.52:1 | é o fundo do chip "Sem registro", que leva texto apagado |

`bordaForte` e `foco` são tokens **novos**: antes não havia nada com 3:1 para
contorno de controle nem para foco de teclado.

---

## Typography

**Família:** pilha do sistema — San Francisco (iOS), Roboto (Android),
`system-ui` (web).

`@expo-google-fonts` não está instalado, e este agente não instala dependências
(pedido aberto no BOARD §6, prioridade baixa). A pilha do sistema é geométrica o
bastante, custa **zero** no carregamento e não bloqueia a primeira pintura.
Trocar a fonte depois mexe num arquivo só: `tema/tipografia.ts`.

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

**The Two Glass Layers Rule.** No máximo duas superfícies de vidro visíveis ao
mesmo tempo. Vidro sobre vidro sobre vidro vira sopa, e na web `backdropFilter`
empilhado é a maneira mais rápida de perder quadro.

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

### Feedback tátil

`expo-haptics` não está instalado (pedido no BOARD §6). `app/src/ui/tato.ts` é a
fachada: `tato.leve() / .medio() / .sucesso()`. Hoje não faz nada no nativo e
usa `navigator.vibrate` na web quando existe. Os componentes **já chamam** nos
pontos certos; instalar a dependência depois é trocar o corpo de um arquivo.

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
| `GlassCard` | `cartao-vidro.tsx` | superfície translúcida com borda luminosa sobre a aurora |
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

#### O rótulo de aba cortado ("Me…", "Diá…", "Pro…", "Co…")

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

### Ainda não entregues (Rodada 3 em diante)

`IconButton`, `LineChart`/`BarChart` (hoje `grafico.tsx` cobre o essencial),
`Calendário de aderência`, `Sheet` com gesto, `TabBar com botão +` e `Avatar`.
O botão "+" central e a `TabBar` dependem de
`app/app/(paciente)/_layout.tsx`, do agente funcional: são passada de design,
agendada pelo orquestrador.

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

## Dependências que faltam

Nenhuma foi instalada — não é atribuição deste agente. Pedidos no BOARD §6.

| queria | substituto nesta rodada | muda o visual? |
| --- | --- | --- |
| `expo-linear-gradient` | `<Aurora/>` com `<LinearGradient>` do `react-native-svg` (instalado, funciona na web) | não |
| `expo-blur` | camada translúcida + `bordaVidro`; na web, `backdropFilter` por `Platform.OS === 'web'` | vidro menos fosco no nativo |
| `expo-haptics` | `app/src/ui/tato.ts`, inerte no nativo, `navigator.vibrate` na web | não é visual |
| `@expo-google-fonts/*` | pilha de fonte do sistema | tipografia menos geométrica |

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

**O que a auditoria encontrou em boa forma, e vale preservar:** **zero** cor
literal (hex, `rgb`, `hsl`) fora de `tema.ts` em 35 arquivos, e **zero**
`borderRadius` cru. Disciplina rara, e é o que permitiu que esta rodada mudasse
raio e paleta sem tocar numa única tela.
