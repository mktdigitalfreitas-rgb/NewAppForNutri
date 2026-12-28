# Spec 06 — Resumo semanal automático do paciente

Ideia 1 do backlog · Opportunity score **14** · Esforço **M** · Dono: engenheiro-funcional

## Origem
É o item que o BOARD chama de F4 (motor de automações) aplicado ao paciente.
O molde é o **Weekly Performance Assessment** do Whoop, que chega **toda
segunda-feira** a quem registrou dado suficiente — uma página mais antiga fala
em ao menos 5 dias, 7 recomendados — com o balanço da semana e as tendências
([Whoop](https://whoop.com/thelocker/new-weekly-performance-assessment)) — e o
resumo de segunda do Apple Fitness, em que o usuário vê a semana anterior e
**ajusta a meta da semana seguinte**
([Apple](https://support.apple.com/108359)). Nenhuma plataforma de
nutricionista pesquisada faz isso. Serve ao pico-e-fim: hoje a primeira semana
do paciente **termina em silêncio**.

## História de usuário
> Como paciente, quero receber, uma vez por semana, um retrato curto e honesto
> do que eu fiz, começando pelo que foi bem, para enxergar o conjunto em vez de
> julgar cada dia isolado.

## Hipótese a validar
Acreditamos que **um resumo semanal que começa pelo positivo** para **todos os
pacientes ativos** aumentará a permanência na semana 4. Saberemos que acertamos
quando **pelo menos 6 em 10** pacientes abrirem o resumo nas 48 h após a
chegada, e quando a taxa de pacientes ativos na semana 4 subir em relação à
linha de base medida antes desta função.

## Fluxo
1. Segunda-feira de manhã, o servidor monta o resumo da semana anterior
   (segunda a domingo, no fuso do paciente) para cada paciente com **pelo
   menos 3 dias** com algum registro.
2. O resumo entra como uma `message` com `automatic = 1` e aparece em Hoje
   como um cartão "Sua semana".
3. O paciente abre e vê, nesta ordem fixa:
   1. **Uma frase do que foi bem** (sempre existe — a regra está abaixo).
   2. Dias com registro na semana, como uma fileira de 7 marcas.
   3. Aderência da semana nos 4 estados que já existem em `adherence.ts`.
   4. Peso **em tendência** (spec 09), se `show_weight` estiver ligado.
   5. **Uma** sugestão de foco para a semana que começa.
4. Um botão "Falar com a nutricionista" abre a conversa já existente.
5. Se houver lembretes ativos (spec 01), uma notificação local avisa que o
   resumo chegou. Texto: "Seu resumo da semana chegou." Nada mais.

## Regras
- **Começa sempre pelo positivo.** É a orientação que Healthie e Practice
  Better dão aos profissionais, e aqui é regra de código: a primeira frase vem
  de uma lista de conquistas e **só** de lá. Se nada na semana se encaixar,
  o fallback é "Você abriu o app esta semana. Isso já conta." — nunca um
  resumo que abre com o que faltou.
- **No máximo uma** sugestão de foco, e ela é sobre comportamento ("tente
  registrar o café da manhã"), nunca sobre resultado ("perca 0,5 kg").
- `show_calories` desligado → **nenhum número de kcal ou macro no resumo**,
  nem no corpo da notificação. A aderência aparece em palavras.
- `show_weight` desligado → a seção de peso não existe.
- Proibido: comparar com outros pacientes, comparar com a "melhor semana" do
  próprio paciente, percentual de queda, emoji de punição, exclamação dupla.
- Menos de 3 dias com registro: **não manda resumo**. Semana magra não vira
  relatório do que faltou. (Regra análoga ao mínimo de dias do Whoop.)
- Uma mensagem por semana, no máximo. Idempotente: reprocessar a semana não
  duplica.

## Estados
| Estado | O que acontece |
|---|---|
| Menos de 3 dias com registro | Nenhum resumo. Nenhum aviso de que não houve |
| Primeira semana do paciente | Resumo mais curto, só conquista + dias com registro |
| Paciente em pausa (ideia 5) | Nenhum resumo |
| Falha ao gerar | Erro no log do servidor, nada na tela do paciente; tenta de novo na próxima janela |
| Paciente abre o resumo antigo | Fica na linha do tempo das mensagens, legível a qualquer hora |

## Dados
- Usa `messages` (`sender_role = 'system'`, `automatic = 1`).
- Tabela nova `weekly_summaries (id, patient_id, week_start, payload_json, created_at)`,
  `UNIQUE (patient_id, week_start)` — garante idempotência e permite reabrir.
- Agendador no servidor (BOARD F4): uma tarefa por hora que processa os
  pacientes cuja segunda-feira local já começou.
- Nenhum dado novo é coletado. Tudo é derivado do que já existe.

## Analytics
`weekly_summary_generated{patientId, daysLogged}`,
`weekly_summary_opened{hoursAfterDelivery}`, `weekly_summary_skipped{reason}`,
`weekly_summary_cta_message_tapped`. Sem kcal e sem peso nos eventos.

## Critérios de aceite (testáveis)
1. Com o seed, um paciente com 5 dias registrados recebe exatamente **uma**
   mensagem automática de resumo por semana; rodar o agendador duas vezes não
   cria a segunda.
2. Um paciente com 2 dias registrados **não** recebe resumo.
3. Com `show_calories = 0`, o `payload_json` do resumo **não contém** nenhum
   campo de kcal ou macro (teste de unidade sobre o gerador).
4. A primeira frase do resumo vem sempre da lista de conquistas — teste com um
   paciente de aderência péssima, que ainda assim recebe um resumo que começa
   pelo positivo.
5. O resumo usa a semana no **fuso do paciente**: um paciente em fuso diferente
   recebe na segunda dele.
6. O resumo aparece na linha do tempo marcado como automático, sem dar a
   entender que o nutricionista escreveu.
7. O corpo da notificação do resumo não contém dígito algum.

## Riscos
- **O maior risco é o tom.** Um resumo semanal mal escrito é um boletim. Cada
  frase do gerador precisa ser aprovada pelo nutricionista dono do app, e as
  frases ficam num catálogo de textos (i18n, BOARD F2), não espalhadas no
  código.
- Risco técnico: o motor de automações não existe ainda. Esta spec e a 08
  **compartilham** o agendador — construir uma vez.
- Fuso horário: `meal_logs.date` é texto e o fuso é do aparelho. O agendador
  precisa de uma definição explícita de fuso por paciente; se não houver,
  assumir America/Sao_Paulo e registrar em `docs/DECISOES.md`.
