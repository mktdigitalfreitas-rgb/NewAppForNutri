
## A fronteira entre a API e o app fala camelCase (29/12/2026)

**O que aconteceu.** O app fechava sozinho ao abrir o Perfil do nutricionista,
no aparelho, sem mensagem nenhuma. A causa era um desencontro de nomes:
`/auth/me` devolvia `accepted_at` e o app lia `acceptedAt`. O `undefined`
resultante chegava a um formatador de data, que chamava `.split` nele.

**Por que nada pegou isso antes.** Três camadas falharam juntas:

1. O tipo do campo era escrito à mão no app, afirmando `acceptedAt`. Cada
   metade do sistema estava coerente consigo mesma e errada em relação à
   outra, então o TypeScript aprovou as duas.
2. A linha só roda para quem JÁ aceitou o termo. Nenhuma conta de teste tinha
   aceitado, então a linha nunca era executada — nem nos 339 testes, nem na
   verificação pelo navegador, onde a tela renderizou perfeitamente.
3. Sem barreira de erro, um `TypeError` de tela derrubava o processo inteiro.
   O Android só dizia "apresenta falhas continuamente".

**Decisões tomadas.**

- A conversão para camelCase é responsabilidade da API, na fronteira. Foi lá
  que o conserto entrou (`AS "acceptedAt"`), e não no app: assim o aparelho já
  instalado passa a funcionar sem reinstalar nada.
- Um formatador de data não pode derrubar uma tela. `partes()` passou a
  aceitar valor ausente e devolver vazio. Tela em branco se explica; app que
  some, não.
- O app ganhou barreira de erro e caixa-preta: erro de desenho mostra a
  mensagem na tela, e erro fatal fica gravado em disco (`writeSync`, antes de
  o processo morrer) para a abertura seguinte contar o que houve. Foi a
  caixa-preta que identificou este defeito.

**Lacuna assumida.** O app não tem executor de testes, então a regressão está
protegida só do lado da API (`test/fronteira-de-nomes.test.ts`, que falha com
`expected 'undefined' to be 'string'` se o apelido do SELECT for removido).
Os demais campos de data vindos do banco não foram auditados um a um.

## `href: null` não esconde mais uma aba: ele desliga a tela (29/12/2026)

**O que aconteceu.** O botão "Cadastrar paciente" não fazia nada: sem erro, sem
requisição, sem mudança de tela. Reproduzido no navegador — o `<button>` existe,
388x48, nada por cima, e o clique chega.

**A causa.** No `expo-router@58.0.35`, `<Tabs.Screen options={{ href: null }}/>`
é convertido em `hidden: true`, e o tipo do navegador diz o que isso significa:
*"Hides the tab item. If the screen is focused, the navigator redirects to its
initial visible screen."* O `router.push` acontece e a tela é descartada no
mesmo instante. O próprio código do expo-router traz um `TODO` admitindo que o
guia de "esconder uma aba" ainda não foi atualizado para esse comportamento.

**O alcance era bem maior do que o botão relatado.** Seis telas estavam
inalcançáveis: cadastrar paciente, registrar refeição, analisar foto, medidas,
lembretes e triagem.

**A correção.** `tabBarButton: () => null` — não desenha o botão e mantém a
rota viva. Verificado no navegador: o cadastro de paciente agora responde
`201`, e as outras telas seguram a rota. (`/triagem` volta para Hoje de
propósito, quando o paciente já respondeu.)

**A lição que fica.** Este é o segundo defeito seguido causado por confiar na
memória sobre uma biblioteca em vez de ler a versão instalada — o PRD manda
ler, e ler o `node_modules` foi exatamente o que achou a resposta nos dois
casos. Nenhum teste automatizado cobre navegação; foi preciso dirigir o app
num navegador de verdade para encontrar isto.

## Salvar o plano passou a CASAR as refeições, e o que sai é arquivado (29/12/2026)

**O que acontecia.** `PUT /patients/:id/plan` apagava todas as `diet_meals` do
paciente e reinseria o plano com ids novos. Como `meal_checks` referencia
`diet_meals` com `ON DELETE CASCADE`, todo "Fiz ✓" — de hoje e de todos os dias
passados — ia junto. Salvar o plano **com o mesmo conteúdo** derrubava a adesão
da paciente de teste de 86% para 0%, em silêncio (achado B3 do testador). O
mesmo valia para a rotina do dia e os `routine_checks`.

**A alternativa descartada.** "Mover as marcações para os ids novos" resolveria
o caso simples e erraria o resto: sem saber qual refeição nova corresponde a
qual antiga, mover é adivinhar — e adivinhar errado troca o histórico de lugar,
que é pior do que apagá-lo.

**O que foi feito.** Cada refeição enviada é casada com uma linha existente,
nesta ordem: (1) pelo `id`, que o editor do app agora devolve, e é o que
permite **renomear** sem perder nada; (2) pelo nome + dia da semana, para quem
salva sem id (editor antigo, `curl`, integração). A linha casada é
**atualizada no lugar**, então o id não muda e nenhuma marca fica órfã.

**O caso ambíguo: a refeição que o nutricionista REALMENTE tirou do plano.**
Ela não é mais apagada: ganha `archived_at` e some das listas do paciente e do
nutricionista. O motivo é simples — apagar histórico clínico é decisão de
retenção de dado, e não pode ser efeito colateral de clicar em "Salvar plano".
A consequência é que a refeição arquivada **deixa de contar** na aderência,
dos dois lados da conta: não é mais refeição planejada e a marca dela não é
mais refeição cumprida. Contar só um dos lados produziria "5 de 4 refeições".
Para que o dia não despenque para "não sei", a marca de uma refeição arquivada
continua valendo como *sinal de vida* do dia.

**O que ficou de fora.** A aderência de um dia passado é sempre calculada com
o plano de HOJE — o plano não é datado. Arquivar não resolve isso; só impede
que o dado desapareça. Guardar o plano vigente em cada data é mudança maior,
e fica registrada aqui como a próxima da fila se o histórico precisar ser
exato depois de uma troca grande de plano.

## O servidor de atualizações responde 204 até quando o erro é nosso (30/12/2026)

**O que foi decidido.** A função `atualizacoes` nunca devolve 5xx. Storage fora
do ar, chave errada, manifesto corrompido, defeito nosso inesperado: tudo sai
como **204, sem corpo**, com os cabeçalhos do protocolo e um
`x-atualizacoes-motivo` dizendo o que houve.

**Por quê.** O expo-updates trata 5xx como falha temporária e volta a tentar. No
aparelho do paciente isso vira laço de requisição — bateria e dados dele gastos
por um defeito nosso. Com 204 ele entende "nada novo", desiste até a próxima
abertura, e o app continua funcionando com o pacote que já tem. A
especificação permite: resposta multipart sem partes **pode** ser 204
(§Response).

**O que se perde.** Um manifesto quebrado deixa de gritar. Por isso o motivo
vai no cabeçalho e no `console.error` da função, e o `npm run check` tem seis
casos cobrindo cada caminho que leva a 204.

## Desempate do `accept`: multipart ganha do JSON (30/12/2026)

O expo-updates manda `application/expo+json, application/json, multipart/mixed`
com os três em q=1 — a escolha é do servidor. A primeira versão pegava o
primeiro da lista e respondia **JSON** ao app. Funciona, mas o JSON não carrega
mais de uma parte e, portanto, não carrega diretiva nenhuma (nem a
`rollBackToEmbedded`, que é como se desfaz uma publicação ruim). Agora, em
empate, multipart ganha; só um `q` maior no lado do JSON inverte isso. Pego
pelo próprio teste, antes de existir aparelho.

## A validação do manifesto é escrita à mão, não em zod (30/12/2026)

A regra do projeto é validar entrada com zod. `manifesto.ts` é a exceção, e por
um motivo concreto: ele roda **nos dois runtimes** — na função (Deno, onde
dependência vem por `npm:`) e no Node (onde vem de `node_modules`) — e é essa
duplicidade que permite testar a resposta inteira sem Deno e sem aparelho. Uma
importação que só resolve em um dos dois mataria o teste. O que se valida aqui
também não é entrada de usuário: são três cabeçalhos HTTP e um arquivo que o
nosso próprio publicador escreveu. A API, essa sim, segue com zod em tudo.

## Cada refeição do plano tem validade: o passado não é reescrito (30/12/2026)

**O problema (achado N2 do testador).** A aderência de um dia era calculada
contra o plano de **hoje**. Então o nutricionista acrescentava "Ceia 22:00" e o
dia 26/12, que a paciente tinha cumprido inteiro, virava "3 de 4": a adesão
dela caiu de 79% para 50% na lista do profissional, sem ela ter feito nada.
Tirar uma refeição fazia o espelho disso — o dia encolhia. É a mesma doença do
B3, pelo outro lado da edição: um número que muda sozinho destrói a confiança
no app inteiro, e a aderência é o centro do produto.

**O que foi decidido.** `diet_meals` ganhou `effective_from` e `effective_to`
(migração 8). Cada dia passa a ser julgado pelo plano **como ele era naquele
dia**:

- refeição nova vale **a partir de hoje** (`effective_from` = o dia da edição);
- refeição tirada do plano valeu **até ontem** (`effective_to` = véspera), além
  de continuar arquivada, como já estava;
- `NULL` dos dois lados = "desde sempre" / "ainda vale", que é o dado anterior
  à migração e o plano de demonstração do `npm run seed`.

Isso resolve os dois sentidos com uma regra só, e mantém a garantia do B3: o
cumprido é sempre filtrado pelo planejado daquele dia, então nunca existe
"5 de 4". A tela "Dia anterior" passou a mostrar o plano daquele dia, não o de
hoje: ver 29/12 não mostra mais uma Ceia que em 29/12 não existia.

**O caso de borda:** refeição arquivada e **recriada com o mesmo nome** nasce
como linha nova, com validade a partir de hoje — o casamento por nome só olha
refeições ativas. O "Fiz ✓" antigo continua pertencendo à linha antiga e vale
no dia em que foi feito; ele **não ressuscita** na refeição nova.

**O que muda em relação ao que o testador viu na rodada 4.** Lá, arquivar uma
refeição a tirava também dos dias passados (25/12 foi de `3/4` para `2/3`).
Agora o dia passado não se mexe (`3/4` continua `3/4`), que é o comportamento
correto pela mesma razão que vale para o acréscimo: naquele dia a refeição
estava mesmo no plano.

**O que se perde.** A mudança de plano "entra" sempre no dia inteiro, não na
hora: tirar uma refeição às 23h já não a cobra naquele dia. Precisão por hora
exigiria carimbar validade com hora, e o dia do paciente é a unidade que todo o
resto do app usa. Se o nutricionista quiser corrigir um plano *retroativamente*
(erro de digitação de ontem), hoje não há como — fica registrado como próximo
pedido, se alguém sentir falta.

## A triagem do primeiro acesso foi ligada, e o estado desligado continua provado (30/12/2026)

**O que mudou.** `api/src/intake/perguntas.ts` deixou de estar vazio: o dono do
projeto aprovou as quatro perguntas e o texto de abertura em 30/12/2026
(rascunho em `docs/TRIAGEM-RASCUNHO-PARA-APROVACAO.md`). O enquadramento
aprovado pergunta sobre **conforto com os números do app** — calorias e peso na
tela —, e **não** sobre comportamento alimentar ou sintoma: a decisão que o app
precisa apoiar é só "escondo calorias e peso desta pessoa?", e perguntar sobre
sintoma exigiria instrumento validado, licença e profissional aplicando.

**O problema que isso criou, e como foi resolvido.** O guarda-corpo do estado
anterior era bom demais para ser jogado fora: quatro testes provavam que, com a
lista vazia, a função fica desligada de ponta a ponta. Preencher a lista
derrubava os quatro — não porque o código quebrou, mas porque eles liam o
módulo global.

O conjunto de perguntas virou um **objeto injetado no `buildApp`**
(`api/src/intake/conjunto.ts`), como o banco e o destino das fotos. A suíte
monta duas APIs e prova **os dois estados**:

- lista vazia → 404 em todas as rotas de triagem, `nextStep: 'home'`,
  `intakeEnabled: false` na ficha, nada gravado;
- lista escrita → as rotas respondem, o primeiro acesso passa pela triagem uma
  única vez, a ficha mostra as respostas **literais** e a sugestão de esconder
  os números aparece **sem mudar chave nenhuma**.

As provas do estado desligado valem para sempre: o dono pode esvaziar a lista a
qualquer momento, e nesse dia nada pode ficar pela metade.

**O que continua proibido:** pontuação, faixa, nível, cor ou rótulo, em
qualquer lugar — banco, resposta da API ou tela. "Prefiro não responder" e
"Pular" são do app, não da lista do profissional. E a linha do enquadramento
não é da engenharia para cruzar: há um teste que falha se o texto das perguntas
começar a falar de sintoma.

## `Buffer` não é global no runtime da função do Supabase (30/12/2026)

**O que quebrou.** `GET /photos/:arquivo` respondia **500 em produção
exatamente quando a foto existia no balde** — os dois caminhos de 404 (foto não
registrada, foto ausente do balde) funcionavam. O envio de foto passava pela
mesma falha.

**A causa.** O runtime da função (Deno) expõe `process` como global, mas
**não** `Buffer`; ele só aparece sozinho dentro de pacote npm. O pacote da API
entra lá como *código próprio*, por uma URL `data:` — então `Buffer.from(...)`
morria com `Buffer is not defined`. Em desenvolvimento e nos testes o destino
das fotos é disco ou memória, e esse ramo nunca era exercitado: por isso
chegou à produção sem ninguém ver.

**O conserto, em três camadas:** `import { Buffer } from 'node:buffer'` em
`src/lib/photos.ts`; o mesmo import no topo do pacote, posto por
`scripts/empacotar-para-supabase.mjs` (vale para todo o código de dentro,
inclusive o que o usa como global); e o global definido na função antes de o
pacote ser carregado.

**A lição que fica no teste:** o ramo do Supabase passou a ter teste
(`api/test/fotos-no-storage.test.ts`), com um duble que devolve o que o Deno
devolve, e a leitura rodando **com `globalThis.Buffer` apagado**. Sem o
conserto, esse teste falha com o mesmo `ReferenceError` da produção.

## A tendência de peso tem meia-vida de 7 dias, e não é guardada (30/12/2026)

**O que mudou.** A tela de Progresso passou a mostrar a **tendência** como
leitura principal (spec 09), com o peso cru logo abaixo, menor. O gráfico ganhou
duas camadas: a linha da tendência em destaque e os pesos crus como pontinhos
discretos ao fundo.

**A escolha da meia-vida.** 7 dias: uma pesagem perde metade do seu peso no
cálculo a cada semana. Com leituras diárias, um pico isolado de 1,5 kg move a
linha ~0,14 kg — ruído filtrado, mudança real preservada. O valor é arbitrário
dentro de uma faixa razoável, e por isso mora em `config.weightTrend`
(`WEIGHT_TREND_HALF_LIFE_DAYS`), junto do limite de reinício (21 dias) e do
mínimo de pesagens (3). Um arquivo só, como o PRD §2.2.3 pede para a aderência.

**Nada é armazenado.** A tendência é derivada na consulta, a partir de
`weight_logs` (PRD §3: não armazenar o que dá para derivar). As rotas de
progresso calculam sobre uma janela 90 dias maior que a pedida e devolvem só o
período do gráfico — sem isso a linha "recomeçaria" toda vez que o paciente
abrisse a tela.

**Dias sem pesagem não viram valor inventado.** O que muda é o peso da leitura
seguinte, proporcional ao tempo decorrido. E uma lacuna maior que 21 dias
reinicia a conta: a API marca o ponto com `trendReset`, e a tela **interrompe**
a linha ali em vez de atravessar o vazio. Esse campo extra na resposta existe
justamente para o app não precisar de uma cópia da constante de 21 dias.

**A chave `show_weight` continua mandando.** Desligada, `GET /me/progress` não
devolve `weights`, nem `targetWeightKg`, nem `trendKg` — quem não vê peso não vê
tendência de peso. O profissional continua vendo tudo. Há teste para os dois
lados.

**O que não foi feito.** Os eventos de analytics que a spec lista
(`weight_trend_shown`, etc.) não existem: o app ainda não tem coletor de
eventos nenhum, e nenhuma das specs anteriores criou um. Criar um só para esta
função seria decidir sozinho o assunto mais sensível do produto (o que se mede
sobre o paciente). Fica registrado como pendência de produto, não de código.

## Os marcos são o contrário da corrente, e isso está no código (30/12/2026)

**O que foi construído.** Marcos de hábito (spec 04): "10 refeições
registradas", "4 semanas com pelo menos um registro", "primeira refeição",
"primeiro peso registrado". Cartão de uma vez só na tela Hoje, com um botão
"Obrigado", e uma faixa em Progresso com o que já foi conquistado mais, no
máximo, **um** próximo marco.

**O que foi retirado.** A corrente ("dias seguidos", com chama) saiu do
cabeçalho da tela Hoje. Ela era o primeiro número que o paciente via, e um dia
perdido virava o assunto da tela. Agora é uma linha de legenda em Progresso,
sem cor de alerta quando é interrompida. O cálculo do `streak` continua lá: o
que mudou é o peso que ele tem na tela.

**Por que nada zera.** O catálogo (`api/src/lib/marcos.ts`) não tem uma única
regra que olhe para dias seguidos, e `milestones` tem `UNIQUE (patient_id,
code)` com `ON CONFLICT DO NOTHING` — um marco concedido nunca é reescrito nem
retirado. Sumir por um mês não muda nada; voltar no dia 31 não recomeça nada.
Não há pontuação, nível, moeda, nem "conserto" de nada.

**Nenhum marco é sobre o corpo.** São todos sobre comportamento de cuidado
(registrar, voltar). O marco de peso é sobre o ATO de registrar o peso, nunca
sobre o valor — e com `show_weight` desligado ele não é concedido nem oferecido.

**Os textos têm teste.** `app/src/funcionalidades/marcos/catalogo.test.ts`
falha se algum texto de marco passar a falar em perder, acabar, sequência,
melhor, recorde, ranking, caloria ou quilo. É proposital que um teste cubra
isso: a próxima pessoa (ou modelo) que mexer nos textos vai esbarrar nele.

**Interruptor por paciente.** `patient_settings.milestones_enabled`, ligado por
padrão, desligável na ficha. Desligado, nenhuma rota do paciente devolve marco
nenhum e nenhuma tela fala em marco — o profissional continua vendo o histórico
na ficha.

## O resumo da carteira é ordem de cuidado, e nunca um placar (30/12/2026)

**O que foi construído.** Resumo semanal da carteira (spec 08): três blocos —
"Precisam de você" (com o motivo e a ação ao lado de cada nome), "Indo bem"
(só nomes) e "Números da semana". Entra pelo cartão em Ferramentas e é gerado
pela automação nova `resumo_da_carteira`, que o profissional liga e desliga
como as outras.

**A linha que não se cruza.** Uma lista ordenada de pacientes é um ranking a um
passo de distância. O passo não foi dado, e isso está no formato dos dados: a
resposta da API **não tem** escore, nota, posição nem percentual por paciente.
O peso de urgência que ordena a lista existe só dentro da função pura, não sai
na resposta, e há teste que falha se um campo desses aparecer. O bloco "indo
bem" é só nome, de propósito: serve para render um recado positivo, não para
comparar com quem está na outra lista.

**Um motivo por paciente, o mais urgente.** Três linhas sobre a mesma pessoa
não ajudam ninguém a agir. Dois dos motivos são incômodos de propósito: "você
ainda não deu retorno" olha para o profissional, e "nas últimas semanas,
recebeu só emoji" é o antídoto do risco que a spec 07 criou ao tornar a reação
barata.

**Por que o resumo é guardado.** `nutritionist_weekly_digests` grava o resumo
PRONTO. Recalcular a semana de um mês atrás daria outro resultado (o paciente
registrou depois, o profissional respondeu depois) — e o valor da tela é ela
ser o que foi visto naquela segunda. Quando ainda não há resumo guardado para a
semana pedida, a rota calcula na hora, para quem abre antes de o agendador
rodar não encontrar uma tela vazia.

**A data de referência.** "Há quantos dias" conta até o fim da semana, exceto
quando a semana ainda não fechou: aí conta até hoje. Sem isso, abrir o resumo
numa quarta-feira dizia que a carteira inteira estava "4 dias sem registrar",
contando dias que ainda não aconteceram.

**Os textos com número ficaram no app.** `api/src/automations/textos.ts` é
verificado por um script que proíbe qualquer dígito (porque aquele texto vai
para a tela de bloqueio do PACIENTE). O resumo é do profissional e vive de
números, então os textos dele moram no i18n do app, com o seu próprio teste —
este proibindo ranking, nota e culpa.

## Quatro dependências visuais, e a licença de cada uma (30/12/2026)

**O que entrou**, nas versões que o SDK 58.1.2 declara compatíveis — lidas em
`app/node_modules/expo/bundledNativeModules.json`, porque `npx expo install`
precisa falar com `api.expo.dev` e a rede desta sessão bloqueia esse domínio:

| pacote | versão | licença | onde está o texto da licença |
| --- | --- | --- | --- |
| `expo-blur` | 58.0.7 | **MIT** (650 Industries) | `app/node_modules/expo-blur/package.json` |
| `expo-haptics` | 58.0.8 | **MIT** (650 Industries) | `app/node_modules/expo-haptics/package.json` |
| `expo-linear-gradient` | 58.0.4 | **MIT** (650 Industries) | `app/node_modules/expo-linear-gradient/package.json` |
| `@expo-google-fonts/inter` | 0.4.3 | **MIT AND OFL-1.1** — duas licenças, e isso importa | `LICENSE` (MIT, do código do pacote) e `LICENSE_FONT` (SIL Open Font License 1.1, da fonte) |

**A fonte tem licença própria, e é diferente da do pacote.** O código em volta é
MIT da Expo; o arquivo `.ttf` é da *Inter*, "Copyright 2020 The Inter Project
Authors", sob **SIL Open Font License 1.1**. A OFL permite uso comercial,
inclusive embarcada em aplicativo, com três condições que valem para nós: a
fonte não pode ser **vendida sozinha** (não é o caso — ela viaja dentro do app),
qualquer versão **modificada** não pode usar o nome reservado "Inter", e o aviso
de copyright e a licença precisam acompanhar a distribuição. Como o `.ttf`
entra no pacote do app, o texto da OFL vai junto com ele e esta linha fica como
registro de que a condição foi lida, não presumida.

**Duas delas estão instaladas e não são usadas, de propósito.**
`expo-linear-gradient` porque a `<Aurora/>` em `react-native-svg` já resolve,
inclusive na web, e trocar não devolveria nada visível. `@expo-google-fonts/inter`
porque cada peso pesa 344 kB no disco (medido) e a primeira pintura do build web
é o site publicado, com orçamento de 2,5 s em 3G rápido — o caminho para ligá-la
(subconjunto da fonte, ou carregamento sem bloquear) está escrito em
`docs/DESIGN.md` §Typography. Instalada e desligada é melhor do que ligada e
cara, e nenhum byte dela entra no bundle enquanto ninguém a importar — o que a
medição de `dist/` desta rodada confirma.

**O Android do `expo-haptics` não usa a API que a gente usaria de memória.** A
documentação da versão instalada desaconselha `impactAsync` no Android (usa
`Vibrator`, que ainda exigiria a permissão `VIBRATE`) e manda usar
`performAndroidHapticsAsync`. Pedir permissão de vibração só para um botão
responder ao toque seria um péssimo negócio na hora da instalação, então a
fachada `app/src/ui/tato.ts` ramifica por plataforma.

## O 401 depois do login na web: era o caminho de rede, não o app (30/12/2026)

**O sintoma, reproduzido:** no site publicado, entrar com
`mariana@exemplo.nutriapp.local` devolve `200 /auth/login` seguido de
`401 /me/today` e `401 /me/reminders`. Reproduzido aqui com o Chrome dirigido
pelo protocolo de depuração (CDP), não por impressão.

**A hipótese que estava em jogo** — o app não mandar o cabeçalho porque a
sessão ainda não hidratou, e `undefined` escapar do guarda de `chamarApi` —
**foi derrubada pela medição**. O evento `Network.requestWillBeSentExtraInfo`,
que mostra o que foi para o fio (e não o que o Chrome pretendia mandar),
registra `Authorization: Bearer eyJ…` completo nas duas requisições que
tomaram 401. O cabeçalho sai.

**O que a medição mostrou, em três passos:**

1. O token que o navegador recebeu do `/auth/login` e usou nas chamadas
   recusadas vale: o mesmo token, enviado pelo `fetch` do Node, responde
   **200** em `/me`, `/me/reminders` e `/me/today`.
2. Reproduzindo do Node, com `node:https`, **o mesmo conjunto de cabeçalhos**
   que o Chrome mandou (`Origin`, `Referer`, `Sec-Fetch-*`, `User-Agent`,
   `sec-ch-ua*`, `Accept-Encoding` com `br, zstd`): **200**. Um a um, também
   200. Não é cabeçalho, não é CORS, não é HTTP/2 — o Node sobre `node:http2`
   também responde 200.
3. A única variável que sobra é o caminho de saída. Nesta sessão o Chrome usa
   o proxy de egresso do ambiente (que **re-termina o TLS**) e o `fetch` do
   Node não o usa. O mesmo app, no mesmo Chrome, contra uma API em
   `localhost` (sem proxy no caminho), faz `200 /auth/login`,
   `200 /me/reminders` e `200 /me/today` e abre a tela "Hoje".

**Conclusão:** o 401 é artefato do ambiente de inspeção, não defeito do app
nem da API. Quem usa o APK (rede direta) e quem abre o site num navegador
comum não passa por esse proxy. Fica registrado para a próxima pessoa que
medir daqui e encontrar o mesmo 401.

**O que mudou no código assim mesmo.** `chamarApi` tinha um buraco de verdade,
ainda que não fosse a causa deste sintoma: o guarda pegava `''` mas deixava
passar `null` — que é o valor de `useSessao().token` antes de a sessão ser
lida do aparelho. Uma chamada autenticada com `null` saía **anônima**, e o 401
do servidor cai em `useTrataErro`, que chama `sessaoExpirou()`: apagaria a
sessão e o cache do aparelho por causa de um pedido que não devia ter saído.
Agora `null` e `''` caem no mesmo guarda, sem ida à rede.

**`undefined` continua passando, de propósito.** É assim que a entrada, o
cadastro e a troca de senha chamam a API — rotas públicas. Tratar `undefined`
como sessão ausente, que era o conserto sugerido, **derrubaria o login**.
`src/api/cliente.test.ts` fixa as duas metades: a que recusa (`null`, `''`) e
a que precisa continuar saindo sem cabeçalho.

**Correção (30/12/2026).** O parágrafo acima — e o comentário que estava em
`src/api/cliente.ts` — davam ao guarda um mérito que ele não tem: o de impedir
o apagamento da sessão e do cache. Não impede. O erro que o guarda levanta tem
status **401**, e `ErroDaApi.sessaoExpirou` é literalmente `status === 401`:
entregue ao `useTrataErro`, ele apaga a sessão igualzinho ao 401 do servidor.
O que o guarda faz de verdade é poupar a ida à rede e impedir que um pedido
autenticado saia anônimo. O apagamento só não acontece hoje porque o único
caminho que chega ali com token vazio engole o erro em vez de repassá-lo —
quem escrever uma chamada nova tem de tratar `codigo === 'sem_sessao'` à
parte.

## As permissões que o APK pedia, e as cinco que saíram (30/12/2026)

O `aapt dump permissions` do APK publicado devolvia **`RECORD_AUDIO`,
`SYSTEM_ALERT_WINDOW`, `WRITE_EXTERNAL_STORAGE`, `USE_BIOMETRIC` e
`USE_FINGERPRINT`** — nenhuma delas usada por uma linha do nosso código. Elas
não estavam no `app.json`: vêm somadas pelos manifestos das bibliotecas
(`expo-image-picker` traz `RECORD_AUDIO` por causa do vídeo, `expo-secure-store`
traz as duas biométricas por causa do `requireAuthentication`, que não usamos),
e o `prebuild` as funde no manifesto final.

Num app de **saúde** isso não é detalhe de engenharia: a ficha da loja passa a
dizer "microfone" e "sobrepor outras telas", e uma paciente desiste de instalar
por causa disso — com razão.

**A correção tem de ser no `app.json`**, em `android.blockedPermissions`, e
nunca no `android/app/src/main/AndroidManifest.xml`: a pasta `android/` é
gerada e ignorada pelo git, então toda edição à mão some no próximo
`expo prebuild`. O `blockedPermissions` faz o plugin escrever
`tools:node="remove"` no manifesto, e o merge do Gradle apaga a permissão que
a biblioteca pediu.

**Medido, no APK, antes e depois** (`aapt dump permissions`): as cinco saíram e
nenhuma outra mudou.

**O que ficou, e por quê:** `INTERNET` e `ACCESS_NETWORK_STATE` (a API),
`CAMERA` e `READ_EXTERNAL_STORAGE` com `maxSdkVersion=32` (a foto da refeição,
pela câmera e pela galeria — em Android 13+ o seletor dispensa a leitura, por
isso o teto), `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED` e `WAKE_LOCK` (os
lembretes locais, que precisam sobreviver a um reinício), `VIBRATE` (o retorno
tátil e a notificação) e `com.google.android.c2dm.permission.RECEIVE` (o push).
As permissões de contador de ícone (`*.permission.*BADGE*`, dos lançadores
Samsung, Huawei, Sony…) vêm do `expo-notifications`, são de nível normal, não
aparecem como aviso para o usuário e **bloqueá-las apagaria o contador** — por
isso ficam.

## A abertura do app, medida etapa por etapa (30/12/2026)

O dono diz que **o app demora a abrir**. Duas rodadas tentaram responder a
isso pela lateral — a partida a frio da API e o peso do pacote — e as duas
melhoraram de verdade sem mudar o que ele sente. A razão está escrita abaixo
em números: **nenhuma das duas estava no caminho da primeira tela.**

### Como foi medido

`scripts/medir-abertura.mjs` (atalho: `npm run medir:abertura`). Ele exporta o
app para a web, serve o resultado junto de uma API de mentira com atraso
controlado, abre no Chrome sem janela e lê as marcas que
`app/src/estado/abertura.ts` imprime.

**Correção (30/12/2026), e ela importa.** Esta frase dizia que o marco
`primeira-tela` é "o quadro em que há conteúdo na frente da pessoa". **Não
é**, e o fiscal provou: `primeira-tela` é a MOLDURA — com a API em 1,5 s ela
saía aos 468 ms e, meio segundo depois, a tela ainda dizia "Abrindo…"; o nome
da pessoa e os números do dia só apareciam aos 2.288 ms. A tabela que vem
abaixo foi publicada com o número da moldura, e eu repassei esse número como
se fosse o do conteúdo. As duas pontas foram consertadas: existe agora a marca
`primeiro-conteudo`, cravada pela própria tela quando ela tem o que mostrar, e
o script **lê o texto da tela a cada 40 ms** para conferir a marca. Quando as
duas discordarem, o relatório mostra a discordância. A tabela antiga fica
abaixo como está, com o rótulo honesto, e a tabela do conteúdo está na seção
seguinte.

O que esta régua **não** mede: o aparelho. Não há partida do Hermes nem splash
nativa na web, então o número absoluto é menor que o do celular. O que vale é
a comparação antes/depois na mesma régua, porque o código é o mesmo.

### O que estava na frente da primeira tela (a MOLDURA)

| API responde em | antes | depois |
| --- | --- | --- |
| 1,5 s | **2.003 ms** | **410 ms** |
| 6 s | **6.429 ms** | **400 ms** |

Estes números são verdadeiros para o que medem: o quadro em que a moldura do
app aparece. Não são o tempo até a pessoa ver o seu dia — ver a seção "O
conteúdo, medido de verdade".

Antes, a moldura **acompanhava a rede**: tudo o que a API demorasse, a pessoa
olhava. Depois, ela parou de depender dela — 400 ms nos dois casos. A conta é simples: o app já sabia quem a pessoa era e estava
esperando o servidor dizer de novo.

### Três causas, e o que se fez com cada uma

**1. A sessão ia à rede antes de qualquer tela** (a grande). `ProvedorDeSessao`
segurava a árvore inteira até `/auth/me` responder, contra uma função com
partida a frio e teto de 20 s. Agora o app **guarda a identidade** junto do
token (`src/estado/hidratacao.ts`), mostra a tela com o que está no aparelho e
usa `/auth/me` para **confirmar depois**. 401 derruba a sessão na hora; falha
de rede não derruba nada. O preço é um instante de dado velho na primeira
abertura; o preço anterior era a abertura inteira. Quem tem token mas não tem
identidade guardada (atualizou o app com a sessão aberta) continua no caminho
antigo — adivinhar o papel da pessoa seria mandá-la para a área errada.

**O que NÃO mudou, de propósito:** a árvore continua segurada enquanto a
sessão não resolve. É isso que impede tela protegida de aparecer antes da
hora. O que encurtou foi o que "resolver" significa: ler o disco, não falar
com o servidor. `hidratacao.test.ts` amarra as duas metades, inclusive a porta
da troca obrigatória de senha atravessando o disco.

**2. Ninguém segurava a splash.** A sequência real era splash → **tela
vazia** → "Abrindo…" → conteúdo, e o vazio do meio é o que parece travamento.
`SplashScreen.preventAutoHideAsync()` entrou no escopo do módulo de
`app/_layout.tsx`, e a splash sai quando há conteúdo — com um teto de 2,5 s
para que ela nunca fique presa se a sessão travar.

**3. A fonte dos ícones bloqueava o primeiro pixel.** 389.724 B de
`Ionicons.ttf` na frente de tudo. **A escolha foi carregar sem bloquear**, e
ainda **embutir** a fonte no binário pelo plugin `expo-font` (`app.json`,
conferido: o `prebuild` grava `android/app/src/main/assets/fonts/Ionicons.ttf`).
Com o embutido, o intervalo sem ícone é zero no celular; o `loadAsync` fica
como rede de segurança para a web e para o caso de o embutido não pegar. O que
se perde: 389 KB a mais no APK (a fonte passa a existir duas vezes, no binário
e nos recursos do pacote) e, se o embutido falhar, um piscar sem ícone na
primeira abertura.

**Onde a medição contradiz o relatório do fiscal:** na régua da web, a fonte
custou de 0 a 6 ms — ela estava no caminho crítico pela estrutura, mas não era
ela que o dono sentia. Na web o arquivo vem do mesmo servidor e já decodificado
pelo navegador; no celular é leitura e decodificação de 389 KB, que custa mais,
mas não há como eu medir isso sem aparelho. **A causa dominante, medida, é a
sessão esperando a rede.**

### O teto de 20 segundos

`chamarApi` tinha `tempoLimite = 20` como padrão. Ninguém olha uma tela parada
por 20 s antes de concluir que o app travou: numa rede ruim, acertar em 18 s e
falhar em 12 s dão no mesmo para quem está olhando, e falhar ao menos mostra o
aviso com "Tentar de novo". O padrão caiu para **12 s**. A confirmação da
sessão na abertura usa **8 s**, porque ninguém está esperando por ela — se não
vier, o app segue com o que está guardado. A análise de foto continua com os
90 s dela, que são pedidos explicitamente.

## O conteúdo, medido de verdade — e a tela "Hoje" sai da rede (30/12/2026)

A rodada anterior mediu a **moldura** e chamou o número de conteúdo. Esta
rodada mede o conteúdo e conserta a causa de ele ser lento.

### A régua agora tem duas testemunhas

1. **A marca `primeiro-conteudo`**, cravada pela própria tela quando ela tem o
   que mostrar (`useMarcoDeConteudo`, em `app/src/estado/abertura.ts`): a tela
   "Hoje" a crava quando `dados` existe, a lista do nutricionista quando a
   lista existe, a tela de entrada assim que o formulário monta.
2. **A sonda**, injetada pelo `scripts/medir-abertura.mjs` na página servida:
   lê `document.body.innerText` **a cada 40 ms** e anuncia o instante em que o
   texto "Seu dia" aparece. Ela não acredita em nada que o app diga sobre si
   mesmo.

Nas medições abaixo as duas nunca discordaram em mais de 3 ms. A máquina em
que isto roda varia uns ±150 ms entre repetições; diferenças desse tamanho na
tabela não significam nada, as de segundos significam. Quando
discordarem, as duas linhas saem no relatório, lado a lado.

A régua passou a medir também a **segunda** abertura — a do dono, que já usou
o app antes e tem coisas guardadas no aparelho. A primeira abertura da vida do
app continua medida à parte, porque nela não há o que o disco adiante.

### O conteúdo na tela (sonda, mesma régua antes e depois)

| Abertura | API responde em | antes | depois |
| --- | --- | --- | --- |
| 2ª, com sessão e dia guardados | 1,5 s | **1.746 ms** | **267 ms** (repetição: 166 ms) |
| 2ª, com sessão e dia guardados | 6 s | **6.191 ms** | **169 ms** |
| 1ª, nada guardado além da sessão | 1,5 s | 2.036 ms | 2.050 ms |
| 1ª, nada guardado além da sessão | 6 s | 6.539 ms | 6.525 ms |
| token sem identidade guardada | 6 s | 12.480 ms | 12.550 ms |

Lê-se assim: **para quem já usou o app, o conteúdo deixou de acompanhar a
rede** — 169 ms com a API em 6 s, contra 6,2 s antes. Na primeiríssima
abertura nada muda, e não tinha como mudar: não existe o que mostrar antes de
a primeira resposta chegar. O caminho "token sem identidade" (quem atualizou o
app com a sessão aberta) também não muda, de propósito: adivinhar o papel da
pessoa mandaria gente para a área errada.

### A causa, e o conserto

`app/app/(paciente)/index.tsx` usava `useRecurso` — sem disco. A sessão já
abria sem rede desde a rodada anterior, mas a tela que ela abre continuava
presa ao servidor, então o ganho parava na moldura. Agora "Hoje" usa
`useRecursoComCache`, a mesma fundação do "Meu plano" (spec 02): mostra o que
está no aparelho, busca por cima, e sem internet fica o conteúdo com a tarja
"Sem internet. Mostrando o seu dia como estava em …". A chave leva a data, que
o dia 12 não pode ser mostrado com o conteúdo do dia 11.

**O que se perde.** Um instante de dado velho: se o nutricionista mudou o
plano ou desligou uma chave, a tela mostra o antigo até a resposta chegar — e
então se corrige sozinha. Em troca, o roteiro §19.2 passa a ser verdade: sem
internet, a tela inicial aparece com o nome e com o que estava lá. Antes dessa
mudança, o que aparecia ali era cartão de erro.

**O que NÃO ganhou cache, de propósito:** a lista de pacientes do
nutricionista. São dados de várias pessoas, e o aparelho dele circula em
consultório; manter isso no disco amplia o estrago de um celular perdido sem
resolver uma dor que ele relatou.

### Ressalvas honestas desta régua

- É navegador, não celular. Não há partida do Hermes nem splash nativa; o
  número absoluto do aparelho é maior. **O custo real dos 389 KB da fonte de
  ícones no Hermes continua sem medição** — não há aparelho aqui para medir.
- A segunda abertura é uma recarga da página no mesmo Chrome (é o único jeito
  de o que o app guardou sobreviver ao fim do navegador). O JS é servido com
  `no-store`, mas parte do trabalho do navegador continua quente: a moldura
  sai em ~150 ms, mais rápido do que sairia a frio. O que vale, de novo, é a
  comparação antes/depois na mesma régua.

## A galeria alcançável, e a abertura remedida com a pílula (30/12/2026)

### `/dev/gallery` estava fechada desde que nasceu

A galeria é onde o fiscal e o dono veem os componentes, e o roteiro §7 manda
abri-la — mas digitar o endereço não levava a lugar nenhum: `decidirRota`
(`app/src/estado/rota-inicial.ts`) não conhecia o grupo `dev`, então a
navegação era desfeita no quadro seguinte (logado, voltava para a área do
papel; deslogado, para a entrada). O portão `__DEV__` do `app/dev/_layout.tsx`
nunca chegava a ser consultado.

A exceção nova fica **antes** da checagem de sessão, de propósito: a galeria
não lê sessão, não chama API e só mostra componentes com dados de mentira;
exigir login para vê-la obrigaria o fiscal a inventar uma conta. E ela **não
abre caminho para tela protegida**, por duas razões que o teste trava
(`rota-inicial.test.ts`, bloco "a galeria de componentes"):

1. A exceção é presa ao grupo `dev` e ao sinalizador `emDesenvolvimento`
   (`__DEV__`, passado pelo roteador). Em bundle de produção o grupo `dev`
   volta a ser um grupo como outro qualquer: sem sessão vai para a entrada,
   com sessão volta para a área do papel.
2. O `app/dev/_layout.tsx` continua redirecionando para a raiz quando
   `__DEV__` é falso. São duas trancas na mesma porta, porque uma delas é
   desenho de tela e pode ser mexida sem que ninguém se lembre da regra.

Os outros grupos continuam exatamente como estavam, inclusive com
`emDesenvolvimento` ligado — há teste para isso, porque era o risco real da
mudança.

### A abertura, remedida com a pílula no lugar

Os números da rodada anterior foram medidos **antes** de a barra de abas virar
pílula. Mesma régua (`npm run medir:abertura`), mesma máquina, duas colunas:

| Abertura | API responde em | antes da pílula | com a pílula |
| --- | --- | --- | --- |
| 2ª, com sessão e dia guardados | 1,5 s | 267 ms (repetição: 166 ms) | **161 ms** (sonda: 163 ms) |
| 2ª, com sessão e dia guardados | 6 s | 169 ms | **150 ms** (sonda: 153 ms) |
| 1ª, nada guardado além da sessão | 1,5 s | 2.050 ms | 2.018 ms |
| 1ª, nada guardado além da sessão | 6 s | 6.525 ms | 6.544 ms |
| token sem identidade guardada | 6 s | 12.550 ms | 12.496 ms |

**A barra nova não custou nada na abertura.** Todas as diferenças estão dentro
dos ±150 ms de variação da máquina, e as duas testemunhas (marca e sonda)
continuam discordando em 3 ms no máximo. A pílula é desenhada pelo layout das
abas, depois do primeiro conteúdo da tela, e a animação de encolher só começa
quando alguém rola — nada disso entra no caminho da abertura.

### O vão de baixo, com a barra de 74 px

O espaço reservado passou de 70 para 86 px (62 da pílula + 12 de chão + 12 de
folga, mais a área segura), e nenhuma tela precisou ser editada: a conta mora
em `app/src/tema/respiro.ts` e todas as telas a recebem por `Tela`/`Screen`.
Conferidos à mão os três estados da tela "Hoje" — conteúdo vindo do cache,
tarja de "sem internet" e o vazio da primeiríssima abertura —, os três passam
pela mesma moldura, sem conteúdo escondido e sem buraco (o `Vazio` tem altura
de conteúdo, não estica). Para isso não depender de conferência à mão de novo,
`app/src/tema/respiro-das-telas.test.ts` varre os arquivos de rota: toda tela
de aba usa a moldura e nenhuma desliga a reserva, toda tela sem barra desliga,
e ninguém escreve `paddingBottom` na mão.

## O teste que não mordia, e três consertos que ninguém defendia (30/12/2026)

O fiscal apagou, uma de cada vez, três coisas de `app/src/estado/sessao.tsx` —
a guarda `aindaVale()` da confirmação (R4-1), o `esvaziarAparelho()` do ramo
401 (R4-2) e o par `anotarSaida()` + `esvaziarAparelho()` do "Sair" — e os 181
testes passaram nas três. O motivo é simples e vale como regra: **nenhum teste
importa `sessao.tsx`**. `vigencia.test.ts` testava o ajudante puro; que o
provedor o CHAMASSE não era conferido por ninguém. O R4-1, aliás, nasceu como
regressão da própria rodada que o havia consertado — este é exatamente o
cenário em que ele volta.

A saída não foi montar a árvore do Expo no executor de testes (caro, frágil,
cobre pouco). Foi tirar do provedor **a decisão** e **a ordem dos efeitos**,
que é onde moram os dois defeitos, para `app/src/estado/confirmacao.ts`:

- `decidirConfirmacao` é pura e recebe `aindaVale` **como função**, não como
  `boolean`. É de propósito: quem chama está logo depois de um `await` de até
  8 s, e um valor lido antes do `await` congelaria no que valia quando o
  pedido saiu — que é o defeito R4-1 em pessoa. Sendo função, a leitura
  acontece no instante da decisão, por construção.
- `aplicarConfirmacao` e `sairDaSessao` recebem os efeitos por parâmetro, e os
  testes conferem **quais** foram chamados e **em que ordem**.
- `sessao.tsx` fica só com a ligação aos `useState`, e uma varredura no
  arquivo-fonte trava a delegação: se amanhã a regra voltar para dentro do
  `useEffect`, os mutantes voltariam a sobreviver sem ninguém ver.

Os mutantes foram refeitos à mão depois do conserto, apagando cada linha:
guarda do `aindaVale` → 4 testes vermelhos; `esvaziarAparelho` do 401 → 1;
`anotarSaida` do "Sair" → 2; `esvaziarAparelho` do "Sair" → 1.

## O limiar da pílula era velocidade, não distância (30/12/2026)

`recolhimento.tsx` gravava `ultimoY.value = y` em TODO evento de rolagem, então
o deslocamento comparado com os 6 px era sempre o de um quadro para o outro.
Isso transforma a histerese numa exigência de velocidade: 360 px/s a 60 Hz e
**720 px/s a 120 Hz** — e 120 Hz é a tela da maioria dos Android novos. Numa
rolagem tranquila nesse aparelho, a pílula podia **nunca encolher**, e o
conserto da aritmética não aparecia em teste nenhum porque todos os casos
antigos eram saltos grandes de um quadro só.

Agora o ponto de referência é uma **âncora**: ela só se mexe quando o estado
muda ou quando o movimento troca de sentido, de modo que os 6 px são
acumulados e a regra vale igual em 60, 120 ou 144 Hz. `recolher.test.ts`
simula a rolagem quadro a quadro em cinco ritmos; com a âncora antiga, seis
desses testes ficam vermelhos.

## CORS com lista de endereços (30/12/2026)

`CORS_ORIGIN` aceitava um endereço só. Quando o site passou para o GitHub
Pages, autorizar o novo endereço derrubou o anterior no mesmo instante — e o
apagão não aparece em log nenhum, porque quem recusa é o navegador. Passou a
aceitar lista separada por vírgula (`src/cors.ts`): o cabeçalho
`Access-Control-Allow-Origin` devolve **a origem que bateu**, nunca a lista e
nunca `*`; origem fora da lista e requisição sem `Origin` (o app no celular)
não recebem cabeçalho nenhum; e o `Vary: Origin` passou a sair **sempre**,
inclusive na recusa, porque agora a resposta depende do cabeçalho `Origin` e
um cache compartilhado poderia entregar a resposta liberada a quem foi
recusado.

## A fonte dos ícones nos APKs que já estão instalados (30/12/2026)

Pergunta do dono: o plugin `expo-font` entrou em `app.json` depois do último
APK, então esta rodada, que vai pelo ar, cai dentro de binários que (em tese)
não embutem a fonte dos ícones — e a pílula é só ícone nos destinos em
repouso. Quanto tempo ela fica vazia?

**A fonte já está dentro do APK.** Conferido nos binários que estão publicados
(`NutriApp.apk`, `NutriApp-atualizavel.apk`): o recurso
`raw/node_modules_expo_vectoricons_..._ionicons`, de 389.724 B, tem o MESMO
sha256 (`fa2ab7d2…`) do `Ionicons.ttf` que o plugin embutiria. O que o plugin
muda é o REGISTRO nativo da família (o arquivo iria para `res/font`, pronto
desde a partida); o arquivo em si já viaja como recurso, porque o
`@expo/vector-icons` o pede com `require` e o empacotador o inclui. Ou seja:
não há download, não há rede no caminho, e a atualização pelo ar não precisa
baixá-lo (o hash bate com o que já está embutido).

**O que se vê.** `Font.loadAsync` é disparado no efeito da raiz, no primeiro
instante do app, em paralelo com as leituras de disco da aparência e da
sessão (o cofre do Android é a mais lenta delas). A pílula só existe depois
dessas leituras, do roteamento e da primeira tela. Enquanto a família não
existe, o `@expo/vector-icons` desenha um `<Text />` vazio — espaço em branco,
nunca quadradinho —, as células da pílula mantêm o tamanho (o mínimo de toque
é do leiaute, não do ícone) e o destino ativo continua mostrando o rótulo
escrito. A conta, então: uma leitura local de 390 KB disputando com o cofre +
navegação + primeira renderização. A leitura ganha com folga em qualquer
aparelho são; o risco sobra só para o primeiro arranque depois de instalar,
com o cache de página frio, onde é questão de uns poucos quadros.

**Decisão: não desenhar estado de espera.** Um espaço reservado que aparece
por um ou dois quadros é, ele mesmo, um piscar — troca um vazio quieto por um
estorvo visível, e o estorvo é certo enquanto o vazio é improvável. O que
sobra de real é um detalhe de leiaute: sem o ícone, a célula do destino ativo
fica 24 px mais estreita e a pílula "cresce" quando a fonte chega. Reservar os
24 px do ícone enquanto a família não existe custa nada e tira até isso — é
mudança em `src/ui/barra-de-abas.tsx`, então foi pedida ao designer no BOARD.

**Como medir de verdade, se o dono quiser o número:** um build de pré-visualização
com `EXPO_PUBLIC_MEDIR_ABERTURA=1` imprime `ABERTURA fontes <ms>` e
`ABERTURA primeira-tela <ms>` no `adb logcat`. Se `fontes` vier antes de
`primeira-tela`, o intervalo é zero — a pílula nunca apareceu sem ícone.

---

## Importar o plano de um PDF: onde ele é lido, e o que sobra sem resposta

**Contexto.** O plano alimentar chega pronto, feito fora do aplicativo, em
PDF. A nutricionista quer que o app leia o arquivo e transforme aquilo em
plano. O formato é de um consultório, mas o próximo arquivo virá de outro,
provavelmente do mesmo programa gerador com outra marca em cima.

### 1. O PDF é lido no servidor, na própria borda, sem biblioteca

A API roda numa função de borda em Deno, e a primeira dúvida honesta era se
daria. **Dá, com folga, e aqui estão os números** (medidos nesta máquina,
Node 22, mediana de 12 leituras):

| arquivo | tamanho | ler + transcrever |
| --- | --- | --- |
| exemplo A (4 variantes, 2 páginas) | 9 KB | 4 ms |
| exemplo B (2 variantes, 1 página) | 4 KB | 2 ms |
| plano real (4 páginas, miolo em imagem) | 1,8 MB | 25 ms |
| explicação real | 171 KB | 19 ms |

O leitor é escrito à mão e custa **20 KB minificados** (30 KB contando
transcrição, cabeçalho e conclusão); o pacote publicado passou de 139 KB
para 190 KB. A alternativa de prateleira, `pdfjs-dist`, passa de 1 MB, puxa
`canvas` e não é feita para rodar inteira em borda — pelo tamanho do pacote,
que é baixado do Storage a cada partida a frio, seria trocar 25 ms de
processamento por segundos de download.

Não sou ingênuo quanto ao custo: um leitor próprio cobre o PDF que me
mostraram, não o PDF que existe. Ele entende fluxos Flate, objetos em
`ObjStm`, preditor PNG, `ToUnicode` e larguras de glifo. Não entende PDF
cifrado, fontes com codificação exótica nem texto em imagem — e **recusa**
cada um desses casos por nome, em vez de devolver meio plano.

### 2. O PDF original fica no Postgres, em `bytea`, e não no balde de fotos

Quando a transcrição estiver errada — e vai estar —, alguém vai querer
conferir com a fonte. Guardar só o texto extraído seria perder a prova.
Ficou em `plan_imports.file_bytes`, com teto de 8 MB, pelo mesmo motivo que
as migrações são código: um lugar a menos para a cópia de segurança
esquecer. O balde de fotos tem ciclo de expurgo próprio, pensado para foto
de refeição, e um plano alimentar não pode sumir junto.

### 3. Dos dois exemplos reais, o PLANO é recusado e a EXPLICAÇÃO funciona

Isto precisa estar escrito, porque parece defeito e não é — e porque a
primeira versão desta nota estava errada, dizendo que os dois eram
recusados.

O **plano** foi feito num programa de desenho e exportado com **o miolo
rasterizado**: cada página é uma imagem de página inteira a 150 ppi.
Ferramenta nenhuma de leitura de texto tira dali o nome de um alimento —
`pdftotext` extrai só os quatro títulos; o meu leitor acha 66 letras em 4
páginas. Esse é recusado, com a frase honesta.

A **explicação é aceita e funciona ponta a ponta com o arquivo real**: 708
letras em 4 parágrafos, `aguaMl: 3500` lido de "BEBER NO MÍNIMO 3.5 LITROS",
e os macros nulos com a frase que diz por quê — eles **estão dentro de um
gráfico**, que é imagem. Metade da entrega já serve ao dono hoje.

Decisão: **recusar com uma frase que diz o que houve e o que fazer**, nunca
devolver um rascunho quase vazio. Um plano com duas palavras dentro,
aprovado num dia corrido, é comida errada no prato de alguém; uma recusa
clara custa um aborrecimento.

O caminho para destravar não é meu, é de quem gera o arquivo: exportar com
texto selecionável (no programa que fizeram, "PDF padrão" em vez de imagem
achatada). Se o consultório não puder mudar isso, a saída é reconhecimento
óptico — que é outra rodada, outro custo e outra conversa, porque OCR de
tabela de dieta erra número, e número errado aqui é grama de comida.

### 4. Os macros ficam em branco quando estão num gráfico

Mesma regra, versão pequena: a conclusão mostra a meta de água e o texto, e
os campos de caloria e macro saem nulos com a frase "esses números
costumam estar dentro de um gráfico, que é imagem — digite-os à mão". E o
"déficit calórico de 700 kcal" **não** é tomado pela meta do dia.

### 5. O cabeçalho do PDF nunca escreve no cadastro

O arquivo traz nome, idade e o profissional que assina — de outra pessoa,
e os arquivos se chamam todos "plano.pdf". Importar o arquivo errado na
ficha errada é o erro mais provável do mundo real e o mais grave. Portanto o
cabeçalho é **conferência**: a resposta diz "este PDF diz ser de Fulano, 34
anos" e avisa quando o nome não parece o do paciente, e nenhum campo dele
toca a ficha. O nutricionista que assina o documento fica guardado como
autoria do documento, separado do `registeredBy` do perfil, que é quem
cadastrou no app.

### 6. Mililitro não vira grama, e a conversão não é inventada

O leitor tomava `500 ml` por `500 g`. Volume e massa são grandezas
diferentes, e o fator depende do alimento (leite não é azeite, azeite não é
mel). Num plano alimentar, um número de grama chutado é exatamente o tipo de
erro que ninguém vê: ele parece certo na tela.

Decisão: **o campo `gramas` fica nulo quando o PDF declarou volume**, e o
volume continua visível no texto do equivalente e na medida caseira ("1
xícara", "1 prato fundo"). Não foi criado um campo `ml` separado nesta
rodada para não mexer no contrato enquanto a tela de revisão está sendo
construída; se ele fizer falta, entra como campo novo, opcional, sem
atrapalhar quem já lê `gramas`.

### 7. Quantidade reconhecida por sinal fraco é DITA, não decidida calada

Título de variante que só se distingue pelo negrito e pela caixa alta (letra
do mesmo tamanho do corpo, que é o que sai de material feito em Canva) abre
a variante **e** entra na pilha de "confira isto" da tela de revisão. O mesmo
vale para a linha menos recuada que os itens, que vira seção com aviso, e
para o dia que terminou com duas refeições de nome igual — sinal clássico de
duas variantes que não foram separadas.

O princípio: quando a confiança é baixa, o resultado aparece com a dúvida
junto. Um rascunho plausível e sem bandeira é o que passa numa revisão
apressada — e o desenho inteiro se apoia em "a nutricionista revisa".

## §26 — O plano importado: a divergência entre as duas pontas, e o lado que cedeu

`variantesParaOApp()` (servidor) e `escolha-de-equivalentes.tsx` (tela) foram
escritos para o mesmo plano alimentar, na mesma rodada, e **nunca tinham sido
exercitados um contra o outro**. Os dois compilavam. São quatro divergências,
e a quarta é a que estragava a tela sem quebrar nada:

1. `opcoes` ↔ `equivalentes`; `semQuantidade` ↔ `aVontade`.
2. Id numérico (chave do banco) ↔ id em texto (chave de objeto, para a escolha
   do paciente sobreviver à recarga).
3. A variante do servidor não tem `resumo`, e sem ele trocar de pílula faz a
   lista encolher sem explicação — parece defeito.
4. **`medida` quer dizer coisas diferentes nos dois lados.** No servidor,
   `descricao` é o equivalente inteiro como estava no PDF — "2 escumadeiras
   médias cheias de arroz tipo 1 cozido (170 g)" — e `medida` é a medida
   caseira **extraída dela**: "2 escumadeiras médias cheias". É um pedaço do
   texto. No componente, `textoDoEquivalente()` monta `"${texto} (${medida})"`,
   porque lá `medida` é a quantidade: "170 g". Ligados sem tradução, cada linha
   do plano sairia como

       2 escumadeiras médias cheias de arroz tipo 1 cozido (170 g)
         (2 escumadeiras médias cheias)

   — em todas as linhas, sem erro de tipo, de teste nem de lint.

**Consertado do lado do app**, em `src/funcionalidades/plano/do-servidor.ts`: a
API já está documentada, testada e em uso, e um `tsc` verde dos dois lados não
prova contrato nenhum. `separarMedida()` desfaz o que o PDF juntou e usa a
unidade **como estava escrita** — o leitor do servidor guarda mililitro no
campo `gramas`, que é um atalho dele, e confiar nesse campo transformaria
"200 ml" em "200 g".

## §27 — A foto do perfil fica no aparelho

A API não tem rota de foto de perfil: `PATCH /auth/profile` aceita nome e
e-mail. As duas saídas eram guardar no aparelho e dizer isso, ou pedir uma
rota nova com armazenamento, remoção na exclusão de conta (LGPD), teto de
tamanho e limpeza de EXIF — a mesma lista que a foto de refeição exigiu — e
deixar a tela sem foto até lá.

Retrato de perfil é enfeite com valor afetivo, não dado clínico. Trocar de
celular e perder a foto é um preço pequeno; uma rota de imagem feita às
pressas num sistema com dado de saúde é um preço grande. O texto da tela não
promete o que não entrega: ele diz que a foto fica neste aparelho e não vai
para o servidor.

## §28 — As escolhas do paciente dentro do plano não viajam

Qual variante do dia e qual equivalente em cada linha ficam no aparelho.
Mandá-las para o servidor criaria duas coisas que ninguém pediu: um registro
item a item do que a pessoa escolhe comer, e uma tela de plano que precisa de
internet para abrir — justamente a tela que a spec 02 mandou funcionar na fila
do mercado. Sem escolha gravada vale a primeira alternativa, que é a que a
nutricionista escreveu primeiro.
