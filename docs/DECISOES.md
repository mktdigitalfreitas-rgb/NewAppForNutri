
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
