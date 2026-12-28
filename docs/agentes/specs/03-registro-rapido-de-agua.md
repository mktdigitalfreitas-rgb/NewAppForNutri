# Spec 03 — Água em um toque (+200 / +300 / +500 ml)

Ideia 30 do backlog · Opportunity score **13** · Esforço **P** · Dono: engenheiro-funcional

## Origem
Pedido literal do PRD §2.3-1 ("para água, botões +200/+300/+500 ml"),
**não implementado**. O modelo de dados já suporta: `routine_tasks.kind` aceita
`'water'`, com `target` e `unit`, e `routine_checks.value` guarda um número por
dia (`UNIQUE (task_id, date)`). Falta a interface e a semântica de soma.
Água com lembrete é função de base no mercado inteiro: Nutrium (alertas no dia
para beber água), Dietbox (lembretes de hidratação), Yazio
([rastreador de água com lembretes](https://apps.apple.com/us/app/id946099227)).

## História de usuário
> Como paciente, quero registrar um copo d'água com um toque, sem digitar nada
> e sem abrir tela nenhuma, para que o app tenha um motivo de ser aberto mesmo
> nos dias em que eu não vou fotografar refeição.

## Hipótese a validar
Acreditamos que **o registro de água em um toque** para **pacientes com meta de
hidratação prescrita** aumentará o número de **dias com alguma interação**,
sobretudo nos dias sem foto. Saberemos que acertamos quando, no primeiro mês,
**pelo menos 1 em cada 4 dias ativos** for um dia em que a única interação foi
água ou "Fiz ✓" — ou seja, dias que antes seriam dias perdidos.

## Fluxo
1. O nutricionista cria uma tarefa de rotina com `kind = 'water'`, `target`
   (ex.: 2000) e `unit = 'ml'`.
2. Na tela **Hoje**, a tarefa de água aparece como um cartão próprio, acima das
   outras tarefas: barra de progresso + três botões grandes **+200**, **+300**,
   **+500**.
3. Um toque soma ao valor do dia **na hora, na tela** (otimista) e manda
   `POST /me/routine-check` com o valor acumulado.
4. Toque longo ou "−" discreto desfaz o último acréscimo do dia.
5. Atingiu a meta: o cartão muda de aparência e mostra "meta de hoje alcançada".
   **Os botões continuam funcionando** — beber mais não é erro.

## Regras
- Os botões somam ao valor do dia; o `POST` manda sempre o **total acumulado**,
  não o incremento, porque `routine_checks` é único por `(task_id, date)`.
- A data é **hoje no fuso do aparelho**, como manda o PRD §2.3-5 e §7.
- Passar da meta **não** gera alerta, nem cor de erro, nem mensagem. Não existe
  "você bebeu demais" neste app.
- Sem rede: o acréscimo fica na tela e é reenviado na próxima conexão; se falhar
  de novo, a tela mostra o que está pendente.
- Se o paciente não tem tarefa de água prescrita, **nada disso aparece**. O app
  não inventa meta de hidratação — quem prescreve é o nutricionista.
- Os valores 200/300/500 são fixos nesta versão (os três copos mais comuns);
  personalizá-los fica para depois.

## Estados
| Estado | O que a tela mostra |
|---|---|
| Sem tarefa de água | O cartão não existe |
| Meta 0 ou nula | Cartão sem barra, só o total do dia |
| Enviando | O número já mudou; um ponto discreto indica sincronização |
| Falha de envio | "Guardado aqui. Vamos enviar quando a internet voltar." |
| Meta alcançada | Cartão em estado de conquista, sem confete e sem som |

## Dados
- Nenhuma tabela nova. `routine_tasks (kind='water', target, unit)` e
  `routine_checks (task_id, date, value, done)` já existem.
- `done` passa a ser derivado: `value >= target`.
- No aparelho: fila de envios pendentes `routine.pending.<patientId>`.

## Analytics
`water_logged{amount, totalAfter, source:"button"}`, `water_undo`,
`water_goal_reached`, `water_offline_queued`, `water_offline_flushed`.

## Critérios de aceite (testáveis)
1. Com uma tarefa `water` de 2000 ml, três toques em +500 mostram 1500/2000 e
   gravam `value = 1500` em `routine_checks` para a data de hoje.
2. Fechar e reabrir o app mantém o valor do dia.
3. Depois da meia-noite do fuso do aparelho, o cartão volta a zero e o valor do
   dia anterior continua gravado na data dele.
4. Passar da meta não produz nenhuma mensagem de alerta ou erro.
5. Em modo avião, o acréscimo aparece na tela e é enviado ao reconectar.
6. Paciente sem tarefa `water` não vê o cartão.
7. O cartão é operável por leitor de tela: cada botão tem rótulo
   ("Adicionar 200 mililitros") e alvo de toque ≥ 44 px (PRD §4).

## Riscos
- Baixo. O único cuidado ético é não transformar hidratação em cobrança:
  sem alerta por meta não batida, sem cor vermelha, sem lembrete insistente.
- Conflito de escrita se o paciente usa dois aparelhos: o último `POST` vence.
  Aceitável nesta fase; registrar em `docs/DECISOES.md`.
