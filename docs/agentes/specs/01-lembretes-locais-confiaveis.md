# Spec 01 — Lembretes locais que disparam de verdade

Ideia 8 do backlog · Opportunity score **19** (o maior) · Esforço **M** · Dono: engenheiro-funcional

## Origem
Obrigação do PRD §2.3-5, **ausente do app**: a API já devolve os horários em
`GET /me/reminders`, e não há nenhuma chamada a `expo-notifications` em
`app/` (grep por `Notifications`, `notifica`, `lembrete`: zero resultado no app).
Dietbox e Nutrium têm alerta por refeição e hidratação
([Dietbox](https://apps.apple.com/BR/app/id648610153)); as reclamações
publicadas do Dietbox incluem **notificações que param de chegar** — é por isso
que esta spec trata diagnóstico e reagendamento como parte da função, não como
extra.

## História de usuário
> Como paciente, quero ser lembrado da refeição, da água e da pesagem no
> horário combinado, **e saber que o lembrete está mesmo ligado**, para não
> depender da minha memória nem descobrir semanas depois que nunca chegou nada.

## Hipótese a validar
Acreditamos que **lembretes locais confiáveis com diagnóstico visível** para
**pacientes nos primeiros 14 dias** aumentarão a **proporção de dias com algum
registro**. Saberemos que acertamos quando, entre os 10 primeiros pacientes
reais, **pelo menos 7** tiverem o lembrete ativo no dia 14 (em vez de
desligado) e a taxa de dias com registro na semana 2 for maior que na semana 1.

## Fluxo
1. Primeiro acesso, depois do termo LGPD: uma tela única "Quer ser lembrado?"
   com três chaves — refeições do plano, água, pesagem. Padrão: **refeições
   ligado, água e pesagem desligados.** Botão "Agora não" bem visível.
2. Se o paciente aceita, o app pede a permissão do sistema **só nesse momento**
   (nunca na primeira abertura).
3. O app chama `GET /me/reminders`, recebe os horários e agenda uma notificação
   local por item.
4. **A cada abertura do app** (`_layout.tsx`, no foco), o app cancela tudo e
   reagenda a partir do que a API devolve naquele momento. É o que impede o
   bug do Dietbox.
5. Em "Perfil → Meus lembretes": lista do que está agendado com o horário,
   chave por tipo, **"Testar notificação agora"** e um bloco de diagnóstico.
6. Quando o nutricionista muda o plano, o próximo reagendamento (na abertura)
   já reflete os horários novos.

## Regras
- Texto **nunca** em tom de cobrança. Modelo: "Hora do almoço 🍽" / "Que tal um
  copo d'água?". Proibido: "você não registrou", "você está atrasado", "faltam
  X kcal", contagem regressiva.
- **Nenhum número de kcal, macro ou peso no corpo da notificação**, para
  ninguém — não só para quem tem `show_calories` desligado. Notificação aparece
  na tela de bloqueio, onde outras pessoas veem.
- Horário de lembrete de refeição = `diet_meals.time`. Refeição sem horário não
  gera lembrete.
- O lembrete respeita o `weekday` da refeição (`NULL` = todo dia).
- Lembrete da pesagem: uma vez por semana, no dia que o paciente escolher.
- Desligar tudo é uma ação de um toque e não pergunta "tem certeza?" duas vezes.

## Estados
| Estado | O que a tela mostra |
|---|---|
| Permissão negada pelo sistema | Aviso claro: "O Android/iOS está bloqueando as notificações deste app" + botão que abre as configurações do sistema. **Não insistir mais de uma vez.** |
| Permissão concedida, nada agendado | "Você ainda não tem refeições com horário no seu plano. Fale com sua nutricionista." |
| Sem rede ao abrir o app | Reagenda com o último `GET /me/reminders` guardado em cache (ver spec 02). Mostra "atualizado em <data>". |
| Teste disparado | Notificação em ~5 s + confirmação na tela: "Enviada. Se não aparecer em alguns segundos, o sistema está bloqueando." |
| Economia de bateria agressiva (Android) | Texto explicativo com link para a configuração do fabricante, mostrado só após um teste que falhou. |

## Dados
- Nenhuma tabela nova. `GET /me/reminders` já existe.
- No aparelho (`expo-secure-store` ou AsyncStorage, não o servidor):
  `reminders.enabled.meals|water|weight` (bool), `reminders.weightWeekday` (0–6),
  `reminders.lastScheduledAt`, `reminders.lastPayload` (cache do GET).
- Limpar tudo no logout e na exclusão de conta.

## Analytics
`reminder_permission_requested`, `reminder_permission_result{granted}`,
`reminder_scheduled{kind,count}`, `reminder_rescheduled{trigger:"app_open"|"plan_change"}`,
`reminder_test_fired`, `reminder_toggled{kind,on}`, `reminder_opened{kind}`.
Nenhum evento carrega kcal, peso ou nome de alimento.

## Critérios de aceite (testáveis)
1. Com o plano demo (seed), aceitar lembretes agenda **exatamente uma**
   notificação por refeição com `time` preenchido, no horário correto.
2. Fechar e reabrir o app **não** duplica notificação: a contagem agendada
   continua a mesma.
3. Mudar o horário de uma refeição pelo app do nutricionista e reabrir o app do
   paciente faz a notificação antiga sumir e a nova aparecer.
4. "Testar notificação agora" entrega uma notificação em até 10 s num aparelho
   físico com permissão concedida.
5. Com a permissão negada nas configurações do sistema, a tela mostra o aviso
   de bloqueio e o botão de configurações — e **não** mostra lembretes como se
   estivessem funcionando.
6. Nenhum texto de notificação do app contém dígito seguido de "kcal", "g" de
   macro ou "kg" (teste automatizado sobre o catálogo de textos).
7. Logout apaga todas as notificações agendadas.

## Riscos
- **Expo muda a cada versão**: o PRD §0-2 manda ler a versão de `expo` no
  `package.json` e a doc daquela versão antes de escrever. Vale aqui mais que
  em qualquer outro item.
- Sem conta Expo não há push remoto, mas **local não depende disso** — por isso
  esta spec é local, e o push (ideia 9) fica fora do MVP.
- Risco ético: notificação é o canal mais fácil de virar cobrança. O texto de
  cada lembrete deve ser revisado pelo nutricionista dono do app antes do teste
  fechado.
