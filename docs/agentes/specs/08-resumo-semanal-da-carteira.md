# Spec 08 — Resumo semanal da carteira para o nutricionista

Ideia 2 do backlog · Opportunity score **15** · Esforço **M** · Dono: engenheiro-funcional

## Origem
A jornada do profissional (seção 4.2 do backlog) mostra o laço que trava tudo:
*o nutricionista não tem motivo para abrir o app → ninguém comenta a refeição →
o paciente se sente esquecido no dia 5 → para de registrar → o nutricionista
tem ainda menos motivo para abrir.* Healthie e Practice Better quebram esse
laço notificando **cada** entrada
([Healthie](https://www.gethealthie.com/blog/photo-food-journal-for-dietitians)) —
o que, com 30 pacientes, vira ruído. O Whoop resolve com o **resumo de
segunda-feira** e o mensal, que chega a mostrar "o efeito isolado de um
comportamento"
([MPA](https://www.whoop.com/thelocker/monthly-performance-assessment)).
Para nós, o resumo é melhor que a notificação por entrada.
Compartilha o agendador com a spec 06: **construir o motor uma vez**.

## História de usuário
> Como nutricionista, quero abrir o app na segunda de manhã e ver, numa tela,
> quem precisa de mim esta semana e por quê, para não varrer paciente por
> paciente nem descobrir tarde demais que alguém sumiu.

## Hipótese a validar
Acreditamos que **um resumo semanal da carteira com ordem de atenção** para **o
nutricionista** aumentará a proporção de registros respondidos em 24 h.
Saberemos que acertamos quando ele abrir o resumo em **3 de 4 segundas** do
primeiro mês e quando o número de pacientes que passam uma semana inteira sem
nenhum retorno cair para **zero**.

## Fluxo
1. Segunda-feira de manhã, o agendador monta o resumo da carteira da semana
   anterior e cria uma notificação interna (e push, quando a conta Expo
   existir — BOARD §2).
2. O resumo abre numa tela com três blocos, nesta ordem:
   1. **Precisam de atenção** — lista ordenada, com o **motivo** em uma linha
      ("4 dias sem registro", "nenhum retorno seu há 9 dias", "aderência caiu
      de Cumpriu para Com dificuldade").
   2. **Indo bem** — nomes, sem detalhe, para ele poder mandar um reconhecimento.
   3. **Números da semana** — pacientes ativos, registros recebidos, retornos
      dados, análises de foto usadas.
3. Cada nome leva direto à ficha do paciente; cada item de "precisam de
   atenção" tem a ação mais provável ao lado (abrir conversa, abrir diário).
4. O resumo fica guardado: ele consegue abrir o de semanas anteriores.

## Regras
- **Ordem de atenção, não ranking de pacientes.** A lista ordena por urgência
  de cuidado e nunca por "desempenho". Não existe pontuação por paciente, nem
  nota, nem posição. Nenhum paciente vê esta tela.
- Todo item de "precisam de atenção" traz **motivo** e **ação**, nunca só o
  nome. É a diferença entre dado e próxima ação (ideia 6 do backlog).
- Inclui um motivo que olha para o próprio profissional: **"você ainda não
  respondeu este paciente esta semana"**, e um que detecta o risco da spec 07:
  **"só recebeu emoji nas últimas 3 semanas"**.
- O resumo vê **todos** os números do paciente, inclusive de quem tem
  `show_calories` desligado — a chave é sobre o que **o paciente** vê, não
  sobre o que o profissional vê (PRD §2.2.3).
- Sem carteira (nenhum paciente): não manda resumo.
- Um resumo por semana; reprocessar não duplica.

## Estados
| Estado | O que a tela mostra |
|---|---|
| Carteira nova, sem histórico | Só o bloco de números, com "primeira semana" |
| Ninguém precisando de atenção | "Todos com registro e retorno nesta semana." Sem inventar problema |
| Todos precisando | Lista completa, sem tom alarmista e sem vermelho em tudo |
| Falha ao gerar | Log no servidor; nada quebrado na tela; tenta na próxima janela |

## Dados
- Tabela nova `nutritionist_weekly_digests (id, nutritionist_id, week_start, payload_json, created_at)`,
  `UNIQUE (nutritionist_id, week_start)`.
- Reusa o agendador da spec 06 e o cálculo de aderência de
  `api/src/data/adherence.ts`.
- Precisa de um dado que hoje não é consultado direto: **último retorno do
  profissional por paciente** — derivável de `messages` (`sender_role =
  'nutritionist'`) e `meal_comments` (`author_role = 'nutritionist'`).

## Analytics
`digest_generated{patientsCount, needsAttentionCount}`,
`digest_opened{hoursAfterDelivery}`, `digest_item_tapped{reason}`,
`digest_zero_response_patients{count}`.

## Critérios de aceite (testáveis)
1. Com o seed (3 pacientes, um deles "sumido"), o resumo lista o sumido em
   "precisam de atenção" com o motivo "sem registro há N dias".
2. Rodar o agendador duas vezes na mesma semana não cria dois resumos.
3. Um paciente que registrou e **não** recebeu nenhum comentário nem mensagem
   na semana aparece com o motivo de ausência de retorno do profissional.
4. O resumo de um nutricionista **nunca** contém paciente de outro
   (teste de autorização cruzada).
5. A tela não contém nenhum elemento de ranking: sem posição, sem pontuação,
   sem "melhor" e "pior" paciente (revisão de texto + teste sobre o catálogo).
6. Nenhum endpoint de paciente expõe este resumo.
7. Resumos anteriores continuam abríveis depois de 4 semanas.

## Riscos
- **Risco ético principal**: uma lista ordenada de pacientes é um ranking a um
  passo de distância. A ordenação é por *urgência de cuidado* e a interface
  precisa deixar isso explícito no próprio cabeçalho ("quem precisa de você
  esta semana"), não "top pacientes".
- Risco de produto: o resumo virar o único contato e o app **substituir** a
  relação em vez de sustentá-la (teste de sustentabilidade da seção 8 do
  backlog). Por isso o bloco "indo bem" existe: para gerar contato positivo,
  não só gestão de problema.
- Depende do motor de automações (BOARD F4), que ainda não existe.
