# Mini-avaliação da análise de foto

```
npm run eval            # imprime o quadro e os números
npm run eval -- --json  # a mesma medição em JSON
```

O app promete caloria. Isto é a régua que diz se o número presta — e,
principalmente, se uma mudança de prompt, de modelo ou da base de alimentos
**melhorou ou piorou**. Sem isto, qualquer ajuste na análise de foto é
palpite.

## O que o script mede

A análise tem duas etapas: a IA diz **o que** está no prato e **quantos
gramas** (etapa 1); o servidor casa cada item com a TACO e calcula os
nutrientes (etapa 2).

| situação do caso | mede |
| --- | --- |
| tem foto em `photos/` **e** o servidor tem `ANTHROPIC_API_KEY` | as duas etapas: erro de kcal **e** erro de gramas |
| sem foto, ou sem chave | só a etapa 2: casamento com a tabela e aritmética. O erro de gramas sai como "não medido", nunca como zero |

Hoje **nenhum caso tem foto**: elas dependem do dono do projeto (ver abaixo).
Mesmo assim o número sai, e tem utilidade — a etapa 2 regride calada. Se a
busca passar a devolver "Arroz, integral, cru" para "arroz branco", a caloria
do prato triplica e ninguém percebe; o eval percebe.

## Como acrescentar uma foto de verdade

1. **Pese cada alimento numa balança de cozinha, antes de comer.** É isto que
   dá valor ao conjunto: a referência tem de ser medida, não estimada.
2. Fotografe o prato montado, de cima, com o prato inteiro visível.
3. Salve a foto em `api/eval/photos/<id-do-caso>.jpg`.
4. Em `casos.json`, preencha `"foto": "<id-do-caso>.jpg"` e ajuste
   `referencia.itens[].gramas` para o que a balança mostrou.
5. Recalcule `referencia.kcal`: é a soma de `kcal × gramas / 100` de cada
   `alimentoEsperado`, com os valores oficiais da TACO.
6. `npm run eval`.

Vale acrescentar caso novo também — quanto mais perto do que os pacientes
comem de verdade, melhor. Um caso novo precisa de: `id`, `descricao`, os itens
com `gramas` e `alimentoEsperado` (o nome **exato** da linha da TACO) e o
`kcalEsperado` de cada item.

## Os limites

Em `casos.json`, no campo `_limites`. Passar de qualquer um deles faz o script
sair com código 1:

| limite | hoje | o que significa |
| --- | --- | --- |
| `erroKcalPct` | 5 | erro médio de kcal por refeição |
| `erroGramasPct` | 25 | erro médio de gramas por item — só conta com foto |
| `acertoDeAlimentoMin` | 0,85 | fração dos itens que casaram com a linha certa da tabela |

25 % de erro de gramas parece frouxo e não é: é mais ou menos o que um
nutricionista erra estimando porção por foto, e o PRD proíbe prometer precisão
no app. O número está aqui para **comparar versões**, não para virar
propaganda.

## Fonte dos valores de referência

NEPA-UNICAMP. *Tabela brasileira de composição de alimentos*. 4. ed. rev. e
ampl. Campinas: NEPA-UNICAMP, 2011.
