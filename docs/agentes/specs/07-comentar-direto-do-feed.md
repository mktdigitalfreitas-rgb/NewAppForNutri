# Spec 07 — Comentar e reagir direto do feed, em um toque

Ideia 19 do backlog · Opportunity score **10** · Esforço **P** · Dono: engenheiro-funcional

## Origem
O PRD §2.2.0 exige, no feed do nutricionista, "ação rápida de **comentar com
texto ou emoji** direto do feed". **Inventário honesto**: a API já faz tudo —
`POST /me/meals/:id/comments` e `POST /patients/:id/...` aceitam `emoji`
(`api/src/routes/me.ts:394`, `api/src/routes/patients.ts:457`),
`meal_comments` tem coluna `emoji`, e a tela `app/app/paciente/[id]/diario.tsx`
**já tem os botões de emoji**. O que falta é só o feed:
`app/app/(nutricionista)/feed.tsx` (108 linhas) apenas **marca** "sem
comentário" e não oferece nenhuma ação. Ou seja, o profissional precisa sair do
feed, entrar no paciente e achar a refeição para dar um emoji.
Referência: Practice Better diz que o profissional "pode postar comentários ou
usar emojis nas entradas" para manter o cliente engajado
([Practice Better](https://practicebetter.io/food-mood-journal/)); Healthie
notifica a cada entrada e o profissional comenta nela
([Healthie](https://www.gethealthie.com/blog/photo-food-journal-for-dietitians)).

## História de usuário
> Como nutricionista, quero reagir a uma refeição sem sair do feed, para
> conseguir dar retorno a todos os pacientes do dia em poucos minutos em vez de
> abrir ficha por ficha.

## Hipótese a validar
Acreditamos que **a reação em um toque dentro do feed** para o **nutricionista
com mais de 10 pacientes** aumentará a proporção de registros que recebem
retorno em 24 h — que é a métrica de resultado do lado profissional. Saberemos
que acertamos quando essa proporção passar de menos de 1/3 para **mais da
metade** no primeiro mês, e quando o tempo médio entre o registro e o primeiro
retorno cair.

## Fluxo
1. No feed, cada item de refeição ganha uma linha de ação: 4 emojis de
   acolhimento + um botão "Escrever".
2. Um toque num emoji envia o comentário e o item passa a mostrar o emoji
   enviado, na hora (otimista).
3. "Escrever" abre um campo embutido no próprio item, com as **respostas
   rápidas** já existentes (`GET /quick-replies`) acima do teclado e a dica de
   UX que o PRD pede: "comece pelo que o paciente fez bem".
4. Enviado, o item sai da marcação "sem comentário".
5. O paciente vê o comentário no diário, como já acontece hoje.

## Regras
- Os emojis são de **acolhimento e reconhecimento**, escolhidos pelo
  nutricionista dono do app. Nenhum de julgamento ou punição
  (sem 👎, sem 😬, sem ❌). O conjunto fica num único arquivo, para ele trocar.
- Um toque = um comentário. Tocar de novo no mesmo emoji **remove** o
  comentário (desfazer), em até 5 minutos.
- O feed não muda de ordem nem "pula" quando um item recebe comentário.
- A dica "comece pelo que o paciente fez bem" aparece no campo de texto,
  como placeholder, nunca como alerta bloqueante.
- A marcação "sem comentário" é informação para o profissional e **não** é
  visível para o paciente em lugar nenhum.
- Autorização: continua valendo a checagem de que o paciente é do
  nutricionista logado (`guards.ts`) — nenhuma rota nova sem ela.

## Estados
| Estado | O que a tela mostra |
|---|---|
| Feed vazio | "Nada novo hoje. Seus pacientes aparecem aqui assim que registrarem." |
| Enviando | O emoji já aparece; um ponto discreto indica a sincronização |
| Falha de envio | O emoji volta ao estado anterior + "Não enviou. Tentar de novo." |
| Item já comentado | Mostra o que foi enviado; a linha de ação continua disponível |
| Sem respostas rápidas cadastradas | O campo de texto aparece sem a faixa de sugestões |

## Dados
- **Nenhuma mudança de banco e nenhuma rota nova.** `meal_comments` e as rotas
  já aceitam `emoji`.
- `GET /feed` precisa passar a devolver, por item, o id da refeição e se já há
  comentário — verificar se já devolve; se não, acrescentar ao presenter.

## Analytics
`feed_reaction_sent{emoji}`, `feed_reaction_undone`,
`feed_comment_sent{usedQuickReply:boolean, length}`,
`feed_item_opened_full`, `time_to_first_response_hours{bucket}`.
Nada que identifique o paciente além do id interno.

## Critérios de aceite (testáveis)
1. No feed com o seed carregado, tocar um emoji cria um registro em
   `meal_comments` com `author_role = 'nutritionist'` e `emoji` preenchido.
2. O item deixa de ser marcado como "sem comentário" sem recarregar a tela.
3. Tocar o mesmo emoji de novo, dentro de 5 min, apaga o comentário.
4. O paciente, ao abrir o diário, vê o emoji enviado.
5. Um nutricionista **não** consegue comentar refeição de paciente de outro
   nutricionista (teste de autorização cruzada, como manda o PRD §8).
6. A lista de emojis vem de um único arquivo de configuração e não contém
   nenhum emoji de negação ou julgamento.
7. O campo de texto mostra a dica "comece pelo que o paciente fez bem".

## Riscos
- Baixo: é a menor mudança do pacote, sem migração e sem rota nova.
- Risco de produto: reagir virar o **substituto** do comentário de verdade. Por
  isso o resumo semanal da carteira (spec 08) mostra quem **só** recebeu emoji
  há várias semanas.
