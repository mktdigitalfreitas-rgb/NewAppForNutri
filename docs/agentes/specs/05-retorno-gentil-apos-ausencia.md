# Spec 05 — Retorno gentil depois de dias sem usar

Ideia 4 do backlog · Opportunity score **15** · Esforço **P** · Dono: engenheiro-funcional (texto com o nutricionista)

## Origem
É o **momento da verdade nº 2** da jornada do paciente (seção 4.1 do backlog):
o dia 4–5, o primeiro deslize. Hoje o app não tem **nada** entre "registrou" e
"sumiu". O mecanismo vem do Gentler Streak, onde **o dia de descanso não quebra
a sequência** e dá para voltar no dia seguinte sem culpa
([TechRadar](https://www.techradar.com/au/computing/websites-apps/this-fitness-app-shows-apple-a-better-way-to-track-my-workouts)),
e do **Rest Mode** do Oura, que silencia a pontuação quando a pessoa não está
em condições de bater meta
([ajuda Oura](https://support.ouraring.com/hc/en-us/articles/360058599753)).
Nenhuma plataforma de nutricionista pesquisada trata o estágio "Concluir" do
job map — é a lacuna mais barata do mercado.

## História de usuário
> Como paciente que ficou alguns dias sem abrir o app, quero voltar e ser
> recebido sem cobrança e sem um saldo de atraso para recuperar, para não
> desinstalar por vergonha.

## Hipótese a validar
Acreditamos que **uma volta sem cobrança e sem atraso acumulado** para
**pacientes que ficaram 3 ou mais dias sem registrar** aumentará a taxa de
reativação. Saberemos que acertamos quando, dos pacientes que voltarem a abrir
o app após 3+ dias, **pelo menos 5 em 10** registrarem algo **no mesmo dia** da
volta.

## Fluxo
1. O app detecta, na abertura, que o último registro do paciente
   (`meal_logs`, `meal_checks`, `routine_checks`, `weight_logs`) tem 3 dias ou
   mais.
2. A tela **Hoje** abre **normal**, no dia de hoje, com o plano de hoje. Acima
   dela, uma faixa de uma linha: "**Que bom te ver.** Vamos começar por hoje."
   com um X para fechar.
3. A faixa oferece **uma** ação, a mais barata que existir no plano de hoje:
   em geral "Marcar a próxima refeição como feita".
4. Nada mais acontece. Sem resumo do que foi perdido, sem dias em vermelho no
   calendário por cima da faixa, sem pergunta "onde você esteve?".
5. No lado do nutricionista, o alerta "sem registro há N dias" **continua**
   existindo na lista de pacientes — a informação é dele, o silêncio é do
   paciente.

## Regras
- A faixa aparece **no máximo uma vez por volta** e nunca mais de uma vez por
  semana.
- O app **não** pede explicação, não oferece "recuperar os dias", não mostra
  contagem de dias perdidos ao paciente, não muda a cor de nada para vermelho.
- **Proibido** no texto: "você sumiu", "faz X dias", "não perca", "volte a",
  "retome", "você estava indo tão bem". Ponto de partida aprovado:
  "Que bom te ver. Vamos começar por hoje."
- Nenhuma notificação push é disparada por ausência nesta versão. Se um dia
  for, o texto passa pela mesma regra e precisa de interruptor próprio — a
  notificação de ausência é a mais fácil de virar o padrão que recusamos.
- A faixa não aparece se o nutricionista tiver marcado o paciente em **pausa**
  (ideia 5, fase seguinte): a ausência combinada não é ausência.

## Estados
| Estado | O que a tela mostra |
|---|---|
| < 3 dias sem registro | Nada |
| 3–13 dias | Faixa curta + uma ação |
| ≥ 14 dias | Mesma faixa. **Não** escalar o tom nem a insistência |
| Paciente sem plano de hoje | Faixa sem ação, só a saudação |
| Faixa fechada no X | Não volta nesta semana |

## Dados
- Nenhuma tabela nova. O servidor já tem tudo para calcular `lastActivityDate`.
- `GET /me/today` passa a devolver `daysSinceLastActivity`.
- No aparelho: `welcomeBack.dismissedAt` para a regra de uma vez por semana.
- Campo futuro, citado aqui para o engenheiro deixar o espaço:
  `patient_settings.paused_until` (ideia 5).

## Analytics
`welcome_back_shown{daysAway}`, `welcome_back_action_taken{action}`,
`welcome_back_dismissed`, `reactivated_same_day{daysAway}`.
`daysAway` é um balde (3–6, 7–13, 14+), não o número exato, para não virar
métrica de cobrança interna.

## Critérios de aceite (testáveis)
1. Com o último registro há 5 dias, abrir o app mostra a faixa; com 2 dias, não.
2. A tela Hoje mostra **o plano de hoje**, nunca o dia em que o paciente parou.
3. Nenhuma tela ou texto informa ao paciente quantos dias ele ficou sem usar.
4. Fechar a faixa e reabrir o app no mesmo dia, e no dia seguinte, não a traz
   de volta.
5. Nenhum push é enviado por ausência (verificável: não há chamada de envio).
6. O alerta do nutricionista "sem registro há N dias" continua funcionando sem
   mudança.
7. Teste de texto: o catálogo de mensagens desta função não contém nenhuma das
   expressões proibidas listadas acima.

## Riscos
- **Esta é a função com maior risco de virar o contrário do que pretende.** A
  diferença entre "que bom te ver" e "você sumiu" é só o texto, e o texto é
  fácil de alguém "melhorar" depois. Deixar a lista de expressões proibidas em
  teste automatizado, não em comentário.
- Risco oposto: ser gentil demais e o paciente não perceber que o nutricionista
  está vendo. Por isso o alerta do lado profissional continua intacto.
