# Relatório do Fiscal de Qualidade

Histórico por rodada, a mais nova no topo. Nada aqui é relatório de agente
copiado: cada linha tem o comando que eu rodei e a saída que eu vi.

---

# PORTÃO 11 — Rodada 10 (30/12/2026) · o portão da API

Commits auditados: **`a57c47f..df2b694`** (6 commits do engenheiro + 1 do
designer, sobre os 7 que eu já tinha auditado). Nenhuma dependência nova
(uma removida: `@expo-google-fonts/inter`). `app/app.json` intocado.

Contexto irreversível quando eu peguei o portão: o conserto do app **já estava
publicado** (manifesto `5a448fa6`, site `ba2b43a`) e as migrações **11, 12 e 13
já estavam aplicadas no banco de produção**. Só a API não foi publicada.

## Veredito

**APROVADA COM RESSALVAS. Publicar a API: LIBERADO.** Nenhum ❌ em item [M];
`npm run check` verde; nada de segurança crítico ou alto aberto. Três
ressalvas para a rodada seguinte (P1 abaixo é a única que eu cobro antes de
mais código novo).

- `npm run check` **VERDE** (os 2 avisos conhecidos), do zero, por mim.
- `npx expo export` limpo nos dois alvos: **android** `entry-7bc1f302….hbc`,
  4.933.286 B; **web** 200 no `index.html`.
- API de verdade subida (`tsx src/server.ts`, porta 4311), semeada
  (`seed` + `import:foods`, 597 alimentos) e exercitada por `curl`.
- **Reprodução do P1 refeita no navegador de verdade** (Chrome 158 por CDP,
  320 px, nos dois papéis, sem recarregar): **o conserto do designer
  funciona.** §1.
- **P5 confere no número**: mutante 1 derruba 2 testes, mutante 2 derruba 1. §4.
- **P7 e P8 conferem.** Não consegui mais fazer o texto livre errar calado. §6.
- **O achado que ninguém pediu: as 5 rotas novas não têm UM consumidor no
  app.** §8. É o que mais pesa nesta rodada.

## O quadro que eu rodei

```
api:testes ok (572 testes, 39 arquivos) · api:tipos ok · api:build ok
borda:{tipos,fumaca} ok · api:semente ok · api:eval ok
app:testes ok · app:tipos ok · app:lint ok · app:textos ok
api:automacoes ok · app:marca ok · api:documento ok · api:alimentos ok
atualizacoes:{testes,tipos,apk} ok · api:auditoria ok
app:expo-doctor AVISO (18/20; as 2 exigem exp.host)
app:auditoria AVISO (domutils alto, minimatch moderado)  → VERDE (2 avisos)
```

Nenhum `TODO`, nenhum `console.log`, nenhum `skip`/`only`, nenhum
`@ts-ignore`, nenhum segredo nos 7 commits. Nada editado fora da área do dono.

---

## §1 · P1 — a reprodução, refeita (✅ VERIFICADO)

Chrome 158 por CDP, viewport 320×780, build web real apontando para a API
real, cliques de mouse de verdade (`Input.dispatchMouseEvent`), lendo
`getComputedStyle` e `scrollWidth`/`clientWidth` do DOM.

**Nutricionista, 320 px** — engrenagem → Acessibilidade → "Muito maior" →
tocar a aba Ferramentas, **sem recarregar**:

```
1. como estava           Pacientes   fs=14px maxW=66px  textoW=66    CORTADO=false
   escolhi "Muito maior"             Tamanho em vigor: 1,30× o normal
3. depois de TOCAR a aba Ferramentas fs=18px maxW=110px textoW=109,8 CORTADO=false
4. depois de RECARREGAR  Ferramentas fs=18px maxW=110px textoW=109,8 CORTADO=false
```

Compare com o que eu li no build publicado da Rodada 9:
`fs=18px maxWidth=85px texto=85 CORTADO (110/85)`. **A catraca morreu**, e o
passo 3 agora é idêntico ao passo 4 — recarregar deixou de ser necessário.
A volta (1,30 → 1,00) também propaga no mesmo gesto.

### O insumo que muda o leiaute e NÃO entra na assinatura (🟡 P1 da rodada)

Ataquei a construção nova pedindo exatamente o que o orquestrador pediu, e
achei um:

> **A escala de fonte do APARELHO (`fontScale`) não entra na chave.**

A chave guarda `tamanhoDaFonte = useFonteEscalada(14, 1.3)`, que é
`round(14 × fatorDoTextoDoApp)` — o fator que o **app** acrescenta. Mas o
`<Text>` multiplica esse valor **de novo** pelo `fontScale` do sistema
(limitado por `maxFontSizeMultiplier={1.3}`). O que é desenhado é
`tamanhoDaFonte × min(fontScale; 1,3)`, e só o primeiro fator está na chave.

Com a chave do app em **"Do aparelho"** (que é o padrão,
`ACESSIBILIDADE_PADRAO.texto = 'sistema'`), `fatorDoTextoDoApp` devolve 1 para
**qualquer** `fontScale`, e `planoDaPilula` não usa escala nenhuma no cálculo
de `espacoParaORotulo`. Medido por sonda, com os módulos de produção:

```
sistema=1.00 escolha=sistema -> fonte=14 DESENHADO=14.00 espaco=147 chave igual a 1.0? SIM
sistema=1.15 escolha=sistema -> fonte=14 DESENHADO=16.10 espaco=147 chave igual a 1.0? SIM
sistema=1.25 escolha=sistema -> fonte=14 DESENHADO=17.50 espaco=147 chave igual a 1.0? SIM
sistema=1.30 escolha=sistema -> fonte=14 DESENHADO=18.20 espaco=147 chave igual a 1.0? SIM
sistema=2.00 escolha=sistema -> fonte=14 DESENHADO=18.20 espaco=147 chave igual a 1.0? SIM
```

`chaveDaMedicao` devolve **a mesma string** para 14 px desenhados e para 18,2 px
desenhados. São as condições exatas da catraca publicada — teto velho, texto
cortado dentro dele, `onLayout` devolvendo o próprio teto —, só que pela
chave do APARELHO em vez da chave do app.

**O que eu NÃO afirmo:** que isso aparece no Android. Não há `app/android/`
(fluxo gerenciado) e o modelo do Expo não lista `fontScale` em
`configChanges`, então o Android provavelmente recria a Activity e remonta a
árvore, mascarando o defeito; na web o `fontScale` do RN é sempre 1. **O caso
vivo é o iOS** (Dynamic Type muda em tempo real, sem remontar) — e é
exatamente o aparelho que eu não tenho aqui. **Não verificado em aparelho.**

O conserto é de uma linha e é o que o próprio comentário do módulo já diz que
está fazendo ("o `fontSize` em pixels já resolvido… é ele que o `Text`
recebe" — recebe, e multiplica de novo): pôr na chave o tamanho **aplicado**,
`tamanhoDoRotulo × min(fontScale; tetoDeMoldura.aba)`. Dono: designer. P1.

### A catraca que sobrou, na direção de encolher (🟡 P3)

No papel do paciente, 320 px, "Muito maior", tocando Progresso:

```
3. SEM recarregar       Progresso fs=18px maxW=77px textoW=77 CORTADO=true
4. depois de RECARREGAR Progresso fs=18px maxW=73px textoW=73 CORTADO=true
```

Duas coisas. A primeira é o defeito do §2. A segunda é que **o mesmo mundo dá
77 px ao vivo e 73 px depois de recarregar**: com o texto cortado, o
`onLayout` reporta a largura do texto JÁ com reticências (73), `aplicarMedicao`
guarda esse 73 e `tetoDoRotulo` passa a devolver `min(73; 77) = 73`. A caixa
só encolhe, nunca volta, e a medição guardada deixa de ser função só do mundo
— há dependência de caminho, que é justamente o que a assinatura existe para
eliminar. Cosmético hoje (4 px num rótulo que já estava truncado), mas é o
mesmo mecanismo. Dono: designer. P3.

---

## §2 · A divergência dos 85 px — JULGADA, e é ele que erra (❌)

Ele registrou contra mim que eu li `maxWidth=85px` em "320 px" enquanto o
`planoDaPilula` dá 77 px nessa largura, e suspeitou de pixels da moldura do meu
iframe. **Não são pixels de iframe: ele usou o número de destinos errado.**

```
destinos=3 (nutricionista) largura=320 -> espacoParaORotulo=121
destinos=4 (paciente)      largura=320 -> espacoParaORotulo= 77
PIOR_ROTULO = { nutricionista: 85 ("Ferramentas"), paciente: 69 ("Progresso") }
```

"Ferramentas" é rótulo da barra da **nutricionista**, que tem **3** destinos
(`destinosDoNutricionista()`: Pacientes, Atividade, Ferramentas) e portanto
**121 px** de espaço em 320. `min(85; 121) = 85` — o 85 que eu li é a medição
do texto, não o espaço, e bate exatamente. Os 77 px dele são a barra do
**paciente**, de 4 destinos. E o Chrome de agora confirma sem iframe nenhum,
em 320 px limpos: `Pacientes maxW=66px`, `Ferramentas maxW=85px`,
`Ferramentas (1,30×) maxW=110px`. **Nenhum pixel sobrando em lugar nenhum.**

Consequência: **a afirmação dele de que "num 320 px real 'Ferramentas' já sai
com reticências na letra normal" é falsa.** Eu medi: `CORTADO=false`. O mesmo
vale para "Progresso" na letra normal (`69 ≤ 77`).

**O defeito existe, mas é outro, e é no papel do paciente:** 320 px +
"Muito maior" → `Progresso` cortado (§1). E aí ele tem razão no essencial:
**o caminho é o piso, não a catraca.** A conta: `soIcones` exige
`espaco < PISO_DO_ROTULO × 1,3`, isto é `77 < 72,8` → falso por 4,2 px. Subir
`PISO_DO_ROTULO` de 56 para **60** faz a barra do paciente virar só-ícones
nesse caso (`77 < 78` → verdadeiro) e **não mexe em mais nada** que eu tenha
conseguido encontrar: na letra normal o piso é 60 contra 77 e 121 de espaço, e
em 360 px o paciente tem 117. Dono: designer. P2.

---

## §3 · A recusa da biblioteca de renderização — o fato é verdadeiro, o
## argumento só fica de pé pela segunda metade (✅/🟡)

Conferido, não aceito de relatório:

```
expo 58.1.2 · expo/bundledNativeModules.json: 124 entradas
entradas que casam com testing/test-renderer/jest: ['jest-expo']
```

**O fato é exato**: não há `@testing-library/*` nem `react-test-renderer`.
Mas ausência do `bundledNativeModules.json` não é proibição — `vitest`, que o
app usa hoje, também não está lá. O que sustenta a escolha é a **segunda**
metade do argumento dele, que eu confirmo: os testes do app rodam em vitest,
ambiente `node`, `include: ['src/**/*.test.ts']`; trazer a biblioteca pediria
`react-test-renderer` + transformação de `.tsx` + um segundo runner ou ponte
jest→vitest. **Escolha aprovada**, com o motivo certo.

### A trava dos campos: funciona, mas quem morde é o `tsc`, não o teste

Ataquei acrescentando um campo, como pedido:

| o que eu fiz | `vitest` | `tsc` |
|---|---|---|
| campo **obrigatório** `negrito: boolean` no tipo | **17/17 PASSA** | **falha**, 6 erros |
| …e depois acertei os fixtures para compilar | **FALHA** (`toHaveLength(5)` → 6) | ok |
| campo **opcional** `negrito?: boolean` no tipo | **17/17 passa** | **passa** |

Duas conclusões honestas. (a) A trava **existe e fecha** para campo
obrigatório — mas o primeiro a morder é o typecheck, e o teste só morde depois
que alguém conserta os fixtures; quem ler o commit ("um teste percorre os
campos do próprio tipo") vai achar que é o teste. Na prática `npm run check`
roda os dois, então o portão fecha. (b) **Campo opcional passa calado pelos
dois.** Como o insumo novo que faltou é precisamente o que eu achei no §1 — e
seria opcional se alguém o acrescentasse com cuidado —, vale fechar:
`campos` deveria vir de uma lista derivada do tipo com
`satisfies Record<keyof InsumosDaMedicao, …>`, que quebra também no opcional.
Dono: designer. P3.

E o buraco de fundo continua lá: **a função é testada, o ponto de chamada
não.** O §1 é um defeito do ponto de chamada (qual lista de campos a
`barra-de-abas.tsx` monta), e nenhum dos 17 casos podia pegá-lo.

---

## §4 · P5 — as duas portas do desfazer (✅ VERIFICADO, os números batem)

Base: **572 testes, 39 arquivos, todos verdes.** Apaguei cada linha e rodei a
suíte INTEIRA:

```
mutante 1 — apaga `if (!linha || linha.patient_id !== patient.id) …`  (me.ts:607)
  → 2 falhas: "recibo que não existe responde 404"
              "recibo de OUTRO paciente não se desfaz nem quando fui eu quem removeu"
mutante 2 — apaga `if (linha.actor_user_id !== patient.user_id) …`    (me.ts:608)
  → 1 falha: "recibo MEU removido por OUTRA pessoa não se desfaz pela minha mão"
```

**2 e 1, exatamente como ele declarou.** Confirmei também a variante
intermediária (tirar só a comparação de `patient_id`, mantendo `!linha`):
1 falha. Cada uma das duas condições independentes está coberta por pelo menos
um teste que morre sem ela. O P5 está **fechado**.

---

## §5 · O `/health` — ataquei os três estados e achei um quarto que falta (🟡)

Rodado contra a API de verdade e contra bancos montados à mão.

| estado | resposta | veredito |
|---|---|---|
| banco em dia (13/13) | `ok:true`, `database:"ok"`, `esquema{13,13,[]}` | ✅ |
| banco atrás (10, código 13) | `ok:false`, `database:"esquema-desatualizado"`, `faltando:[11,12,13]`, aviso em português com `npm run migrate` | ✅ |
| migrar com a API no ar | fica verde sozinho, sem reiniciar | ✅ |
| **buraco no meio** (12 ausente, 13 presente) | `ok:false`, `aplicada:13`, `faltando:[12]` | ✅ usa pertinência, não `max` — robusto |
| **banco À FRENTE** (99 aplicada, código exige 13) | `ok:true`, `database:"ok"`, `esquema{exigida:13, aplicada:99, faltando:[]}`, **sem aviso** | 🟡 **falta o quarto estado** |

O `curl` real, agora:

```
{"ok":true,"env":"development","database":"ok",
 "esquema":{"exigida":13,"aplicada":13,"faltando":[]},"esquemaAvisos":[], …}
```

**Sobre o caso de agora (código velho × banco 13):** o bundle que está no ar
não tem `conferirEsquema` — o `/health` dele devolve o formato antigo, sem a
chave `esquema`. Então, hoje, **a ausência do campo `esquema` na resposta é a
prova de que a API nova não subiu**, e é assim que dá para conferir sem
adivinhar. Acerta por omissão, não por desenho.

O que falta: `aplicada > exigida` é relatado como verde e sem aviso. É o
estado de um **rollback** da API (voltar o bundle com o banco adiantado), que é
justamente a manobra de emergência em que o `/health` precisaria falar. Os
números aparecem (dá para ver 99 > 13 a olho), então é diagnosticável — mas não
é gritado. Dono: engenheiro. P3.

Dois detalhes menores: (a) `conferirEsquema` engole qualquer erro do `SELECT`
e devolve "falta tudo", então uma queda transitória do banco nessa consulta
vira "esquema-desatualizado" em vez de `database:"erro"` — erra para o lado
seguro, mas mente sobre a causa; (b) o `/health` passou a custar uma consulta
a mais por chamada.

---

## §6 · P6 — o expurgo de carona: o desenho está certo e a conta de latência
## está errada (🟡 P2)

O que eu confirmo: `tomarOServico` é um `UPDATE` condicionado sem `SELECT`
antes, e as três condições se sustentam — processo que morre no meio não é
retomado antes dos 15 min (`started_at` recente e `finished_at` anterior a ele
reprovam as duas tentativas), e dois processos simultâneos resolvem-se pelo
bloqueio de linha do Postgres. A fila de fotos tem a ordem certa (apaga no
balde → só então sai da fila) e **não sofre bloqueio de cabeça de fila**:
`ORDER BY attempts ASC, queued_at ASC` manda a foto problemática para o fim.
O balde que recusa para sempre insiste em vez de desistir, com o motivo
guardado e **sem o nome do arquivo no log** (§4/A2 respeitado). Ele tem razão
em dizer que não precisa de `pg_cron` nem de nada no painel.

**O que eu ataquei e quebrou:** o gancho é `await`ado dentro do `onRequest`.
Medido, com um balde que leva 300 ms por arquivo e 20 fotos na fila
(`MANUTENCAO_MAX_FOTOS=20`, o padrão), apagando em série:

```
GET /health  →  200, mas a requisição levou 6.085 ms
```

Uma requisição por hora e por processo **paga a manutenção inteira**. Com um
balde a 500 ms por arquivo são 10 s, que é o teto de função de borda em várias
hospedagens: aí não é "manutenção que falha não derruba ninguém" — é a
requisição de uma pessoa estourando. E a vítima mais provável é o próprio
`/health`, que é o que um monitor de disponibilidade bate: **o monitor pode
acusar a API de fora do ar por causa da manutenção que ele mesmo disparou.**
Conserto: não esperar pelo gancho (disparar e `.catch`), ou cercá-lo com um
`Promise.race` de timeout, ou baixar `maxFotos` para 3. Dono: engenheiro. P2.

**O risco do consultório parado: real e não mitigado.** O desenho depende de
tráfego existir. O próprio módulo manda o leitor para
`docs/OPERACAO.md` — **esse arquivo não existe** (`find . -name 'OPERACAO*'`
não devolve nada, e `PUBLICAR.md` não fala em `pg_cron` nem em ping externo).
A mitigação documentada é vapor. Na prática, um consultório sem nenhuma
requisição por semanas guarda dado que a titular mandou apagar — que é
exatamente a promessa da LGPD que esta rodada existe para cumprir. Para o
risco acabar basta uma linha no `PUBLICAR.md`: um `cron-job.org` batendo
`/health` de hora em hora. Dono: engenheiro. P2.

Detalhe: `idx_fotos_a_apagar` indexa só `queued_at`, mas a consulta ordena por
`attempts, queued_at`. Irrelevante nesta escala.

---

## §7 · P7 e P8 — exercitados por `curl` na API de verdade (✅)

**P7, a frase de hoje** (`POST /me/analyze-text`, base TACO com 597
alimentos):

```
"pão, manteiga, café e leite"
  ITEM 'pão'      -> 'Pão, trigo, francês'  100g  escore=1     incerto=false
  ITEM 'manteiga' -> 'Manteiga, com sal'     10g  escore=1     incerto=false
  ITEM 'café'     -> 'Café, infusão 10%'    200g  escore=1     incerto=false
  ITEM 'leite'    -> 'Chocolate, ao leite'   30g  escore=0,78  incerto=TRUE
      "O nome casou por pouco com Chocolate, ao leite. Confira se é isso."
```

Os quatro voltam, e o erro que era o meu achado — "leite" virando chocolate
**calado** — agora vem marcado, com a frase pronta e `confidence` baixo.
**Tentei de novo fazê-lo errar calado e não consegui.** 25 frases: nenhum
pedaço do texto sumiu sem aparecer como item ou como `naoReconhecido`; todo
casamento duvidoso veio marcado (`doce`→Batata doce, `sal`→Manteiga com sal,
`queijo`→Omelete de queijo, `salada`→Alface, `água`→Coco água de, `massa`→
Pastel massa, `carne`, `mel`, `chá`, `biscoito`, `verde`, `molho` — todos
`incerto=true`); os casamentos com escore 1 que passam sem marca são
defensáveis (`óleo`→Óleo de soja, `açúcar`→Açúcar cristal, `refrigerante`→
Refrigerante tipo cola, `suco de laranja`→Laranja baía suco, `2 ovos`,
`uma banana`). O que não existe na base sai como não reconhecido e fora de
conta nenhuma (`granola`, `pizza de calabresa`, `macarrão à bolonhesa`,
`bolo de chocolate`, `um copo de leite`). **P7 fechado.**

Ressalva de cadeia, não da rota: o `incerto` é uma marca que **alguma tela tem
de respeitar**, e o servidor não impede que `POST /me/meals/from-analysis`
grave um item marcado. Hoje é teórico, porque não há tela (§8).

**P8, os tetos** — todos medidos no limite e um passo além:

| teto | no limite | um passo além |
|---|---|---|
| chave do item | 80 → **200** | 81 → **400** |
| semana para trás | −26 → **200** | −27 → **400** "fora do período" |
| semana para frente | +8 → **200** | +9 → **400** "fora do período" |
| marcações na semana | 199 → 200 | a 200ª → **400** "é o limite" |

E a porta de saída funciona: **no teto, desmarcar ainda responde 200**, e
depois de desmarcar dá para marcar outro. Exatamente como descrito.

Um detalhe para a tela: a chave de 81 caracteres responde em **inglês cru do
Zod** — `"Too big: expected string to have <=80 characters"` —, ao contrário
de todo o resto da API. Vale ver se o tratador de erro vaza isso em qualquer
validação com campo. Dono: engenheiro. P3.

---

## §8 · O que eu achei sem ninguém pedir: a API desta rodada não tem
## consumidor (❌ — o achado principal)

As cinco rotas novas de paciente, cruzadas contra `app/src` e `app/app`:

```
GET  /me/removals             → 0 chamadas no app
POST /me/removals/:id/undo    → 0 chamadas no app
POST /me/analyze-text         → 0 chamadas no app
GET  /me/shopping-list        → 0 chamadas no app
POST /me/shopping-list/check  → 0 chamadas no app
```

Zero. `grep` por `removals`, `shopping-list`, `analyze-text`, `incerto`,
`motivoDaIncerteza`, `naoReconhecidos` em todo o app: **nenhuma ocorrência**.
Não há tela de registro por texto (`registrar.tsx` é busca na base, à mão),
não há tela de lista de compras, não há "desfazer" em lugar nenhum. O desfazer
com recibo (o assunto do P5), a lista de compras (o P8) e o texto livre (o P7)
existem só no servidor.

Isso muda duas coisas. (a) **O portão não deve ser lido como "a rodada está
pronta":** o paciente não ganha nada de novo ao subir isto. (b) Paradoxalmente,
**reduz o risco de publicar a API a quase zero** — ver §9.

A única mudança de comportamento que o app **no ar** vai sentir é
`DELETE /me/meals/:id`, que deixa de apagar na hora e passa a ser remoção
lógica com recibo de 72 h. Para o usuário, igual (some da tela); por baixo, a
linha fica guardada 72 h e depois é expurgada — se houver tráfego (§6).

Para a rodada seguinte, com dono: **a cadeia de entrega parou no servidor.**
Ou entram as telas, ou as rotas ficam declaradas como "não publicadas" para
ninguém contar com elas. Dono: orquestrador decide; designer + engenheiro
executam. P2.

---

## §9 · A pergunta que decide a publicação

> Posso subir o bundle novo com o banco já em 13?

**Pode. Risco baixo, e é a opção melhor das duas.**

As três migrações são **puramente aditivas** — li o DDL: duas colunas
`timestamptz` **nulas** (`meal_logs.deleted_at`, `weight_logs.deleted_at`),
quatro tabelas novas (`removal_receipts`, `shopping_checks`,
`maintenance_jobs`, `photo_deletions`), índices e `ENABLE ROW LEVEL SECURITY`
sem políticas (o padrão das outras 30 tabelas). Nenhum `DROP`, nenhum
`RENAME`, nenhum `NOT NULL` em tabela existente.

**Se você SUBIR:** `/health` fica `{"ok":true,"database":"ok","esquema":
{"exigida":13,"aplicada":13,"faltando":[]}}` — foi o que eu vi no `curl`. O
app no ar não chama nenhuma rota nova (§8), então não há superfície nova
exposta a ele. Muda: remoção de refeição vira lógica com recibo, e a
manutenção começa a rodar de carona — com o custo de latência do §6, que é a
razão de eu pedir P2 e não P3 nele. Conferir depois de subir, nesta ordem:
`esquema.faltando` vazio; uma requisição qualquer e, no log, nenhum
`manutenção periódica falhou`; o tempo de resposta do `/health` na primeira
chamada depois de uma hora parada.

**Se você NÃO subir:** nada quebra. O código velho não conhece `deleted_at`,
`DELETE` continua apagando de verdade, e as tabelas novas ficam vazias. Mas:
a LGPD continua como estava (o expurgo não existe no bundle no ar), o
`/health` continua mentindo "tudo bem" se um dia o banco ficar atrás, e você
fica com banco e código divergindo — que é o estado em que eu encontrei isto e
é o estado que custa caro na próxima emergência. **Não subir é o risco maior,
e ele é cumulativo.**

Recomendação: **suba**, com `MANUTENCAO_MAX_FOTOS=3` no painel até o P2 do §6
ser consertado. É uma variável de ambiente, não é código.

---

## Lista de problemas desta rodada

| # | o quê | onde | dono | prio |
|---|---|---|---|---|
| 1 | `fontScale` do aparelho não entra na `chaveDaMedicao`: a catraca continua possível pela chave do APARELHO | `app/src/ui/barra-de-abas.tsx:303-310`, `app/src/tema/medicao-do-rotulo.ts:70-93` | designer | **P1** |
| 2 | 320 px + "Muito maior", papel do paciente: `Progresso` sai cortado. O piso resolve (56 → 60) | `app/src/tema/pilula.ts` (`PISO_DO_ROTULO`) | designer | P2 |
| 3 | Manutenção `await`ada no `onRequest`: 6,085 s medidos numa requisição comum, balde a 300 ms × 20 fotos | `api/src/app.ts:118-134` | engenheiro | P2 |
| 4 | `docs/OPERACAO.md` não existe, e é onde o módulo diz estar a mitigação do consultório sem tráfego | `api/src/automations/manutencao.ts:30` | engenheiro | P2 |
| 5 | As 5 rotas novas não têm consumidor no app | §8 | orquestrador | P2 |
| 6 | Medição guardada encolhe com o texto já cortado e não volta: 77 px ao vivo × 73 px recarregado, mesmo mundo | `app/src/tema/medicao-do-rotulo.ts` (`aplicarMedicao`/`tetoDoRotulo`) | designer | P3 |
| 7 | Campo **opcional** novo em `InsumosDaMedicao` passa calado pelos 17 testes e pelo `tsc` | `app/src/tema/medicao-do-rotulo.test.ts:51` | designer | P3 |
| 8 | `/health` não tem estado para "banco à frente do código" (cenário de rollback) | `api/src/db/index.ts` (`conferirEsquema`) | engenheiro | P3 |
| 9 | Erro de validação com campo vaza mensagem do Zod em inglês | `api/src/app.ts` (tratador) + `/me/shopping-list/check` | engenheiro | P3 |
| 10 | Comentário "O esquema conferido na SUBIDA" ficou 50 linhas longe do código que documenta, com o bloco da manutenção inserido no meio | `api/src/app.ts:88-94` | engenheiro | P3 |

## O que eu NÃO verifiquei (e não vou chamar de ok)

- **iOS / Dynamic Type ao vivo.** É onde o P1 do §1 morde. Sem aparelho.
- **Android de verdade**: se a Activity é recriada em mudança de `fontScale`
  (o que mascararia o P1). Não há `app/android/` para eu ler o manifesto.
- **`app/+not-found.tsx`**: na web, rota desconhecida cai na tela inicial — a
  tela não chega a aparecer. No nativo, **não verificado**.
- **Balde do Supabase de verdade** (usei disco e memória), push, câmera.
- **Concorrência real de duas réplicas** do servidor: provei o `UPDATE`
  condicionado por leitura do SQL e pelos testes, não com dois processos
  disputando um Postgres de produção.


# PORTÃO 8 — Rodadas 12 e 13 (30/12/2026) · portão de publicação

Commits auditados: **`625d882..b16d122`** (9 commits, 55 arquivos, +4.260/−513).
Duas rodadas juntas: o conserto da abertura (que nasceu do meu P1 do Portão 7)
e a barra em pílula. Nenhuma dependência nova, nenhum arquivo da API tocado,
`app/app.json` intocado.

## Veredito

**APROVADA COM RESSALVAS. Publicação LIBERADA**, com uma condição de texto
(P1) antes de qualquer número chegar ao dono.

- `npm run check` **VERDE** (os 2 avisos conhecidos), rodado por mim do zero.
- `npx expo export --platform android` limpo — `entry-…​.hbc`, 4.846.445 B.
  `--platform web` limpo, 3,4 MB, `__DEV__=false` conferido dentro do pacote.
- API de verdade subida, semeada e exercitada por `curl` nos dois papéis.
- **Sonda própria** (CDP + Chrome, API DE VERDADE atrás de um proxy que
  atrasa, lendo `document.body.innerText` a cada 40 ms):
  `/tmp/…/sonda-fiscal.mjs`. Não usei a régua dele para conferir a régua dele.
- **Os números do engenheiro são honestos e reprodutíveis** (§1).
- **A promessa §19.2 é verdade** — testada com socket derrubado (§2).
- **`/dev/gallery` em produção: nenhum caminho. Bloqueio levantado** (§5).
- **A pílula: os cinco contrastes declarados batem no segundo decimal** (§4).
- **R4-1 e R4-2 estão certos no código e no runtime — e NÃO TÊM TESTE
  NENHUM.** Os três mutantes que eu plantei sobreviveram (§3). É a ressalva
  principal desta rodada.

## O quadro que eu rodei

```
api:testes ok · api:tipos ok · api:build ok · borda:{tipos,fumaca} ok
api:semente ok · api:eval ok · app:testes ok (181) · app:tipos ok · app:lint ok
app:textos ok · api:automacoes ok · app:marca ok · api:documento ok
api:alimentos ok · atualizacoes:{testes,tipos,apk} ok · api:auditoria ok
app:expo-doctor AVISO (18/20; as 2 exigem exp.host/api.expo.dev)
app:auditoria AVISO (domutils alto, minimatch moderado) → VERDE (2 avisos)
```

API em `localhost:3333`: `/health` 200. Fronteira conferida de novo:
`/me/today|/me/unread|/me/plan|/me/reminders` → paciente 200, nutricionista
**403**; `/patients|/patients/1` → nutricionista 200, paciente **403**;
sem token, **401** nos dois. `verifica-atualizacoes.mjs`: 208 conferências ok.

**Não verificado (e não é "ok"):** aparelho Android/iOS real, fps com o dedo na
tela, câmera, push, splash nativa, custo de decodificar `Ionicons.ttf` no
Hermes frio.

## 1. A abertura, remedida pela MINHA sonda — ✅ os números dele são reais

Export de produção servido contra a API de verdade, proxy atrasando cada
resposta, texto da tela lido a cada 40 ms. Instante em que o nome da pessoa e
os números do dia estão na tela:

| cenário | API 1,5 s | API 6 s | ele declarou |
| --- | --- | --- | --- |
| 2ª abertura (sessão + dia guardados) | **236 ms** | **183 ms** | 267/169 ms ✅ |
| 1ª de quem já entrou (sessão+identidade, sem cache) | **1.724 ms** | **6.216 ms** | 2.050/6.525 ms ✅ |
| token sem identidade guardada | 3.592 ms | **12.586 ms** | 12.550 ms ✅ |
| **primeiríssima abertura da vida do app (aparelho vazio)** | **410 ms** | **410 ms** | — |

Confirmado, com a minha régua: **para quem já usou o app, o conteúdo saiu do
caminho da rede.** 183 ms com a API em 6 s. A moldura (`primeira-tela`) sai
aos 137–168 ms e o conteúdo logo atrás — desta vez as duas coisas dizem a
mesma coisa, que era exatamente o que eu cobrei no Portão 7.

`primeira-tela` **se declara moldura em todo lugar** que eu encontrei:
`app/src/estado/abertura.ts:34`, `app/app/_layout.tsx:50`,
`scripts/medir-abertura.mjs:14`, `docs/ROTEIRO_DE_TESTE.md:665`,
`docs/DECISOES.md:504`, `docs/agentes/BOARD.md:1387`. Nenhum lugar restante
chama aquilo de conteúdo. ✅

### P1 — a tabela que o orquestrador repassou tem a MESMA doença de antes

A linha "**1ª da vida do app — 2.018 ms / 6.544 ms**" não existe. O que o
script mede e o que `docs/DECISOES.md` escreve, corretamente, é
"**1ª abertura de quem já entrou (sessão guardada, nada em cache)**".
São coisas diferentes, e a diferença importa para o teste do dono:

- a **primeiríssima** abertura da vida do app (aparelho vazio, que é o que o
  dono vai fazer ao instalar o APK) é a **tela de entrar, em 410 ms**, e não
  depende de rede nenhuma. Medido por mim, três vezes.
- os 6,5 s são de **outra** abertura: a de quem já entrou e ainda não tem o
  dia guardado. Acontece uma vez só, logo depois do primeiro login.

O documento do engenheiro está certo; o relato que subiu está errado. **É a
segunda vez que um número troca de nome no caminho até o dono** (a primeira
foi a moldura virar conteúdo, Portão 7). **Dono: orquestrador. Prioridade:
alta — corrigir ANTES de o dono ler.** Não é código.

### Os 6,5 s são irredutíveis? Quase — e há um pedaço que ninguém olhou

Medido: nesse cenário `/auth/me` e `/me/today` **já vão em paralelo**
(`sessao-confirmada` 6.141 ms, `primeiro-conteudo` 6.216 ms). Não há degrau em
série sobrando, e com o disco vazio não existe o que mostrar antes da primeira
resposta. Nesse sentido, sim: irredutível.

**O que ninguém olhou:** o caminho "token sem identidade" leva **12.586 ms**
com a API em 6 s, porque ali os dois pedidos são mesmo em série (tem de saber
o papel antes de montar a área). Quem cai nesse caminho? **Quem atualiza o app
com a sessão aberta** — ou seja, **todo testador que já tem o APK instalado,
na primeira abertura depois da publicação desta rodada.** Uma vez só, mas é a
primeira impressão de quem já está dentro. Está documentado em DECISOES.md
como decisão consciente ("adivinhar o papel mandaria gente para a área
errada"), e eu concordo com a decisão. Só precisa estar no roteiro do dono,
porque hoje não está.

## 2. §19.2, sem internet de verdade — ✅ verificado

Sessão e dia plantados, API respondendo, **socket derrubado** (`req.destroy()`,
não um 500 educado), página recarregada no mesmo Chrome:

```
sessao-guardada 103ms (token + identidade: mostra sem rede)
sessao-confirmada 126ms (sem resposta: segue com o guardado)
primeiro-conteudo 158ms (tela Hoje)
texto na tela aos 173 ms:
  "Olá, Mariana / PACIENTE / Hoje /
   Sem internet. Mostrando o seu dia como estava em qua, 30 dez, 14:03. /
   … Seu dia / Em dia / 1.297 de 1.700 kcal / 3 de 4 refeições do plano …"
```

A tarja está lá, com a data e a hora, **dentro** da `Tela` e acima do
conteúdo; a sessão não cai; o token e a identidade continuam no disco. Era
cartão de erro e virou o que o roteiro promete. É o primeiro teste que o dono
vai fazer, e ele passa.

## 3. R4-1 e R4-2 — ✅ no runtime, ❌ no teste. **A ressalva principal.**

### O que funciona (verificado por mim, no navegador)

- **401 com o aparelho CHEIO** (dia em cache, payload de lembretes, identidade,
  token): depois de `sessao-confirmada (recusada (401))` aos 1.629 ms, a tela
  cai em `/entrada/entrar` e o `localStorage` fica **`[]`** — vazio, as quatro
  chaves apagadas. R4-2 faz o que diz. ✅
- **401 sem cache**: idem, `guardado:[]`. ✅
- **rede caída**: a sessão **não** cai (§2). ✅
- O código de R4-1 está certo: `aindaVale()` é consultado **depois** do
  `await`, de dentro de um `ref`, e `sair()` chama `anotarSaida()` antes de
  limpar (`app/src/estado/sessao.tsx:216`, `:230-231`, `:312-313`).

### P2 — o teste não morre sem o conserto. **Três mutantes, três sobreviveram.**

O orquestrador pediu para ver o teste morrer. Ele não morre. Copiei `app/src`
e `app/app` para fora da árvore e rodei o vitest contra a cópia mutada:

| mutante | o que eu apaguei | resultado |
| --- | --- | --- |
| M1 | `if (!vigencia.current.aindaVale()) return;` (`sessao.tsx:216`) — **a guarda do R4-1 inteira** | **181/181 passaram** |
| M2 | `await esvaziarAparelho();` do ramo 401 (`sessao.tsx:231`) — **o conserto do R4-2 inteiro** | **181/181 passaram** |
| M3 | `anotarSaida()` + `esvaziarAparelho()` de `sair()` (`sessao.tsx:312-313`) | **181/181 passaram** |

A causa é estrutural e está à vista: **nenhum teste do app importa
`estado/sessao.tsx`.** `vigencia.test.ts` testa o ajudante puro — quatro casos,
todos corretos — mas ninguém testa que o provedor o **chama**. Hoje o que
sustenta R4-1 e R4-2 é leitura humana e a minha sonda; o `npm run check`
continuaria verde com as duas correções apagadas, e a próxima pessoa a mexer
em `confirmar()` não tem rede nenhuma embaixo.

Vale lembrar que **R4-1 nasceu como regressão da própria rodada que a
consertou**. Um conserto de regressão sem teste é um convite para a regressão
voltar.

**O conserto mais barato** (não é pedido de montar React no runner): extrair
de `confirmar()` as duas decisões para uma função pura ao lado de
`decidirHidratacao` — `o que fazer com a resposta da confirmação`, recebendo
`{resposta|erro, aindaVale}` e devolvendo `{aplicar}` / `{esvaziar}` /
`{ignorar}`. Aí M1, M2 e M3 morrem. **Dono: engenheiro. Prioridade: alta,
rodada seguinte.** Não bloqueia a publicação porque o comportamento de hoje
está verificado; bloqueia a próxima mexida nesse arquivo.

## 4. A pílula

### 4.1 Contraste — ✅ medido por mim, os cinco batem

Calculadora própria (WCAG 2.x, sRGB linearizado):

| par | ele declarou | eu medi |
| --- | --- | --- |
| `#1F7A4D` / `#E8F3EC` — cápsula ativa, claro | 4,67 | **4,67** ✅ |
| `#55BE86` / `#17291F` — cápsula ativa, escuro | 6,62 | **6,62** ✅ |
| `#55635B` / `#FFFFFF` — ícone em repouso, claro | 6,32 | **6,32** ✅ |
| `#7E8C85` / `#FFFFFF` — borda da pílula | 3,51 | **3,51** ✅ |
| `#B4451F` / `#FFFFFF` — ponto de mensagem nova | 5,51 | **5,51** ✅ |

Extras que eu medi e que ele não publicou: ícone em repouso no escuro 7,76;
rótulo do ativo sobre a pílula clara 5,32; borda no escuro 3,21.

Duas observações honestas:

- **O 4,14 que "reprovava" não é a pílula translúcida.** É `#1F7A4D` sobre
  `#CFE9DC`, isto é, a aurora **crua** — pílula 100% transparente. Com vidro de
  verdade (α entre 0,72 e 0,94) eu medi **4,72 a 4,83**, que **passa** no AA.
  A conclusão (opaca) continua certa — por causa do Android sem desfoque e por
  não depender do que rola por baixo —, mas **o motivo publicado está
  superestimado**. `docs/DESIGN.md:1290`. Dono: designer. Prioridade: baixa.
- **A borda contra o que está atrás.** Os 3,51 são da borda contra o
  **recheio da própria pílula**. O 1.4.11 olha o limite contra o que está do
  outro lado: contra `bruma` eu medi **3,26** e contra a aurora **3,12** —
  passa, com pouca folga, e contra uma foto de prato rolando por baixo não
  passa a conta nenhuma. Não é defeito (vale para qualquer borda), é uma
  margem para saber que existe.

### 4.2 Alvo de toque — 🟡 o app contradiz a própria régua

`app/src/tema/medidas.ts:38` declara: *"Alvo de toque. 48 é o piso; **44 é o
mínimo absoluto** (WCAG 2.5.8 / HIG)"*. O item da pílula **encolhida** tem
`ALTURA_DA_PILULA_ENCOLHIDA − 2×RESPIRO = 54 − 12 = **42 px**` de altura por
45,5 de largura, e é a área do `Pressable` inteiro. `docs/DESIGN.md:1300`
chama isso de "o piso declarado, de propósito" — mas o piso declarado do
projeto, no código, é 44.

Não reprova o WCAG 2.5.8 (que pede 24×24) e não é bloqueio. Mas é uma das duas
régua-contra-régua que eu procuro: ou `medidas.ts` deixa de dizer 44, ou a
pílula encolhida vai para 56 de altura (−2 px de ganho no recolher). **Dono:
designer. Prioridade: média.** A barra encolhida é o estado em que a pessoa
tem só ícone e nenhum rótulo: errar o toque ali custa mais do que em outro
lugar.

### 4.3 O recolher na web — ✅ ele está certo, e eu confirmei na fonte

A afirmação é verdadeira, literalmente:

```
node_modules/react-native-web/dist/exports/AccessibilityInfo/index.js:14
  function isScreenReaderEnabled() {
    return new Promise((resolve, reject) => { resolve(true); });
  }
```

`resolve(true)` sem olhar para nada. E o outro lado da troca também confere:
`react-native-reanimated/src/ReducedMotion.ts:8` lê
`window.matchMedia('(prefers-reduced-motion: reduce)').matches`. Então
`useLeitorDeTela` devolver `false` na web e deixar a decisão com
`useMovimento` está **certo**, e o jeito ingênuo teria mesmo desligado o
recolher para todo mundo no site. ✅ Aceito a medição dele sem ressalva.

### 4.4 A histerese — 🟡 um buraco de aritmética que ninguém olhou

`recolher.ts` documenta a histerese como *"quanto o dedo precisa andar na
mesma direção para mudar o estado"*. O código não acumula: em
`recolhimento.tsx:91`, `ultimoY.value = y` é gravado **em todo evento de
rolagem**, dentro e fora da mudança de estado. Então o `delta` comparado com
os 6 px é sempre **de um quadro para o outro**, nunca o total percorrido.

A conta: 6 px por evento a 60 Hz = **360 px/s**; a 120 Hz = **720 px/s**. Uma
rolagem de leitura tranquila fica abaixo disso. Em aparelho de 120 Hz (que é a
maioria dos Android novos e todo iPhone Pro) **a pílula pode simplesmente
nunca encolher**, e o `recolher.test.ts` não acusa porque ele testa a função
pura com os deltas que o teste escolhe — inclusive um caso que **cristaliza**
o comportamento (`delta = ±6 → não muda`).

Não é regressão e não quebra nada: a barra fica aberta, que é o estado seguro.
Mas a função anunciada ("encolhe ao rolar") pode não existir no aparelho do
dono, e isso é **exatamente o tipo de coisa que só aparece no celular**.
Conserto: âncora acumulada (só reposicionar `ultimoY` quando o sentido muda).
**Dono: engenheiro. Prioridade: média.** **Não verificável aqui** — eu provei a
aritmética, não o aparelho. Que o dono role uma lista longa devagar e diga se
a pílula encolhe.

### 4.5 Nada sem chamador — ✅ procurei a terceira vez e não achei

As seis remoções declaradas são reais: `rotulo-de-aba.tsx` (arquivo inteiro),
`FundoDeAbasDeVidro`, `estiloDaBarraDeAbas`, `ALTURA_DA_BARRA`, `corDeIcone` e
a chave `abas.conversa` — **zero ocorrências** em `src/` e `app/`, fora de
comentários que explicam a saída. Varri também todos os `export` do app
procurando símbolo sem referência externa: o que sobra são tipos consumidos
dentro do próprio arquivo, nada com corpo. `chave-obrigatoria.ts`, que nasceu
nesta rodada, tem dois chamadores reais (`diario.tsx:11`, `conversa.tsx:7`).
Pela primeira vez em três portões, não tenho código morto para apontar.

Um detalhe que **não** é morto mas é peso: `app/dev/gallery.tsx` continua
dentro do pacote de produção (a string "Galeria" aparece 3× no bundle web).
Não mostra dado de ninguém e é inalcançável (§5); é só tamanho.

### 4.6 `respiro-das-telas.test.ts` — 🟡 tem dente, e tem um buraco

É a resposta à minha cobrança de medidas que se acompanham sozinhas, e **não é
teatro**. Plantei uma tela nova, chapada, que esquece o vão:

```
app/(paciente)/nova-tela-esquecida.tsx  (View + ScrollView, sem <Tela>)
→ × o vão de baixo das telas > toda tela de aba usa a moldura
  → (paciente)/nova-tela-esquecida.tsx não usa Tela/Screen
```

**Morre.** ✅ A mesma tela, movida para uma subpasta:

```
app/(paciente)/refeicao/nova.tsx  (idêntica)
→ Tests 6 passed (6)
```

**Passa calada.** `telasDe()` usa `readdirSync` sem recursão
(`respiro-das-telas.test.ts:27`), então qualquer tela em subpasta de
`(paciente)/` ou `(nutricionista)/` fica **fora da varredura** — e o projeto já
usa subpasta em rota (`app/paciente/[id]/`), então não é hipótese. Conserto:
`readdirSync(dir, { withFileTypes: true, recursive: true })`. **Dono:
engenheiro. Prioridade: média.**

Dois pontos a mais: o piso `>= 17` está exatamente no número de telas de hoje,
sem folga; e a varredura não olha `edges` do `SafeAreaView`, que é o segundo
jeito de somar o vão duas vezes (§6).

### 4.7 A geometria — ✅ a conta bate com o documento

`ALTURA_DA_BARRA_DE_ABAS` era **58** (`git show 625d882:…/respiro.ts:23`) e é
**62 + 12 = 74**; o vão de `Tela` era 58+12=**70** e é 74+12=**86**, mais a
área segura, uma vez só. Confere com a tabela de `DESIGN.md`. Nenhuma das 31
telas foi editada para isso — verifiquei: a única coisa que mudou nas telas é
o cabeçalho com o botão e o segmento.

## 5. `/dev/gallery` — ✅ **bloqueio levantado**. Nenhum caminho.

A que mais preocupava, e eu fui atrás dela no **pacote de produção**, não no
teste. Export com `__DEV__=false` conferido dentro do bundle, servido, Chrome
dirigido por CDP:

| tentativa | onde foi parar |
| --- | --- |
| `/dev/gallery` **sem sessão** | `/entrada/entrar` (a galeria nunca apareceu) |
| `/dev/gallery` **com sessão de paciente** | `/` (área do paciente) |
| `/dev` | `/` |
| `/dev/gallery/` | `/` |
| `/dev/../(nutricionista)` | `/` (área do paciente, não a dela) |

Em nenhuma delas o `localStorage` mudou e em nenhuma apareceu tela protegida.
São **duas trancas independentes** e eu conferi as duas:
`app/app/dev/_layout.tsx` devolve `<Redirect href="/" />` quando `!__DEV__`, e
`decidirRota` só abre exceção para o grupo `dev` quando `emDesenvolvimento` é
verdadeiro — `rota-inicial.test.ts` prova os dois mundos, inclusive que a
exceção não vira "sem sessão, fica onde estiver" (três casos). Bom trabalho.

Um risco colateral que eu checei e **não** existe: `tabBar={({ state,
navigateToTab })}` usa uma API real desta versão
(`expo-router/build/react-navigation/bottom-tabs/types.d.ts:338`). Se não
fosse, os quatro itens da pílula seriam botões sem ação — e o `tsc` não
pegaria se o tipo fosse `any`. É.

## 6. O ramo "sem dados" de "Hoje" — 🟡 concordo com o orquestrador

Confirmado em `app/app/(paciente)/index.tsx:124-153`: o ramo sem dados (erro,
ou primeiríssima abertura sem cache) **não tem linha de título e não tem
`BotaoDeConversa`**. Tem o aviso, o "Tentar de novo" e um atalho para o Plano.

Nas outras cinco telas o botão está lá (`index`, `plano`, `progresso`,
`perfil`, `diario` — conferido um por um). **A pessoa sem dados é a que menos
tem o que fazer no app e a que mais tem o que perguntar.** E esse ramo é
justamente o que o dono vai ver se instalar o APK e abrir com a API fora do
ar. Custo do conserto: mover o mesmo `<Linha>` do cabeçalho para cima do
`if (!dados)`. **Dono: engenheiro. Prioridade: média.**

Dois detalhes do mesmo ramo, enquanto a mão está lá:

- É a **única tela de aba** cujo `SafeAreaView` não passa `edges={['top']}`
  (linha 125 contra linha 182 da mesma tela, e contra todas as outras 16).
  Sem isso, a área segura de baixo entra duas vezes: uma pelo `SafeAreaView`,
  outra pelo vão de 86 px que já a inclui. É pré-existente, não regressão.
- `BotaoDeConversa` lê `/me/unread`, que **não** honra `messages_enabled` na
  API (`api/src/routes/me.ts:902` não chama `requireFeature`, enquanto
  `/me/messages` chama — medido: `unread`=200 e `messages`=403 com a chave
  desligada). Consequência real: nenhuma, porque é o contador da própria
  pessoa e a porta fecha do lado do app (§8). Prioridade: baixa.

## 7. A reaplicação depois do `git checkout` — ✅ completa, e eu medi como

Não acreditei na palavra de ninguém: comparei o que `docs/DESIGN.md` descreve
com o que o código faz, que é onde uma peça perdida apareceria.

- **Todos os 37 caminhos de arquivo citados** nas seções da Rodada 7 existem.
  O único `FALTA` é `app/src/ui/rotulo-de-aba.tsx` — que é o arquivo que o
  documento diz ter **removido**. Correto.
- Os cinco números de contraste conferem no segundo decimal (§4.1).
- As nove constantes de geometria conferem com a tabela (§4.7).
- O botão de Conversa está nas cinco telas que o documento lista.
- A seção 10 da galeria existe, com as três peças que ele promete
  (`Segmento`, `IconButton` com e sem ponto, `BarraDeAbasEmPilula`).
- Nenhuma string fixa fora do i18n nos cinco arquivos novos de UI.

**Duas contas erradas no documento** (e só elas):

- `docs/DESIGN.md:1270` diz **"as 13 telas que passam `comBarraDeAbas={false}`
  (as cinco da entrada, as sete da ficha, e a de relatório)"**. São **11**: 4
  da entrada (`entrar`, `entrar-com-codigo`, `cadastrar-nutricionista`,
  `trocar-senha`) e 7 da ficha — com `relatorio.tsx` **dentro** das sete, não
  somado por fora. Dono: designer. Prioridade: baixa.
- O 4,14 superestimado de §4.1.

Nada de funcional se perdeu. O conserto de memória dele ficou completo.

## 8. O que eu fui procurar sem ninguém pedir

### 8.1 As portas das chaves, exercitadas de verdade — ✅

O `href: null` saiu com a barra antiga e virou `useExigeChave`. Em vez de ler,
desliguei as chaves na API de verdade e abri o app:

| chave | o que eu vi |
| --- | --- |
| `messagesEnabled: false` | o botão de Conversa **some** do cabeçalho de Hoje; `/conversa` digitado direto devolve para `/` |
| `diaryEnabled: false` | `/diario` digitado direto devolve para `/progresso` |

A porta fechada continua fechada, pelos dois lados (o app devolve, a API
responde 403). Paridade com o `href: null` antigo: ele cobria exatamente estas
duas rotas, e `useExigeChave` cobre exatamente estas duas rotas. ✅
(Chaves restauradas ao fim do teste.)

### 8.2 **P3 — a fonte dos ícones e a atualização pelo ar.** Risco novo.

O plugin `expo-font`, que **embute** `Ionicons.ttf` no binário, entrou em
`app/app.json` no commit **ce35875, 30/12 às 12:31**. O APK mais novo da raiz é
de **11:15**. Ou seja: **nenhum APK existente embute a fonte.**

E `app.json` não mudou nesta rodada, `runtimeVersion` é `appVersion` (1.0.0) e
não há dependência nova — então esta rodada **vai inteira por atualização pelo
ar**, para dentro de binários que não têm a fonte. Nesses aparelhos o
carregamento da fonte volta a ser pela rede/disco e **não bloqueia o primeiro
pixel** (que é a melhoria da rodada passada).

Por que isso importa mais agora do que importava: a barra nova é **só ícone**
nos três destinos em repouso e **só ícone** inteira quando encolhida. Se os
ícones chegarem um instante depois do texto, o que a pessoa vê nesse instante
é uma **pílula vazia**. Antes havia rótulo embaixo de cada aba e o intervalo
era invisível.

Não é bloqueio e pode ser nada (na web o intervalo foi de 0–2 ms, medido no
Portão 7). **Não verificado em aparelho.** Mas é a primeira coisa que eu
mandaria o dono olhar no celular, e tem conserto trivial se aparecer: publicar
um APK novo em vez de só a atualização pelo ar. **Dono: orquestrador
(decisão). Prioridade: média.**

### 8.3 Coisa no pacote que ninguém pediu — 1 achado

`api/supabase/functions/site/index.ts` (8 KB, Deno, serve o site a partir do
compartimento público do Supabase) está **sem versionar** na árvore
(`?? api/supabase/functions/site/`), **sem uma única referência** em qualquer
documento, script ou configuração do repositório, e fora do intervalo de
commits desta rodada. Eu li: não tem segredo, bloqueia `..` e só repassa
arquivo público — **não é problema de segurança.** É um órfão. Num portão de
publicação, arquivo não versionado que ninguém chama é ou uma peça que vai
faltar quando alguém reinstalar, ou lixo. **Dono: orquestrador. Prioridade:
baixa — decidir: versiona com propósito escrito, ou apaga.**

### 8.3b — a árvore não estava parada durante a auditoria (explicado)

Registro o fato porque eu o observei antes de saber a explicação:
`docs/site-no-computador.html` (70.861 B, "NutriApp no computador — proposta
visual") não existia no meu primeiro `git status` desta sessão e apareceu às
**14:17**, com a auditoria em andamento, depois de me ter sido dito "a árvore é
sua, ninguém mais está editando".

**Explicado pelo orquestrador depois:** é o designer, rodando em paralelo,
restrito a esse único arquivo, atendendo um pedido do próprio dono ("preciso
que mude o layout para quem acessar o site via PC"). Então não é artefato sem
pedido — retiro a suspeita. Fica só a parte que é minha de dizer:

**O veredito sobre `625d882..b16d122` vale integralmente.** Conferi na volta:
`HEAD` continua em `b16d122` e `git diff HEAD -- app/ api/ scripts/` sai
**vazio** — nenhum arquivo versionado de código mudou durante a auditoria nem
durante a pausa. Os três arquivos mexidos fora disso são `docs/SEGURANCA.md`
(guardião, de antes), este relatório (meu) e o HTML do designer, que não entra
em build nenhum.

Duas coisas que o orquestrador me contou na volta e que **eu não verifiquei**,
e por isso não entram como verificadas em lugar nenhum deste relatório:

- o site saiu da Netlify e está no GitHub Pages
  (`mktdigitalfreitas-rgb.github.io/NewAppForNutri/`). **O que está no ar é o
  build do commit `81e716b`** — ou seja, assim como nenhum APK contém esta
  rodada (§8.2), **o site público também não contém**. Nada do que eu auditei
  aqui está na mão de ninguém ainda. **Não verificado por mim.**
- `app_config.cors_origin` foi trocado para o endereço do GitHub. A dívida que
  o próprio orquestrador anotou — **a API aceita um endereço só, quando
  deveria aceitar uma lista** — é real e eu a endosso: enquanto for um só,
  trocar de hospedagem derruba o login no navegador, e um endereço errado ali
  é uma falha silenciosa que só aparece em quem usa o site. **Dono:
  engenheiro. Prioridade: média.** Não toca o código desta rodada.

### 8.4 Higiene do diff — ✅ limpo

Zero `TODO`/`FIXME`/`XXX`/`HACK`, zero `@ts-ignore`, zero `eslint-disable`,
zero `.skip(`/`.only(`, zero teste apagado (181 testes, eram 172 — subiram 9),
zero dependência nova, zero segredo. Os únicos `console.log` novos são do
`scripts/medir-abertura.mjs` (ferramenta) e de `abertura.ts`, atrás de
`__DEV__ || EXPO_PUBLIC_MEDIR_ABERTURA==='1'` — no APK publicado, silencioso.
Nenhum deles imprime dado pessoal: a sonda lista **nomes** de chave do
`localStorage`, nunca valores.

## 9. Quadro do PRD §8 — o que esta rodada tocou

| item | estado | como |
| --- | --- | --- |
| abrir e ver o dia sem esperar a rede | ✅ | 183 ms com a API em 6 s, sonda própria |
| tela inicial abre sem internet, com os dados (§19.2) | ✅ | socket derrubado, tarja com data, 173 ms |
| sessão revogada limpa o aparelho | ✅ | 401 com aparelho cheio → `localStorage` vazio |
| sair da conta é definitivo | ✅ | código e runtime; **sem teste** (§3) |
| navegação de 3 a 5 destinos | ✅ | quatro, pílula, contraste medido |
| contraste AA na moldura | ✅ | 5 pares reproduzidos no segundo decimal |
| movimento respeita as preferências do sistema | ✅ | `useBarraParada`; fonte do RN Web conferida |
| alvo de toque mínimo | 🟡 | 42 px na pílula encolhida contra os 44 declarados |
| a barra encolhe ao rolar | ⚪ | aritmética diz que pode nunca encolher a 120 Hz |
| galeria inalcançável em produção | ✅ | cinco rotas tentadas no pacote de produção |
| fps 60 com o dedo na tela | ⚪ | não há aparelho aqui |
| câmera, push, splash nativa | ⚪ | não verificado |

## 10. O que ainda falta para ficar pronto

1. **P1 (alta, orquestrador, hoje):** corrigir a tabela da abertura antes de o
   dono ler. A primeiríssima abertura é 410 ms, não 6,5 s.
2. **P2 (alta, engenheiro, próxima rodada):** teste que morra sem R4-1 e sem
   R4-2. Extrair a decisão de `confirmar()` para função pura.
3. **P3 (média, orquestrador, decisão):** APK novo ou só atualização pelo ar,
   sabendo que nenhum APK existente embute a fonte dos ícones.
4. **Média, engenheiro:** botão de Conversa (e título) no ramo "sem dados" de
   Hoje; varredura recursiva em `respiro-das-telas.test.ts`; âncora acumulada
   na histerese.
5. **Média, designer:** 42 px contra os 44 declarados em `medidas.ts`.
6. **Baixa, designer:** "13 telas" são 11; o 4,14 é aurora crua, não pílula
   translúcida.
7. **Baixa, orquestrador:** decidir o destino do órfão
   `api/supabase/functions/site/index.ts` (§8.3) — versionar com propósito
   escrito, ou apagar.
8. **Média, engenheiro:** `cors_origin` aceitar uma lista de endereços, e
   não um só (§8.3b).
9. **Continua aberto de portões anteriores:** fps em Android real, custo da
   fonte no Hermes frio, câmera, push, splash nativa — nada disso é
   verificável aqui, e nenhum deles é "ok".


---

# PORTÃO 7 — Rodada 11 (30/12/2026) · portão de publicação

Commits auditados: **`dae2807..625d882`** (7 commits, 28 arquivos, +1.347/−73).
A rodada nasceu do meu achado P5 do Portão 6 — a lentidão está na abertura do
app. Então a pergunta desta auditoria não é "ele mexeu?", é **"a régua dele
mede o que o dono sente?"**.

## Veredito

- **Código da rodada: APROVADO COM RESSALVAS.** `npm run check` **VERDE**
  (os 2 avisos conhecidos), rodado por mim do zero; `npx expo export
  --platform android` limpo (5.346.821 B); API de verdade subida, semeada e
  exercitada por `curl`; os 21 testes de `hidratacao.ts` e os dois guardas
  **passaram em mutação** (10 mutantes, 10 mortos).
- **Os números dele são reais.** Reproduzi `410 ms` (medi 404/428/468 ms em
  três execuções) e reproduzi o "antes" de `2.003 ms` e `6.429 ms`.
- **Mas a régua mede o esqueleto, não o conteúdo.** Esta é a ressalva
  principal e está provada com captura de tela abaixo: no instante da marca
  `primeira-tela` a tela ainda diz **"Abrindo…"**, e o conteúdo real da
  primeira tela do paciente **continua acompanhando a rede** (6 s de rede =
  conteúdo em **6,7 s**). A frase "a abertura parou de acompanhar a rede" é
  verdadeira para a moldura do app e **falsa para o que o dono olha**.
- **Publicação: LIBERADA depois de P1 e P2** — duas correções de texto, sem
  código, nos documentos que o DONO vai ler para testar no celular. Hoje eles
  prometem duas coisas que o app não faz, e o dono vai gastar a única janela
  de teste real reportando defeito que não existe.
- **P3 não bloqueia, mas precisa de decisão consciente:** os quatro APKs da
  raiz são **todos anteriores** a estes commits (o mais novo é de 11:15, os
  commits são de 12:29–12:31). Nada desta rodada está em APK nenhum.

## O quadro que eu rodei

```
api:testes ok (37s) · api:tipos ok · api:build ok · borda:{tipos,fumaca} ok
api:semente ok · api:eval ok · app:testes ok · app:tipos ok · app:lint ok
app:textos ok · api:automacoes ok · app:marca ok · api:documento ok
api:alimentos ok · atualizacoes:{testes,tipos,apk} ok · api:auditoria ok
app:expo-doctor AVISO (18/20; as 2 que falham exigem exp.host/api.expo.dev)
app:auditoria AVISO (domutils alto, minimatch moderado) → VERDE (2 avisos)
```

`npx expo export --platform android` → 5.346.821 B, `Ionicons.ttf` (390 KB)
entre os ativos. API em `localhost:3333`: `/health` 200, login dos dois papéis
200, `/auth/me` 200, `/patients` 200 (3 pacientes da semente).
**Não verificado:** aparelho Android/iOS real, câmera, push, splash nativa.

## 1. A régua: o que ela mede de verdade — 🟡 número certo, nome errado

Não acreditei na linha `ABERTURA primeira-tela` e fui ver a tela. Escrevi uma
sonda própria (`/tmp/.../sonda-real.mjs`): serve o export web contra a **API de
verdade** (não a de mentira dele) através de um proxy que atrasa cada resposta,
dirige o Chrome por CDP e, a cada 40 ms, lê `document.body.innerText` e tira
foto. O que apareceu, com a API em 1,5 s:

| momento | o que estava escrito na tela |
| --- | --- |
| +503 ms (**marca `primeira-tela` = 468 ms**) | `Abrindo…` |
| +665 ms | `Carregando…` + a barra de abas |
| **+2.288 ms** | `Olá, Mariana … 1.297 de 1.700 kcal …` ← **conteúdo** |

Com a API em 6 s, o mesmo teste: marca em **474 ms**, esqueleto em 693 ms,
**conteúdo em 6.701 ms**. A captura `real-6s-2000ms.png` é uma tela cinza com
uma roda girando, "Carregando…" e a barra de abas.

Três fatos objetivos:

1. **A marca é anterior ao primeiro pixel de conteúdo do navegador.** Nas três
   execuções com sessão guardada o `ABERTURA-RESUMO` sai **sem**
   `primeiro-conteudo=`, porque no instante em que ele é impresso o Chrome
   ainda não registrou `first-contentful-paint`. Ela cai no `requestAnimation
   Frame` logo após `carregando` virar `false` — e o que está montado nesse
   quadro é a rota raiz `app/index.tsx`, que mostra… `Abrindo…`.
2. **A primeira tela do paciente não tem cache.** `app/(paciente)/index.tsx:51`
   usa `useRecurso` (sem disco), não `useRecursoComCache` — que existe e é
   usado pelo Plano. Então `GET /me/today` está no caminho do conteúdo em
   **toda** abertura.
3. **A melhora é real, e é metade do que está escrito.** Com 6 s de rede, o
   caminho antigo levava o conteúdo a **12,6 s** (6,4 s de sessão + 6,2 s de
   `/me/today`, medidos); hoje são **6,7 s**. Isso é excelente. Não é 400 ms.

Como validei o "antes" sem reconstruir o commit velho: o caminho **"token sem
identidade guardada"** é literalmente o código antigo, e ele ainda está lá.
Medido: **1.956 ms** com a API em 1,5 s e **6.433 ms** com a API em 6 s —
contra os `2.003` e `6.429` que ele publicou. Os números dele são honestos.

**O que eu cobro:** `docs/DECISOES.md` e `scripts/medir-abertura.mjs` definem
`primeira-tela` como "o quadro em que há CONTEÚDO, não o 'Abrindo…'". Pela
minha medição é o contrário: é o quadro em que o `Abrindo…` **do provedor** dá
lugar ao `Abrindo…` **da rota raiz**. A marca é útil — ela mede exatamente a
coisa que a rodada consertou —, só não é o nome dela. E a régua é **cega para
tudo o que acontece depois da marca**: na própria régua dele, com a API de
mentira respondendo o mesmo JSON para toda rota, a tela de "Hoje" **cai na
rede de proteção** (`Esta tela não abriu — Cannot read properties of…`,
reproduzido por mim às +2.105 ms) e a régua imprime 410 ms e não vê nada.

## 2. A contradição sobre a fonte de ícones — eu estava errado, ele está certo (com um asterisco)

Eu disse no Portão 6 que os 389 KB de `Ionicons.ttf` bloqueavam o primeiro
pixel. Ele mediu 0–6 ms na web e disse que a causa dominante era a sessão.
**Ele tem razão e eu aceito a correção**: nas minhas sete medições a marca
`fontes` sai sempre 0–2 ms depois de `sessao-guardada`, e tirar a espera da
fonte não teria movido nada — a árvore estava presa na rede, não na fonte.
O meu erro foi de método: eu inferi da estrutura (`await` antes do render) em
vez de medir.

**Fica sem resposta até alguém abrir num Android:** quanto custa ler e
decodificar 389 KB de fonte no Hermes, em disco de celular, com a máquina de
JS fria. Na web o arquivo vem do mesmo servidor e já decodificado. Ninguém
mediu isso e ninguém pode medir aqui. **Não verificado.**

## 3. Os três caminhos da sessão — ✅ os três testados, de ponta a ponta

Contra a API de verdade, com token de semente (`mariana@exemplo.com`):

| caminho | o que eu vi |
| --- | --- |
| token + identidade | tela sem rede (468 ms); `/auth/me` confirma em 1.955 ms |
| **401 (token adulterado)** | `sessao-confirmada (recusada (401))` em 1.922 ms → `/entrada/entrar` em +2.011 ms; `localStorage` ficou **vazio** |
| **rede caída** (socket cortado) | `sem resposta: segue com o guardado`; sessão **não** cai; token e identidade continuam no disco |
| **token sem identidade** | confirma antes de mostrar: tela só em 1.953 ms. O caminho antigo, intacto |

**A área errada.** Plantei uma identidade com `role: 'nutritionist'` junto de
um token de **paciente** (o caso "disco mentiu"). Resultado medido: o app abriu
a **área da nutricionista** — "Carregando os seus pacientes… / Pacientes /
Atividade / Ferramentas / Perfil" — e ficou **1,5 s** assim, até `/auth/me`
corrigir. Então sim, a janela que preocupa o orquestrador **existe**.

O que ela **não** é: um vazamento. Conferi o outro lado com `curl`:
`GET /patients` com token de paciente → **403** `"Esta área é do
nutricionista."`; `GET /patients/1` → 403; `GET /me/today` com token de
nutricionista → 403. A moldura da área errada aparece; **dado de outra pessoa,
não**. E para chegar lá é preciso ter escrito a identidade no disco à mão
(aparelho com root, ou o próprio dono do celular) — `sanearIdentidade` recusa
papel inventado, mas não tem como saber que um papel **válido** é o errado.
Veredito: **risco aceito, com a condição de que a API continue sendo a
fronteira.** Hoje ela é.

## 4. Os 21 testes de `hidratacao.ts` e os dois guardas — ✅ mutados, todos mortos

Copiei `app/src` para fora da árvore (não toquei no repositório, o guardião
está trabalhando nele) e rodei o vitest contra a cópia mutada. 10 mutantes:

| mutação | morta por |
| --- | --- |
| `''` volta a contar como token | `token vazio conta como ausência` |
| sem validar `role` | `recusa papel inventado` |
| `Boolean(mustChangePassword)` | `só é verdade se estiver escrito que é` |
| `mustChangePassword` perdido no disco | `a porta da troca obrigatória atravessa o disco` |
| ficha sem chaves aceita | `descarta ficha sem chaves` |
| `nextStep` sem validar | `passo desconhecido vira nulo` |
| tela protegida liberada sem token | 3 testes |
| porta da troca obrigatória removida | 2 testes |
| papel errado não redireciona | **5 testes** |
| sem sessão fica onde está | 2 testes |

Nenhum mutante sobreviveu. É a melhor rede desta rodada.

## 5. A splash com teto de 2,5 s — 🟡 o teto existe, e tem dois buracos

Na web não há splash nativa: **não verificado** no que interessa. Por leitura
de código, `esconderSplash()` tem **um único chamador**, o efeito do `Roteador`
(`app/app/_layout.tsx:46-62`). Daí:

- **Falha antes do `Roteador` montar** (erro em `ProvedorDeAparencia`,
  `ProvedorDeSessao`, `ProvedorDeLembretes`): a `RedeDeProtecao` mostra a tela
  de erro, o `Roteador` nunca monta, e **ninguém esconde a splash**. A pessoa
  fica na marca do app para sempre, com a tela de erro atrás.
- **Abertura seguinte a um fechamento inesperado:** a `RedeDeProtecao` lê a
  caixa-preta no `componentDidMount` e troca os filhos pela tela "Da última
  vez, o app fechou sozinho". Isso **desmonta** o `Roteador`, e o
  `clearTimeout` do efeito cancela o teto de 2,5 s. Se a sessão ainda estiver
  carregando nesse instante, a splash **fica presa**.
- `if (!carregada) return null` (leitura da aparência) também está **acima** do
  teto: se essa leitura não resolver, não há relógio nenhum.

Nada disso é a situação comum, e o teto cobre o caso que ele desenhou (sessão
lenta). Mas a frase "ela nunca fica presa" não se sustenta: o lugar certo do
`hideAsync` é um relógio no escopo do módulo, independente de árvore.

## 6. A fonte embutida no binário — ✅ confirmado, e vale

`app/android/app/src/main/assets/fonts/Ionicons.ttf`, **389.724 B**, gravado
pelo prebuild (12:29, junto com os commits). E o export do bundle **também**
carrega `Ionicons.ttf` (390 KB). Então sim: **a fonte passa a existir duas
vezes** e o APK cresce ~390 KB. Sobre um APK de 35 MB (arm64), é 1,1% para
tirar o piscar de ícone de toda primeira abertura — **vale**.

**O asterisco que ninguém escreveu:** o embutido só existe em **APK novo**.
`runtimeVersion` é `appVersion` = `1.0.0`, igual aos APKs instalados, então uma
atualização pelo ar **vai ser aceita** pelo APK atual e levará o JavaScript
desta rodada **sem** a fonte embutida — e aí o piscar sem ícone volta a
existir. O `ROTEIRO_DE_TESTE.md` §19.5 diz ao dono "a fonte deles agora vai
embutida no app (Android e iPhone)". Para quem receber isto pelo ar, é falso.

## 7. Os tetos de tempo — ✅ verificado

`chamarApi` 20 s → **12 s** (`app/src/api/cliente.ts:71`), confirmação da
sessão **8 s** (`sessao.tsx:178`), foto **90 s** (inalterada,
`analisar-foto.tsx`). Concordo com a direção e com o argumento. Observação de
medição: no caminho offline a sonda viu **dois** `GET /auth/me` seguidos
(+499 ms e +552 ms) em vez de um; não achei retentativa em `cliente.ts`, pode
ser remontagem do provedor. Não é defeito visível; fica anotado.

## 8. Os três menores do Portão 6

- **Os 70 px:** ✅ **chegaram nas telas certas.** Ele está certo sobre o
  componente: as 11 telas usam o `Tela` de `componentes/base.tsx`, não o
  `Screen` de `src/ui`. `grep` confirma 13 chamadas com `comBarraDeAbas={false}`
  (5 em `entrada/`, 8 em `paciente/[id]/`), e `respiroDaTela()` tem teste.
  `<Screen` só aparece em `app/dev/gallery.tsx:819`.
- **`fontScale` na web:** ✅ escondida só na web, a amostra fica
  (`seletor.tsx:140-152`). Correto: no RNW `fontScale` é sempre 1.
- **`semMedidor`:** 🟡 continua **sem chamador**. Ele não ligou e **declarou o
  motivo** (BOARD, Engenheiro → Designer, item 3), com a razão certa: o único
  lugar previsto era a galeria, e lá ligar apagaria o diagnóstico. Aceito como
  escalado, **não** como resolvido. Segue aberto.

## 9. Achados

| # | o quê | onde | dono | prioridade |
| --- | --- | --- | --- | --- |
| **P1** | §19.2 do roteiro promete ao dono que, **sem internet**, "a sua tela inicial aparece com o seu nome e o que estava lá na última vez". Medido: aparece um cartão de erro ("Não conseguimos falar com o servidor… Tentar de novo") + barra de abas. "Hoje" não tem cache. Ou o texto muda, ou `(paciente)/index.tsx` passa a usar `useRecursoComCache` | `docs/ROTEIRO_DE_TESTE.md:19.2` | engenheiro | **alta (bloqueia)** |
| **P2** | §19.5 promete ícones embutidos "Android e iPhone"; pelo ar, no APK instalado, não estão. E `DECISOES.md` chama `primeira-tela` de "o quadro em que há conteúdo" — não é (§1) | `ROTEIRO_DE_TESTE.md`, `DECISOES.md` | engenheiro | **alta (bloqueia)** |
| P3 | Os 4 APKs da raiz são anteriores a estes commits. Decidir **conscientemente**: atualização pelo ar (só o JS) ou APK novo (fonte embutida + splash + permissões da rodada passada) | raiz do repositório | orquestrador | alta |
| P4 | `/me/today` sem cache: o conteúdo da primeira tela ainda acompanha a rede (6 s → 6,7 s). É o resto do conserto desta rodada | `app/app/(paciente)/index.tsx:51` | engenheiro | média |
| P5 | `esconderSplash()` só é chamado de dentro do `Roteador`: falha acima dele, ou a tela "o app fechou sozinho", deixam a splash presa (§5) | `app/app/_layout.tsx:46-62,122-134` | engenheiro | média |
| P6 | 401 na abertura apaga token e identidade, mas **não** chama `limparTudoDoAparelho()` nem `cancelarTudo()`: o plano em cache e os lembretes agendados do dono anterior ficam no aparelho. É anterior a esta rodada, mas agora há mais coisa em disco. (No meu teste o `/me/today` 401 acabou limpando tudo por outro caminho — não dá para contar com isso) | `app/src/estado/sessao.tsx:190-205` | engenheiro | média |
| P7 | `"Abrindo…"` escrito à mão, fora do i18n, bem no meio da sequência de abertura. `app:textos` só confere texto de lembrete, não pega isto | `app/app/index.tsx:9` | engenheiro | baixa |
| P8 | A régua mente por omissão depois da marca: a API de mentira responde o mesmo JSON para toda rota, e a tela de "Hoje" cai na rede de proteção sem que a régua note | `scripts/medir-abertura.mjs` | engenheiro | baixa |
| A9 | `/dev/gallery` continua viajando no bundle (carregado do Portão 5) | `app/app/dev/gallery.tsx` | engenheiro | baixa |
| A10 | `semMedidor` sem chamador (carregado, declarado) | `app/src/tema/vidro.tsx:117` | designer | baixa |

Nada de: dependência nova (nenhum `package.json` de app/api mudou — o
`expo-font` já estava instalado), segredo no código, `console.log` com dado
pessoal (as marcas só imprimem com `__DEV__` ou
`EXPO_PUBLIC_MEDIR_ABERTURA=1`, e não carregam nome nem e-mail), teste apagado
ou desligado, arquivo mexido fora da área do dono.

## 10. O que ainda falta para ficar pronto

1. P1 e P2 (texto), antes de o dono testar no celular.
2. Decidir ar × APK (P3) e, se for APK, reconstruir: **nada desta rodada está
   empacotado**.
3. O cache de "Hoje" (P4) — é o que falta para a frase "não acompanha mais a
   rede" virar verdade.
4. Abrir num Android de verdade: splash, piscar de ícone, custo real da fonte,
   e o §19 inteiro do roteiro. Nada disso é verificável aqui.

---

# PORTÃO 6 — Rodada 10 (30/12/2026) · portão de publicação

Commit auditado: **`4737797`** (34 arquivos, +1.779/−121). A rodada nasceu das
três ressalvas que eu abri no Portão 5, então metade do trabalho foi conferir
**como** elas foram fechadas, e não se foram.

## Veredito

- **Código da rodada: APROVADO COM RESSALVAS.** `npm run check` **VERDE**
  (2 avisos conhecidos), rodado por mim do zero; `npx expo export --platform
  android` limpo; API subida e exercitada por `curl`. As três ressalvas do
  Portão 5 estão de fato fechadas, e os números publicados de contraste são
  verdade — eu recalculei os 16 e bateram.
- **Publicação: LIBERADA depois de P1** (uma linha de documento). Nada no APK
  está errado. O que eu encontrei de pior não é regressão: são **três pedaços
  de código novo sem nenhum chamador**, dois deles com teste verde, e um deles
  é exatamente a ressalva A1 do Portão 5 **reaberta** — o conserto foi
  construído e ligado em ninguém.

## O quadro que eu rodei

```
api:testes ok (36s) · api:tipos ok · api:build ok · borda:{tipos,fumaca} ok
api:semente ok · api:eval ok · app:testes ok (126 em 15 arquivos) · app:tipos ok
app:lint ok · app:textos ok · api:automacoes ok · app:marca ok
api:documento ok · api:alimentos ok · atualizacoes:{testes,tipos,apk} ok
app:expo-doctor AVISO (exige exp.host/api.expo.dev, bloqueado nesta rede)
api:auditoria ok · app:auditoria AVISO (domutils alto, minimatch moderado)
VERDE (com 2 aviso(s))
```

`npx expo export --platform android` → **4.812.295 B** de bytecode + 28 assets
(Ionicons.ttf = 390 kB). API em `localhost:3333`: `/health` 200,
`/auth/login` 200 (token de 181 B), `/auth/me` 200, `/patients` 200 com os três
pacientes da semente. **Não verificado:** câmera, push, aparelho real, iOS.

## 1. "Sem vidro" agora é opaco de verdade — ✅ verificado

Caminho inteiro conferido, não só o token:

- `molduraOpaca` existe nos dois temas (`cores.ts:93,149`) e é **o único**
  token opaco de moldura; `grep` mostra que só `superficie-de-vidro.tsx:69` e
  `cartao-vidro.tsx:68` escolhem material. Nenhuma tela escreve cor de vidro.
- A recusa da pessoa chega lá: `aparencia/index.ts` → `_layout.tsx:118` →
  `ProvedorDeAparencia` → `ProvedorDeVidro` → `motivoGlobalDoVidro` →
  `'preferencia'` → `superficieOpaca` → `true`.
- "Reduzir transparência" do sistema chega lá: `vidro.tsx:137-152` lê
  `AccessibilityInfo.isReduceTransparencyEnabled` **e** assina
  `reduceTransparencyChanged` → `'sistema'` → opaca.
- A **ordem** é a que importa e está certa: `preferencia` > `sistema` >
  `plataforma` > `fps` (`decisao-do-vidro.ts:79-85`). Sem essa ordem, no
  Android `'plataforma'` venceria e "Sem vidro" continuaria translúcido. Mutei a
  ordem (fps na frente da pessoa) e **dois testes ficaram vermelhos**.
- `GlassCard` obedece à **mesma função** (`superficieOpaca`), com o motivo
  global em vez do por-superfície, e tira junto o `backdrop-filter` da web
  (`cartao-vidro.tsx:64,71`). A `Folha` também é `GlassSurface camada="folha"`.

**Não verificado:** que `reduceTransparencyChanged` dispare num iPhone real, e
que `AccessibilityInfo` no Android não reclame do nome do evento. É código de
plataforma, não tenho aparelho.

## 2. A opção do meio saiu, e a migração não trava — ✅ verificado, com uma ressalva de honestidade

A chave tem duas opções (`seletor.tsx:97-108`), o rótulo `transparenciaVidro`
saiu do i18n e não sobrou nenhuma referência.

Quem tinha `'vidro'` gravado **cai em `'sistema'` e vê o chip "Sistema"
marcado** — não trava, não fica em branco. Mas o motivo é outro, e é o que eu
cobro: **o `TRANSPARENCIAS.includes(...)` já fazia isso antes desta rodada.**
`'vidro'` não está na lista, então o ramo de fallback sempre devolveu
`'sistema'`. O ramo novo `TRANSPARENCIA_APOSENTADA` é literalmente
equivalente a não existir, e o comentário que o acompanha —
*"Sem isto, a pessoa abriria o app com a chave aparentemente em branco"*
(`app/src/funcionalidades/aparencia/index.ts:39-46`) — **é falso**. É a mesma
falta de rigor da ressalva 3 do portão passado, do lado do comentário em vez do
lado do número.

**Sem teste:** `sanear()` não é exportada, e nenhum dos 46 casos novos a toca.
A migração que a rodada anuncia é a única coisa da rodada sem rede.

## 3. Contraste a 0.94 — ✅ verificado, número por número, e eu concordo com a direção

Recalculei com composição alfa + WCAG 2.1 sobre os tokens exatos
(`/tmp/.../c.mjs`, fórmula conferida contra os pares antigos que já batiam):

| par (fundo = moldura 0.94 sobre o pior conteúdo) | doc claro | eu | doc escuro | eu |
| --- | --- | --- | --- | --- |
| `texto` | 15.58 | **15.58** | 12.84 | **12.84** |
| `textoFraco` (rótulo inativo) | 5.53 | **5.53** | 6.60 | **6.60** |
| `principal` (rótulo ativo) | 4.65 | **4.65** | 6.44 | **6.44** |
| `textoApagado` (reprovado) | 4.37 | **4.37** | 4.94 | **4.94** |

| par (fundo = `molduraOpaca`) | doc claro | eu | doc escuro | eu |
| --- | --- | --- | --- | --- |
| `texto` | 17.80 | **17.80** | 15.08 | **15.08** |
| `textoFraco` | 6.32 | **6.32** | 7.76 | **7.76** |
| `principal` | 5.32 | **5.32** | 7.57 | **7.57** |
| `textoApagado` | 4.99 | **4.99** | 5.80 | **5.80** |

Os 16 batem na segunda casa. O contrafactual também: a 0.92 o escuro daria
**12.07 / 6.21 / 6.05 / 4.64**, exatamente o que o documento confessa. E a
tabela do `Avatar` e os pares gerais que eu amostrei (4.67 / 6.62 / 16.10 /
4.99 / 3.51 / 1.24) também batem.

**Sobre a direção.** Ele mudou o produto para casar com o documento, e eu
concordo — nesta mudança. Dois motivos objetivos: (a) a mudança é
**monotônica na direção segura**, mais opacidade só sobe contraste, então não
existe par que piore e eu não preciso confiar na palavra dele; (b) os dois
temas passaram a ter o mesmo número, e número único é mais difícil de
divergir de novo do que dois. O conservador seria baixar o documento, e eu
aceitaria também — o que eu **não** aceitaria era a terceira via, "ajusto o
documento e deixo o escuro mais fino que o claro sem dizer por quê". Registro o
limite: isto vale porque o alinhamento foi para o lado seguro. Alinhar código
ao documento na direção que *reduz* margem seria reprovado na hora.

### 🔴 P1 — o documento ainda se contradiz, na mesma página

`docs/DESIGN.md:715-716` continua dizendo:

> A superfície da moldura é `molduraVidro` — **94% no claro, 92% no escuro**.

A 270 linhas de distância do parágrafo que anuncia a correção. É uma linha,
é zero impacto no app, e é exatamente o defeito que a rodada existiu para
fechar. **Dono: designer. Corrigir antes do commit de publicação.**

## 4. O corte de desempenho — 🟡 real, pequeno, e não é o que o dono sente

O gate existe e é o certo: `deveMedirFps` recusa quando `permitido === false`,
e no Android `motivoGlobalDoVidro` devolve `'plataforma'`, logo não é permitido
(`decisao-do-vidro.ts:138-152`, `vidro.tsx:194-200`). Mutei: apaguei
`if (!entrada.permitido) return false;` e o teste ficou vermelho. O
`useFrameCallback` ainda é **criado** em toda abertura, mas só registrado —
`setActive(true)` é que custa, e está atrás do gate. Correto.

**Agora o que eu fui procurar, porque o dono diz que não mudou.** Eu medi, não
chutei:

| suspeito | medida minha | veredito |
| --- | --- | --- |
| rota `/dev/gallery` avaliada na abertura (expo-router com `asyncRoutes: false` requer tudo) | exportei com e sem `app/dev/`: **4.812.295 B → 4.781.328 B** | **31 kB, 0,6%. Não é isto.** Fecho a pista. |
| `fallbackToCacheTimeout` bloqueando no splash | `app.json:47` = **0** | não bloqueia |
| reagendamento de lembretes na abertura | `contexto.tsx:119-126` só roda para `role === 'patient'`, e sem permissão concedida sai em 2 chamadas (`servico.ts:225-228`) | o dono é nutricionista: **não roda** |

**O que sobrou, e é grande (dono: quem cuida da casca do app, não o designer):**

1. `app/app/_layout.tsx:108` — `if (!fontesProntas || !carregada) return null;`.
   A primeira renderização espera `Font.loadAsync(Ionicons.font)`, e
   `Ionicons.ttf` tem **389.724 B** (confirmado no export). Nada é pintado
   antes.
2. `app/src/estado/sessao.tsx:126-150` — a cada abertura o app chama
   `/auth/me` **antes de mostrar qualquer tela** (`Roteador` devolve
   `<Carregando texto="Abrindo…"/>` enquanto `carregando`). O destino é uma
   *edge function* do Supabase, que tem partida a frio, e o teto é o
   `tempoLimite = 20` de `api/cliente.ts:61`: numa rede ruim a pessoa olha
   "Abrindo…" por **até 20 segundos** toda vez que abre o app.
3. Nenhum arquivo chama `SplashScreen.preventAutoHideAsync()` — o plugin está
   em `app.json:72`, mas o splash some quando a raiz monta, e a raiz monta
   devolvendo `null`. Sequência real: splash → **tela vazia** → "Abrindo…" →
   conteúdo. Três estados antes do app, e o do meio parece travamento.

Nada disso é regressão desta rodada e nada disso foi tocado por ela. Os 3,5 s
de contagem de quadros eram reais, mas o dono não vai sentir diferença
enquanto (1), (2) e (3) existirem. **Abrir tarefa de abertura do app para a
próxima rodada, com dono, antes de prometer qualquer coisa de desempenho.**

E vale o registro: pelos registros de atualização o celular dele consultou uma
vez só e ainda roda o pacote antigo, então **a medição dele ainda não vale** —
mas ela também não ia melhorar.

## 5. Os 46 testes — ✅ verificados por mutação, 46 confirmados (em 4 arquivos, não 5)

`npx vitest run` → **126 testes em 15 arquivos** (eram 80 em 11). Os novos:
`decisao-do-vidro` 20 + `tipografia` 11 + `iniciais` 9 + `respiro` 6 = **46**.
O BOARD §14 diz "46 casos novos em **5** arquivos": são **4**.

Não acreditei no verde. Mutei o código e conferi o vermelho:

| mutação | resultado |
| --- | --- |
| `superficieOpaca` → sempre `false` | 🔴 1 falha |
| `superficieOpaca` passa a incluir `'plataforma'` | 🔴 1 falha |
| `deveMedirFps` sem o gate de `permitido` | 🔴 1 falha |
| ordem: `fps` antes de `preferencia` | 🔴 2 falhas |
| `FOLGA_ACIMA_DA_BARRA` 12 → 0 | 🔴 1 falha |
| `ALTURA_DA_BARRA_DE_ABAS` 58 → 90 | 🟢 **26 passam — e é o certo** |

A última é a pergunta do portão, e a resposta é sim: o teste **acompanha
sozinho**. Ele afirma `paddingBottom === ALTURA + FOLGA + inset`, referenciando
as constantes, e a `FOLGA` ter virado 0 quebra o caso
`toBeGreaterThan(ALTURA + inset)` — ou seja, ele trava a *relação*, não repete
o número. Melhor ainda: `barra-de-abas.tsx:34` **importa** a altura de
`tema/respiro.ts` em vez de ter a sua, então não existem dois números para
divergir. Isto está certo e é o padrão que eu quero nas outras medidas.

`tipografia.test.ts` também prova a regra que a HIG pede (a ordem dos tetos
igual à ordem em repouso); conferi a conta à mão: 78,4 > 60 > 51 > 50,4 > 36,1 >
32 = 32 > 26 > 18,7. Hierarquia preservada a 200%.

### 🟠 P2 — três coisas novas sem nenhum chamador, duas com teste verde

Isto é o pior achado do pacote, e é do tipo que só aparece lendo o diff inteiro:

1. **`Tela comBarraDeAbas`** (`app/src/ui/tela.tsx:35`) — **ninguém passa
   `false`**. `grep -rn comBarraDeAbas app/` devolve só a própria `tela.tsx` e
   o teste. As **11 telas que vivem em `Stack` e não têm barra de abas**
   (`app/entrada/*` ×4 e `app/paciente/[id]/*` ×7 — os dois `_layout.tsx` são
   `Stack`, conferido) continuam reservando **70 px + área segura** de vão
   vazio no fim. **Esta é a minha ressalva A1 do Portão 5**: o conserto foi
   construído, documentado, testado — e ligado em ninguém. Dois dos 6 casos de
   `respiro.test.ts` cobrem um caminho que nenhuma tela do app alcança.
2. **`ProvedorDeVidro semMedidor`** (`vidro.tsx:117`) — o comentário diz
   *"Só para a galeria"*, e a galeria **não passa**. Zero chamadores, 1 teste
   verde.
3. `deveEmpilhar`/`ESCALA_QUE_EMPILHA` são usados (via `useTextoAmpliado` em
   `linha-de-refeicao.tsx:61`) — este eu conferi e **está ligado**, cito para
   mostrar que a lista acima é por verificação e não por suspeita.

Teste verde sobre caminho morto é pior do que teste nenhum: ele faz o BOARD
dizer "fechado". **Dono: designer. Prioridade: antes da próxima rodada de
design** (ligar os 11 chamadores, ou tirar o parâmetro e o teste).

## 6. A recusa da chave de "texto maior" — ✅ argumento de pé, 🟡 substituto incompleto

**O argumento se sustenta, e é verificável.** `maxFontSizeMultiplier` do React
Native multiplica o `fontScale` do sistema; uma escala própria do app entraria
como segundo fator sobre o mesmo tamanho. A pessoa a 200% com 1.3 do app
receberia 260%, e os tetos por papel (`tetoDeAmpliacao`) estão calibrados em
cima do `fontScale` cru — um multiplicador do app passaria por fora deles. Não
é desculpa: é a conta. Recusar a própria ideia por motivo técnico, e escrever o
motivo, é o comportamento que eu quero ver.

**O substituto resolve menos do que anuncia.** Mostrar a escala, a amostra no
tamanho real e onde mudar **informa**, não conserta — mas eu aceito, porque o
conserto de verdade são os tetos por papel e o empilhamento, e esses entraram
no código e chegam às 31 telas pelo `Txt`. Duas ressalvas:

- 🟠 **P3:** `useTextoAmpliado` lê `useWindowDimensions().fontScale`, que **na
  web é sempre 1** (`medidas.ts:69-73`). No build web — que é o que está
  publicado hoje — a tela vai afirmar *"Seu aparelho está com o texto em
  100%"* para quem está com 150%, e a amostra não muda. Uma frase que informa
  errado é pior do que nenhuma. Esconder a linha quando `Platform.OS === 'web'`.
- 🟡 Não verificado aqui: que a amostra e os tetos se comportem num aparelho a
  200%. Não tenho tela. O teste prova a aritmética da hierarquia, não o pixel.

## Diff, cadeia de entrega e segurança

- **Sem dependência nova** (nenhuma linha de `package.json`/lock no commit) —
  a regra do BOARD §6 foi respeitada.
- `grep` no diff por `console.log`, `TODO`, `FIXME`, segredo, `Bearer`,
  `localhost`: **nada**. Nenhum texto de interface fora do i18n nos arquivos de
  produção (os literais do diff são comentário; os da galeria são de `__DEV__`).
- Nenhum teste apagado ou desligado; a contagem só subiu (80 → 126).
- Arquivos fora da área do designer: só `docs/agentes/BOARD.md` (+97), que é
  onde ele deve prestar contas. Nada meu, nada da API.
- Cadeia: a proposta Apple §6 foi implementada nos itens 11 e 13; o que o
  guardião exigiu nesta rodada, nada — ele não abriu item.
- **Atenção:** `app:textos` **não** é verificador de i18n (é
  `verifica-textos-de-lembrete.mjs`, só mensagens de lembrete). Então "nenhum
  texto fixo fora do i18n" nesta rodada é **leitura minha do diff**, não
  verificação automática. Falta um verificador de literal em JSX — vale uma
  tarefa.
- `npm audit` sem novidade: `domutils` (alto, via `react-native-svg`, conserto
  é quebra de versão) e `minimatch` (moderado). Nenhum dos dois é alcançável
  pelo app em execução; seguem registrados, não liberados.

## O que falta para ficar pronto (desta rodada)

| # | o que | onde | dono | prioridade |
| --- | --- | --- | --- | --- |
| P1 | "92% no escuro" contradiz a correção da própria rodada | `docs/DESIGN.md:716` | designer | **antes de publicar** |
| P2 | `comBarraDeAbas` e `semMedidor` sem nenhum chamador; A1 do Portão 5 segue aberta nas 11 telas em `Stack` | `app/src/ui/tela.tsx:35`, `app/src/tema/vidro.tsx:117` | designer | alta |
| P3 | "texto em 100%" mente no build web | `app/src/funcionalidades/aparencia/seletor.tsx:134` | designer | alta |
| P4 | comentário falso sobre a migração de `'vidro'`; `sanear()` sem teste | `app/src/funcionalidades/aparencia/index.ts:39` | designer | média |
| P5 | abertura do app: fonte de 390 kB + `/auth/me` com teto de 20 s + splash sem `preventAutoHide` | `app/app/_layout.tsx:108`, `app/src/estado/sessao.tsx:126` | casca do app | **alta — é a queixa viva do dono** |
| P6 | BOARD diz "5 arquivos" de teste; são 4 | `docs/agentes/BOARD.md` §14 | designer | baixa |
| P7 | não existe verificador de texto fixo fora do i18n | `scripts/` | orquestrador | média |

---

# PORTÃO 5 — Rodada 9 (30/12/2026) · portão de publicação

## Veredito

- **Código da rodada (`00eea6d` design + `232ea5f` cliente da API): APROVADO
  COM RESSALVAS.** `npm run check` **VERDE (2 avisos conhecidos)**, rodado por
  mim do zero; `npx expo export --platform android` limpo; os cinco pontos
  pedidos conferidos um a um.
- **Publicação: REPROVADA até corrigir P1.** O APK que vai subir pede
  **RECORD_AUDIO (microfone)** e **SYSTEM_ALERT_WINDOW (sobrepor telas)** sem
  usar nenhuma das duas. Não é defeito desta rodada; é defeito que só aparece
  no portão de publicação, e este é o portão.

## O quadro que eu rodei

```
api:testes ok (431) · api:tipos ok · api:build ok · borda:{tipos,fumaca} ok
api:semente ok · api:eval ok · app:testes ok (80/11 arquivos) · app:tipos ok
app:lint ok · app:textos ok · api:automacoes ok · app:marca ok
api:documento ok · api:alimentos ok · atualizacoes:{testes,tipos,apk} ok
app:expo-doctor AVISO (exige exp.host, bloqueado nesta rede)
api:auditoria ok · app:auditoria AVISO (domutils, minimatch)
VERDE (com 2 aviso(s))
```

`npx expo export --platform android` → bundle **5,14 MB** + **4,1 MB de
assets**, código 0.

## 1. O respiro de baixo, tela por tela — ✅ verificado (por leitura, não por aparelho)

`Tela` (`app/src/componentes/base.tsx:265`) reserva `espaco.xxl*2 +
areaSegura.bottom` = **64 + inset**; a barra ocupa `ALTURA_DA_BARRA + inset` =
**58 + inset** (`app/src/ui/barra-de-abas.tsx:28`). Folga de 6 px, constante em
qualquer aparelho.

Conferi **todas as 17 telas** que ficam dentro de um navegador de abas (e
portanto sob a barra flutuante), não uma:

| papel | telas | contêiner |
| --- | --- | --- |
| paciente, abas | index, plano, diario, progresso, conversa, perfil | `<Tela>` |
| paciente, sem aba mas dentro do navegador | registrar, analisar-foto, medidas, lembretes, triagem | `<Tela>` |
| nutricionista, abas | index, feed, ferramentas, perfil | `<Tela>` |
| nutricionista, sem aba | novo-paciente, resumo-da-semana | `<Tela>` |

Nenhuma usa `ScrollView`/`FlatList` própria, nenhuma sobrescreve
`paddingBottom` pelo `style` (as únicas telas que passam `style` a `Tela` são
as de entrada, com `flexGrow`/`justifyContent`), e não há nada posicionado em
`bottom` absoluto dentro das abas — o `Toast` é de topo
(`src/ui/toast.tsx:157`). O composer da conversa rola junto, dentro de `Tela`.

**Não verificado:** a aparência disso num aparelho real. Não há teste de
leiaute (ver §6) e eu não tenho tela aqui. O que eu posso afirmar é a
aritmética e a cobertura — não o pixel.

**Ressalva A1 (cosmética):** `Tela` soma os 64 px também nas telas SEM barra de
abas (entrada, `paciente/[id]/*`), que ganham um vão extra no fim.

## 2. Os três estados do token — ✅ verificado, e a rede morde

Não me contentei com "o teste existe". Mutei três coisas e conferi o vermelho:

| mutação | resultado |
| --- | --- |
| voltar o guarda para `if (token === '')` (o bug) | **falha** `cliente.test.ts:56` — recebeu `codigo: 'unauthorized'` (foi à rede) em vez de `sem_sessao` |
| trocar o guarda por `if (!token)` (o "conserto" que derruba o login) | **falha** "chamada pública sai sem cabeçalho" — `ErroDaApi: A sua sessão expirou` em `cliente.ts:78` |
| apagar a linha do `Authorization` | **falha** `cliente.test.ts:45` — cabeçalho `undefined` |

Os três estados estão amarrados por teste, incluindo o perigoso (`undefined` =
chamada pública). Árvore revertida e limpa.

**Ressalva A2 (baixa, mas corrige um texto que mente).** O comentário em
`cliente.ts:70` diz que o guarda "impede que `useTrataErro` apague a sessão e o
cache". **Não impede.** O erro que ele lança tem `status: 401`, e
`ErroDaApi.sessaoExpirou` é exatamente `status === 401`
(`cliente.ts:28`) — se esse erro chegar a `useTrataErro`
(`src/estado/sessao.tsx:269`), a sessão é apagada e a pessoa vai para a
entrada, igualzinho ao 401 do servidor. O que salva hoje é que o **único**
chamador que passa `null` é `ProvedorDeLembretes`
(`src/funcionalidades/lembretes/contexto.tsx:70`), e ele engole o erro num
`catch` e cai no cache. Todas as telas passam por `useToken()`, que devolve
`''`. Ou seja: o conserto é correto e economiza uma ida anônima ao servidor,
mas o benefício descrito no comentário é maior do que o real. Corrigir o
comentário, ou usar um status próprio (ex.: 0) para o caso local.

## 3. Contraste — ✅ refeito por mim, com uma divergência no tema escuro

Recalculei do zero (composição alfa + WCAG 2.1 sobre os valores dos tokens),
sem olhar a tabela antes. **Claro: bate número a número.**

| par | designer | eu |
| --- | --- | --- |
| `textoFraco` / moldura (rótulo inativo), claro | 5.53 | **5.53** |
| `principal` / moldura (rótulo ativo), claro | 4.65 | **4.65** |
| `textoApagado` / moldura — o reprovado | 4.37 | **4.37** |
| `texto` / moldura, claro | 15.58 | **15.58** |
| faixa: `principal`/`cartao` (1.4.11) | 5.32 / 7.57 | **5.32 / 7.57** |
| faixa: `bordaForte`/`cartao` (1.4.11) | 3.51 / 3.21 | **3.51 / 3.21** |
| faixa: `bordaForte`/`fundo` (1.4.11) | 3.26 / 3.48 | **3.26 / 3.48** |

**A divergência (ressalva A3).** A coluna **escuro** da tabela nova de
`docs/DESIGN.md:387` foi calculada com a moldura a **0.94**, mas o código
envia **0.92** (`src/tema/cores.ts:126`, `rgba(21,27,24,0.92)`). Os valores
reais são menores:

| par, tema escuro | documento | real a 0.92 |
| --- | --- | --- |
| `textoFraco` / moldura | 6.60 | **6.21** |
| `principal` / moldura | 6.44 | **6.05** |
| `texto` / moldura | 12.84 | **12.07** |
| `textoApagado` / moldura | 4.94 | **4.64** |

Reproduzi a conta com 0.94 e os números do documento aparecem exatos — é esse
o erro. **Ninguém reprova no AA** (todos ≥ 4.5), então não é defeito de
acessibilidade; é um documento que promete margem que o código não tem.
Alinhar os dois: ou o escuro vai a 0.94, ou a tabela vai a 0.92.

## 4. O desfoque e o cinto — 🟡 o mecanismo existe; o cinto não aperta onde dói, e "Sem vidro" não é sem vidro

O que **existe de verdade** em `src/tema/vidro.tsx`, e eu li linha a linha:

- **uma superfície por vez**: `ehODaVez()` (`vidro.tsx:166`) só devolve `true`
  para o primeiro registro, com a folha tendo precedência sobre a moldura;
- **nunca atrás de lista longa**: só duas peças chamam `useVidro` — a barra de
  abas e a folha. Nenhuma lista, nenhum cartão. `GlassCard` não entra na fila e
  **não é usado por nenhuma tela de produto** (só pela galeria);
- **piso de 55 fps**: `PISO_DE_FPS = 55` (`vidro.tsx:95`), medido por
  `useFrameCallback` entre 0,5 s e 3,5 s, uma vez por sessão, e ao reprovar
  liga `travadoPorFps` pelo resto da sessão.

Três achados contra o que está escrito:

**A4 (médio) — "Sem vidro" não desliga a translucidez, só o desfoque.** Com
`opaco`, `GlassSurface` cai no ramo sem `BlurView`, mas pinta
`backgroundColor: cores.molduraVidro`, que é `rgba(...,0.94)`
(`src/ui/superficie-de-vidro.tsx:66`). Quem liga "Sem vidro" — ou "Reduzir
transparência" do iOS — continua com uma barra translúcida a 94%. O
`docs/DESIGN.md` e o comentário do componente dizem "a mesma caixa aparece
**opaca**". Falta um token opaco para esse ramo.

**A5 (médio) — "Sistema" e "Com vidro" são o mesmo botão.** Em
`vidro.tsx:148`, `atual` só é consultado para `=== 'opaco'`. Com `'sistema'` ou
com `'vidro'` o resultado é idêntico em **todos** os casos (inclusive com
"reduzir transparência" ligado, que vence os dois). A terceira chave tem três
opções e dois comportamentos: uma delas não faz nada.

**A6 (baixo, mas é desempenho no Android).** No Android o desfoque nunca é
pintado (`vidro.desfoqueRealNoAndroid = false`, `vidro.tsx:298`), mas o medidor
roda assim mesmo: `alguemDesfocando` só olha `permitido && registros.length`,
sem olhar a plataforma. Resultado: 3,5 s de `useFrameCallback` na abertura,
medindo o custo de um desfoque que não existe, justamente no aparelho de que o
dono reclama de lentidão — e, se reprovar, desliga algo que já estava
desligado. Uma condição a mais resolve.

**Para o dono, em português:** no Android esta rodada **não tem desfoque**. O
que ele vai ver é a barra arredondada flutuando com o conteúdo passando por
baixo. Isso está escrito em `docs/DESIGN.md` e é uma escolha defensável — mas
quem ler "vidro" no relatório e abrir o Android vai procurar o vidro.

## 5. As duas dependências não usadas — ✅ medido: quase não pesam. O peso está em outro lugar

| pacote | entra no APK? | quanto |
| --- | --- | --- |
| `expo-linear-gradient` | **sim** — é módulo nativo e o autolinking do Expo o inclui mesmo sem import (confirmado em `expo-modules-autolinking search`) | o `.aar` tem **20,9 kB**. Num APK de 35–102 MB, é 0,02–0,06% |
| `@expo-google-fonts/inter` | **não** — é JS + 18 `.ttf`, e o Metro só empacota o que é importado. Exportei e conferi: **nenhum `.ttf` da Inter** nos 46 assets; a palavra "Inter" não aparece no bundle | 0 byte no APK (7,8 MB em `node_modules`, que é tempo de instalar, não tamanho de app) |

Então: **removê-las é higiene, não desempenho.** Vale registrar que
`expo-linear-gradient` está listada no próprio BOARD §6 como "**não pedida, de
propósito**" e foi instalada assim mesmo — processo, não risco.

**O peso de verdade eu achei, e medi (P2).** O app empacota **as 19 famílias de
ícones** do `@expo/vector-icons` (4,1 MB de `.ttf`: MaterialCommunityIcons 1,3
MB, FontAwesome6 424 kB, Fontisto 314 kB…), e usa **uma**, a Ionicons (390 kB).
A causa são 7 arquivos que importam o barril `@expo/vector-icons` em vez de
`@expo/vector-icons/Ionicons` — e um deles é novo desta rodada
(`src/ui/botao-de-icone.tsx:1`); os outros são `botao.tsx`, `toast.tsx`,
`celebracao.tsx`, `cartao-refeicao.tsx`, `linha-de-refeicao.tsx`,
`revisao-foto.tsx`.

Troquei os sete, exportei de novo e medi (depois revertido; árvore limpa):

```
antes:  bundle 5.140.625 B + assets 4,1 MB
depois: bundle 4.797.435 B + assets 548 kB
ganho:  -343 kB de JS e -3,6 MB de fontes  →  ~3,9 MB a menos no APK
```

Dezenove vezes o que as duas dependências discutidas pesam juntas, com sete
linhas de import.

## 6. O que mais eu encontrei

**P1 (bloqueia a publicação) — permissões que o app não usa.** `aapt dump
permissions NutriApp-atualizavel.apk`:

```
android.permission.RECORD_AUDIO
android.permission.SYSTEM_ALERT_WINDOW
android.permission.WRITE_EXTERNAL_STORAGE (maxSdk 32)
```

Nenhuma delas tem uso no código. Na ficha da Play Store, um app de **saúde**
aparecerá pedindo **microfone** e **sobrepor outras telas** — é o tipo de coisa
que o usuário lê antes de instalar e que atrai pergunta na revisão. Vêm do
modelo do `prebuild`; `app.json` não declara `android.permissions`. Como
`android/` é ignorado pelo git (`app/.gitignore:44`), **editar o manifesto à mão
não adianta**: a correção tem de ser em `app.json`
(`android.permissions`/`blockedPermissions`), seguida de prebuild e de um novo
`aapt dump` para conferir.

**A7 (médio) — a rodada inteira de design não tem um único teste.** `app` tem
80 testes em 11 arquivos; nenhum toca `GlassSurface`, `Sheet`,
`AdherenceStrip`, o provedor do vidro ou o respiro de `Tela`. O BOARD registra
que a biblioteca de teste de componente está "pendente, prioridade baixa"; eu
registro que, com ela pendente, **a única rede sob a mudança que toca todas as
telas é leitura humana**.

**A8 (baixo) — texto fora do i18n:** `rotuloFechar = 'Fechar'`, valor padrão em
`src/ui/folha.tsx:53`. Os dois chamadores reais passam `t('comum.fechar')`,
então ninguém vê — mas o padrão é um texto em português no código, e
`npm run check` não pega isso: a etapa `app:textos` só confere os textos de
lembrete, não existe varredura geral de literal de interface.

**A9 (baixo) — `/dev/gallery` continua viajando no bundle de produção.** A rota
está trancada (`app/dev/_layout.tsx:13`, `if (!__DEV__) return <Redirect/>`),
então não é risco de exposição; é peso. O próprio designer anotou isso no BOARD.

**Sobre o `dist*/**` do eslint — ele não esconde nada hoje, e eu testei.**
Criei `app/dist-teste-fiscal/x.js` com erro: o eslint o ignorou, como
prometido. E pus um `const naoUsado` dentro de `src/ui/folha.tsx`: o eslint o
**pegou** — a regra não vazou para o código de verdade, e nenhuma pasta de
fonte do projeto começa com "dist". Duas observações, mesmo assim: (a) a pasta
`app/dist-web-conferir/` **não está no `.gitignore`** (só `dist/`,
`dist-android/`, `dist-ios/` estão), então ela pode ser commitada por acidente
— apagar antes de publicar, ou acrescentar `dist*/` ao `.gitignore`; (b)
variável não usada é **warning**, e `npm run check` passa com warning: código
morto não derruba a régua.

## Quadro do PRD §8, nesta rodada

| item | estado |
| --- | --- |
| nada de conteúdo preso atrás da barra de abas | ✅ nas 17 telas (aritmética + cobertura; pixel ⚪) |
| sessão nunca sai anônima; login/cadastro/troca de senha seguem públicos | ✅ com teste que morde |
| contraste AA nos pares novos | ✅ recalculado; tabela escura desatualizada (A3) |
| orçamento de desempenho do vidro | 🟡 existe, mas não vale no Android e custa 3,5 s lá (A4/A6) |
| controle da pessoa sobre a transparência | 🟡 uma das três opções não faz nada (A5); "Sem vidro" não é opaco (A4) |
| tamanho do app | ❌ 3,9 MB de fonte de ícone sem uso (P2) |
| permissões mínimas | ❌ microfone e sobreposição sem uso (P1) |
| tátil nos três momentos | ⚪ não verificável sem aparelho |

## O que corrigir antes de publicar

| # | o que | dono | prioridade |
| --- | --- | --- | --- |
| P1 | tirar `RECORD_AUDIO` e `SYSTEM_ALERT_WINDOW` (e rever `WRITE_EXTERNAL_STORAGE`) via `app.json`, prebuild, e conferir com `aapt dump permissions` | engenheiro | **bloqueia** |
| P2 | sete imports `@expo/vector-icons` → `@expo/vector-icons/Ionicons`: −3,9 MB, medido | engenheiro | alta (o dono reclamou de app grande; a build vai ser refeita de qualquer jeito por causa de P1) |
| A4 | token opaco para o ramo sem desfoque — "Sem vidro" tem de ser sem vidro | designer | média |
| A5 | "Sistema" e "Com vidro" idênticos: ou diferenciar, ou deixar duas opções | designer | média |
| A3 | alinhar a coluna escura da tabela de contraste com o 0.92 do código | designer | média |
| A2 | o comentário do `cliente.ts` promete mais do que o guarda faz | engenheiro | baixa |
| A6 | não medir fps onde o desfoque nem é pintado (Android) | designer | baixa |
| A7 | teste de componente para o que esta rodada criou | engenheiro | média (rodada 10) |
| A8 | `'Fechar'` para o i18n; e uma varredura de literal de interface no `check` | engenheiro | baixa |
| A9 | `/dev/gallery` fora do bundle de produção | engenheiro | baixa |
| — | `dist*/` no `.gitignore` e apagar `app/dist-web-conferir/` | engenheiro | baixa |

## Nota de prontidão

**Teste fechado.** O produto funciona de ponta a ponta e a régua está verde,
mas o pacote que iria para a loja pede permissões que não usa e carrega 3,9 MB
de fonte morta. Nenhum dos dois é difícil; os dois são visíveis para quem
instala.

---

---

# PORTÃO 4 — Rodada 8 (30/12/2026) · portão de publicação

## Veredito: **APROVADA COM RESSALVAS**

Liberada para publicar. Nenhum ❌ em item [M], nenhum achado de segurança
crítico ou alto aberto, `node scripts/check.mjs` **VERDE (2 avisos
conhecidos)** rodado por mim do zero. As quatro coisas que o orquestrador
pediu nominalmente eu verifiquei no dado que sai da rota, não no código: as
quatro passam. As ressalvas abaixo são cobradas na rodada 9 e **duas delas
precisam de um passo do orquestrador antes do deploy** (§R1 e §R2).

## O quadro que eu rodei

```
api:testes ok · api:tipos ok · api:build ok · borda:tipos ok · borda:fumaca ok
api:semente ok · api:eval ok · app:testes ok · app:tipos ok · app:lint ok
app:textos ok · api:automacoes ok · app:marca ok · api:documento ok
api:alimentos ok · atualizacoes:{testes,tipos,apk} ok
app:expo-doctor AVISO (exige exp.host, bloqueado nesta rede)
api:auditoria ok · app:auditoria AVISO (domutils, minimatch)
VERDE (com 2 aviso(s))
```

Além da régua: `npm test` da API **431 testes**, quatro corridas completas;
`npx expo export --platform android` **saiu limpo** (bundle 5,1 MB, código 0);
semente num banco descartável criando os três pacientes; API de pé em
`:4411` e exercitada por `curl`.

## 1. A doutrina de retenção, nos marcos — ✅ verificado, e os testes mordem

Rodei `catalogo.test.ts` (6 testes) e `resumo.test.ts` (6 testes): verdes. Mas
nome de teste não é prova, então **mutei os textos e conferi que o vermelho
aparece**:

- troquei `marcos.refeicoes10` por *"Nao perca sua sequencia: melhor recorde,
  10 refeicoes."* → **2 testes falharam**, um por "perca/sequencia", outro por
  "melhor/recorde";
- acrescentei a `resumoDaCarteira` a chave *"Ranking: o melhor e o pior
  paciente da semana, por pontuacao."* → **1 teste falhou**.

Os dois iteram sobre os textos **resolvidos** (`t(...)` e `ptBR.*`), não sobre
nomes de chave. Revertido; árvore limpa.

O resto da doutrina também confere: `api/src/lib/marcos.ts` não tem **uma**
regra que olhe para dias consecutivos; `UNIQUE (patient_id, code)` está na
migração 9; a chama de dias seguidos saiu do cabeçalho de Hoje e virou legenda
`cor="apagado"` em Progresso.

**Ressalva R4**: o teste dos marcos enumera o **catálogo**, não o *namespace*
`ptBR.marcos`. Uma chave nova em `marcos.*` que não entre no catálogo escapa da
rede. O teste do resumo faz o contrário (varre o namespace) e é o padrão certo.

## 2. O resumo da carteira não é placar — ✅ verificado no dado

`GET /digests/latest`, resposta real da minha instância: `needsAttention` com
`{patientId, name, reason, reasonDays, action}`, `doingWell` só com
`{patientId, name}`, `numbers` só da carteira. **Sem `score`, sem `rank`, sem
`position`, sem nota, sem percentual por paciente.** O peso que ordena fica
dentro da função pura e não sai.

Autorização conferida ao vivo: sem token **401**; como paciente, `/digests` e
`/digests/latest` **403**. Nenhuma string fixa nas duas telas novas — todo
texto vem do i18n.

O teste `não existe nota, posição nem pontuação por paciente` eu li com
desconfiança (ele filtra a lista esperada pelas chaves presentes). Conferi a
álgebra: chave **a mais** quebra a igualdade de tamanho; o filtro só perdoa a
opcional ausente. É honesto.

## 3. As chaves de ocultar números — ✅ verificado, os dois casos

| Teste meu | Resultado |
|---|---|
| Beatriz (`show_weight=0`), `GET /me/progress` | sem `weights`, sem `trendKg`, sem `lastWeight`, sem `targetWeightKg` — a seção some inteira |
| Beatriz, marcos | `primeiro_peso` **não** é concedido; os outros quatro vêm |
| Mariana com `show_weight=0` temporário | paciente não recebe peso; `POST /me/weight` → **403** |
| o mesmo paciente visto pelo profissional | **7 pontos com `trendKg` e a meta** — a chave é sobre o que o paciente vê |
| `milestones_enabled=0`, varri `/me`, `/me/today`, `/me/progress`, `/me/plan`, `/me/diary`, `/me/routine`, `/me/measurements`, `/me/messages`, `/me/summary` | **nenhum marco em nenhuma** |

A única ocorrência remanescente de "milestone" é `settings.milestonesEnabled:
false` — o estado do próprio interruptor, como as outras chaves. Chaves
restauradas ao fim.

**Ressalva R5** (baixa): `POST /me/milestones/:code/seen` responde **200** com
o interruptor desligado. Não vaza nada; grava `seen_at` de um recurso apagado.

## 4. O cabeçalho `x-partida` — ✅ verificado no estado de publicação

Escrevi um arranjo próprio que roda a função de borda **sem `medir_partida` em
`app_config`** — que é o estado em que a produção vai subir. Quatro pedidos:

```
sem x-medir             -> null
x-medir com senha certa -> null
x-medir vazio           -> null
x-medir de 200 bytes    -> null
cabeçalhos da resposta  -> (nenhum)
```

Falha fechado, como prometido. `pediuAMedicao` tranca em
`if (!segredoDaMedicao || !valor) return false`, compara com `timingSafeEqual`,
e `x-partida` não está em `Access-Control-Expose-Headers`. O `x-medir` é
consumido na borda e não chega à API. As três condições do guardião valem.

**Ressalva R2**: com a chave ausente, **o orquestrador não consegue medir a
partida a frio que acabou de otimizar**. Para medir: inserir a chave, medir,
apagar — e o `PUBLICAR.md` §"Medir a partida a frio" não diz isso.
**Ressalva R6**: a tranca não está em `docs/DECISOES.md`; está só no BOARD.

## 5. Specs 03 e 07 — a entrega da rodada 7 estava mesmo feita?

**Sim, no essencial.** Não foi dada por pronta cedo demais, mas nenhuma das
duas está 100%.

**Spec 03 (água):** critérios 1, 2, 4 e a autorização cruzada têm teste de API
(`test/agua.test.ts`, 4 testes, verdes). Critério 6 (sem tarefa de água, sem
cartão) confere por leitura — `filter(tarefa => tarefa.kind === 'water')`.
Critério 7 confere: `accessibilityRole`, `accessibilityLabel` por botão e
`minHeight: toque.confortavel` = **48 px** (PRD pede ≥ 44).
🟡 Critério 5 (modo avião): `src/funcionalidades/agua/fila.ts` existe e a
lógica está correta, mas **não tem um único teste**. ⚪ Critério 3 (virada da
meia-noite no fuso do aparelho) não é verificável aqui.
**Desvio pequeno**: a spec pede a fila por paciente
(`routine.pending.<patientId>`); a implementação usa uma chave global
`rotina.pendentes`. Num aparelho compartilhado o pendente de A vira 404 ao
tentar sair — não vaza, mas some em silêncio.

**Spec 07 (comentar do feed):** os 7 critérios estão atendidos; 7 testes de API,
incluindo as duas autorizações cruzadas, o desfazer em 5 min e a tentativa de
apagar comentário alheio. A dica "Comece pelo que o paciente fez bem…" está no
i18n e ligada em `feed.tsx:261`. Os 4 emojis vivem num arquivo só, nenhum de
julgamento.
🟡 **Ressalva R7**: a spec chama o critério 6 de testável e **não há teste**
sobre `emojis.ts`. Amanhã alguém acrescenta 👎 e nada fica vermelho — enquanto
os marcos e o resumo ganharam exatamente essa rede.

## 6. O teste de sessão do guardião — **frágil, e eu sei por quê**

Eu reproduzi. Oito corridas isoladas: 8 verdes. **Quatro corridas da suíte
completa: 1 vermelha.**

```
test/security/sessao.test.ts (16 tests | 1 failed)
AssertionError: conta existente 6.07 ms x inexistente 1.99 ms (razão 3.05):
expected 3.053641298822597 to be less than 2.5
```

Não é instabilidade genérica de temporização, e **não é regressão de produto**:
a defesa está lá e correta (`referenciaDeTempo` em `src/routes/auth.ts:78`, o
bcrypt roda sempre, inclusive contra o hash fantasma). O defeito é da **régua**:
`src/lib/password.ts:8` usa `ROUNDS = 4` em teste e `10` em produção. Com custo
4 o bcrypt custa ~2 ms, então a busca do usuário no banco — que só o caminho
"conta existe" paga — é um termo **da mesma ordem** e sozinha põe a razão em 3×.
Em produção o bcrypt custa ~100 ms e essa mesma busca é 1–2% dele: a razão fica
≈ 1. O teste mede uma razão cujo denominador foi encolhido 64 vezes de
propósito. Intercalar as medidas não resolve isso; é assimetria estrutural, não
ruído.

**Julgamento: frágil demais para ser portão como está.** Um teste de segurança
que fica vermelho sozinho em 1 de 4 corridas ensina todo mundo a ignorar
vermelho — e o próximo vermelho pode ser de verdade. **Não baixar a barra e não
apagar o teste.** Consertar a medição: forçar `ROUNDS = 10` dentro deste teste
(são 42 chamadas, ~4 s a mais, uma vez), ou medir só o `verifyPassword`. A
faixa 0.4–2.5 continua pegando o que precisa (tirar o hash fantasma põe a razão
em dois dígitos). **Prioridade alta, dono: guardião. Não bloqueia publicar** —
bloqueia confiar na régua.

## 7. Revisão dos diffs

Limpo. Zero `TODO`/`FIXME` de verdade (os aparentes são a palavra portuguesa
"TODOS"), zero `@ts-ignore`, zero `eslint-disable`, zero `.skip(`/`.only(`,
zero teste apagado — 431 passam, contra 320 no portão 3. Nenhum `console.log`
com dado pessoal: os três da função de borda imprimem tempos de partida e erro
de subida. Nenhuma dependência nova nesta rodada (`api/package.json` ganhou só
os dois scripts da borda). Nenhum texto fixo fora do i18n nas telas novas.
Nenhum segredo no código: os da partida nascem de `gen_random_bytes` dentro do
Postgres. As duas migrações novas seguem o padrão das 26 tabelas
(`ENABLE ROW LEVEL SECURITY` sem política, acesso só pela conexão direta) e são
idempotentes (`IF NOT EXISTS`), então reaplicá-las é seguro.

## 8. Cadeia de entrega entre agentes

- **Pesquisador → engenheiro**: specs 04, 08 e 09 implementadas critério a
  critério; cada arquivo cita a spec que o origina. Decisões registradas em
  `docs/DECISOES.md` (meia-vida de 7 dias, reinício de 21 dias, por que nada
  zera), como as specs exigiam.
- **Designer → telas**: os marcos usam `toque`/`Txt`/cores do tema; o alvo de
  48 px vem de `src/tema/medidas.ts`. Sem cor de alerta na corrente
  interrompida, como pedido.
- **Guardião → engenheiro**: o parecer 16.4 pedia portão, CORS fechado e
  nenhum tempo por pedido. Os três foram aplicados **e testados**
  (`borda:fumaca`), e a lacuna 16.5 — a função de borda fora da régua — foi
  fechada com `borda:tipos` + `borda:fumaca`. Esta é a melhor entrega de
  cadeia até aqui. A ressalva é que a decisão não desceu para `DECISOES.md`.

## Ressalvas, com dono e prioridade

| # | O quê | Dono | Prioridade |
|---|---|---|---|
| R1 | Confirmar `schema_migrations` da produção em `1..10` **antes** de publicar o pacote: a borda sobe com `RUN_MIGRATIONS: 'false'` e as migrações 9 e 10 **nasceram nesta rodada** (41b15c6 e 66c2c65). Se a produção estiver em `1..8`, o código novo quebra em `milestones` e `nutritionist_weekly_digests`. Eu **não** verifiquei a produção. | orquestrador | **bloqueia o deploy** |
| R2 | `PUBLICAR.md` não diz que medir a partida exige inserir `medir_partida` e apagá-la depois | engenheiro-infra | alta |
| R3 | `test/security/sessao.test.ts` vermelho em 1 de 4 corridas por `ROUNDS=4` (§6) | guardião | alta |
| R4 | Teste dos marcos varre o catálogo, não o namespace `ptBR.marcos` | engenheiro-funcional | média |
| R5 | `POST /me/milestones/:code/seen` responde 200 com o interruptor desligado | engenheiro-funcional | baixa |
| R6 | A tranca do `x-partida` não está em `docs/DECISOES.md` | engenheiro-infra | baixa |
| R7 | Sem teste sobre `src/funcionalidades/feed/emojis.ts` (critério 6 da spec 07) | engenheiro-funcional | média |
| R8 | Fila de água com chave global, não por paciente (spec 03 pede por paciente) | engenheiro-funcional | baixa |
| R9 | `domutils` (2 altas) e `minimatch` (moderada) seguem abertos no app | engenheiro-infra | baixa — ver abaixo |

**Sobre o R9, para não virar pânico nem desleixo**: as seis advertências do
`domutils` são negação de serviço ao percorrer documento muito aninhado, e
chegam por `react-native-svg → css-select → domutils`. Fui ver se o caminho é
alcançável: o app usa **só** componentes declarativos (`Svg`, `Path`, `Circle`,
`Rect`, `Line`), **nenhum `SvgXml` nem `SvgUri`** — nada no app entrega SVG de
terceiro para ser interpretado. O conserto é `react-native-svg@10`, uma
regressão de versão que quebraria todos os gráficos. **Aceitar e anotar** é a
decisão certa aqui; o `override` de `minimatch` para `^11.0.12` não resolve
porque a advertência vai até `11.0.24`.

## O que ainda falta para ficar pronto

1. Confirmar as migrações da produção (R1).
2. Consertar a régua de tempo do guardião (R3) — antes que alguém se acostume.
3. As três redes de teste que faltam: fila de água, emojis do feed, namespace
   dos marcos (R4, R7, R8).
4. Nada disto se prova sem aparelho: lembrete que dispara, câmera, push,
   virada da meia-noite no fuso, partida a frio real. **Não verificado** aqui,
   e nenhum deles é "ok".

---

# PORTÃO 3 — Rodada 3 (29/12/2026)

## Veredito: **APROVADA COM RESSALVAS**

Rodei tudo de novo, do zero. `node scripts/check.mjs` **VERDE (2 avisos
conhecidos)**, agora com 12 etapas — entraram `api:eval`, `app:textos` e
`app:marca`. `npx vitest run`: **320 testes / 21 arquivos / 0 falha**, zero
`it.fails`, zero `.skip`. As afirmações do funcional e do guardião conferem,
**uma a uma**, e duas eu reproduzi por `curl` contra a minha própria
instância. Nenhum item [M] desta rodada está ❌.

Por que não APROVADA limpa: o `eval` existe mas **não mede o que o PRD manda
medir** (§1); a TACO de 597 **não chega à produção** por nenhum caminho
automático e o plano de publicação não a menciona (§2); 62% das linhas da
TACO têm o grupo errado e **isso aparece na tela do paciente** (§3); e a R3
abre a **terceira** rodada aberta com uma justificativa que eu derrubei (§4).

---

## 1. `npm run eval` — existe, roda, e mede a si mesmo

Rodei: 3 s, 6 casos, `Erro médio de kcal: 0,00%`, `Acerto de alimento:
100,0%`, `Erro médio de gramas: não medido`. Confirmo o número e **rejeito a
leitura de que ele fecha a R4**.

Fui ver de onde vem o 459 kcal do primeiro caso:

```
TACO "Arroz, tipo 1, cozido"              128 kcal/100 g × 150 g = 192
TACO "Feijão, carioca, cozido"             76 kcal/100 g × 100 g =  76
TACO "Frango, peito, sem pele, grelhado"  159 kcal/100 g × 120 g = 191
                                                          soma   = 459
eval/casos.json  "kcal": 459   e  "kcalEsperado": 192 / 76 / 191
```

**A referência é a tabela multiplicada pelos gramas, e o código mede a tabela
multiplicada pelos mesmos gramas.** 0,00% não é precisão: é a aritmética
batendo com ela mesma. Pior: o script injeta na etapa 2 os `termos` de busca
**escritos à mão no próprio arquivo de casos** (`visaoDaReferencia`,
`eval.ts`), não o que o modelo diria. São três camadas de circularidade —
gramas dados, termos dados, kcal derivado da mesma fonte.

O que ele **de fato** mede, e tem valor: que a busca case o termo com a linha
certa da TACO e que a conta não regrida. Isso não é nada — pegou o caso
"carne bovina grelhada" casando com linha digitada à mão (DECISOES §27), que
é exatamente o tipo de regressão silenciosa que eu temia. É um **teste de
regressão da etapa 2**, bem feito, honesto no rótulo ("não medido" em vez de
zero) e com portão de saída 1.

Mas o PRD §8 item 9 pede o erro de kcal e de gramas **sobre fotos com peso
conhecido**. A etapa 1 — a IA olhando o prato e dizendo "150 g de arroz" — é
**100% do erro que o paciente vê na tela**, e continua com **zero medição**.
`casosComFoto: 0`, `eval/photos/` vazio, `modelo: sem chave`.

**Veredito: R4 passa de ❌ para 🟡.** A infraestrutura de medição existe e é
boa; a medição que importa não foi feita. **Continuo não assinando a
publicação em loja.** O que eu disse no portão 2 — "publicar estimativa de
caloria sem medida de precisão é o risco que eu não assino" — vale igual
hoje, porque o número que mede a estimativa ainda não existe. Mudou o custo
de produzi-lo: antes faltava o programa, agora faltam **10 a 15 fotos de
prato pesado numa balança e uma chave de API**. É trabalho de uma tarde do
dono, não de um agente.

## 2. A TACO de 597 não chega à produção por caminho nenhum

Isto é o achado mais consequente do portão, e não estava na lista de ninguém.

```
$ rm -rf .banco-local && npm run seed && curl /foods?q=arroz
   {"total":3,"source":"TACO"}            ← TRÊS alimentos
$ npm run import:foods
   597 alimentos gravados.
$ curl /foods?q=tapioca    {"total":597}
```

A base de 597 **não está numa migração**: está em `api/data/foods/*.json` e só
entra no banco quando alguém roda `npm run import:foods` apontando para
aquele banco. O `seed` agora planta **3** alimentos de exemplo
(`seed.ts:289`), contra os 73 que plantava no portão 1 — num ambiente novo a
base **piorou**, não melhorou.

Consequência direta para o que o dono vai fazer esta semana: aplicar as
migrações 2, 3 e 4 e publicar a função **não traz os 597 alimentos**.
`PLANO-DE-PUBLICACAO.md` tem 4 passos e **não menciona `import:foods`** em
nenhum deles. Nada no código importa no boot (conferi `server.ts`, `app.ts`,
`migrations.ts`). E **ninguém contou quantos alimentos a produção tem hoje** —
eu não contei, porque não toco no banco real.

**Novo item R15, prioridade alta, dono funcional + dono do projeto:** contar
`SELECT count(*) FROM foods` na produção e rodar o import contra ela, como
passo explícito do plano de publicação, **antes** de publicar a função nova.
Sem isso a Rodada 3 inteira da TACO fica no container.

## 3. 363 dos 590 alimentos têm o grupo errado, e o paciente vê

Contei no JSON gerado pelo conversor:

```
363 | "Número do"                 ← 62% da tabela
 31 | Cereais e derivados
 30 | Verduras, hortaliças e derivados
 ...
```

`"Número do"` é pedaço de cabeçalho da planilha ("Número do alimento") que o
`converter-planilha.py` leu como nome de grupo. Não é cosmético de bastidor:
`app/app/(paciente)/registrar.tsx:250` imprime
`{alimento.groupName ? ' · ' + alimento.groupName : ''}` na lista de busca.
Confirmei pela API, com a base importada:

```
GET /foods?q=tapioca → "Tapioca, com manteiga" | grupo: "Número do"
GET /foods?q=frango  → "Frango, peito, sem pele, grelhado" | grupo: "Número do"
```

Ou seja, o paciente que buscar frango lê **"Frango, peito, sem pele,
grelhado · Número do"**. Os nutrientes estão certos — conferi 3 linhas contra
o JSON e contra a planilha oficial —, o rótulo é que é lixo. **R16, média,
funcional.** Conserto no conversor, não no app.

Registro a favor: o import imprime 4 avisos de coerência (aguardente,
cerveja, chá, fermento em pó) em vez de engolir. É o comportamento certo.

## 4. R3, terceira rodada aberta — e a justificativa não se sustenta

Confirmo o que eles declararam: `MealCard`, `PhotoReview` e `Celebracao`
aparecem **só** em `app/dev/gallery.tsx`. Nenhuma tela de verdade os importa.

A razão dada foi que a foto exige cabeçalho de autenticação e voltaria 401 em
branco. **Fui conferir e isso já está resolvido no produto, há rodadas:**

```tsx
// app/app/(paciente)/diario.tsx:106
<Image source={{ uri: `${API_URL}/photos/${refeicao.photoFile}`,
                 headers: { Authorization: `Bearer ${token}` } }} />
```

O diário já renderiza foto autenticada assim. Adotar o `MealCard` custa uma
propriedade de origem da imagem. **Não é bloqueio técnico; é trabalho que não
foi feito.** Eu aceito que não caiba na rodada — não aceito o rótulo de
impedimento. **R3c continua 🟡, agora com a justificativa derrubada.**

O que **fechou** da R3: `ProvedorDeAparencia` está montado na raiz
(`app/app/_layout.tsx:129`), com persistência (`useAparenciaGuardada`) e com
`useCores`/`useNomeDoTema` consumidos pelo roteador. O modo escuro e o
movimento reduzido do design system agora **chegam às telas**. **R3b ✅.**

## 5. O guardião: confirmei os dois achados dele, por `curl`

**L1 (429) — corrigido, verificado por mim.** Subi a API com
`RATE_LIMIT_MAX=5` e estourei:

```
HTTP/1.1 429 Too Many Requests
x-ratelimit-limit: 5   x-ratelimit-remaining: 0   retry-after: 40
{"error":"too_many_requests","message":"Muitas requisições em pouco tempo. Tente de novo em instantes."}
```

Antes era **500** em cima de força bruta — e eu não tinha pego isso em dois
portões, porque o teto de 300/min nunca era alcançável em teste. Tornar o teto
configurável foi o que tornou o bug **visível**; é a lição de método da
rodada.

**L2 (PIN) — continua aberto, e eu concordo com o rebaixamento.** `auth.ts:126`
aceita PIN de 3 a 8 caracteres e `auth.ts:133` compara sem contador de erro
por código; o único freio é o balde por IP. 10.000 combinações / 300 por
minuto = **~33 minutos de um IP só**. O impacto é inscrição indevida no
consultório e consumo de cota de IA, não leitura de prontuário alheio — por
isso **BAIXA para teste fechado**. Para a loja é **média e vira obrigação**:
basta um código de profissional circular numa rede social. **R17.**

**M6 (auditoria) — aceito pela leitura do código, não por execução.** A
escrita mora dentro de `owned()` (`patients.ts:131`), que é o único caminho
das rotas de profissional, e há 6 testes. As cinco decisões de §14.1 do
`SEGURANCA.md` são, na minha opinião, o melhor trabalho de projeto desta
rodada — em especial não gravar o nome do arquivo da foto e não gravar
tentativa recusada. **Mas a migração 4 não está na produção**, e
`RUN_MIGRATIONS` é `true` por padrão (`config.ts:118`): se alguém publicar a
função com a variável desligada, toda rota de profissional vai tentar
escrever numa tabela inexistente. Não derruba a requisição (escolha
consciente e declarada), mas enche o log e **a auditoria fica sem rastro
justamente no dia 1**. **R18, alta na hora de publicar:** aplicar a migração 4
antes da função, ou confirmar `RUN_MIGRATIONS=true`.

## 6. O resto das afirmações do funcional

| afirmação | meu veredito |
| --- | --- |
| TACO 73 → 597 (590 oficiais + 7 complementos), SHA-256 da planilha | **Confere.** `_fonte`, `_citacao`, `_licenca` e `_planilha` dentro do JSON; 590 na lista; 597 no banco depois do import |
| fonte citada na interface | **Confere.** `comum.fonteTaco` em `registrar.tsx:276` e `analisar-foto.tsx:291` — as duas telas onde o número aparece |
| `npm audit fix` sem `--force`; 5 → 4 vulnerabilidades | **Confere.** `4 vulnerabilities (2 moderate, 2 high)`. **R12 fechada.** As 2 altas são as do `domutils`, já julgadas no portão 2 |
| regra de lint contra `react-native-svg/css` | **Confere.** `app/eslint.config.js:28`, com o porquê escrito acima da regra |
| `app.json` em sincronia com `marca.ts`, conferido no check | **Confere.** `app:marca ok` em 0 s |
| `docs/ROTEIRO_DE_TESTE.md` com 8 roteiros | **Confere.** 8 roteiros + preparo + "o que este roteiro NÃO cobre", que é a seção que mais me agrada |
| o seed se recusa a rodar em produção | **Confere** (`seed.ts:269`). Era o item 4 da minha lista do portão 2. **Fechado** |

## 7. Critérios de aceite do PRD §8 — revisão do portão 3

**Negrito = mudou desde o portão 2.**

| # | critério | p1 | p2 | **p3** | como eu sei agora |
|---|---|---|---|---|---|
| 1 | API: testes e typecheck cobrindo autorização, fluxo e erros da IA | ✅ | ✅ | **✅** | **320/320, 21 arquivos**, 0 desligado |
| 2 | App: tsc e lint limpos; abre no Expo sem crash | 🟡 | 🟡 | 🟡 | tsc/eslint ✅; aparelho ⚪ |
| 3 | Nutri demo vê 3 pacientes com alertas; detalhe com 30 dias | 🟡 | 🟡 | 🟡 | API ✅; gráficos em tela ⚪ |
| 4 | Foto → análise → editar gramas → salvar → "Hoje" atualiza | 🟡 | 🟡 | 🟡 | API ✅; câmera ⚪ |
| 5 | Sem chave roda simulado e avisa; com chave, real | 🟡 | 🟡 | 🟡 | com chave ⚪ (bloqueio do dono) |
| 6 | Nutri edita dieta/rotina, paciente vê; lembretes reagendados | 🟡 | 🟡 | **🟡+** | testes de `/me/reminders` e do token de push entraram (`d8923ca`); reagendar em aparelho ⚪ |
| 7 | Paciente A nunca acessa B; nutri X nunca acessa pacientes de Y | 🟡 | ✅ | **✅** | ataque local do guardião em 7 frentes, tudo barrado; eu não reabri nada |
| 8 | Termo LGPD, troca de senha provisória, exclusão de conta | 🟡 | 🟡+ | **🟡+** | **mais `access_audit` (LGPD art. 37/46)**, mas sem tela e sem estar na produção |
| 9 | Duas etapas com TACO por item, fallback, perguntas, `npm run eval` | 🟡/❌ | 🟡/❌ | **🟡** | **TACO 597 ✅ no código / ❌ na produção (§2); `eval` existe mas mede a etapa 2 (§1)** |
| 10 | Interruptores por paciente: nenhum número em tela nenhuma | ✅ API | ✅ API | ✅ API | tela a tela ⚪ (roteiro 3 existe, ninguém executou) |
| 11 | Aderência em 4 estados; "Fiz ✓" sem foto | ✅/🟡 | ✅/🟡 | ✅/🟡 | sem mudança |
| 12 | Feed permite comentar com texto ou emoji | 🟡 | ✅ | ✅ | sem mudança |
| 13 | Plano offline, data no fuso, "Testar notificação", reagendar ao abrir | ❌ | 🟡 | 🟡 | disparo em aparelho ⚪ |
| 14 | Todos os [M] antes de qualquer [S]; README lista o que ficou de fora | 🟡 | 🟡 | **🟡+** | F11 fecha no código; F3/F4 seguem abertos |
| 15 | README roda do zero numa máquina nova | ⚪ | ⚪ | ⚪ | não testei em máquina limpa |

**Saldo:** 1 item subiu (9, de ❌ para 🟡), 3 melhoraram dentro da faixa
(6, 8, 14), nenhum caiu. **Zero ❌ restantes.** É a primeira rodada sem
nenhum ❌ liso — e ainda assim não é a loja, porque 🟡 em item de saúde não é
🟢.

## 8. Problemas em aberto depois do portão 3

| # | problema | arquivo:linha | dono | prioridade |
|---|---|---|---|---|
| R15 | **A TACO de 597 não chega à produção**: é import, não migração; o plano de publicação não cita `import:foods`; ninguém contou os alimentos do banco real | `PLANO-DE-PUBLICACAO.md`, `api/src/scripts/import-foods.ts` | funcional + dono | **alta** |
| R18 | Migração 4 (`access_audit`) não aplicada; publicar a função antes dela deixa a auditoria sem rastro no dia 1 | `api/src/db/migrations.ts` | dono (aplicar) | **alta na publicação** |
| R4 | `eval` sem nenhuma foto: a etapa 1, que é todo o erro visível, segue sem medição | `api/eval/photos/` (vazio) | **dono do projeto** (fotos + chave) | **alta para a loja** |
| R16 | 363 de 590 alimentos com `groupName = "Número do"`, exibido ao paciente | `scripts/taco/converter-planilha.py`; aparece em `app/app/(paciente)/registrar.tsx:250` | funcional | média |
| R3c | `MealCard`, `PhotoReview`, `Celebracao` sem consumidor fora da galeria; justificativa do 401 derrubada (§4) | `app/src/ui/` | designer + funcional | média |
| R17 | PIN de 4 dígitos esgotável em ~33 min de um IP; sem bloqueio por código | `api/src/routes/auth.ts:126,133` | funcional | baixa p/ teste, **média p/ loja** |
| R11 | CI nunca executou; **46** commits presos (eram 33) | `.github/workflows/check.yml` | **dono do projeto** | **alta** — e agora é risco de perda, não de qualidade |
| R13 | M5 pela metade: EXIF removido, sem reencode | `api/src/security/imagem.ts` | guardião | baixa |
| R14 | Reagendamento de lembrete após edição do plano: testes de API entraram, aparelho não | `app/src/funcionalidades/lembretes/` | funcional | média |
| R19 | Sem tela de auditoria: hoje se lê por SQL. Basta para teste fechado, não para pedido de titular | `api/src/security/auditoria.ts` | funcional | baixa |
| R20 | APK assinado com a **chave de depuração pública** do Expo. Serve para teste fechado, **não** para a loja | `app/eas.json` | dono do projeto | **alta para a loja** |

**Fechadas neste portão:** R3b, R12, e o "seed em produção" do portão 2.
**Dependências novas sem pedido:** nenhuma.
**Arquivo fora da área do dono:** nenhuma ocorrência nova.

## 9. O que continua sem ninguém ter verificado

Aparelho Android real (câmera, push, permissões) · `expo export --platform
android` · análise com `ANTHROPIC_API_KEY` real · o CI rodando · os 8 roteiros
de `ROTEIRO_DE_TESTE.md`, nenhum executado em celular · o pacote web antigo
contra a API nova (teste de compatibilidade que o próprio plano de publicação
me pediu e eu não tenho como rodar sem publicar) · README em máquina limpa ·
a contagem de alimentos na produção · fps.

## 10. É seguro publicar?

**Teste fechado: sim, e com mais convicção que no portão 2.** Nada do que eu
tentei quebrou. A ordem do `PLANO-DE-PUBLICACAO.md` (banco → API → apps) está
certa, e eu acrescento dois passos: **aplicar a migração 4** (R18) e **rodar
`import:foods` contra a produção** (R15), nesta ordem, antes da função.

**Loja: continuo não assinando**, e pelo mesmo motivo do portão 2, com a lista
encurtada de 2 para 1 item de produto:

1. **Medir a estimativa com foto de verdade** (R4). Deixou de ser "falta o
   programa" e virou "faltam as fotos". É o que separa um app que promete
   caloria de um app que sabe o que promete.
2. **Chave de assinatura de verdade** (R20) — bloqueio formal da Play Store,
   não meu.
3. **PIN de 6 dígitos com bloqueio por código** (R17).
4. **O CI rodar uma vez** (R11), e antes disso **o GitHub autorizado**: 46
   commits de três rodadas inteiras existem num container descartável. Hoje
   este é o maior risco do projeto, e nenhum agente pode resolvê-lo.

**Nota de prontidão: Teste fechado.** Subiu em qualidade dentro da mesma
faixa: a base de alimentos, a auditoria de acesso e a régua de regressão da
análise existem. O que ainda falta para a loja não é código — são fotos, uma
chave de API, uma chave de assinatura e um `git push`.

---

# PORTÃO 2 — Rodada 2 (28/12/2026)

## Veredito: **APROVADA COM RESSALVAS**

**O ataque do portão 1 está morto.** Reproduzi de novo, do zero, com dois
pacientes de verdade e `curl` — não com os testes do guardião — e as três
variantes falharam. Nenhum item [M] desta rodada está ❌. `node scripts/check.mjs`
VERDE com os 2 avisos conhecidos. **297 testes / 16 arquivos**, zero `it.fails`,
zero `.skip`, zero `.todo`: os 7 `it.fails` do portão 1 viraram `it` de verdade.

Por que não APROVADA limpa: `npm run eval` continua **não existindo** (PRD §8
item 9), a TACO continua com **73 alimentos**, o CI **nunca executou** (33
commits sem subir), e o design system ainda tem uma camada inteira que não
chega ao produto — os provedores de tema e de movimento **não estão montados
em `app/_layout.tsx`**.

---

## 1. O ataque, refeito por mim (R1 e R2)

Servidor em `:3999`, `npm run seed` antes, PNG 1x1 real gerado na hora.
Mariana envia, Rafael tenta:

```
photoFile da Mariana            = 14174150-9400-455f-9dc0-40d8212bfd48.png
Rafael  GET  /photos/<arquivo>  → http=404  bytes=55     (no portão 1: 200, 69 bytes)
Rafael  POST /me/analyze-photo  → http=400               (no portão 1: 200)
Rafael  POST /me/meals          → http=400 "Esta foto não é sua."
Mariana GET  /photos/<arquivo>  → http=200  bytes=69     (a dona continua lendo)
Mariana POST /me/meals          → http=201
```

**Corrigido na causa, não na borda.** A dona nasce no upload
(`api/src/security/fotos.ts:registrarUploadDeFoto`), a consulta é
determinística (`photo_uploads` por igualdade; `meal_logs` com `ORDER BY id
ASC` só como rede para fotos anteriores à migração), e **sem dona conhecida é
404 para todo mundo** (`api/src/routes/photos.ts:31`). A regra mora numa
função só, chamada nas quatro rotas que tocam `photoFile`
(`me.ts:406, 577, 651` + `photos.ts`). O "errar fechado" está escrito no
comentário e é o que eu vi acontecer.

Dois detalhes que eu tinha cobrado e que fecharam junto:

- **Rascunho continua privado até da nutricionista** (`fotoEhRascunho`,
  `photos.ts:38`). A correção de A2 não afrouxou a matriz de caminho — era o
  meu medo e não aconteceu.
- **`photoFile` lixo não entra mais**: `{"photoFile":"../../etc/passwd"}` →
  `400 {"error":"validation_error","message":"Foto inválida.","field":"photoFile"}`.
  O `z.string().max(80)` virou `nomeDeFoto` (`me.ts:75`), usado nos três
  schemas. E existe `CREATE UNIQUE INDEX uq_meal_logs_photo_file`
  (`migrations.ts:414`), então a troca de dono não determinística que eu
  descrevi em §5 do portão 1 deixou de ser possível.

**R1 ✅ fechada. R2 ✅ fechada.** As duas verificadas por mim, por `curl`, não
por relatório.

## 2. `npm run eval` — ainda não existe (R4 ❌)

```
$ python3 -c 'import json;print(json.load(open("api/package.json"))["scripts"])'
dev, start, build, typecheck, test, test:watch, migrate, seed, import:foods
```

Nove scripts, nenhum `eval`. Ninguém assumiu na Rodada 2 e ninguém disse que
não ia fazer. **É o único ❌ liso de item do PRD §8 que sobrou sem dono.**
Consequência prática: a precisão nutricional da análise por foto nunca foi
medida — nem uma vez, nem simulada. Para um app de saúde, isso pesa mais do
que a lista de vulnerabilidades.

## 3. `domutils`: o veredito do guardião confere (R5 ✅ no mérito)

Não aceitei o parecer; exportei e contei no bundle de produção
(`npx expo export --platform web --clear`):

```
removeSubsets        0 ocorrências
domutils             0 arquivos
css-select/cssSelect 0 ocorrências
react-native-svg/css 1 ocorrência  ← e é só a MENSAGEM DE ERRO
```

A única ocorrência é a string `"...Change your import from \`react-native-svg\`
to \`react-native-svg/css\`."`, ou seja, o aviso que o pacote emite para quem
tentar usar o subpacote. O módulo `SvgCss` **não entra**. Nenhum dos 5
arquivos que importam `react-native-svg` importa `/css`. **O guardião está
certo e eu me convenci sozinho.**

Ressalva que fica: `npm audit` vai continuar gritando "2 high" em toda
execução do CI e em toda revisão de loja, e **a moderada do `node-forge`
continua aberta desde a Rodada 0 com `npm audit fix` simples disponível** —
sem quebra, sem `--force`. Ninguém rodou. É trabalho de um minuto que já
custou duas rodadas de ruído.

## 4. i18n (R6 ✅)

**27 de 29 telas.** As duas de fora são `app/dev/gallery.tsx` (só existe em
desenvolvimento) e `app/index.tsx`, que tem uma única string e ela **já vem
do i18n** pelo `_layout` (`t('comum.abrindo')`). Na prática é 29/29 do que o
usuário vê.

A chave inventada não compila — **provei quebrando de propósito**:

```
$ sed -i "71s/perfil.dadosAtualizados/perfil.chaveQueNaoExiste/" "app/(paciente)/perfil.tsx"
$ npx tsc --noEmit
app/(paciente)/perfil.tsx(71,19): error TS2345:
  Argument of type '"perfil.chaveQueNaoExiste"' is not assignable to parameter of type 'Chave'.
```

Restaurei o arquivo e o typecheck voltou limpo. Isso é garantia de verdade,
não promessa: é impossível um agente futuro inventar chave sem o CI derrubar.

## 5. Feed (R7 ✅)

`app/(nutricionista)/feed.tsx` ganhou `reagir()` e comentário com texto, com
`POST`/`DELETE` em `/patients/:id/meals/:refId/comments`, estado otimista e a
marcação "sem comentário" preservada como informação clínica. Há
`api/test/comentario-no-feed.test.ts`. PRD §8 item 12 fecha.

## 6. R3 — o design system entrou pela metade

**O que fechou:** `/dev/gallery` existe e **6 arquivos de `app/` importam
`@/ui`** (feed, triagem, registrar, analisar-foto, lembretes, galeria). O
design system deixou de ser código morto. A medição de 11,97 kB gz agora tem
sentido porque há consumidor real, e o método com `--clear` corrige o erro de
cache do Metro que eu apontei — aceito a remedição.

**E verifiquei o portão de `__DEV__` no bundle de produção, não no fonte.** O
chunk inteiro do layout de `/dev` tem **257 bytes** e é isto, com o ramo do
`Stack` eliminado:

```js
function u(){return(0,n.jsx)(t.Redirect,{href:"/"})}
```

`/dev/gallery` é genuinamente inalcançável num app publicado. Não era
afirmação de agente: é o arquivo exportado.

**O que NÃO fechou, e o designer só avisou de parte:**

1. Os 4 componentes novos (`MealCard`/`cartao-refeicao`, `PhotoReview`/
   `revisao-foto`, `Celebracao`) **não são importados por ninguém** — nem pela
   galeria, nem por tela. `grep` só os encontra dentro de `src/ui/`. O
   designer avisou disto.
2. **O que ele não avisou:** `ProvedorDeTema` e `ProvedorDeMovimento` **não
   estão montados em `app/_layout.tsx`**. A raiz monta
   `GestureHandlerRootView > SafeAreaProvider > ProvedorDeSessao >
   ProvedorDeLembretes > Roteador` e trata modo escuro pelo `cores`/
   `useColorScheme` antigo (`_layout.tsx:105`). `usePreferenciaDeMovimento` e
   `useTema` não são chamados por **nenhum** arquivo fora de `src/tema/` e
   `src/ui/`. O "lado a lado" do movimento reduzido existe em
   `src/ui/demo-movimento.tsx`, que monta os dois provedores por conta própria
   só para a demonstração.

Ou seja: a afirmação "as 31 telas não mudam" é literalmente verdadeira — e é
verdadeira porque **o tema e o movimento do design system não chegam a
nenhuma delas**. É o mesmo padrão do portão 1, uma camada acima.
**R3 continua 🟡.**

## 7. R8 — licença sim, importação não

`api/docs/DECISOES.md` §24 verifica a licença na fonte primária (PDF da 4ª
edição do NEPA/UNICAMP, página 4) e, o que mais me agrada, **separa o que
está escrito do que não está**: a permissão de reprodução com citação da
fonte existe; "uso comercial" não aparece em lugar nenhum e o documento diz
isso em vez de inventar. É o jeito certo de registrar uma licença.

Mas a base segue onde estava: `GET /foods?q=arroz` → `{"total":73,"source":"TACO"}`.
**A licença deixou de ser risco; a cobertura da tabela continua sendo.** Com
73 alimentos, a maioria dos itens cai na estimativa da IA, que é justamente o
número que `npm run eval` (R4) mediria e não mede. **R8 🟡.**

## 8. R9 — M1 a M4, B1, B3, B4

Verifiquei por `curl`, com a API no ar, os dois que dependiam de
comportamento e não de leitura de código:

```
M4  POST /auth/change-password   → 200
    GET /me/today  (token ANTIGO) → 401 {"error":"unauthorized",
                                        "message":"Sessão expirada. Entre novamente."}
B1  POST /auth/register {"password":"123456"}      → 400  (no portão 1: 201)
B1  POST /auth/change-password {"newPassword":"123456"}
                → 400 "expected string to have >=10 characters"
```

`session_epoch` está na migração 2 (`migrations.ts:428`) e a revogação
funciona de ponta a ponta — inclusive me atrapalhou nos testes seguintes, que
é exatamente o sinal de que está ligada. **R9 ✅** com uma exceção declarada:
**M5 fechou pela metade** — o EXIF sai (`api/src/security/imagem.ts`), mas não
há reencode, e o guardião diz isso em vez de arredondar.

## 9. R11 — o CI continua sem nunca ter rodado

```
$ git status -sb
## main...origin/main [ahead 33]
```

33 commits presos, zero execução do `check.yml`. Eram 5 no portão 1. **O YAML
continua bom e continua sendo ficção.** Não é falha de agente: depende de
acesso de escrita ao GitHub, que é do dono. Mas enquanto não rodar, a única
coisa que separa este projeto de uma regressão é eu rodar à mão.

## 10. A divergência 290/15 × 297/16 — a explicação que me deram está errada

Não foi contagem defasada antes do commit do guardião. O último commit do
guardião (`b9e59c1`) **não toca um único arquivo de teste** — é só
`docs/SEGURANCA.md`. A diferença é `api/test/triagem.test.ts`, **8 testes, 1
arquivo**, que veio no commit do **próprio funcional** (`878db3c`). 297 − 8 =
**289**, não 290. Então o "290" não é um retrato de um momento anterior: é um
número digitado à mão com 1 de erro. Imaterial para a qualidade, mas registro
porque a explicação proposta atribuía ao agente errado.

## 11. Critérios de aceite do PRD §8 — revisão do portão 2

Legenda igual à do portão 1. **Negrito = mudou desde o portão 1.**

| # | critério | portão 1 | portão 2 | como eu sei agora |
|---|---|---|---|---|
| 1 | API: testes e typecheck cobrindo autorização cruzada, fluxo e erros da IA | ✅ | ✅ | 297/297, 16 arquivos, 0 desligado |
| 2 | App: tsc e lint limpos; abre no Expo sem crash | 🟡 | 🟡 | tsc/eslint ✅, export web ✅; aparelho ⚪ |
| 3 | Nutri demo vê 3 pacientes com alertas; detalhe com 30 dias | 🟡 | 🟡 | API ✅; gráficos em tela ⚪ |
| 4 | Foto → análise → editar gramas → salvar → "Hoje" atualiza | 🟡 | 🟡 | API ✅ ponta a ponta por `curl`; câmera ⚪ |
| 5 | Sem chave roda simulado e avisa; com chave, real | 🟡 | 🟡 | simulado ✅; **com chave ⚪** |
| 6 | Nutri edita dieta/rotina, paciente vê; lembretes reagendados | 🟡/❌ | **🟡** | **lembretes locais existem** (`src/funcionalidades/lembretes/`) e disparam; reagendar após edição do plano **não verificado** |
| 7 | Paciente A nunca acessa B; nutri X nunca acessa pacientes de Y | **🟡 com furo** | **✅** | **o furo fechou — §1 deste portão.** 99 testes de matriz + meu ataque falhando nas 3 variantes |
| 8 | Termo LGPD, troca de senha provisória, exclusão de conta | 🟡 | **🟡+** | troca de senha ✅ verificada por mim, **e agora derruba as sessões**; `DELETE /auth/me` segue verificado só por teste |
| 9 | Duas etapas com TACO por item, fallback, perguntas rápidas, `npm run eval` | 🟡/❌ | **🟡/❌** | etapas e perguntas ✅; **TACO 73** ❌; **`npm run eval` ❌** |
| 10 | Interruptores por paciente: nenhum número em tela nenhuma | ✅ na API | ✅ na API | API confirmada de novo; tela a tela e notificação ⚪ |
| 11 | Aderência em 4 estados; "Fiz ✓" sem foto | ✅/🟡 | ✅/🟡 | sem mudança |
| 12 | Feed permite comentar com texto ou emoji | **🟡** | **✅** | **§5** — `reagir()` + comentário com `POST`/`DELETE` reais |
| 13 | Plano offline, data no fuso, "Testar notificação agora", reagendar ao abrir | **❌** | **🟡** | **plano offline e lembretes locais existem** (specs 01/02, commits `87abafa`/`8f44406`); disparo em aparelho real ⚪ |
| 14 | Todos os [M] antes de qualquer [S]; README lista o que ficou de fora | 🟡 | 🟡 | F11 e o `eval` seguem abertos |
| 15 | README roda do zero numa máquina nova | ⚪ | ⚪ | não testei em máquina limpa |

**Saldo do portão 2:** 3 itens subiram (7, 12, 13), 2 melhoraram dentro da
faixa (6, 8), nenhum caiu. O item 9 é o que não anda.

## 12. Problemas em aberto depois do portão 2

| # | problema | arquivo:linha | dono | prioridade |
|---|---|---|---|---|
| R4 | `npm run eval` não existe; a precisão da análise nunca foi medida (PRD §8 item 9) | `api/package.json` | funcional | **alta** (era média; subiu porque é o último ❌ liso) |
| R3b | `ProvedorDeTema` e `ProvedorDeMovimento` não montados na raiz: modo escuro e movimento reduzido do design system não chegam a nenhuma das 29 telas | `app/_layout.tsx:95-110` | designer + funcional | média |
| R3c | `MealCard`, `PhotoReview`, `Celebracao` sem nenhum consumidor, nem na galeria | `app/src/ui/` | designer | média |
| R8b | TACO com 73 alimentos (F11). Licença resolvida (DECISOES §24); cobertura não | `api/src/scripts/import-foods.ts` | funcional | média |
| R11 | CI nunca executou; **33** commits sem subir | `.github/workflows/check.yml` | **dono do projeto** | média |
| R12 | `node-forge` (moderada) aberta desde a Rodada 0 com `npm audit fix` simples disponível, sem quebra | `app/package.json` | funcional | baixa |
| R13 | M5 pela metade: EXIF removido, sem reencode da imagem | `api/src/security/imagem.ts` | guardião | baixa |
| R14 | Reagendamento de lembrete após a nutricionista editar o plano: não verificado | `app/src/funcionalidades/lembretes/` | funcional | média |

**Fechadas neste portão:** R1, R2, R5 (no mérito), R6, R7, R9, R10.
**Dependências novas sem pedido:** nenhuma.
**Arquivo editado fora da área do dono:** nenhuma ocorrência nova.

## 13. O que continua sem ninguém ter verificado

Aparelho Android real (câmera, push, permissões) · `expo export --platform
android` · análise com `ANTHROPIC_API_KEY` real · o CI rodando · os
interruptores tela a tela e na notificação · README em máquina limpa ·
Supabase publicado · fps (agora há onde medir, mas ninguém mediu).

## 14. Na minha opinião, é seguro publicar?

**Para teste fechado, com pacientes que sabem que é teste: sim.** As duas
falhas de autorização que me fizeram segurar o portão 1 estão fechadas na
causa e eu não consegui reabrir nenhuma.

**Para a loja, com paciente real pagando: ainda não.** Não por segurança — por
duas coisas que precisam sair antes:

1. **`npm run eval` (R4).** Publicar um app que estima caloria de comida de
   gente real sem **nenhuma** medida de precisão é o risco que eu não assino.
   Não é segurança, é o produto.
2. **TACO com 73 alimentos (R8b).** Com essa cobertura, quase todo item vira
   estimativa da IA — e volta no item 1.

E três coisas que precisam acontecer, não necessariamente sair:

3. **O CI rodar pelo menos uma vez** (R11) antes de alguém publicar o que
   nunca passou por verificação automática. Depende do dono.
4. **Nenhum usuário da semente em produção.** `demo1234` e
   `JWT_SECRET=troque-este-valor-em-producao` estão em `api/.env`. A API se
   recusa a subir em produção com segredo curto — isso está certo e eu li o
   código — mas `npm run seed` não tem trava equivalente.
5. **`npm audit fix` simples** (R12), para o quadro de vulnerabilidades parar
   de ter ruído e voltar a chamar atenção quando importar.

**Nota de prontidão: Teste fechado.** A segurança saiu de "não ponha paciente
aqui" para "pode pôr paciente de teste"; o que falta para a loja é prova de
que os números que o app mostra estão certos.

---

# PORTÃO 1 — Rodada 1 (28/12/2026)

## Veredito: **APROVADA COM RESSALVAS**

Nenhuma das afirmações dos quatro agentes se mostrou falsa. Verifiquei as 13
que dava para verificar aqui; 12 conferem ao pé da letra, 1 confere mas com
uma leitura que muda o significado (o bundle do designer). `npm run check`
está verde. As ressalvas abaixo são **cobradas na Rodada 2** e a primeira
delas é bloqueante para qualquer paciente real entrar no ar.

Por que não APROVADA limpa: há duas falhas de autorização abertas que eu
reproduzi com `curl`, o design system inteiro é inalcançável por qualquer
rota do app, e o i18n cobre 6 de 31 telas.

Por que não REPROVADA: nenhum item [M] **atribuído a esta rodada** está ❌.
A galeria `/dev/gallery` (F6) não está em T1.2; é dívida herdada, não falha
de entrega. E os dois achados ALTA, na minha leitura, são MÉDIA (ver §5).

---

## 1. Comandos que eu rodei, e a saída real

### 1.1 `npm run check` (raiz)

```
  ok   api:testes         9s
  ok   api:tipos          1s
  ok   api:build          1s
  ok   api:semente        2s
  ok   app:tipos          2s
  ok   app:lint           2s
 aviso  app:expo-doctor    3s
  ok   api:auditoria      0s
 aviso  app:auditoria      1s
VERDE (com 2 aviso(s))
```

- `app:expo-doctor`: 18/20. As 2 que falham precisam de `exp.host` e
  `api.expo.dev`, que o proxy desta sessão recusa (HTTP 403). **Não
  verificado**, não "ok".
- `app:auditoria`: 5 vulnerabilidades (1 baixa, 2 moderadas, **2 altas**).
  `domutils` (6 avisos, via `react-native-svg`) só sai com
  `npm audit fix --force`, que instala `react-native-svg@10.0.0` — mudança
  quebrada. `node-forge` sai com `npm audit fix` simples. **Não corrigido e
  não escalonado por ninguém na Rodada 1.** Ver ressalva R5.

### 1.2 Testes da API

```
$ cd api && npx vitest run
 Test Files  10 passed (10)
      Tests  237 passed | 7 expected fail (244)
```

Por arquivo de segurança (rodei um a um):

```
test/security/fotos.test.ts              6 passed |  5 expected fail  (11)
test/security/limites.test.ts            6 passed                     (6)
test/security/matriz-autorizacao.test.ts 99 passed                    (99)
test/security/sessao.test.ts             9 passed |  2 expected fail  (11)
                                                            total = 127
```

### 1.3 API no ar + `curl` nos fluxos principais

Subi `npx tsx src/server.ts` em `:3999` (disco para fotos, IA simulada) e
rodei `npm run seed` antes.

```
GET  /health                      200  {"ok":true,"database":"ok","aiEnabled":false,"photos":"disco"}
POST /auth/login  (×3 papéis)     token emitido para nutricionista e 2 pacientes
GET  /patients    (nutricionista) 3 pacientes, weekState = no_data | missed | missed
GET  /patients/1  (paciente B)    403  ← isolamento entre papéis, correto
GET  /patients/1/adherence        200  janela de 30 dias, 4 estados por dia, rate 75
GET  /feed                        200  refeições com patientName e photoFile
GET  /invite-code                 200  {"code":"GRHEZ2","pin":"8349"}
GET  /me/reminders                200  4 horários de refeição
GET  /patients/1/report           200  (JSON, não PDF — ver PRD §8 item 9)
GET  /foods?q=arroz               200  {"total":73,"source":"TACO"}   ← F11 em aberto
```

Interruptor por paciente, que é decisão obrigatória 2 do PRD:

```
PATCH /patients/1/settings {"showCalories":false}   200
GET   /me/today  (paciente)   → "kcal" aparece 0 vez no JSON inteiro
GET   /me/diary  (paciente)   → refeições sem kcal e sem macros
```

**Confere.** A API não manda o número quando o interruptor está desligado —
não é a tela que esconde. É a implementação certa.

### 1.4 Semente

```
$ cd api && npm run seed
Criando pacientes de demonstração: Mariana / Rafael / Beatriz
Código do Profissional: GRHEZ2   PIN: 8349
```

### 1.5 Bundle do app

```
$ cd app && npx expo export --platform web
Exported: dist   (sem erro de bundle)
```

`--platform android` **não verificado**: exige os artefatos nativos do EAS,
que dependem de conta Expo (bloqueio do dono do projeto).

---

## 2. Afirmação por afirmação: o que confere e o que não

| # | quem | afirmou | meu veredito |
|---|---|---|---|
| 1 | funcional | 3 testes corrigidos na causa, `diasAtras(n)` em `test/apoio.ts` | **Confere.** `apoio.ts:53` define `diasAtras`, `hojeISO`, `ontemISO`. `chaves.test.ts`, `fluxo.test.ts`, `autorizacao.test.ts`, `alimentos.test.ts`: **zero** data literal `2026-`. |
| 1b | funcional | (implícito) a suíte não expira mais | **Confere, e eu conferi o resto.** Sobram 17 datas literais em `aderencia.test.ts`. **Não são bomba-relógio**: `diaDe()` chama `adherenceForRange(db, id, date, date, ...)` com intervalo explícito, não com janela a partir de hoje. Foi exatamente a janela `days:14` que quebrou os outros três. O recorte do funcional está certo. |
| 2 | funcional | i18n com chave verificada em compilação, 6 de 31 telas | **Confere.** `app/src/i18n/index.ts` (100 linhas) + `pt-BR.ts` (144). 6 telas importam `@/i18n`: as 4 de entrada e as 2 iniciais. 25 telas seguem com texto fixo. |
| 3 | funcional | `npm run check` ganhou `api:build` e `api:semente` | **Confere.** Os dois aparecem no quadro e passam. |
| 4 | funcional | CI em `.github/workflows/check.yml` | **Confere e é bem feito.** Roda o mesmo `npm run check` da raiz, sem duplicar a lista de comandos, e **sem exigir segredo** (PGlite embutido). **Não verificado:** nunca executou — não há acesso de escrita ao GitHub. |
| 5 | funcional | `.env.example` completo nos dois lados | **Confere.** `api/.env.example` (3000 B) e `app/.env.example` (785 B), ambos novos em `bb6d2c2`. |
| 6 | designer | 15 componentes em `app/src/ui/` | **Confere no número.** 15 `.tsx`/`.ts` além do `index.ts`. |
| 7 | designer | as 31 telas NÃO foram tocadas | **Confere.** `git show --stat 11d082d` não lista um único arquivo de `app/app/**`. |
| 8 | designer | contraste auditado antes de fechar a paleta; `textoApagado` em 4.99:1 | **Confere, com precisão.** Minha conta independente: `#64736B` sobre `#FFFFFF` = **4.99:1**. Sobre o fundo `#F4F7F5` = 4.63:1. Os dois passam no AA. |
| 9 | designer | +6,6 kB gz, medido por dois exports | **Confere o número, mas leia o rodapé.** `DESIGN.md:801` diz, por escrito, que a medição usou **um import temporário, removido em seguida**. No bundle que existe hoje nenhum arquivo importa `@/ui` — `grep -rn "@/ui" app/app/` não devolve nada. O custo real do design system no app publicado é **0 kB, porque ele não entra**. O designer foi honesto; a consequência é que os 15 componentes são **código morto até a galeria existir**. |
| 10 | designer | fps NÃO medido, e ele diz isso | **Confere, e é o ponto alto da rodada.** `DESIGN.md:798`: "Os números de fps ainda não existem... escrever 60 fps sem ter medido seria inventar." É o comportamento que eu exijo e quase nunca vejo. |
| 11 | guardião | 127 testes novos em `api/test/security/` | **Confere exatamente.** 11+6+99+11 = 127 (§1.2). |
| 12 | guardião | corrigiu sozinho a falha ALTA do limite de taxa em `api/src/app.ts` | **Confere, e a disciplina também.** O diff em `app.ts` é **1 linha + 1 import**; a lógica mora em `api/src/security/limites.ts`, área dele. A chave por usuário agora exige `jwt.verify`; token inventado cai no balde de IP. 6 testes provam. |
| 13 | guardião | 7 `it.fails` que são prova executável de bug aberto | **Confere.** 5 em `fotos.test.ts`, 2 em `sessao.test.ts`. Nenhum `.skip`, nenhum `.todo`, nenhum `xit` em toda a suíte. |
| 14 | guardião | varredura de segredos sem nada a rotacionar | **Confere pelo que consigo ver.** Minha varredura (`sk-ant-`, `eyJhbGciOi`, `service_role`, senha literal) só acha `api/src/config.ts:118,192,194`, que são **leituras de `env`**, não valores. |
| 15 | pesquisador | 42 ideias pontuadas e 10 specs | **Confere.** A tabela vai de 1 a 42 com esforço/risco/score e uma coluna "já existe?" honesta (muitos "Não" sobre o próprio produto). `docs/agentes/specs/` tem 10 arquivos, 01 a 10. |
| 16 | pesquisador | vários itens "não verificado — host bloqueado" | **Confere.** 4 ocorrências de "não verificado" no backlog, e ele marca "não confirmado" nas alegações sobre o Monju em vez de afirmar. |

### 2.1 Um achado que não era de ninguém: o arquivo apagado

`git show 11d082d` apaga `api/test/security/_rotas.test.ts` (6 linhas). Fui
ver se era teste desligado para a suíte passar. **Não é.** Era um rascunho de
depuração (`it('imprime', () => console.log(printRoutes()))`) com um import
de caminho absoluto `/home/user/api/test/apoio.js`. Apagar foi correto —
aliás, ele nunca deveria ter sido commitado.

---

## 3. A divergência do contraste: quem está certo

Nenhum dos dois cálculos da `#8A9890` importa, porque a pergunta estava errada.

```
#8A9890 sobre #FFFFFF  → 3.01:1   (a conta do orquestrador; a minha bate)
#8A9890 sobre #0C1210  → 6.29:1   ← o par que existe de verdade
#8A9890 sobre #151B18  → 5.80:1   ← idem, sobre cartão
```

`#8A9890` é o `textoApagado` do **modo escuro** (`DESIGN.md`, bloco
`colors.escuro`). Ele nunca encosta em branco. Sobre o fundo escuro dá
**6.29:1**, folgado no AA. O token do modo claro é `#64736B`, e é esse que o
designer corrigiu: **4.99:1**, exatamente o que ele disse.

**O designer está certo.** O 3,01 e o 2,92 são o mesmo erro de método — medir
um token de tema escuro contra fundo claro. Confirmei a paleta inteira, os
dois temas: 12 pares conferidos, **nenhum reprova** (o menor é 4.63:1).

---

## 4. Critérios de aceite do PRD §8, um a um

Legenda: ✅ verificado por mim · 🟡 parcial · ❌ não feito · ⚪ não verificável
aqui · ⏭ fora desta rodada (está no roteiro de rodada futura, não é falha)

| # | critério | estado | como eu sei |
|---|---|---|---|
| 1 | API: `npm test` e `npm run typecheck` passam; cobrem autorização cruzada, fluxo e erros da IA | ✅ | 244 testes / 0 falha; 99 só de matriz de autorização; `tsc --noEmit` limpo |
| 2 | App: `tsc --noEmit` e lint sem erro; abre no Expo sem crash | 🟡 | tsc e eslint limpos ✅; `expo export --platform web` sem erro ✅; **abrir no Expo em aparelho: ⚪** |
| 3 | Nutricionista demo vê 3 pacientes com alertas coerentes; detalhe com 30 dias | 🟡 | API ✅ (3 pacientes, `weekState` coerente, aderência de 30 dias). Gráficos na tela: ⚪ |
| 4 | Paciente: foto → análise → editar gramas → salvar → "Hoje" atualiza | 🟡 | `POST /me/analyze-photo` 200 com itens e perguntas ✅; `POST /me/meals/from-analysis` existe ✅. Câmera e tela: ⚪ |
| 5 | Sem `ANTHROPIC_API_KEY` roda simulado e o app avisa; com chave, real | 🟡 | `"simulated":true` na resposta ✅. **Com chave: ⚪** — bloqueio do dono do projeto |
| 6 | Nutri edita dieta/rotina, paciente vê; lembretes reagendados | 🟡 | `PUT /patients/:id/plan` e `/routine` ✅. **Reagendar lembrete: ❌** — não há lembrete local no app (spec 01 existe justamente porque falta) |
| 7 | Paciente A nunca acessa B; nutri X nunca acessa pacientes de Y | **🟡, com furo** | 99 testes de matriz passam e `GET /patients/1` como paciente B dá 403 ✅. **MAS**: eu baixei e reanalisei a foto da paciente A com o token do paciente B, HTTP 200, por `curl`. Ver §5 |
| 8 | Termo LGPD, troca de senha provisória, exclusão de conta | 🟡 | `POST /auth/consent`, `/auth/change-password`, `DELETE /auth/me` existem e têm teste. Minha chamada crua ao `DELETE` deu 400 (não investiguei o contrato do corpo) — **não verificado de ponta a ponta por mim** |
| 9 | Duas etapas com base TACO por item, fallback, perguntas rápidas, `npm run eval` | **🟡/❌** | duas etapas e perguntas ✅. **TACO tem 73 alimentos** (F11 aberto). **`npm run eval` não existe** em `api/package.json` — é ❌ liso |
| 10 | Interruptores por paciente: sem "mostrar calorias", nenhum número em tela nenhuma | ✅ **na API** | `showCalories:false` → zero ocorrência de `kcal` em `/me/today` e `/me/diary`. **Tela a tela e notificação: ⚪** (o pesquisador marca o mesmo como "falta auditar tela a tela", ideia 20) |
| 11 | Aderência em 4 estados na lista e no calendário; "Fiz ✓" sem foto | ✅/🟡 | `/patients/:id/adherence` devolve `full|partial|missed|no_data` por dia ✅. `POST /me/meal-check` existe e tem teste; minha chamada crua deu 400 por contrato — **verificado por teste, não por mim** |
| 12 | Feed mostra refeições/pesos/mensagens e permite comentar com texto ou emoji | **🟡** | `GET /feed` ✅ e a API aceita emoji nos dois sentidos ✅. **A tela do feed não tem ação de comentar** — `(nutricionista)/feed.tsx`, 108 linhas, só marca "sem comentário". Achado do próprio pesquisador (ideia 19), que eu confirmei lendo o arquivo |
| 13 | Confiabilidade: plano offline, data de hoje no fuso, "Testar notificação agora", reagendar ao abrir | **❌** | Plano offline e notificações locais **não existem no app**. São as specs 01 e 02, as duas primeiras do MVP da Rodada 2. ⏭ para a Rodada 2, mas hoje é ❌ |
| 14 | Todos os [M] antes de qualquer [S]; README lista o que ficou de fora | 🟡 | Há [M] abertos (F3, F4, F6, F11, F13, F14) e [S] já no ar (Código do Profissional). Fora de ordem, mas a inversão é herdada, não desta rodada |
| 15 | README permite rodar do zero numa máquina nova | ⚪ | Não testei numa máquina limpa. Único jeito honesto de verificar |

**Fora desta rodada (⏭), sem cobrança agora:** F3 push, F4 automações,
F15 PDF agendado, F16 assistente de IA — Rodadas 3 e 4 pelo BOARD §3.

---

## 5. O ponto que me foi pedido: A2 e B2 são ALTA?

### O que eu reproduzi, sem usar os testes do guardião

Dois pacientes do `seed`, Mariana (A) e Rafael (B), e `curl`:

```
Mariana:  POST /me/analyze-photo  → photoFile = 28e0be7b-a98c-....png
Rafael:   GET  /photos/28e0be7b-...png            → http=200  bytes=69   ← leu
Rafael:   POST /me/analyze-photo {"photoFile":…}  → http=200             ← reanalisou
```

**A falha de lógica é real e eu a vi acontecer.** Em `photos.ts:21-31`, se o
arquivo ainda não tem linha em `meal_logs`, a rota entrega a foto a
**qualquer** usuário de papel `patient`. Em `me.ts:461`, `readPhotoAsBase64`
lê o arquivo que o cliente nomeou **sem conferir de quem ele é**.

### Mas a gravidade ALTA não se sustenta. É MÉDIA.

Concordo com o orquestrador, e explico por quê sem suavizar o defeito:

1. **A pré-condição é um segredo de 122 bits.** `lib/photos.ts` gera o nome
   com `randomUUID()` e o comentário diz, corretamente, "o nome é sempre
   gerado por nós, nunca o que o cliente mandou". Não há enumeração: o
   `SELECT` é por igualdade exata, não há listagem, não há nome sequencial.
2. **Eu procurei o vazamento do nome e não achei.** `photoFile` sai em
   `presenters.ts:171` (diário do dono), em `data/feed.ts:43` (feed, só
   nutricionista) e na resposta da própria análise (só quem enviou). Nenhuma
   rota entrega a um paciente o `photoFile` de outro. Sem isso, o ataque
   exige adivinhar 2^122.
3. **A produção tem 1 usuário e 0 pacientes.** Impacto real hoje: zero.

Em linguagem de CVSS: confidencialidade alta, **complexidade de ataque
alta** (depende de obter um valor não adivinhável por um canal fora da
aplicação). Isso cai em MÉDIA, não em ALTA.

### Onde o guardião está certo, e isso importa mais do que o rótulo

O argumento dele — `SEGURANCA.md:327`, "UUID não é controle de acesso" — é
**correto como princípio** e eu não quero que o rebaixamento o enterre. O
nome do arquivo escapa por caminhos que a aplicação não controla: log de
proxy, captura de tela, ticket de suporte, backup, link colado numa conversa.
No dia em que **um** desses acontecer, não existe nenhuma segunda camada: a
checagem de dono simplesmente não está escrita. E escrevê-la é uma linha.

**Conclusão: rebaixo A2 e B2 de ALTA para MÉDIA, e mantenho os dois como
correção obrigatória da Rodada 2, antes do primeiro paciente real.** O
rebaixamento é de urgência, não de obrigação. Reclassificar para MÉDIA e
depois nunca corrigir seria pior do que o rótulo inflado.

### Um pedaço de B2 que o guardião descreveu de menos

Duas coisas que achei rodando e que não estão no `SEGURANCA.md` com esta
precisão:

**(a) `photoFile` aceita texto que não é nome de arquivo, e esse texto chega
à tela do profissional.**

```
POST /me/meals {"photoFile":"../../etc/passwd"}   → http=201 (gravado)
GET  /feed  (nutricionista)  → "photoFile":"../../etc/passwd"
```

Não há travessia de caminho — `isValidPhotoName` barra na hora de servir. Mas
texto arbitrário do paciente atravessa o banco e sai no feed do nutricionista,
de onde o app monta `GET /photos/<valor>`. É um `z.string().max(80)` onde
devia estar o mesmo regex que já existe duas funções adiante.

**(b) A troca de dono é não determinística, não "quem chega primeiro".**
`photos.ts:21` é `SELECT ... WHERE photo_file = @file **LIMIT 1**`, sem
`ORDER BY`. Na minha execução, Mariana registrou primeiro e **Rafael tomou
404** ao tentar reler a foto que ele mesmo havia reivindicado. O resultado
depende da linha que o banco devolver. O guardião descreve como
"quem reivindica vira dono"; o correto é "**qualquer um dos dois** pode virar
dono, e ninguém sabe qual". O `UNIQUE` em `meal_logs.photo_file` que ele pede
continua sendo a correção certa.

### Os outros achados que eu confirmei com `curl`

```
POST /auth/register {"password":"123456"}        → http=201   ← B1 confere
```

---

## 6. Problemas em aberto, com dono e prioridade

| # | problema | arquivo:linha | dono | prioridade |
|---|---|---|---|---|
| R1 | Sem checagem de dono da foto: paciente B lê e reanalisa a foto de A (A2). Reproduzido por mim com `curl` | `api/src/routes/photos.ts:21-31`, `api/src/routes/me.ts:461` | funcional | **alta** (rebaixada de ALTA de segurança para MÉDIA de risco; **bloqueia o primeiro paciente real**) |
| R2 | `photoFile` sem validação de formato e sem `UNIQUE`; texto cru do paciente sai no feed do nutricionista (B2) | `api/src/routes/me.ts:275, 429, 506`; migração de `meal_logs` | funcional | **alta** |
| R3 | 15 componentes em `app/src/ui/` são **inalcançáveis**: nenhum arquivo de `app/app/**` importa `@/ui`. O design system não está no produto, está ao lado dele | `app/src/ui/**` (sem consumidor) | funcional (galeria F6, pedida pelo designer) | **alta** |
| R4 | `npm run eval` não existe; PRD §8 item 9 o exige | `api/package.json` | funcional | média |
| R5 | 2 vulnerabilidades altas em `app` (`domutils` via `react-native-svg`) convivendo como "aviso" desde a Rodada 0. Ninguém assumiu | `app/package.json` | funcional + guardião (parecer) | média |
| R6 | i18n em 6 de 31 telas; 25 com texto fixo | `app/app/**` | funcional | média |
| R7 | Feed sem ação de comentar, exigido pelo PRD §8 item 12; API já pronta | `app/app/(nutricionista)/feed.tsx` | funcional | média |
| R8 | TACO com 73 alimentos (F11) | `api/src/scripts/import-foods.ts` | funcional | média |
| R9 | M1 a M4, B1, B3, B4 do `SEGURANCA.md` §4 seguem abertos; `123456` é aceito hoje (confirmado) | ver `docs/SEGURANCA.md` §4 | funcional | média/baixa |
| R10 | Plano offline e lembretes locais ausentes — PRD §8 item 13 | `app/app/**` | funcional | ⏭ Rodada 2 (specs 01 e 02) |
| R11 | CI nunca executou: sem acesso de escrita ao GitHub, 5 commits presos | `.github/workflows/check.yml` | dono do projeto | média |

**Dependências novas:** nenhuma instalada sem pedido. Os três pedidos do
designer (`expo-haptics`, `expo-blur`, fontes) estão no BOARD §6 como
pendentes e **não** foram instalados. Confere com o que ele disse.

**Arquivo editado fora da área do dono:** uma só ocorrência, `api/src/app.ts`
pelo guardião — declarada no BOARD antes de eu perguntar, com 1 linha de
configuração mais o import, e a lógica na área dele. Aceito.

---

## 7. O que ninguém verificou

- **fps.** Nenhum número existe. O designer diz isso; está correto e continua
  pendente. Sem a galeria (R3) não há nem onde medir.
- **Aparelho Android real.** Câmera, push, permissões, APK instalado.
- **`expo export --platform android`.** Exige EAS e conta Expo.
- **Análise com `ANTHROPIC_API_KEY` real.** Tudo o que eu vi foi simulado.
- **O CI rodando.** O YAML é bom; nunca correu.
- **Os interruptores tela a tela.** Confirmei que a API não manda o número.
  Que nenhuma das 31 telas mostre número por conta própria (ou que nenhuma
  notificação o faça), ninguém conferiu.
- **README numa máquina limpa.** PRD §8 item 15.
- **Supabase em produção.** Auditei o código, não a função publicada.

---

## 8. Riscos

1. **Dado de saúde com duas falhas de autorização abertas.** Hoje o risco é
   zero porque não há paciente. O risco não é a exploração de hoje; é entrar
   um paciente real antes de R1 e R2 fecharem.
2. **Design system sem consumidor.** Quanto mais tempo `app/src/ui/` ficar
   sem ser importado, maior a chance de nascer errado e de divergir das 31
   telas. Código não exercitado apodrece.
3. **Custo da IA: não medido.** Há limite diário por paciente
   (`config.analysis.dailyLimit`) e nada de custo por chamada, porque nunca
   houve chamada real.
4. **Licença da TACO.** O PRD manda verificar os termos atuais antes de
   embutir. Não há registro de que isso tenha sido feito — e a base vai de 73
   para milhares em F11. Verificar **antes** de importar, não depois.
5. **`domutils` alta há duas rodadas**, tratada como aviso de rotina.
