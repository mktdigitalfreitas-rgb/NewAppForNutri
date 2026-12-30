# Operação do NutriApp

O que fazer depois que está no ar: como saber se está de pé, o que verificar
quando alguém reclama, e as duas ou três coisas que precisam de um olho de
vez em quando.

> **Para publicar**, veja `PUBLICAR.md`. Este arquivo é sobre o depois.

---

## 1. O instrumento: `GET /health`

É aberto, não pede sessão, e não conta nada de ninguém. Responde as perguntas
que de fato dão errado numa implantação.

    curl -s https://<projeto>.supabase.co/functions/v1/nutriapp/api/health | jq

Uma resposta sã:

```json
{ "ok": true,
  "env": "production",
  "database": "ok",
  "esquema": { "exigida": 13, "aplicada": 13, "faltando": [], "adiante": [] },
  "esquemaAvisos": [],
  "problemas": [],
  "aiEnabled": true,
  "photos": "supabase",
  "corsOrigens": 1,
  "corsAvisos": [] }
```

### Os estados de `database`, e o que fazer com cada um

| `database` | `ok` | O que significa | O que fazer |
|---|---|---|---|
| `ok` | `true` | O banco responde e serve este código. | Nada. |
| `esquema-desatualizado` | `false` | O banco está **atrás**: faltam migrações. As telas que dependem delas falham. | `esquema.faltando` diz quais. Aplique e registre — veja `PUBLICAR.md`, "As migrações NÃO sobem junto". |
| `esquema-a-frente` | `true` | O banco registra migrações que este código não conhece. Alguém **voltou o código atrás** sem voltar o banco. | As telas funcionam (as migrações daqui só acrescentam). Confira se a reversão foi de propósito antes de procurar defeito em outro lugar. |
| `erro` | `false` | O banco não respondeu. | Leia `problemas[0]`. |

### `problemas`: o que deu errado, e sem contar demais

Lista vazia é o normal. Quando há algo, cada entrada traz `onde` (`banco` ou
`esquema`), `classe`, `codigo` (SQLSTATE, `ECONNREFUSED`…) e `resumo` — a
mensagem do erro com máquina, endereço de rede, usuário, caminho de arquivo e
valor de linha trocados por `[…]`, porque este endereço é público.

> **Isto nasceu de um defeito do próprio instrumento.** Em 30/12/2026 o
> `/health` respondeu `{"ok":false,"database":"erro","esquema":null}` durante
> horas com o banco perfeitamente são, atendendo login e `/patients` ao lado,
> e **jogou fora o motivo**: ele só ia para `app.log`, que naquele runtime não
> chega ao painel. Foram vinte minutos de caça por uma informação que o
> diagnóstico tinha na mão. Hoje o motivo sai no corpo e também por
> `console.error`. Se um dia `problemas` vier vazio com `database: "erro"`,
> isso é um defeito **deste** arquivo de código, não do banco.

---

## 2. Monitor de disponibilidade (recomendado, grátis)

Aponte um monitor gratuito — [UptimeRobot](https://uptimerobot.com),
[cron-job.org](https://cron-job.org), [Better Stack](https://betterstack.com)
— para `GET …/api/health`, **de hora em hora**.

Ele faz três coisas ao mesmo tempo:

1. **Avisa quando a API cai**, por e-mail, sem ninguém precisar olhar.
2. **Serve de batimento para a manutenção** (seção 3): qualquer requisição
   serve, e uma por hora é exatamente o intervalo do expurgo.
3. **Mantém uma instância morna**, o que tira a partida a frio (~1 s) da
   frente do primeiro paciente do dia.

Configuração mínima: intervalo 60 min, método GET, alerta quando a resposta
não for 200. Se o seu monitor sabe ler JSON, alerte também quando
`ok` for `false` — é o caso do esquema desatualizado, que devolve 200 com o
corpo dizendo que está ruim (de propósito: um monitor que só olha o código
HTTP não deve achar que a API caiu).

**Não** aponte o monitor para rotas com sessão. O `/health` existe para isso.

---

## 3. A manutenção periódica

O expurgo das remoções vencidas (72 h, LGPD art. 18) e a fila de fotos a
apagar rodam **sozinhos**, pegando carona numa requisição qualquer, no
máximo uma vez por hora. Não há cron para configurar.

**A requisição que dispara a manutenção não espera por ela.** Isso é
deliberado e foi um conserto: enquanto ela era esperada, um `GET /health`
chegou a levar **6 s** porque calhou de ser o primeiro depois da hora, com a
fila de fotos cheia. Hoje o trabalho sai solto e o estado mora no banco; se o
processo for congelado no meio — é serverless, acontece —, a tomada do
serviço expira em 15 min e a próxima requisição recomeça de onde deu.

Para conferir:

```sql
select * from maintenance_jobs;        -- última corrida, e last_error
select count(*) from photo_deletions;  -- fotos esperando o armazenamento
```

- `finished_at` com mais de algumas horas: a API não está recebendo
  requisição nenhuma. É o caso do **consultório parado**, e é exatamente o
  que o monitor da seção 2 resolve.
- `last_error` preenchido: leia; a corrida seguinte tenta de novo.
- `photo_deletions` crescendo: o armazenamento está recusando. O normal é 0.

As variáveis que mudam os tempos (`MANUTENCAO_INTERVALO_MINUTOS`,
`MANUTENCAO_EXPIRACAO_MINUTOS`, `MANUTENCAO_MAX_FOTOS`,
`MANUTENCAO_AUTOMATICA`) estão em `api/.env.example`.

---

## 4. Quando alguém reclama

| Sintoma | Primeiro lugar para olhar |
|---|---|
| "O app não entra" / tudo dá erro | `/health`. `database` diferente de `ok` explica quase sempre. |
| "A tela do diário está vazia" / erro genérico só em algumas telas | `database: "esquema-desatualizado"`: falta migração. |
| O painel no navegador não fala com a API, sem erro visível | `corsAvisos` e `corsOrigens` no `/health`. Origem fora da lista = navegador barra em silêncio. |
| A foto não carrega | `photos` no `/health` (`supabase` em produção; `disco` significa configuração faltando). |
| "Analisei a foto e não veio nada" | `aiEnabled: false` = chave da IA ausente. |
| A primeira tela do dia demora ~1 s | Partida a frio. É o esperado; o monitor da seção 2 reduz. |
| Resposta 429 | Teto de requisições por minuto. `RATE_LIMIT_MAX` no painel. |

### Ler o log da função

No painel do Supabase: **Edge Functions → nutriapp → Logs**.

Uma coisa a saber antes de perder tempo: **o log do Fastify (`app.log`) não
aparece ali.** O que aparece é `console.log`/`console.error`. Por isso as
mensagens que importam para operação — a partida a frio, os problemas do
`/health`, o esquema na subida — são escritas pelos dois caminhos.

Linhas que valem reconhecer:

- `partida a frio total=… runtime+npm=… config+codigo=… importar=… buildApp=… ready+banco=…`
  — uma instância nova subiu. `ready+banco` é o tempo da primeira conexão com
  o Postgres; dezenas de milissegundos é o normal.
- `[health] o banco não respondeu no /health` — com o motivo logo depois.
- `[esquema] O banco está atrás do código: …`
- `a API não subiu` — variável de ambiente faltando, ou `app_config`
  incompleto. A API devolve 500 para tudo neste estado.

---

## 5. Rotina sugerida

**Toda vez que publicar:** abra o `/health` e confira `ok`, `esquema.aplicada`
e `problemas`. Leva dez segundos e é a única conferência que pega o erro mais
caro (banco atrás do código).

**Uma vez por mês:** olhe `maintenance_jobs` e `photo_deletions`; confira se o
monitor disparou algum alerta que ninguém viu.

**Quando reverter uma versão:** confira `database`. `esquema-a-frente` é o
estado esperado depois de voltar atrás, e é informação, não alarme.
