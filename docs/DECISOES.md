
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
