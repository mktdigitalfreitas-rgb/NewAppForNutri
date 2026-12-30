# Triagem do primeiro acesso — rascunho para a sua aprovação

**Status: APROVADO E NO AR (30/12/2026).** O dono aprovou o texto abaixo como
está, e ele foi copiado palavra por palavra para `api/src/intake/perguntas.ts`.
A função está ligada; o estado desligado (lista vazia) continua provado por
teste, porque a lista pode voltar a ficar vazia a qualquer momento. Este
arquivo fica como registro do que foi aprovado e por quê.

## Por que não liguei direto

A spec 10 proíbe a engenharia de escrever estas perguntas, e com razão: perguntar
a alguém sobre a relação dela com comida e com peso, mal formulado, faz mal.
Instrumento clínico validado tem licença, população-alvo e regra de aplicação —
decisão de profissional habilitado, que é você, não eu.

Tentei preencher a lista para testar e **quatro testes reprovaram na hora**. Eles
existem justamente para provar que, com a lista vazia, a função fica desligada
inteira. Desfiz. O guarda-corpo funcionou.

## A escolha de desenho que proponho

Perguntar sobre **conforto com os números do app**, e não sobre comportamento
alimentar.

Não é rodeio. A decisão que o app precisa tomar é uma só — "escondo calorias e
peso desta pessoa?" — e para isso basta saber a relação dela com os números **na
tela**. Perguntar sobre sintomas exigiria instrumento validado e profissional
aplicando, e não é o que esta tela é. Também não copiei nenhum questionário
existente: além da licença, a população-alvo pode não ser a sua.

## Texto de abertura (proposto)

> Antes de começar, quero entender como você se sente com números. Não há
> resposta certa, e você pode pular se preferir.

Quem fala aqui é você, então as palavras precisam ser suas.

## As quatro perguntas (propostas)

O app acrescenta sozinho "Prefiro não responder" em todas e "Pular" no rodapé.

**1. Ver a quantidade de calorias dos alimentos ajuda ou atrapalha você?**
- Ajuda, gosto de acompanhar
- Tanto faz
- Atrapalha, prefiro não ver → *sugere esconder os números*

**2. Como você prefere acompanhar o seu peso?**
- Ver o número
- Ver só se está subindo ou descendo
- Prefiro não ver peso no app → *sugere esconder os números*

**3. Você gostaria de começar com menos números na tela?**
- Sim, pelo menos no começo → *sugere esconder os números*
- Não, pode mostrar tudo

**4. Como você prefere que a sua nutricionista fale sobre o seu progresso?**
- Com números e metas
- Sem números, falando de como me sinto
- Deixo com ela

A marcação *sugere esconder os números* **não é pontuação**. Ela só faz a ficha
do paciente mostrar uma sugestão para você. O app nunca muda uma chave sozinho.

## O que faltava para ligar — feito em 30/12/2026

1. **Aprovação do dono:** dada, sem reescrita.
2. **Lista alternável nos testes:** feito. O conjunto de perguntas entra pelo
   `buildApp` (`api/src/intake/conjunto.ts`) e `api/test/triagem.test.ts` monta
   duas APIs — uma com a lista vazia (404 em tudo, `nextStep: 'home'`, nada
   gravado) e outra com a lista escrita (rotas respondendo, sugestão aparecendo
   sem mudar chave nenhuma).

Para desligar de novo, basta esvaziar `PERGUNTAS` em
`api/src/intake/perguntas.ts`: tudo volta ao 404, e há teste provando isso.
