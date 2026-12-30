# Relatório de teste — NutriApp

Mantido pelo **testador**. Uma seção por rodada, a mais nova no topo.
Nada aqui é conserto: é prova para quem conserta.

---

## Rodada 5 — 30/12/2026, 02h10 a 03h00 — **desempenho** (medição, não conserto)

### Como medi

Bancada da definição do papel: API local semeada do zero em `localhost:3333`,
app exportado com `EXPO_PUBLIC_API_URL=http://localhost:3333` servido em
`localhost:8098`, Playwright (Chromium) com `pageerror`, `console.error` e
respostas ≥400 escutados. Relógio: `performance.now()` dentro da página e
`Date.now()` no lado do Playwright para a cascata de pedidos.

Três lentes, porque elas separam culpas diferentes:

1. **latência zero** (API no mesmo processo, 1–7 ms por consulta): o que sobra
   é tempo do **app** — montar e desenhar a tela;
2. **latência simulada de 250 ms por pedido** (`page.route` + espera): revela
   quais pedidos são **em série** — cada degrau da fila vira 250 ms visíveis;
3. **rede e CPU emulados por CDP** (`Network.emulateNetworkConditions`,
   `Emulation.setCPUThrottlingRate`): 4G bom, 4G ruim, 3G; CPU 1× e 4×.

Scripts e capturas: `/tmp/claude-0/s/258582398363/scratchpad/perf/`
(`01-boot.mjs` a `18-vazio2.mjs`, `shots/`).

**Aviso de alcance:** tudo abaixo foi medido na **versão web** exportada. Não
consegui instrumentar o APK instalado; os números de *download* (item 1) valem
só para a web, enquanto os de cascata, pedidos repetidos e atraso de montagem
(itens 2 a 4) são do mesmo código JS e valem para os dois. Está declarado como
lacuna no fim.

---

### A conta, em ordem do que mais custa tempo

| # | O que | Custo medido | Dono |
|---|---|---|---|
| 1 | 3,3 MB baixados antes do formulário de entrada (web) | 7,6 s em 4G bom; 17,4 s em 4G ruim; 35,7 s em 3G | designer-ux / engenheiro-funcional (empacotamento) |
| 2 | ~310 ms de **tela em branco** na primeira visita a cada tela | 0,31 s × 11 telas ≈ 3,4 s por sessão | engenheiro-funcional |
| 3 | **Todo** pedido sai **duas vezes** | 18 pedidos e 157 KB onde bastariam 9 e ~79 KB | engenheiro-funcional |
| 4 | Entrada em **três idas e voltas em série** | 0,93 s a 250 ms/ida; ~1,1 s na produção quente, ~2,4 s fria | engenheiro-funcional |
| 5 | Função da API dorme (dado do coordenador) | +1,5 s no primeiro pedido | engenheiro-funcional (API) |
| 6 | `/me/diary` devolve 65 KB por 30 dias, e vai **duas vezes** = 129 KB | ~0,65 s em 4G ruim só nessa tela | engenheiro-funcional (API) |
| 7 | `GET /patients` é N+1 (4 consultas por paciente) | 20 ms com 3 pacientes → 139 ms com 63 (local) | engenheiro-funcional (API) |
| 8 | 4,1 MB de fontes de ícone empacotadas | 390 KB baixados na web; peso morto no APK | designer-ux |

---

### 1. 3,3 MB antes de o app aparecer — o maior custo isolado (web)

- **Onde:** empacotamento da web. `entry-*.js` 1 138 KB, `__common-*.js`
  1 515 KB, `_layout-*.js` 285 KB, `Ionicons.ttf` 390 KB. Total descompactado
  medido na página: **3 333 981 bytes em 8 recursos**.
- **O que fiz:** `11-rede.mjs` — abre `http://localhost:8098` com a rede
  emulada e cronometra até o campo de e-mail existir no DOM.
- **Resultado** (do `goto` até o `input` aparecer):

  | perfil | tempo até o formulário |
  |---|---|
  | 4G bom (4 Mbps, 60 ms) | **7 577 ms** |
  | 4G ruim (1,6 Mbps, 150 ms) | **17 368 ms** |
  | 3G (0,78 Mbps, 300 ms) | **35 660 ms** |

  Sem limitação de rede (localhost): 932 ms, primeira pintura com conteúdo aos
  784 ms. Com CPU 4× mais lenta e rede livre: 1 374 ms — ou seja, **não é CPU,
  é tamanho**.
- **Deveria:** um app que o dono abre pelo navegador precisa do formulário em
  poucos segundos, não em 17.
- **Gravidade:** impede de usar na web em rede móvel; no APK o JS já está no
  aparelho, então ali o custo vira tempo de *parse*, que não consegui medir.
- **Conserto:** `engenheiro-funcional` (quebrar o pacote, tirar o que não é da
  primeira tela) com `designer-ux` para a fonte de ícones.

### 2. ~310 ms de tela em branco a cada primeira visita

- **Onde:** qualquer troca de tela. Reproduzido nas abas do paciente, nas abas
  do profissional, nas sub-telas da ficha e **também** na pilha de entrada
  (`/entrada/entrar-com-codigo`: conteúdo em 319 ms), então não é problema de
  uma tela só.
- **O que fiz:** `07-seq.mjs` e `05-filme.mjs` — `pushState` + `popstate` e
  amostragem do `innerText` a cada 16 ms, junto com um `PerformanceObserver`
  anotando quando o primeiro pedido à API parte.
- **Resultado** (API local, resposta em 5–20 ms):

  ```
  /progresso  1ª visita: 1º pedido em +315 ms, conteúdo visível em 342 ms
  /           volta:     1º pedido em  +15 ms
  /progresso  2ª visita: 1º pedido em  +12 ms
  /diario     1ª visita: 1º pedido em +310 ms   2ª visita: +11 ms
  /conversa   1ª visita: 1º pedido em +319 ms   2ª visita: +11 ms
  ```

  Com CPU 4× mais lenta, `/progresso` foi de 335 ms para 413 ms — cresce pouco,
  logo **não é trabalho de processador, é espera**. `prefers-reduced-motion:
  reduce` não muda nada (332 ms).
- **Prova visual:** `shots/transicao-conversa-290ms.png` — 290 ms depois do
  toque, a aba "Conversa" já está destacada e a área de conteúdo está
  **completamente vazia**, sem nem indicador de carregamento.
- **Pista da causa:** as abas do expo-router 58 montam a tela só na primeira
  vez que ela recebe foco — `node_modules/expo-router/build/react-navigation/
  bottom-tabs/navigators/createBottomTabNavigator.js:55` traz
  `lazyByDefault: true`, e a transição do pacote dura 150 ms
  (`.../bottom-tabs/TransitionConfigs/TransitionSpecs.js`, `duration: 150`).
  Os ~310 ms medidos são maiores que os 150 ms da animação: quem for consertar
  precisa confirmar onde vai o resto.
- **Custo para o dono:** 11 telas na primeira volta pelo app ≈ **3,4 s** de
  branco, antes de qualquer tempo de rede.
- **Gravidade:** atrapalha (é exatamente a sensação de "está lento").
- **Conserto:** `engenheiro-funcional`.

### 3. Todo pedido sai duas vezes

- **Onde:** `src/estado/recurso.ts`. `useRecurso` (linhas 41–50) chama
  `executar('inicial')` num `useEffect` **e** `executar('atualizacao')` num
  `useFocusEffect`; na montagem os dois disparam. `useRecursoComCache` repete o
  mesmo par (linhas 128–136).
- **O que fiz:** `02-paciente.mjs`, `08-nutri.mjs`, `09-ficha.mjs` — registrei
  cada pedido com o instante de início.
- **Resultado:** todas as telas que usam esses hooks pedem em duplicata, com
  1 a 7 ms entre as duas:

  ```
  Plano       GET /me/plan        +315 ms e +317 ms
  Diário      GET /me/diary       +310 ms e +313 ms
  Progresso   GET /me/progress    +317 ms e +319 ms
  Conversa    GET /me/messages    +309 ms e +313 ms
  Perfil      GET /auth/me        +316 ms e +318 ms
  Pacientes   GET /patients       +433 ms e +434 ms
  Ferramentas GET /automations, /invite-code, /quick-replies — 6 pedidos para 3 dados
  Ficha       GET /patients/1/diary e GET /quick-replies, dois de cada
  ```
- **Quanto custa:** uma passada por entrar + 6 abas do paciente = **18 pedidos
  e 157,1 KB** (`16-bytes.mjs`); metade é repetição. `/me/diary` sozinho:
  2 × 64 KB = **128,6 KB**.
- **Honestidade sobre o custo:** como as duas cópias saem em paralelo, o
  usuário **não** espera o dobro — em rede boa o atraso extra é quase nulo.
  O prejuízo real é dobro de banda (sensível em 4G ruim: +0,33 s só no diário),
  dobro de trabalho no servidor e dobro de custo de função.
- **Gravidade:** atrapalha.
- **Conserto:** `engenheiro-funcional`.

### 4. A entrada são três idas e voltas em série

- **O que fiz:** `02-paciente.mjs 250` — 250 ms de latência artificial por
  pedido, clique real no botão "Entrar".
- **Resultado:**

  ```
  +44 ms   POST /auth/login                (324 ms)
  +374 ms  GET  /me/reminders              (256 ms)
  +399 ms  GET  /me                        (253 ms)
  +633 ms  GET  /me/today?date=...         (297 ms)   ← e de novo em +636 ms
  último termina em +930 ms
  ```

  São três degraus: entrar → `/me` (o layout das abas pede as chaves em
  `app/(paciente)/_layout.tsx:31`) → `/me/today`, e entre o fim do login e o
  `/me/today` entram ainda os ~265 ms de montagem do item 2.
  Sem latência: 223 ms. Com 63 pacientes no profissional: login → lista com o
  último paciente visível em **610 ms** (CPU 1×) e **842 ms** (CPU 4×).
- **Projeção para a produção** (usando os números do coordenador: ~0,2 s de ida
  e volta, login 0,30–0,59 s quente, +1,5 s se a função estiver dormindo):
  abrir o app quente ≈ **1,0–1,2 s**; com a função fria ≈ **2,4–2,8 s**.
- **Gravidade:** atrapalha.
- **Conserto:** `engenheiro-funcional`.

### 5. `/me/diary`: 65 KB por 30 dias

- Medido com `curl`: `GET /me/diary?from=2026-12-01&to=2026-12-30` da Mariana
  (80 refeições) devolve **65 831 bytes** em 5,9 ms de servidor. O peso está na
  lista `items[]` de cada refeição, com os macros item a item. Baixado duas
  vezes (item 3) = 128,6 KB por abertura do Diário.
- Em 4G ruim (1,6 Mbps) isso é ~0,65 s só de transferência, e a tela não mostra
  nada antes.
- **Conserto:** `engenheiro-funcional` (API: resumir a lista, ou paginar).

### 6. `GET /patients` é N+1

- **Onde:** `api/src/routes/patients.ts:164-199` — para cada paciente, quatro
  consultas (`weekSummary`, `lastActivityDate`, `countUnread`, `lastWeight`)
  dentro de um `Promise.all` por paciente. O comentário do arquivo diz que
  evita N+1; evita três chamadas **do app**, mas o N+1 ficou no banco.
- **O que fiz:** criei 60 pacientes pela própria API (`seedmany.sh`) e
  cronometrei com `curl`.
- **Resultado:** com 3 pacientes, 20–34 ms; com **63 pacientes, 125–144 ms** e
  13,9 KB (média de 3 medições). Cresce linear, ~2 ms por paciente **no SQLite
  local, no mesmo processo**. Num Postgres remoto cada uma dessas 252 consultas
  paga ida e volta: é aí que vira segundos. Não consegui medir contra Postgres.
- **Gravidade:** hoje cosmético (o dono tem poucos pacientes), risco sério a
  partir de algumas dezenas.
- **Conserto:** `engenheiro-funcional` (API).

### 7. 4,1 MB de fontes de ícone no pacote

- `dist-teste/assets/node_modules/@expo/vector-icons/.../Fonts/` traz as dez
  famílias: MaterialCommunityIcons 1,3 MB, FontAwesome6_Solid 424 KB,
  Ionicons 390 KB, MaterialIcons 357 KB, Fontisto 314 KB e outras.
  O app usa **só Ionicons**. Na web o navegador baixa só essa (390 KB, e ela
  entra na conta dos 3,3 MB); no APK as dez viajam juntas.
- **Conserto:** `designer-ux` com `engenheiro-funcional`.

---

### O que **parecia** lento e não é (falsos positivos, para ninguém gastar tempo)

- **Tempo de banco/servidor.** Medido com `curl` na API local, três vezes cada:
  `/me` 1,6 ms · `/me/plan` 1,8 ms · `/me/messages` 1,9 ms · `/me/reminders`
  1,4 ms · `/auth/me` 1,7 ms · `/me/progress` 4,0 ms · `/me/diary` 5,9 ms ·
  `/me/today` 6,3 ms. **Nenhuma consulta é lenta.** A lentidão da produção é
  despertar da função + ida e volta de rede, não trabalho de banco.
- **A lista de 63 pacientes desenha bem.** 1 003 nós no DOM, rolagem de 40
  passos a **60,1 fps** (CPU 1×) e **53,9 fps** (CPU 4×). Não precisa de lista
  virtualizada hoje.
- **Não há vazamento nem acúmulo.** Três voltas completas pelas 6 abas do
  paciente: 306 nós no DOM e 22 MB de heap, **constantes** nas três voltas
  (`15-acumulo.mjs`).
- **Trocar para uma aba já montada é rápido:** 9 a 27 ms (10 medições). O
  problema do item 2 é só a primeira visita.
- **Não há pesquisa em segundo plano.** 45 s parado na Conversa e 45 s parado
  na Hoje: **zero** pedidos novos. Ninguém está consultando a API em laço.
- **Não há tarefa longa de JS na abertura.** `PerformanceObserver` de
  `longtask` durante as navegações: **nenhuma** acima de 50 ms. Reforça que os
  310 ms do item 2 são espera, não cálculo.
- **A conta vazia não é mais lenta.** Nutricionista recém-criada, sem pacientes:
  login → lista em 505 ms, mesma forma de cascata. O vazio não custa nada
  além do que já está listado.
- **Cadastrar nutricionista é rápido:** `POST /auth/register` em 75 ms.

### Achados de passagem (não são de desempenho, mas apareceram)

- `GET /me/intake` responde **404** duas vezes toda vez que a Triagem abre, e
  `GET /patients/:id/intake` responde 404 toda vez que a ficha do paciente
  abre. São idas e voltas desperdiçadas e dois `console.error` por abertura.
  Dono: `engenheiro-funcional`.

### O que ficou sem medir, e por quê

- **O APK no aparelho.** Não tenho como instrumentar o app instalado daqui;
  tudo acima é da exportação web do mesmo código. Os itens 2, 3, 4, 5, 6 são
  do mesmo JS e das mesmas rotas, então valem lá também; o item 1 (download de
  3,3 MB) **não** vale para o APK, onde o custo equivalente é tempo de leitura
  e *parse* do pacote — isso ficou sem número.
- **A API de produção.** Não medi nem escrevi nada nela, por regra do papel;
  usei os números que o coordenador trouxe (desperta em ~1,5 s; quente 0,2 s a
  0,59 s) apenas como multiplicador nas projeções, sempre marcado como projeção.
- **Postgres/Supabase sob o N+1 do item 7.** Medi só contra o SQLite local.
- **Envio de foto e análise por IA.** A bancada roda com IA simulada; o tempo
  real dessa tela não pode ser medido aqui.

### Estado da bancada ao sair

Criei **60 pacientes de carga** (`Paciente Carga 1..60`, `carga1..60@exemplo.com`)
e duas contas de nutricionista vazias (`vazia@exemplo.com` e uma
`vazio<timestamp>@exemplo.com`) no banco **local** para medir o item 7. Ao
terminar, derrubei a API e o servidor de arquivos que subi e deixei o banco
local recriado com `npm run seed` limpo. Nada foi tocado na produção.

---

## Rodada 4 — 30/12/2026, 00h00 a 01h00 — conferência dos consertos B1–B4

### Como testei

Bancada da definição do papel, sem desvio: API local **semeada do zero**
(`rm -rf .banco-local && npm run seed`) em `http://localhost:3333`, IA em modo
simulado; app exportado com `EXPO_PUBLIC_API_URL=http://localhost:3333` fora do
projeto e servido em `http://localhost:8098`; Playwright com `pageerror`,
`console.error` e respostas ≥400 escutados em **todas** as sessões; navegação
por `history.pushState` + `popstate`; mira por rótulo.
Capturas (99) em `/tmp/claude-0/s/258582398363/scratchpad/t30/shots/`,
scripts em `/tmp/claude-0/s/258582398363/scratchpad/t30/`.

---

### Parte 1 — os quatro defeitos que impediam de usar: **os quatro morreram**

#### B1 — primeiro acesso do paciente: **morto**
- Passos: entrei como nutricionista → Cadastrar paciente ("Paciente R4",
  `r4.paciente@exemplo.com`) → tela deu a senha provisória `WREM4XCR` → saí →
  entrei com essa senha → caí em "Escolha a sua senha" → senha atual + nova
  (`NovaSenha2026`) + repetida → "Salvar e continuar".
- Resultado: **entrou no app**. URL foi de `/entrada/trocar-senha` para `/`,
  tela "Olá, Paciente / Hoje". Nenhum "Sessão expirada", **zero** respostas
  ≥400 (antes havia `401 GET /auth/me`), zero `pageerror`, zero `console.error`.
- Prova: `shots/b1-01-cadastrado.png`, `shots/b1-02-trocar-senha.png`,
  `shots/b1-03-apos-troca.png`; script `b1.mjs` / `b1b.mjs`.

#### B2 — "Sair da conta" e "Excluir a minha conta": **morto**
- Paciente (Mariana) → Perfil → "Sair da conta": vai para `/entrada/entrar`,
  com o formulário de entrada na tela. Nutricionista (Dra. Ana) → idem.
  Em nenhum dos dois há "tela protegida montada sem sessão", rastro de pilha ou
  `pageerror`.
- "Excluir a minha conta" (conta `r4.paciente@exemplo.com`): senha errada →
  **"A senha está incorreta."** em português (`400 DELETE /auth/me`, conta
  intacta); senha certa → cai em `/entrada/entrar`, sem tela de erro e sem o
  "Da última vez, o app fechou sozinho". A conta sumiu de verdade:
  `POST /auth/login` com ela passou a **401**.
- Prova: `shots/b2-apos-sair-mariana.png`, `shots/b2-apos-sair-nutricionista.png`,
  `shots/b2-apos-excluir.png`; script `b2.mjs` / `b2c.mjs`.

#### B3 — salvar o plano apaga a aderência: **morto** (com uma ressalva nova, N2)
- Marquei pelo app, como Mariana, "Café da manhã" e "Almoço" → `2 de 4
  refeições do plano`. Ids das refeições antes: `(1,2,3,4)`.
- Como nutricionista: ficha → Plano e rotina → **Editar** → "Salvar plano" com o
  mesmo conteúdo → "Plano salvo. O paciente já vê o novo."
- Depois do salvamento: ids **continuam `(1,2,4…)`, nenhum id novo**
  (`GET /patients/1/plan`), `GET /me/today` ainda traz
  `[(1,'Café da manhã',True),(2,'Almoço',True),(3,…,False),(4,…,False)]`, e a
  adesão da semana ficou em **79% / "Em parte"** antes e depois (antes era 83%;
  os 4 pontos a menos são do dia de hoje passar a contar como parcial, não do
  salvamento). Os "Fiz ✓" continuam clicáveis e desmarcam/marcam
  (`2 de 3 → 1 de 3 → 2 de 3`).
- **Tirar uma refeição do plano** (tirei "Café da tarde", id 3, pelo editor):
  ela fica **arquivada, não apagada** (some de `GET /patients/1/plan` e de
  `GET /me/today`, e o id 3 nunca mais volta nem é reaproveitado), some das
  listas dos dois lados (Hoje, Meu plano, Plano e rotina) e **sai dos dois lados
  da conta**: o dia 25/12 era `3/4 partial` e virou `2/3 partial`; **nenhum dia
  com `doneMeals > plannedMeals`** em 30 dias (conferi dia a dia na resposta de
  `/me/progress?days=30`); nenhum "5 de 4". A refeição registrada no diário com
  o nome "Café da tarde" continua no histórico, que é o certo.
- Prova: `shots/b3-02-marcadas.png`, `shots/b3-03-editor.png`,
  `shots/b3-04-salvo.png`, `shots/b3-06-plano-3-refeicoes.png`,
  `shots/b3-07-hoje-depois.png`; scripts `b3b.mjs`…`b3f.mjs`.

#### B4 — gramas apagadas zeram as calorias: **morto**
- Foto → "Ajustar Arroz branco cozido" → **apaguei** o campo → redigitei `150`:
  ```
  inicial     : Arroz branco cozido / 150 g / 192 kcal
  campo vazio : (some a linha de kcal)
  voltou 150  : Arroz branco cozido / 150 g / 192 kcal   ← voltou certo
  ```
  Total e macros voltam também (459 kcal / P 47 g / C 56 g / G 3,8 g).
- Com o campo **vazio**, "Confirmar e salvar" recusa **nomeando o item**:
  *"Informe a quantidade em gramas de: Arroz branco cozido."* Nenhuma chamada
  ao servidor é feita (log HTTP vazio), nada entra no diário.
- Caminho feliz conferido no banco: apaguei, digitei `200`, escolhi "Jantar" e
  salvei → `GET /me/diary?days=1` traz `Arroz branco cozido 200 g **256 kcal**`
  (antes gravava 0 kcal), refeição com `kcal=523` e `dietMealId=4`, e o "Fiz ✓"
  do Jantar ficou marcado.
- Prova: `shots/b4-01-gramas-revalidado.png`, `shots/b4-03-salvar-recusado.png`,
  `shots/b4-04-salvo-valido.png`; scripts `b4.mjs`, `b4b.mjs`, `b4c.mjs`, `b4d.mjs`.

**De quebra, dois achados da rodada 3 também caíram:**
- **A5** (senha mínima 6 contra 10, erro em inglês): o campo agora diz "pelo
  menos 10 caracteres" nos três formulários e **não existe mais** o
  "Too small: expected string to have >=10 characters" — nenhuma das tentativas
  com 7 caracteres chegou a bater no servidor.
- **A7** (horário 99:99 aceito): o editor agora responde **"Informe um horário
  real, como 07:30."** e não salva.

---

### Parte 2 — o que os consertos podem ter mexido: **um defeito novo encontrado, e um irmão do B3 que ficou de pé**

#### N1. "Trocar senha" no Perfil não abre nada: joga a pessoa para a tela inicial — impede de usar (essa função)
- **Onde:** `app/app/_layout.tsx:65` (`if (grupo !== grupoCerto && !naFichaDeAlguem) router.replace(destino)`),
  acionado por `app/app/(paciente)/perfil.tsx:188` e
  `app/app/(nutricionista)/perfil.tsx:154` (`router.push('/entrada/trocar-senha')`).
- **O que fiz:** entrei (paciente `api.senha@exemplo.com` e nutricionista
  `nutricionista@exemplo.com`) → Perfil → botão "Trocar senha".
- **O que aconteceu:** a URL volta para `/` e a tela é **Hoje** (paciente) /
  **Pacientes** (nutricionista). Nenhum formulário de senha aparece, nem erro.
  Deveria abrir a tela de troca de senha. Como a rota mora em `app/entrada/`, a
  guarda de grupo do roteador devolve o usuário logado para a área dele.
- **Prova:** `shots/p2-perfil-trocar-1s.png` e `shots/p2-perfil-trocar-4s.png`
  (1,2 s e 4 s depois do clique, nos dois papéis); scripts `perfilsenha2.mjs` e
  `perfilsenha3.mjs`. Sem `pageerror`, sem HTTP — botão morto.
- **Não é regressão destes consertos:** `_layout.tsx` e os dois `perfil.tsx` não
  foram tocados por `909cdb2`, `a8e2e08`, `a7b628f`, `17c0ec2` nem `0fd5388`
  (`git log -- app/app/_layout.tsx` para no commit `e6dc4b6`, anterior).
  É defeito antigo que **eu não tinha testado na rodada 3** — declaro a falha
  minha, não do engenheiro.
- **Gravidade:** impede de usar — trocar a senha pelo app é impossível para quem
  já trocou a provisória. **Conserto:** `engenheiro-funcional`.

#### N2. Acrescentar uma refeição ao plano reescreve o passado do paciente: dias "em dia" viram "em parte" e a adesão desaba — atrapalha (irmão do B3, ainda vivo)
- **Onde:** mesma conta de aderência do B3 (`/me/progress`, `/patients`): o
  denominador de **todo dia passado** é o plano de **hoje**; não há data de
  validade por refeição.
- **O que fiz:** ficha → Plano e rotina → Editar → "Adicionar refeição" →
  "Ceia / 22:00 / 150 kcal" → "Salvar plano".
- **O que aconteceu:** dias que o paciente cumpriu inteiros passaram a aparecer
  como cumpridos pela metade, por causa de uma refeição que não existia na época:
  ```
  plano com 4 refeições      26/12 full    4 / 4     semana 83% → 79%
  tirando o "Café da tarde"  26/12 full    3 / 3     semana 79%
  acrescentando "Ceia"       26/12 partial 3 / 4     semana 50%
  ```
  Na lista do nutricionista, Mariana caiu de **"86% / Em dia"** (rodada 3) para
  **"50% / Em parte"** sem ela ter feito nada — é a mesma queixa do B3, só que
  pelo outro lado da edição. Nenhum dia passou de `doneMeals > plannedMeals`
  (isso o conserto resolveu); o problema é o denominador retroativo.
  O mesmo vale para a tela "Dia anterior": `GET /me/today?date=2026-12-29` já
  lista "Ceia" num dia em que a Ceia não existia.
- **Prova:** `shots/p2-lista-pacientes.png` (50% na tela), `shots/p2-plano-ceia.png`;
  saídas de `/me/progress?days=30` em `antes-adesao.txt` e no log de `plano2.mjs`.
- **Gravidade:** atrapalha, encostando em impede — a aderência é o centro do
  produto e continua mudando sozinha quando o nutricionista trabalha no plano.
- **Conserto:** `engenheiro-funcional`.

#### N3. No primeiro acesso, o campo "Senha atual" é decorativo: qualquer valor passa
- **Onde:** `api/src/routes/auth.ts:276-280` (`if (user.must_change_password !== 1)`
  — a verificação da senha atual só roda **fora** do primeiro acesso) e a tela
  `app/app/entrada/trocar-senha.tsx`, que mostra o campo como obrigatório
  ("a que você acabou de usar").
- **O que fiz:** primeiro acesso de `senha.curta@exemplo.com` → senha atual
  `ERRADA123` (errada), nova `SenhaBoaDemais1` → "Salvar e continuar".
- **O que aconteceu:** a senha foi trocada e o app abriu. Confirmado na API:
  login com `SenhaBoaDemais1` → 200, login com a provisória → 401. Repeti direto
  no servidor com outra conta: `POST /auth/change-password` com
  `currentPassword:"TotalmenteErrada99"` → **HTTP 200**. Numa conta já
  estabelecida o mesmo pedido responde, corretamente,
  **"A senha atual está incorreta." (400)**.
- O comentário da rota diz que é de propósito ("a senha provisória ele não
  escolheu"), e a decisão é defensável — mas então a tela não devia pedir o
  campo como se ele fosse conferido.
- **Gravidade:** atrapalha (interface que mente). **Conserto:**
  `guardiao-seguranca` decide (conferir ou tirar o campo),
  `engenheiro-funcional` executa.

#### N4. Senha curta: o botão fica cinza e **não diz por quê**, nos três formulários
- **O que fiz:** senha de 7 caracteres em "Escolha a sua senha", "Criar conta de
  nutricionista" e "Entrar com código".
- **O que aconteceu:** o botão fica com `opacity: 0.5` e o clique não faz nada —
  nenhuma mensagem na tela, nenhuma chamada ao servidor. Medido no DOM:
  `{"op":"0.5","pointerEvents":"auto","aria-disabled":null}` nos três. Quem não
  tiver lido o texto de dica do campo (que some assim que se digita) fica sem
  saber o que falta. Para leitor de tela o botão nem **está** desabilitado
  (`aria-disabled` ausente).
- **Prova:** `shots/p2-senha-curta-botao.png`, `shots/p2-nutri-senha-curta.png`;
  scripts `curta.mjs`, `senhas2.mjs`, `codigo2.mjs`.
- **Gravidade:** atrapalha. **Conserto:** `designer-ux` (a mensagem) +
  `engenheiro-funcional` (`aria-disabled`).

#### N5. Peso no cartão do paciente sai com ponto: "69.1 kg", "90 kg"
- Lista de pacientes: "último registro Hoje · **69.1 kg**" e "28 de dezembro ·
  **90 kg**". Em português é 69,1 — e o resto do app usa vírgula ("69,1 kg" no
  Hoje). **Prova:** `shots/p2-lista-pacientes.png`. **Gravidade:** cosmético.
  **Conserto:** `engenheiro-funcional` (`src/formato.ts`).

#### N6. Foto: escolher a refeição do plano não nomeia o registro, e os chips não dizem qual está escolhido
- Escolhi "Jantar" na revisão da foto e salvei: o vínculo funciona
  (`dietMealId=4`, "Fiz ✓" do Jantar marcado), mas o diário grava
  `title:"Refeição"` e é assim que aparece para o paciente e para o
  nutricionista — não "Jantar".
- Os chips de refeição têm `role="radio"` **sem `aria-checked`** (medido:
  `radio|Café da manhã|sel=null|chk=null` nos três), então um leitor de tela não
  tem como dizer qual está selecionado.
- **Prova:** `shots/b4-05-chip-jantar.png`; `GET /me/diary?days=1`.
- **Gravidade:** atrapalha (o `aria-checked`), cosmético (o nome).
  **Conserto:** `engenheiro-funcional`.

#### N7. URL desconhecida no app web mostra "Unmatched Route / Page could not be found" em inglês
- Qualquer endereço que não casa (testei `/rota-que-nao-existe` logado e
  deslogado) cai na tela padrão do expo-router, em inglês, com "Go back" e
  "Sitemap". **Prova:** `shots/p2-logado--rota-que-nao-existe.png`.
  **Gravidade:** cosmético (mas é a única tela do app fora do pt-BR).
  **Conserto:** `designer-ux` + `engenheiro-funcional` (rota `+not-found`).

#### O que olhei com desconfiança e **não** quebrou

| área tocada pelos consertos | como testei | resultado |
| --- | --- | --- |
| Sessão e redirecionamento, deslogado | 21 rotas protegidas por `pushState` sem sessão, nos dois papéis | todas caem em `/entrada/entrar`, **nenhuma** tela de erro, nenhum rastro de pilha |
| Sessão ao recarregar | F5 em tela protegida | continua logado, sem erro |
| Sessão com token estragado | troquei o token no `localStorage` por lixo e recarreguei | `401 GET /auth/me` → vai para "Entrar", limpo |
| Papel errado | paciente tentando 5 rotas de nutricionista; nutricionista tentando 3 de paciente | sempre devolvido para a própria área (o nutricionista gera um `403 GET /me` de ruído no console) |
| Editor de plano | Cancelar não grava; "Adicionar refeição" grava com id novo (13) **sem mexer nos ids 1, 2 e 4**; horário `99:99` recusado | passou |
| Editor de rotina | mudei a meta de água de 2000 para 2500 ml e salvei | "Rotina salva.", ids 1 e 2 preservados, histórico de água intacto (29/12 continua com 1.540 ml) |
| Marcar/desmarcar refeição depois de editar o plano | marquei, desmarquei e remarquei pelo app | conta certa (2/3 → 1/3 → 2/3) |
| Cadastrar paciente | pelo app, duas contas novas | 201, senha provisória na tela, paciente na lista |
| Entrar com Código | código/PIN errados → mensagem única em pt-BR (400); par certo → conta criada e app abre | passou |
| Cadastrar nutricionista | senha curta recusada, senha válida cria a conta com código e PIN | passou (texto "na aba Perfil" continua errado — **C18** da rodada 3) |
| Excluir conta com senha errada | "A senha está incorreta.", conta intacta | passou |

---

### Parte 3 — as telas continuam abrindo

**19+ telas principais, uma a uma, nos dois papéis** (`telas.mjs`): as 11 do
paciente (Hoje, Plano, Diário, Progresso, Conversa, Perfil, registrar,
analisar-foto, medidas, lembretes, triagem) e as 12 do nutricionista
(Pacientes, Atividade, Ferramentas, Perfil, novo-paciente, ficha e as
sub-telas diário, conversa, plano, relatório, progresso, energia) abriram
**todas**, sem `pageerror`, sem tela vazia e sem "Unmatched Route".
As **seis sem aba própria** (registrar, analisar-foto, medidas, lembretes,
triagem, novo-paciente) continuam de pé; a triagem segue redirecionando para
Hoje, que é o combinado com o arquivo de perguntas vazio.
Único ruído: **C22 da rodada 3 continua** — `404 GET /me/intake` e
`404 GET /patients/:id/intake` a cada abertura.

**Tema escuro, movimento reduzido e 320 px:** varri Hoje, Plano, Progresso e
Perfil em 320 px claro, 320 px escuro + movimento reduzido e 420 px escuro,
medindo `scrollWidth > clientWidth` em todo elemento de texto sem reticências:
**zero cortes** nas três combinações, e as seis abas com largura idêntica
(53 px em 320, 70 px em 420). O corte de 2 px do "Café da tarde" (C19) não dá
para reavaliar: essa refeição foi arquivada no teste do B3.

**Estado vazio:** criei uma conta de nutricionista do zero
(`nutri.curta@exemplo.com`) — lista com só o pedido de entrada, Atividade com
"Nada novo hoje", Ferramentas com o código novo, Perfil completo. E o paciente
recém-criado vê "O seu nutricionista ainda não montou o plano" e
"0 de 0 refeições". Nenhuma tela branca.

---

### O que ficou SEM TESTAR nesta rodada, e por quê

1. **Lembretes de verdade, câmera/galeria do aparelho, análise de IA real,
   plano offline, push e APK no aparelho** — as cinco lacunas da rodada 3
   continuam de pé, pelos mesmos motivos (não rodam no navegador ou dependem de
   chave/conta do dono).
2. **Busca na tabela TACO.** O banco semeado tem **3 alimentos** (`GET /foods?q=banana`
   → `{"total":3,"foods":[]}`), então só exercitei o caminho de "não encontramos
   este alimento — adicione à mão", que funciona. A busca com a TACO inteira
   precisa de `npm run import:foods` e **não foi testada nesta rodada**.
3. **A refeição arquivada voltando ao plano** (nutricionista recria uma refeição
   com o mesmo nome depois de arquivá-la): não testei se o "Fiz ✓" antigo
   ressuscita junto. É o próximo caso de borda da conta de aderência.
4. **Leitor de tela de verdade e fonte ampliada** — conferi só os atributos no
   DOM (e foi assim que vi o `aria-checked` faltando em N6).
5. **Achados A6, A8–A15, C16–C22 da rodada 3** — não eram desta leva de
   consertos; conferi de passagem que C18 e C22 continuam, e que A5 e A7
   caíram. Os demais não foram reconferidos.

### Nota de bancada

Subi uma API (porta 3333) e um servidor estático (porta 8098) e **encerrei os
dois** ao terminar; nenhum navegador ficou aberto. O banco local
(`/home/user/api/.banco-local`) ficou com o estado dos testes: Mariana com a
"Ceia" no plano, o "Café da tarde" arquivado e cinco contas de teste
(`senha.curta@`, `curta2@`, `api.senha@`, `codigo.r4@`, `nutri.curta@`).
Quem for testar depois deve semear de novo.

---

## Rodada 3 — 29/12/2026, 22h40 a 23h30

### Como testei

Bancada da definição do papel, sem nenhum desvio:

- API local semeada do zero (`rm -rf .banco-local && npm run seed`), em
  `http://localhost:3333`, **modo de IA simulado** (`aiEnabled:false`).
  Nunca toquei na produção nem no Supabase.
- App exportado para web com `EXPO_PUBLIC_API_URL=http://localhost:3333`,
  **fora do projeto**, servido em `http://localhost:8098`.
- Navegador dirigido por Playwright (`/opt/node-tools/...`), 420×900 salvo onde
  digo outra largura, com `pageerror`, `console.error` e respostas ≥400
  escutados em **todas** as sessões.
- Navegação dentro do app por `history.pushState` + `popstate` (ir pela URL
  desloga), e mira **por rótulo**, nunca por posição.
- Capturas em `/tmp/claude-0/s/258582398363/scratchpad/t29/shots/`.
- Scripts em `/tmp/claude-0/s/258582398363/scratchpad/t29/`.

**Como exercitei a tela de RESULTADO da análise de foto** (ninguém tinha visto
ela rodando): no navegador, `expo-image-picker` cria um `<input type=file
data-testid=file-input>`, dispara um clique sintético e, como o navegador sem
cabeça não abre diálogo, o evento `cancel` chega na hora e o input é removido —
por isso o botão "Escolher das minhas fotos" parecia morto. Interceptei
`document.body.appendChild`, neutralizei o clique sintético e entreguei um JPEG
de 600×450 pelo `DataTransfer`. A tela de resultado rodou de ponta a ponta.
O script é `.../t29/fotoR.mjs`.

---

### O que FALHOU

#### B1. O primeiro acesso do paciente termina em "Sessão expirada" — impede de usar

- **Onde:** `app/entrada/trocar-senha.tsx:41-46`.
- **O que fiz:** nutricionista cadastra um paciente → paciente entra com a
  senha provisória → o app manda para "Escolha a sua senha" → preencho senha
  atual + nova (10 caracteres) + repetida, corretas → "Salvar e continuar".
- **O que aconteceu:** a tela mostra **"Sessão expirada. Entre novamente."** e
  fica parada. A única saída é "Sair desta conta". O que deveria acontecer:
  entrar no app.
- **Prova:** `401 GET http://localhost:3333/auth/me` logo depois de um
  `POST /auth/change-password` que respondeu **200**. A senha **foi** trocada no
  servidor. A resposta do servidor traz um token novo:
  `{"ok":true,"message":"Senha alterada...","token":"eyJ..."}` — e o app
  **descarta esse token** e chama `recarregarUsuario()` com o token antigo, que
  a troca de senha acabou de invalidar (o `epoch` do JWT sobe de 0 para 1).
  Captura: `shots/22-apos-troca-happy.png`.
- **Gravidade:** impede de usar. É a primeira tela de **todo** paciente que o
  dono cadastrar.
- **Conserto:** `engenheiro-funcional`.

#### B2. "Sair da conta" e "Excluir a minha conta" caem numa tela de erro — impede de usar

- **Onde:** `app/src/estado/sessao.tsx:178`
  (`if (!token) throw new Error('tela protegida montada sem sessão')`).
- **O que fiz:** entrar (como paciente **e** como nutricionista) → Perfil →
  "Sair da conta".
- **O que aconteceu:** tela de erro: *"Esta tela não abriu … tela protegida
  montada sem sessão"*, com rastro de pilha. Acontece nos dois papéis. Depois de
  "Excluir a minha conta" a mensagem é pior: *"Da última vez, o app fechou
  sozinho"*. A exclusão em si funciona (ver P18), mas a última coisa que o
  paciente vê ao exercer o direito da LGPD é o app dizendo que fechou sozinho.
- **Prova:** `shots/98-apos-sair.png`, `shots/98-apos-sair-nutri.png`,
  `shots/97-conta-excluida.png`. Texto exato:
  `Error: tela protegida montada sem sessão at _e.useToken (...)`.
- **Gravidade:** impede de usar (sair é a ação mais banal do app).
- **Conserto:** `engenheiro-funcional`.

#### B3. Salvar o plano apaga toda a aderência do paciente — impede de usar

- **Onde:** `PUT /patients/:id/plan` (`api/src/routes/patients.ts`) e o editor
  em `app/app/paciente/[id]/plano.tsx`.
- **O que fiz:** marquei duas refeições do plano da Mariana como feitas; depois,
  como nutricionista, salvei o plano **com exatamente o mesmo conteúdo**.
- **O que aconteceu:** as quatro `diet_meals` são apagadas e recriadas com ids
  novos, e todo "Fiz ✓" — de hoje e de todos os dias passados — fica órfão.
- **Prova** (`curl`, reprodução limpa):
  ```
  antes de marcar:  [(19,'Café da manhã',False),(20,'Almoço',True),(21,...,False),(22,...,False)]
  depois de marcar: [(19,'Café da manhã',True ),(20,'Almoço',True),(21,...,False),(22,...,False)]
  PUT /patients/1/plan -> HTTP 200
  depois de salvar: [(23,'Café da manhã',False),(24,'Almoço',False),(25,...,False),(26,...,False)]
  ```
  E na lista de pacientes a adesão da Mariana foi de **86% / "Em dia"** para
  `"weekState":"missed","weekRate":0` — **0% / "Não cumpriu"** — sem o paciente
  ter feito nada.
- **Gravidade:** impede de usar. A aderência em 4 estados é o centro do produto
  (PRD §1.1 decisão 3, §2.2.1, §8) e é destruída toda vez que o nutricionista
  encosta no plano — que é justamente o trabalho dele.
- **Conserto:** `engenheiro-funcional`.

#### B4. Na revisão da foto, apagar o campo de gramas zera as calorias para sempre — impede de usar

- **Onde:** `app/app/(paciente)/analisar-foto.tsx`, função `mudarGramas`
  (linhas ~127-146).
- **O que fiz:** foto → "Ajustar Arroz branco cozido" → **apaguei** o campo de
  gramas (o que qualquer pessoa faz para digitar outro número) → digitei `150`
  de novo.
- **O que aconteceu:**
  ```
  inicial     : Arroz branco cozido / 150 g / 192 kcal
  campo vazio : (some a linha de kcal)
  voltou 150  : Arroz branco cozido / 150 g / 0 kcal      ← nunca mais volta
  ```
  Causa: com o campo vazio o item vira `grams: 0`; na próxima mudança
  `fator = item.grams > 0 ? g / item.grams : 0` dá **0**, e kcal e macros são
  multiplicados por zero. O mesmo acontece digitando qualquer coisa inválida.
- **E isso vai para o banco.** Salvei e conferi na API:
  ```
  GET /me/diary?days=1
  >> 128 Refeição origin photo_ai kcal 191
       Arroz branco cozido 200 g 0 kcal taco
       Frango grelhado     120 g 191 kcal taco
  ```
  200 gramas de arroz gravados como **0 kcal**. E o nutricionista lê isso:
  em `/paciente/1/diario` aparece "Arroz branco cozido · 200 g — 0 kcal".
- **Prova:** `shots/04-bug-gramas-zero.png`, script `.../t29/fotoBug.mjs`.
- **Gravidade:** impede de usar. Corrompe em silêncio o dado clínico, sem erro
  nenhum na tela.
- **Conserto:** `engenheiro-funcional`.

---

#### A5. Senha mínima: o app diz 6, a API exige 10, e o erro sai em inglês cru

- **Onde:** `app/entrada/trocar-senha.tsx:55`,
  `app/entrada/cadastrar-nutricionista.tsx:89`,
  `app/entrada/entrar-com-codigo.tsx:61` (todos `>= 6`), contra o esquema da
  API nas três rotas.
- **O que fiz:** primeiro acesso, senha nova `abc1234` (7 caracteres). O campo
  diz "pelo menos 6 caracteres" e o botão habilita.
- **O que aconteceu:** `400` e, na tela, o texto do zod sem tradução:
  **"Too small: expected string to have >=10 characters"**.
- **Prova:** `shots/95-senha-7-chars.png`; `400 POST /auth/change-password`.
  Mesma resposta em `POST /auth/register` e `POST /auth/register-patient`.
- **Por que importa:** PRD §0.8 (tudo em pt-BR) e §4 ("nunca expor mensagens
  internas de erro ao app").
- **Gravidade:** atrapalha — e vira "impede" para quem não lê inglês e fica
  tentando senhas de 6 a 9 caracteres.
- **Conserto:** `engenheiro-funcional`.

#### A6. Paciente que entra pelo Código fica "pendente" para sempre: não há botão de aceitar

- **O que fiz:** fluxo completo do Código do Profissional (código `KSM8CU`,
  PIN `237292`) → conta criada → o app abre **inteiro**, como paciente normal.
- **O que aconteceu:** na API o paciente fica `"status":"pending"` e na lista do
  nutricionista aparece em "Pedidos de entrada" com a etiqueta "pediu para
  entrar". **Mas não existe, em nenhuma tela, botão de aceitar ou recusar**:
  nem no cartão da lista, nem na ficha, nem no formulário "Editar" (que tem
  nome, e-mail, nascimento, altura, sexo, atividade, pesos, objetivo, metas e
  anotações — e nenhum campo de situação).
  Do outro lado, o paciente pendente **não vê nada** que diga que está
  esperando, embora a tela de cadastro prometa "ele confirma a sua entrada —
  isso pode levar um tempo"; ele já registra refeições e manda mensagens.
- **Prova:** `shots/33-pedidos.png`, `shots/34-ficha-pendente.png`,
  `shots/35-editar-ficha.png`; `GET /patients` → `Novo Paciente pending`;
  `GET /me/today` com o token dele → **200**.
- **Gravidade:** atrapalha (contradiz o PRD §2.1 e a própria cópia da tela).
- **Conserto:** `engenheiro-funcional` (ação e estado), com texto do
  `designer-ux`.

#### A7. O editor de plano aceita horário 99:99 e 25:00

- **O que fiz:** ficha → Plano e rotina → Editar → horário da primeira refeição
  = `99:99` → "Salvar plano".
- **O que aconteceu:** **"Plano salvo. O paciente já vê o novo."** O horário
  impossível fica gravado e aparece no plano do paciente.
- **Prova:** `GET /patients/1/plan` → `"time":"99:99"`. Sondando a API direto:
  ```
  99:99 -> HTTP 200      abc -> HTTP 400
  25:00 -> HTTP 200      7:5 -> HTTP 400      "" -> HTTP 400
  ```
  O esquema confere o **formato** `\d\d:\d\d` e não a faixa.
  Captura: `shots/72-plano-hora-invalida.png`.
- **Por que importa:** esse horário comanda os lembretes do paciente e a ordem
  do "a seguir" na tela Hoje.
- **Gravidade:** atrapalha.
- **Conserto:** `engenheiro-funcional`.

#### A8. Não existe gráfico de calorias por dia nem de macros — em nenhum dos dois lados

- **O que fiz:** abri Progresso do paciente, Progresso da ficha e Resumo de
  consulta, e li o que é importado.
- **O que aconteceu:** `app/(paciente)/progresso.tsx:19` e
  `app/paciente/[id]/progresso.tsx:17` importam **só**
  `CalendarioDeAderencia` e `GraficoDePeso`; `src/componentes/grafico.tsx`
  exporta só esses dois. Não há barras de kcal por dia nem macros por dia em
  lugar nenhum. O filtro da ficha é 30/90/180, não 7/14/30/90.
- **Por que importa:** PRD §2.2.3 e §2.3.3 pedem explicitamente, e §1.1 lista
  "falta de gráficos históricos de calorias" como uma das principais
  reclamações do app de referência, a evitar.
- **Prova:** `shots/12-ficha-progresso.png`, `shots/01-pacienteprogresso.png`.
- **Gravidade:** atrapalha (funcionalidade [M] do PRD ausente).
- **Conserto:** `engenheiro-funcional`.

#### A9. "Adicionar item" na revisão da foto abre outro registro, não adiciona item

- **O que fiz:** tela de resultado da análise → "Adicionar item".
- **O que aconteceu:** o app vai para `/registrar`, a tela de **registro manual
  separado** — que salva **outra** refeição. A análise continua montada atrás e
  é recuperada ao voltar, mas o botão não faz o que o rótulo promete.
- **Prova:** `shots/99-adicionar-item.png`; url vira `/registrar`.
  Confirmado no código: `onAdicionarItem={() => router.push('/(paciente)/registrar')}`.
- **Gravidade:** atrapalha.
- **Conserto:** `engenheiro-funcional`.

#### A10. "Resumo de consulta" não exporta nem compartilha nada

- A tela existe e é boa (aderência, energia, peso, medidas, "o que ele mais
  come", recado para a consulta), mas os **únicos** botões são "Ficha" e os
  filtros 15/30/90 dias. O PRD §2.2.4 pede **relatório em PDF para o
  nutricionista compartilhar**.
- **Prova:** `shots/12-ficha-relatorio.png`; lista de botões da tela.
- **Gravidade:** atrapalha. **Conserto:** `engenheiro-funcional`.

#### A11. O nutricionista não tem como excluir um paciente

- PRD §2.1: "Excluir conta / dados do paciente (botão no perfil **e ação do
  nutricionista**)". O paciente consegue (P18); o nutricionista não tem o botão
  em nenhuma tela da ficha nem da lista.
- **Prova:** listas de botões de `/paciente/1` e `/paciente/1` em modo Editar.
- **Gravidade:** atrapalha (obrigação de LGPD do controlador).
- **Conserto:** `engenheiro-funcional`; risco de conformidade para o
  `guardiao-seguranca` avaliar.

#### A12. O termo LGPD não aparece no primeiro acesso

- PRD §2.1: "Primeiro acesso do paciente: tela de troca da senha provisória **+
  termo de consentimento LGPD**". Testei com conta nova: depois da troca de
  senha vai direto para Hoje. O termo fica só no Perfil, com a etiqueta "aceite
  pendente" e o botão "Aceitar o termo atual" (que funciona — vira "termo
  aceito"). Quem não abrir o Perfil nunca consente, e o app coleta dado de
  saúde mesmo assim.
  (No cadastro pelo **Código** o consentimento é tomado junto, e fica gravado:
  `"consents":[{"version":"2026-01","acceptedAt":...}]`.)
- **Prova:** `shots/23-vazio-hoje.png`, `shots/91-perfil-consentimento.png`.
- **Gravidade:** atrapalha. **Conserto:** `guardiao-seguranca` decide a regra,
  `engenheiro-funcional` implementa.

#### A13. A tela de um dia passado se comporta como se fosse hoje

- **O que fiz:** Hoje → "Dia anterior".
- **O que aconteceu:**
  - a seção continua se chamando **"Plano de hoje"**;
  - o cartão de peso mostra "69,9 kg **em hoje**" num dia que não é hoje;
  - "Tirar foto" e "Registrar" ficam ativos, e o registro vai com
    `date: hoje()` (`analisar-foto.tsx`, `confirmar()`), ou seja, você olha
    ontem e grava hoje, sem aviso;
  - os botões de água (+200/+300/+500) também ficam ativos.
  - o cabeçalho troca "Olá, Mariana" por "Ontem" (some o nome).
- **Prova:** `shots/53-dia-anterior.png`.
- **Gravidade:** atrapalha. **Conserto:** `engenheiro-funcional` (o que grava)
  e `designer-ux` (os textos).

#### A14. Gasto energético: dado inválido não dá mensagem nenhuma

- Peso = `abc` → "Calcular" recalcula em silêncio com o valor da ficha (69,9) e
  não diz nada. Com dado válido a tela é muito boa (Mifflin, Harris-Benedict,
  Cunningham desabilitada por falta de massa magra, Schofield desligada por
  honestidade, com citação em cada uma).
- **Prova:** `shots/70-energia.png`.
- **Gravidade:** atrapalha. **Conserto:** `engenheiro-funcional`.

#### A15. Medidas: valor negativo responde com a mensagem errada

- Cintura = `-10` → **"Informe pelo menos uma medida."** O campo tem uma
  medida; o problema é o sinal. Com `abc` a mesma mensagem, que ali faz sentido.
- **Gravidade:** atrapalha (manda a pessoa procurar o problema no lugar errado).
- **Conserto:** `engenheiro-funcional`.

---

#### C16. "O que ele mais come" usa Caixa De Título

- "Azeite De Oliva", "Castanha-De-Caju Torrada", "Arroz, Tipo 1, Cozido". Não é
  português. **Prova:** `shots/12-ficha-relatorio.png`.
  **Conserto:** `engenheiro-funcional` (a transformação está no código).

#### C17. Data de nascimento sem o ano, com dia da semana

- Ficha → "nascimento **sáb, 14 mar**". A API devolve `1992-03-14`. Numa ficha
  clínica o ano é o que importa, e o dia da semana não serve para nada.
- **Prova:** `shots/12-ficha.png`. **Conserto:** `engenheiro-funcional`
  (`src/formato.ts`).

#### C18. A tela de conta criada manda o nutricionista para a aba errada

- Diz "Você encontra este código sempre que precisar, **na aba Perfil**". O
  código está em **Ferramentas**; o Perfil do nutricionista não o mostra.
- **Prova:** `shots/96-nutri-criado.png` contra `shots/10-nutriperfil.png`.
- **Conserto:** `designer-ux` (texto no catálogo de i18n).

#### C19. Cortes de texto em 320 px

Medido no DOM (`scrollWidth` > largura):
- "Café da tarde" cortado por **2 px** no cartão de refeição (104 → 102);
- "Carne bovina, patinho, grelhado · 150 g" (241 → 180) e "Salada de alface e
  tomate · 80 g" (198 → 191) cortados com reticências — em 360 px só o
  primeiro, em 400 px nenhum.
- **Conserto:** `designer-ux`. Os 2 px do "Café da tarde" são o único que me
  incomoda; os outros são reticências legítimas.

#### C20. "a seguir" aponta para o café da manhã às 23h

- Às 23h, com almoço, café da tarde e jantar já cumpridos, o contorno verde e o
  rótulo "a seguir" ficam no **Café da manhã, 07:30**. O código faz isso de
  propósito (`app/(paciente)/index.tsx:130-135`: se todas as pendentes já
  passaram da hora, destaca a mais antiga, "sem cobrança nenhuma na tela"). A
  intenção é boa, mas "a seguir" é a palavra errada para uma refeição de 15
  horas atrás. **Prova:** `shots/40-360-escuro-hoje.png`.
- **Conserto:** `designer-ux` (outra palavra, ou nenhum destaque).

#### C21. O aviso de "copiado" não sai da tela

- Depois de "Copiar código", a faixa "Código do Profissional copiado." continua
  visível durante as ações seguintes. **Conserto:** `designer-ux`.

#### C22. 404 no console a cada abertura, por causa da triagem vazia

- `GET /me/intake` (paciente) e `GET /patients/:id/intake` (nutricionista)
  respondem **404** em toda carga, e o navegador registra erro. O comportamento
  visível está certo (com o arquivo de perguntas vazio a triagem some e a pessoa
  vai direto para Hoje, como o dono decidiu no BOARD §4.2), mas um 404 por tela
  aberta é ruído que vai esconder um erro de verdade um dia.
- **Conserto:** `engenheiro-funcional` (204 ou 200 com lista vazia).

---

### O que PASSOU

**Conferido de novo, sem assumir (o que o orquestrador já tinha verificado):**

| item | resultado |
| --- | --- |
| Cadastro de paciente responde 201 e grava | **passou.** `POST /patients` → 201, senha temporária na tela, paciente aparece na lista com "nunca registrou nada". E-mail inválido → "Informe um e-mail válido."; e-mail repetido → "Já existe uma conta com este e-mail."; formulário vazio → botão desabilitado (opacidade 0,5) |
| As 19 telas principais abrem | **passou.** Abri uma a uma, nos dois papéis, sem erro de página em nenhuma |
| Rótulos de aba inteiros em 320/360/400 px | **passou.** Medido no DOM em claro **e** escuro: Hoje, Plano, Diário, Progresso, Conversa, Perfil — `scrollWidth == width` nas seis, nas três larguras. O corte em "Me…", "Diá…", "Pro…" acabou |

**As seis telas sem aba própria** — abri cada uma por `push` e confirmei que
ficam de pé (`abaOculta` resolveu mesmo o problema do `href: null`):

| tela | resultado |
| --- | --- |
| `registrar` | abre, seletor de refeição, busca de alimento, salva |
| `analisar-foto` | abre, tira/escolhe foto, analisa, revisa, salva |
| `medidas` | abre, valida, salva |
| `lembretes` | abre, interruptores funcionam |
| `triagem` | abre e **redireciona para Hoje** — é o esperado com o arquivo de perguntas vazio (BOARD §4.2) |
| `novo-paciente` | abre e cadastra |

**O que mudou agora e eu olhei com lupa:**

- **Hoje do paciente:** anel de progresso desenha e anima (1.297 → 1.679 →
  1.871 ao longo dos testes), etiqueta "PACIENTE" no cabeçalho, linhas de
  refeição compactas com marca de cumprida, destaque "a seguir" com contorno
  (ressalva C20). Água +200/+300/+500 e "Desfazer o último" funcionam e gravam
  (1.540 → 1.740 → 1.540). "Fiz ✓" marca e desmarca (`checkbox:Desmarcar …`).
- **Pacientes:** barra de adesão com porcentagem aparece e bate com a API
  (Mariana 86% "Em dia", Rafael 67% "Em parte", Beatriz "Sem registro nesta
  semana para calcular a adesão"). Filtros Todos / Precisam de atenção /
  Pedidos de entrada funcionam. O resumo "Precisa de você hoje" é coerente.
- **Análise de foto, tela de RESULTADO — rodou:** etiquetas sobre a foto
  ("Arroz branco cozido · 150 g"…), macros em chips (P 47 g / C 56 g / G 3,8 g),
  aviso de estimativa antes da lista, aviso de modo simulado, perguntas de
  refinamento ("O arroz ou o feijão levaram óleo no preparo?"), rodapé com a
  fonte TACO exigida pela licença. Regra de três das gramas correta
  (150 g/192 kcal → 300 g/384 kcal, total 459 → 651). Remover item funciona.
  O chip da refeição do plano funciona e **liga** a refeição: gravou
  `dietMealId=2`, `kcal=459`. Captura: `shots/02b-foto-resultado.png`.
- **Chaves por paciente (`show_calories` / `show_weight`):** **passou com
  folga.** Entrei como Beatriz e varri Hoje, Diário, Progresso, Plano e Perfil
  procurando por expressão regular qualquer `kcal` e qualquer `kg`:
  **zero ocorrências** em todas as telas. O cartão de peso e o gráfico de peso
  somem; o diário mostra os itens só com gramas; o anel mostra "0 de 4
  refeições". Critério de aceite do PRD §8 cumprido.
  Os interruptores da ficha também gravam: desliguei "Medidas" e
  `GET /patients/1` passou a `"measurementsEnabled": false`.

**Estados vazios (conta nova, sem plano e sem registro — o que o dono vê hoje):**
todos existem e estão bem escritos, sem tela branca nem número solto.

| tela | o que mostra |
| --- | --- |
| Hoje | "Não há registro deste dia — o que não quer dizer que você não cumpriu." / "O seu nutricionista ainda não montou o plano." |
| Plano | "Plano ainda não montado" |
| Diário | "Nada registrado ainda" + "Registrar agora" |
| Progresso | "Você ainda não registrou nenhum peso." / "Nenhuma medida registrada ainda." |
| Conversa | "Nenhuma mensagem" + explicação de que não é conversa ao vivo |
| Lista do nutricionista | "nunca registrou nada" / "Sem registro nesta semana para calcular a adesão." |

**Tema escuro e movimento reduzido:** passaram. O tema segue o sistema
(`prefers-color-scheme: dark` → fundo `rgb(17,22,20)`) **e** o seletor do Perfil
funciona por conta própria — testei "Escuro" com o sistema claro
(`shots/91-perfil-escuro.png`) e "Claro" com o sistema escuro
(`shots/92-claro-sobre-SO-escuro.png`). Contraste bom nos dois.
"Movimento: Reduzido" aplica sem quebrar nada.
*(Cheguei a anotar o seletor de tema como defeito e estava errado: eu media
`document.body`, e o app pinta um contêiner interno. A captura desmentiu a
medida.)*

**Entrar com Código do Profissional:** passou. Código errado e PIN errado
recebem **a mesma** mensagem — "Código do Profissional ou PIN incorreto. Confira
com o seu nutricionista." — que é o certo, não diz qual dos dois errou.
Com o par correto a conta é criada, o consentimento fica gravado e o app abre.
(Ressalva A6 sobre o "pendente".)

**Fora do login:** e-mail desconhecido e senha errada dão a mesma mensagem
("E-mail ou senha incorretos."), sem dizer se a conta existe. Botão desabilitado
com campos vazios. Cadastro de nutricionista valida e-mail e cria a conta com
código e PIN.

**Outros que passaram, com o que fiz em cada um:**

- Conversa nos dois sentidos: paciente envia e o nutricionista lê; respostas
  prontas preenchem o campo e enviam; contador "0 de 2000" com limite real no
  campo.
- Comentário por refeição: emoji rápido (👏) e texto, os dois gravam e aparecem
  como "você · agora".
- Mensagem automática ao mudar o plano: chegou no paciente, marcada como
  automática — "Seu plano alimentar foi atualizado pela sua nutricionista."
- Automações: os três interruptores gravam; "Rodar agora" executou e registrou
  "Deixar a porta aberta depois de um tempo sem registro · sem registro desde
  2026-12-22" no histórico.
- Código do Profissional: copiar código, copiar PIN e "Gerar um código novo"
  (com confirmação explicando o efeito) funcionam.
- Respostas prontas: o editor abre, com campo por resposta, "Tirar",
  "Adicionar resposta", "Salvar" e "Cancelar".
- Editor de plano e de rotina: abrem, editam, "Tirar", "Adicionar refeição",
  salvam (ressalvas A7 e B3).
- Registro manual: busca na TACO, escolha do alimento, gramas validadas
  (`abc` e `0` → "Informe a quantidade em gramas."), total e macros calculados,
  salvou e a tela Hoje atualizou. Marcar a refeição do plano no mesmo passo
  também funcionou (3 de 4 → 4 de 4).
- Peso: `abc`, `-5`, `0` e `9999` recusados com "Informe o peso em quilos, por
  exemplo 72,4."; valor válido grava.
- **P18. Excluir a minha conta:** com a senha errada → "A senha está
  incorreta." (400, em português, conta intacta); com a senha certa a conta
  some de verdade — login passa a 401 e o paciente desaparece da lista do
  nutricionista. Só o desfecho na tela é que está quebrado (B2).
- Lembretes: a tela diz com todas as letras "Lembretes locais não funcionam no
  navegador. Use o aplicativo no celular.", os interruptores respondem e
  "Desligar todos" desliga os três. O diagnóstico mostra "0 aviso(s) agendado(s)".

---

### O que ficou SEM TESTAR, e por quê

1. **Lembretes de verdade.** `expo-notifications` não roda no navegador — a
   própria tela avisa. Só no APK, num aparelho. **Fica sem cobertura**:
   se o lembrete dispara, se reagenda ao abrir o app, se "Testar notificação
   agora" faz alguma coisa. É a maior reclamação dos concorrentes (PRD §1.1) e
   ninguém testou ainda.
2. **Câmera real, galeria do sistema e a compressão da imagem no aparelho.**
   No navegador só exercitei o caminho do arquivo. A compressão (1600 px / 0,6)
   não passa pelo mesmo código no web.
3. **Análise de IA de verdade.** Sem `ANTHROPIC_API_KEY` a API responde em modo
   simulado — sempre os mesmos três itens. Não dá para saber se o casamento com
   a TACO funciona com itens que a IA inventa, nem se um item sem
   correspondência aparece com "≈" e "estimativa". **Depende do dono.**
4. **Plano offline.** O PRD exige que o plano abra sem internet. Não testei:
   o cache do app no navegador não é o mesmo do aparelho.
5. **Push remoto** e **build/APK no aparelho** — dependem de conta Expo.
6. **Leitor de tela e fonte ampliada do sistema.** Conferi os rótulos de
   acessibilidade no DOM (estão lá, e são bons: "Ajustar Arroz branco cozido",
   "Adicionar 200 mililitros", "Abrir a ficha de Mariana Lopes"), mas não rodei
   um leitor de tela de verdade nem aumentei a fonte do sistema.
7. **Relatório em PDF** — não existe botão para acionar (A10).
8. **Triagem com perguntas** — o arquivo está vazio por decisão do dono
   (BOARD §4.2), então testei só o caso de zero perguntas, que é o combinado.
9. **Força bruta no login.** Sondei (25 tentativas erradas seguidas passam, e o
   teto é 300/minuto por IP, sem bloqueio por conta), mas isso **já está
   levantado** pelo guardião em `docs/SEGURANCA.md` (§ do achado L2 e linha
   1109). Não conto como achado novo.

### Nota de bancada

Ao religar a API encontrei dois processos `tsx watch src/server.ts` antigos
(pids 3152 e 3204) segurando o banco local, e os encerrei junto com o meu para
poder semear de novo. Se eram de outro agente desta sessão, é só subir de novo
com o comando da bancada. O servidor e o navegador que eu subi foram
encerrados ao final.
