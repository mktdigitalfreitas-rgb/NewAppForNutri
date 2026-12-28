# Spec 09 — Peso em tendência (média móvel)

Ideia 25 do backlog · Opportunity score **15** · Esforço **P** · Dono: engenheiro-funcional

## Origem
É o mecanismo central do MacroFactor: o app usa a **tendência de peso** para
separar o sinal do ruído da flutuação diária, e é a partir dela — junto da
ingestão registrada — que ele calcula o gasto energético
([algoritmo](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/),
[v3](https://macrofactor.com/expenditure-v3/); fonte do fabricante). Nenhuma
plataforma de nutricionista pesquisada faz isso: Nutrium, Dietbox e Healthie
mostram o valor cru, e uma avaliação de cliente da Healthie reclama que "só o
peso tem gráfico" ([Capterra](https://www.capterra.com/p/167439/Healthie/reviews/?page=5)).
Hoje o nosso app também mostra o cru (`weight_logs.weight_kg` direto no
gráfico).

Vale clinicamente nos dois sentidos: é **melhor dado** para o nutricionista e é
**menos gatilho** para o paciente, num contexto em que o HelpGuide liga
pesagem diária incentivada a sentimento negativo sobre imagem corporal
([Noom](https://helpguide.org/handbook/healthy-living/noom-review)).
É também a entrada obrigatória da ideia 24 (gasto adaptativo), da fase seguinte.

## História de usuário
> Como paciente, quero ver para onde o meu peso está indo, e não o susto de
> 800 g a mais porque comi sal ontem, para não desanimar com uma variação que
> nem é gordura.
>
> Como nutricionista, quero a tendência para saber se o plano está funcionando
> sem precisar olhar ponto a ponto.

## Hipótese a validar
Acreditamos que **mostrar a tendência como leitura principal** para **pacientes
com `show_weight` ligado** reduzirá o abandono depois de uma pesagem ruim.
Saberemos que acertamos quando, entre pacientes que registram um peso acima do
anterior, **pelo menos 8 em 10** registrarem de novo nas 2 semanas seguintes —
contra a linha de base medida antes da mudança.

## Fluxo
1. O paciente registra o peso como hoje (`POST /me/weight`).
2. O gráfico em **Progresso** passa a mostrar **duas camadas**: a linha de
   tendência em destaque e os pontos crus, pequenos e discretos ao fundo.
3. O número grande no topo da tela passa a ser a **tendência de hoje**, com o
   rótulo "tendência"; o último peso cru aparece abaixo, em corpo menor.
4. Ao lado, a variação da tendência nos últimos 7 e 30 dias, em kg, com sinal.
5. No lado do nutricionista, o gráfico de peso do paciente ganha a mesma linha,
   mais a linha da meta que já existe.

## Regras
- **Cálculo**: média móvel exponencial com meia-vida de **7 dias**, recalculada
  a cada leitura. Dias sem pesagem não interpolam valor: a tendência simplesmente
  não avança naquele dia.
- Com **menos de 3 pesagens**, não há tendência: mostra o valor cru e a
  explicação "precisamos de algumas pesagens para ver a tendência".
- Intervalo maior que 21 dias entre pesagens **reinicia** a tendência: média de
  um peso de dois meses atrás com o de hoje não significa nada.
- A constante (meia-vida de 7 dias) e o limite de reinício ficam num **único
  arquivo de configuração**, como o PRD §2.2.3 já exige para os limites de
  aderência.
- `show_weight` desligado → nada disto existe para o paciente; o nutricionista
  continua vendo tudo.
- Nunca mostrar a variação como percentual, nem com seta vermelha/verde, nem
  com qualquer palavra de julgamento. Só o número, com sinal, e a palavra
  "tendência".
- A tendência **não** muda nada no cálculo de aderência nem nas metas. Esta
  spec é de leitura, não de regra clínica.

## Estados
| Estado | O que a tela mostra |
|---|---|
| 0 pesagens | Vazio com o convite para registrar o primeiro peso |
| 1–2 pesagens | Valor cru + "ainda calculando a tendência" |
| ≥ 3 pesagens | Tendência em destaque, pontos crus ao fundo |
| Lacuna > 21 dias | Tendência recomeça; o gráfico mostra a interrupção, sem linha atravessando o vazio |
| `show_weight = 0` | O paciente não vê peso nenhum, como já é hoje |

## Dados
- **Nenhuma tabela nova.** `weight_logs (patient_id, date, weight_kg)` basta.
- A tendência é **derivada em consulta**, nunca armazenada — segue a regra do
  PRD §3 ("não armazenar se der para derivar").
- `GET /me/progress` e `GET /patients/:id/progress` passam a devolver, por
  ponto, `{ date, weightKg, trendKg | null }`.

## Analytics
`weight_logged{hasTrend}`, `weight_trend_shown{points}`,
`weight_logged_after_increase{daysSincePrevious}`, `weight_trend_reset`.
**Nenhum evento carrega o valor do peso.**

## Critérios de aceite (testáveis)
1. Teste de unidade: série conhecida de 14 pesagens produz a tendência
   esperada, com meia-vida de 7 dias (valores fixos no teste).
2. Com 2 pesagens, a API devolve `trendKg: null` e a tela mostra "ainda
   calculando".
3. Uma lacuna de 30 dias reinicia a tendência: o primeiro ponto depois da
   lacuna tem `trendKg` igual ao próprio peso.
4. Um pico isolado de +1,5 kg move a tendência em menos de 0,4 kg — é a prova
   de que o ruído foi filtrado.
5. Com `show_weight = 0`, `GET /me/progress` **não devolve** peso nem tendência.
6. O gráfico do nutricionista mostra tendência, pontos crus e linha de meta
   juntos.
7. Nenhum evento de analytics contém o valor em kg.

## Riscos
- Baixo tecnicamente. O risco é de **comunicação**: o paciente pode achar que o
  app "está escondendo" o peso real. Por isso o valor cru continua visível,
  menor, e o rótulo "tendência" é explícito. Um texto curto de ajuda ("por que
  tendência?") deve ser escrito pelo nutricionista.
- Escolha da meia-vida é arbitrária dentro de uma faixa razoável; está num
  arquivo de configuração justamente para o nutricionista ajustar depois de ver
  dados reais. Registrar a escolha em `docs/DECISOES.md`.
