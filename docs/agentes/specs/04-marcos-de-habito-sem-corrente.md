# Spec 04 — Marcos de hábito que nunca zeram

Ideia 13 do backlog · Opportunity score **13** · Esforço **P** · Dono: engenheiro-funcional (com revisão do nutricionista)

## Origem
Mecanismo tirado dos **Awards** do Apple Fitness — prêmios por recorde pessoal
e marco, agrupados em categorias
([ajuda Apple](https://support.apple.com/108359)) — e da celebração do
acumulado no Finch ([App Store](https://apps.apple.com/br/app/id1528595748)).
Entra **no lugar** da corrente do Duolingo, que o catálogo Deceptive Patterns
registra como padrão de "conserto pago"
([Deceptive Patterns](https://deceptive.design/articles/when-a-user-uses-duolingo-on-a-series-of-consecutive-days-this-is-called-a-streak-if-users-miss-a-day-they-can-pay-to-repair-it))
e que, pelo relato do [PCWorld](https://www.pcworld.com/article/2924235/why-i-fell-out-of-love-with-duolingo.html),
leva a pessoa a fazer o mínimo só para não perder — em nutrição, isso vira
registro falso no prontuário.
Hoje o app calcula um `streak` em `api/src/data/adherence.ts`; esta spec
**não o remove**, mas tira dele o peso visual e acrescenta o que não zera.

## História de usuário
> Como paciente, quero que o app reconheça o que eu já construí no total, e que
> um dia ruim não apague nada, para eu poder voltar no dia seguinte sem sentir
> que comecei do zero.

## Hipótese a validar
Acreditamos que **marcos acumulados, sem nada que se perca**, para **pacientes
que falham um dia na primeira quinzena**, manterão a taxa de retorno no dia
seguinte. Saberemos que acertamos quando, entre os pacientes que ficam 1 dia
sem registrar, **pelo menos 6 em 10** registrarem algo nos 2 dias seguintes — e
quando nenhum paciente pedir ao nutricionista para desligar os marcos.

## Fluxo
1. O app calcula marcos a partir do histórico que já existe (`meal_logs`,
   `meal_checks`, `routine_checks`, `weight_logs`).
2. Ao atingir um marco, a tela **Hoje** mostra, uma única vez, um cartão
   discreto: "**30 refeições registradas.** No seu ritmo." Com um botão
   "Obrigado" que o dispensa.
3. Em **Progresso**, uma faixa lista os marcos já conquistados e, no máximo,
   **um** próximo marco — nunca uma lista de coisas a conquistar.
4. O nutricionista vê os marcos do paciente na ficha, e tem no painel
   "O que este paciente vê no app" a chave **Marcos e conquistas**.

## Marcos desta versão
| Marco | Regra |
|---|---|
| Primeira refeição registrada | 1 `meal_log` ou `meal_check` |
| Primeira semana com o app | 7 dias desde o primeiro acesso, com ≥ 1 registro |
| 10, 30, 60, 100 refeições registradas | contagem **acumulada**, nunca consecutiva |
| 4 semanas com pelo menos um registro | semanas contadas no total, podem não ser seguidas |
| Primeiro peso registrado | 1 `weight_log` |

## Regras (as que definem a ética desta função)
- **Nada é consecutivo. Nada zera. Nada expira. Nada se perde.**
- Nenhuma comparação com outro paciente, nenhuma pontuação, nenhum nível,
  nenhuma moeda, nada que se possa "gastar" ou "recuperar".
- Nenhum marco é sobre **peso perdido** nem sobre **caloria atingida**: marco é
  sobre **comportamento de cuidado**, nunca sobre resultado corporal.
- O texto nunca usa superlativo nem compara com o passado do próprio paciente
  de forma competitiva ("melhor semana sua"). Modelo: constatação + "no seu
  ritmo".
- Se `show_calories` ou `show_weight` estiverem desligados, os marcos ligados a
  peso **não existem** para aquele paciente.
- Interruptor por paciente, desligável pelo nutricionista, como manda o meu
  arquivo de definição. Com ele desligado, nenhuma tela mostra marco.
- A corrente (`streak`) existente deixa de ser destaque na tela Hoje e vira
  informação secundária em Progresso, sem cor de alerta quando interrompida.

## Estados
| Estado | O que a tela mostra |
|---|---|
| Nenhum marco ainda | A faixa de Progresso não aparece. Sem "0 conquistas" |
| Marco recém-atingido | Cartão de uma vez só em Hoje; nunca repete |
| Marcos desligados pelo nutricionista | Nada em nenhuma tela, sem explicação ao paciente |
| Paciente volta depois de 3 semanas | Os marcos continuam **exatamente** onde estavam |

## Dados
- Tabela nova `milestones (id, patient_id, code, achieved_on, seen_at)`,
  `UNIQUE (patient_id, code)` — para o cartão não reaparecer.
- Nova chave em `patient_settings`: `milestones_enabled integer NOT NULL DEFAULT 1`.
- Cálculo no servidor, em `GET /me/today` e `GET /me/progress`; não armazenar
  nada que já seja derivável além do `achieved_on`.

## Analytics
`milestone_achieved{code}`, `milestone_card_dismissed{code}`,
`milestones_toggled_by_nutritionist{on}`, `progress_milestones_viewed`.
Nenhum evento com peso ou kcal.

## Critérios de aceite (testáveis)
1. Registrar 10 refeições em 10 dias **não seguidos** concede o marco de 10 —
   prova de que não é consecutivo.
2. Ficar 10 dias sem usar o app **não** altera nenhum marco já concedido
   (teste de unidade sobre `milestones`).
3. O cartão de um marco aparece uma vez e não volta depois de dispensado, nem
   após reinstalar o app (`seen_at` é do servidor).
4. Com `milestones_enabled = 0`, nenhuma tela do paciente contém a palavra
   "marco", "conquista" ou o componente da faixa.
5. Com `show_weight = 0`, o marco de primeiro peso nunca é concedido.
6. Nenhum texto de marco contém número de kcal, de peso ou comparação com
   outro paciente (teste sobre o catálogo de textos).

## Riscos
- **É gamificação num app de nutrição.** A literatura aponta "formação de culpa
  pela própria natureza dos modelos persuasivos"
  ([revisão Flinders](https://pmc.ncbi.nlm.nih.gov/articles/PMC8485346)). Por
  isso: interruptor por paciente, nada que se perca, e **revisão de cada texto
  pelo nutricionista dono do app** antes do teste fechado.
- Risco de implementação copiado do Apple Fitness: prêmios que "travam" numa
  métrica antiga. Mitigado por `UNIQUE (patient_id, code)` e cálculo derivado.
