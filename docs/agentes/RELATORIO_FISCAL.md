# Relatório do Fiscal de Qualidade

Histórico por rodada, a mais nova no topo. Nada aqui é relatório de agente
copiado: cada linha tem o comando que eu rodei e a saída que eu vi.

---

# PORTÃO 1 — Rodada 1 (28/12/2026)

## Veredito: **APROVADA COM RESSALVAS**

Nenhuma das afirmações dos quatro agentes se mostrou falsa. Verifiquei as 13
que dava para verificar aqui; 12 conferem ao pé da letra, 1 confere mas com
uma leitura que muda o significado (o bundle do designer). `npm run check`
está verde. As ressalvas abaixo são **cobradas na Rodada 2** e a primeira
delas é bloqueante para qualquer paciente real entrar no ar.

Por que não APROVADA limpa: há duas falhas de autorização abertas que eu
reproduzi com `curl`, o design system inteiro é inalcançável por qualquer
rota do app, e o i18n cobre 6 de 31 telas.

Por que não REPROVADA: nenhum item [M] **atribuído a esta rodada** está ❌.
A galeria `/dev/gallery` (F6) não está em T1.2; é dívida herdada, não falha
de entrega. E os dois achados ALTA, na minha leitura, são MÉDIA (ver §5).

---

## 1. Comandos que eu rodei, e a saída real

### 1.1 `npm run check` (raiz)

```
  ok   api:testes         9s
  ok   api:tipos          1s
  ok   api:build          1s
  ok   api:semente        2s
  ok   app:tipos          2s
  ok   app:lint           2s
 aviso  app:expo-doctor    3s
  ok   api:auditoria      0s
 aviso  app:auditoria      1s
VERDE (com 2 aviso(s))
```

- `app:expo-doctor`: 18/20. As 2 que falham precisam de `exp.host` e
  `api.expo.dev`, que o proxy desta sessão recusa (HTTP 403). **Não
  verificado**, não "ok".
- `app:auditoria`: 5 vulnerabilidades (1 baixa, 2 moderadas, **2 altas**).
  `domutils` (6 avisos, via `react-native-svg`) só sai com
  `npm audit fix --force`, que instala `react-native-svg@10.0.0` — mudança
  quebrada. `node-forge` sai com `npm audit fix` simples. **Não corrigido e
  não escalonado por ninguém na Rodada 1.** Ver ressalva R5.

### 1.2 Testes da API

```
$ cd api && npx vitest run
 Test Files  10 passed (10)
      Tests  237 passed | 7 expected fail (244)
```

Por arquivo de segurança (rodei um a um):

```
test/security/fotos.test.ts              6 passed |  5 expected fail  (11)
test/security/limites.test.ts            6 passed                     (6)
test/security/matriz-autorizacao.test.ts 99 passed                    (99)
test/security/sessao.test.ts             9 passed |  2 expected fail  (11)
                                                            total = 127
```

### 1.3 API no ar + `curl` nos fluxos principais

Subi `npx tsx src/server.ts` em `:3999` (disco para fotos, IA simulada) e
rodei `npm run seed` antes.

```
GET  /health                      200  {"ok":true,"database":"ok","aiEnabled":false,"photos":"disco"}
POST /auth/login  (×3 papéis)     token emitido para nutricionista e 2 pacientes
GET  /patients    (nutricionista) 3 pacientes, weekState = no_data | missed | missed
GET  /patients/1  (paciente B)    403  ← isolamento entre papéis, correto
GET  /patients/1/adherence        200  janela de 30 dias, 4 estados por dia, rate 75
GET  /feed                        200  refeições com patientName e photoFile
GET  /invite-code                 200  {"code":"GRHEZ2","pin":"8349"}
GET  /me/reminders                200  4 horários de refeição
GET  /patients/1/report           200  (JSON, não PDF — ver PRD §8 item 9)
GET  /foods?q=arroz               200  {"total":73,"source":"TACO"}   ← F11 em aberto
```

Interruptor por paciente, que é decisão obrigatória 2 do PRD:

```
PATCH /patients/1/settings {"showCalories":false}   200
GET   /me/today  (paciente)   → "kcal" aparece 0 vez no JSON inteiro
GET   /me/diary  (paciente)   → refeições sem kcal e sem macros
```

**Confere.** A API não manda o número quando o interruptor está desligado —
não é a tela que esconde. É a implementação certa.

### 1.4 Semente

```
$ cd api && npm run seed
Criando pacientes de demonstração: Mariana / Rafael / Beatriz
Código do Profissional: GRHEZ2   PIN: 8349
```

### 1.5 Bundle do app

```
$ cd app && npx expo export --platform web
Exported: dist   (sem erro de bundle)
```

`--platform android` **não verificado**: exige os artefatos nativos do EAS,
que dependem de conta Expo (bloqueio do dono do projeto).

---

## 2. Afirmação por afirmação: o que confere e o que não

| # | quem | afirmou | meu veredito |
|---|---|---|---|
| 1 | funcional | 3 testes corrigidos na causa, `diasAtras(n)` em `test/apoio.ts` | **Confere.** `apoio.ts:53` define `diasAtras`, `hojeISO`, `ontemISO`. `chaves.test.ts`, `fluxo.test.ts`, `autorizacao.test.ts`, `alimentos.test.ts`: **zero** data literal `2026-`. |
| 1b | funcional | (implícito) a suíte não expira mais | **Confere, e eu conferi o resto.** Sobram 17 datas literais em `aderencia.test.ts`. **Não são bomba-relógio**: `diaDe()` chama `adherenceForRange(db, id, date, date, ...)` com intervalo explícito, não com janela a partir de hoje. Foi exatamente a janela `days:14` que quebrou os outros três. O recorte do funcional está certo. |
| 2 | funcional | i18n com chave verificada em compilação, 6 de 31 telas | **Confere.** `app/src/i18n/index.ts` (100 linhas) + `pt-BR.ts` (144). 6 telas importam `@/i18n`: as 4 de entrada e as 2 iniciais. 25 telas seguem com texto fixo. |
| 3 | funcional | `npm run check` ganhou `api:build` e `api:semente` | **Confere.** Os dois aparecem no quadro e passam. |
| 4 | funcional | CI em `.github/workflows/check.yml` | **Confere e é bem feito.** Roda o mesmo `npm run check` da raiz, sem duplicar a lista de comandos, e **sem exigir segredo** (PGlite embutido). **Não verificado:** nunca executou — não há acesso de escrita ao GitHub. |
| 5 | funcional | `.env.example` completo nos dois lados | **Confere.** `api/.env.example` (3000 B) e `app/.env.example` (785 B), ambos novos em `bb6d2c2`. |
| 6 | designer | 15 componentes em `app/src/ui/` | **Confere no número.** 15 `.tsx`/`.ts` além do `index.ts`. |
| 7 | designer | as 31 telas NÃO foram tocadas | **Confere.** `git show --stat 11d082d` não lista um único arquivo de `app/app/**`. |
| 8 | designer | contraste auditado antes de fechar a paleta; `textoApagado` em 4.99:1 | **Confere, com precisão.** Minha conta independente: `#64736B` sobre `#FFFFFF` = **4.99:1**. Sobre o fundo `#F4F7F5` = 4.63:1. Os dois passam no AA. |
| 9 | designer | +6,6 kB gz, medido por dois exports | **Confere o número, mas leia o rodapé.** `DESIGN.md:801` diz, por escrito, que a medição usou **um import temporário, removido em seguida**. No bundle que existe hoje nenhum arquivo importa `@/ui` — `grep -rn "@/ui" app/app/` não devolve nada. O custo real do design system no app publicado é **0 kB, porque ele não entra**. O designer foi honesto; a consequência é que os 15 componentes são **código morto até a galeria existir**. |
| 10 | designer | fps NÃO medido, e ele diz isso | **Confere, e é o ponto alto da rodada.** `DESIGN.md:798`: "Os números de fps ainda não existem... escrever 60 fps sem ter medido seria inventar." É o comportamento que eu exijo e quase nunca vejo. |
| 11 | guardião | 127 testes novos em `api/test/security/` | **Confere exatamente.** 11+6+99+11 = 127 (§1.2). |
| 12 | guardião | corrigiu sozinho a falha ALTA do limite de taxa em `api/src/app.ts` | **Confere, e a disciplina também.** O diff em `app.ts` é **1 linha + 1 import**; a lógica mora em `api/src/security/limites.ts`, área dele. A chave por usuário agora exige `jwt.verify`; token inventado cai no balde de IP. 6 testes provam. |
| 13 | guardião | 7 `it.fails` que são prova executável de bug aberto | **Confere.** 5 em `fotos.test.ts`, 2 em `sessao.test.ts`. Nenhum `.skip`, nenhum `.todo`, nenhum `xit` em toda a suíte. |
| 14 | guardião | varredura de segredos sem nada a rotacionar | **Confere pelo que consigo ver.** Minha varredura (`sk-ant-`, `eyJhbGciOi`, `service_role`, senha literal) só acha `api/src/config.ts:118,192,194`, que são **leituras de `env`**, não valores. |
| 15 | pesquisador | 42 ideias pontuadas e 10 specs | **Confere.** A tabela vai de 1 a 42 com esforço/risco/score e uma coluna "já existe?" honesta (muitos "Não" sobre o próprio produto). `docs/agentes/specs/` tem 10 arquivos, 01 a 10. |
| 16 | pesquisador | vários itens "não verificado — host bloqueado" | **Confere.** 4 ocorrências de "não verificado" no backlog, e ele marca "não confirmado" nas alegações sobre o Monju em vez de afirmar. |

### 2.1 Um achado que não era de ninguém: o arquivo apagado

`git show 11d082d` apaga `api/test/security/_rotas.test.ts` (6 linhas). Fui
ver se era teste desligado para a suíte passar. **Não é.** Era um rascunho de
depuração (`it('imprime', () => console.log(printRoutes()))`) com um import
de caminho absoluto `/home/user/api/test/apoio.js`. Apagar foi correto —
aliás, ele nunca deveria ter sido commitado.

---

## 3. A divergência do contraste: quem está certo

Nenhum dos dois cálculos da `#8A9890` importa, porque a pergunta estava errada.

```
#8A9890 sobre #FFFFFF  → 3.01:1   (a conta do orquestrador; a minha bate)
#8A9890 sobre #0C1210  → 6.29:1   ← o par que existe de verdade
#8A9890 sobre #151B18  → 5.80:1   ← idem, sobre cartão
```

`#8A9890` é o `textoApagado` do **modo escuro** (`DESIGN.md`, bloco
`colors.escuro`). Ele nunca encosta em branco. Sobre o fundo escuro dá
**6.29:1**, folgado no AA. O token do modo claro é `#64736B`, e é esse que o
designer corrigiu: **4.99:1**, exatamente o que ele disse.

**O designer está certo.** O 3,01 e o 2,92 são o mesmo erro de método — medir
um token de tema escuro contra fundo claro. Confirmei a paleta inteira, os
dois temas: 12 pares conferidos, **nenhum reprova** (o menor é 4.63:1).

---

## 4. Critérios de aceite do PRD §8, um a um

Legenda: ✅ verificado por mim · 🟡 parcial · ❌ não feito · ⚪ não verificável
aqui · ⏭ fora desta rodada (está no roteiro de rodada futura, não é falha)

| # | critério | estado | como eu sei |
|---|---|---|---|
| 1 | API: `npm test` e `npm run typecheck` passam; cobrem autorização cruzada, fluxo e erros da IA | ✅ | 244 testes / 0 falha; 99 só de matriz de autorização; `tsc --noEmit` limpo |
| 2 | App: `tsc --noEmit` e lint sem erro; abre no Expo sem crash | 🟡 | tsc e eslint limpos ✅; `expo export --platform web` sem erro ✅; **abrir no Expo em aparelho: ⚪** |
| 3 | Nutricionista demo vê 3 pacientes com alertas coerentes; detalhe com 30 dias | 🟡 | API ✅ (3 pacientes, `weekState` coerente, aderência de 30 dias). Gráficos na tela: ⚪ |
| 4 | Paciente: foto → análise → editar gramas → salvar → "Hoje" atualiza | 🟡 | `POST /me/analyze-photo` 200 com itens e perguntas ✅; `POST /me/meals/from-analysis` existe ✅. Câmera e tela: ⚪ |
| 5 | Sem `ANTHROPIC_API_KEY` roda simulado e o app avisa; com chave, real | 🟡 | `"simulated":true` na resposta ✅. **Com chave: ⚪** — bloqueio do dono do projeto |
| 6 | Nutri edita dieta/rotina, paciente vê; lembretes reagendados | 🟡 | `PUT /patients/:id/plan` e `/routine` ✅. **Reagendar lembrete: ❌** — não há lembrete local no app (spec 01 existe justamente porque falta) |
| 7 | Paciente A nunca acessa B; nutri X nunca acessa pacientes de Y | **🟡, com furo** | 99 testes de matriz passam e `GET /patients/1` como paciente B dá 403 ✅. **MAS**: eu baixei e reanalisei a foto da paciente A com o token do paciente B, HTTP 200, por `curl`. Ver §5 |
| 8 | Termo LGPD, troca de senha provisória, exclusão de conta | 🟡 | `POST /auth/consent`, `/auth/change-password`, `DELETE /auth/me` existem e têm teste. Minha chamada crua ao `DELETE` deu 400 (não investiguei o contrato do corpo) — **não verificado de ponta a ponta por mim** |
| 9 | Duas etapas com base TACO por item, fallback, perguntas rápidas, `npm run eval` | **🟡/❌** | duas etapas e perguntas ✅. **TACO tem 73 alimentos** (F11 aberto). **`npm run eval` não existe** em `api/package.json` — é ❌ liso |
| 10 | Interruptores por paciente: sem "mostrar calorias", nenhum número em tela nenhuma | ✅ **na API** | `showCalories:false` → zero ocorrência de `kcal` em `/me/today` e `/me/diary`. **Tela a tela e notificação: ⚪** (o pesquisador marca o mesmo como "falta auditar tela a tela", ideia 20) |
| 11 | Aderência em 4 estados na lista e no calendário; "Fiz ✓" sem foto | ✅/🟡 | `/patients/:id/adherence` devolve `full|partial|missed|no_data` por dia ✅. `POST /me/meal-check` existe e tem teste; minha chamada crua deu 400 por contrato — **verificado por teste, não por mim** |
| 12 | Feed mostra refeições/pesos/mensagens e permite comentar com texto ou emoji | **🟡** | `GET /feed` ✅ e a API aceita emoji nos dois sentidos ✅. **A tela do feed não tem ação de comentar** — `(nutricionista)/feed.tsx`, 108 linhas, só marca "sem comentário". Achado do próprio pesquisador (ideia 19), que eu confirmei lendo o arquivo |
| 13 | Confiabilidade: plano offline, data de hoje no fuso, "Testar notificação agora", reagendar ao abrir | **❌** | Plano offline e notificações locais **não existem no app**. São as specs 01 e 02, as duas primeiras do MVP da Rodada 2. ⏭ para a Rodada 2, mas hoje é ❌ |
| 14 | Todos os [M] antes de qualquer [S]; README lista o que ficou de fora | 🟡 | Há [M] abertos (F3, F4, F6, F11, F13, F14) e [S] já no ar (Código do Profissional). Fora de ordem, mas a inversão é herdada, não desta rodada |
| 15 | README permite rodar do zero numa máquina nova | ⚪ | Não testei numa máquina limpa. Único jeito honesto de verificar |

**Fora desta rodada (⏭), sem cobrança agora:** F3 push, F4 automações,
F15 PDF agendado, F16 assistente de IA — Rodadas 3 e 4 pelo BOARD §3.

---

## 5. O ponto que me foi pedido: A2 e B2 são ALTA?

### O que eu reproduzi, sem usar os testes do guardião

Dois pacientes do `seed`, Mariana (A) e Rafael (B), e `curl`:

```
Mariana:  POST /me/analyze-photo  → photoFile = 28e0be7b-a98c-....png
Rafael:   GET  /photos/28e0be7b-...png            → http=200  bytes=69   ← leu
Rafael:   POST /me/analyze-photo {"photoFile":…}  → http=200             ← reanalisou
```

**A falha de lógica é real e eu a vi acontecer.** Em `photos.ts:21-31`, se o
arquivo ainda não tem linha em `meal_logs`, a rota entrega a foto a
**qualquer** usuário de papel `patient`. Em `me.ts:461`, `readPhotoAsBase64`
lê o arquivo que o cliente nomeou **sem conferir de quem ele é**.

### Mas a gravidade ALTA não se sustenta. É MÉDIA.

Concordo com o orquestrador, e explico por quê sem suavizar o defeito:

1. **A pré-condição é um segredo de 122 bits.** `lib/photos.ts` gera o nome
   com `randomUUID()` e o comentário diz, corretamente, "o nome é sempre
   gerado por nós, nunca o que o cliente mandou". Não há enumeração: o
   `SELECT` é por igualdade exata, não há listagem, não há nome sequencial.
2. **Eu procurei o vazamento do nome e não achei.** `photoFile` sai em
   `presenters.ts:171` (diário do dono), em `data/feed.ts:43` (feed, só
   nutricionista) e na resposta da própria análise (só quem enviou). Nenhuma
   rota entrega a um paciente o `photoFile` de outro. Sem isso, o ataque
   exige adivinhar 2^122.
3. **A produção tem 1 usuário e 0 pacientes.** Impacto real hoje: zero.

Em linguagem de CVSS: confidencialidade alta, **complexidade de ataque
alta** (depende de obter um valor não adivinhável por um canal fora da
aplicação). Isso cai em MÉDIA, não em ALTA.

### Onde o guardião está certo, e isso importa mais do que o rótulo

O argumento dele — `SEGURANCA.md:327`, "UUID não é controle de acesso" — é
**correto como princípio** e eu não quero que o rebaixamento o enterre. O
nome do arquivo escapa por caminhos que a aplicação não controla: log de
proxy, captura de tela, ticket de suporte, backup, link colado numa conversa.
No dia em que **um** desses acontecer, não existe nenhuma segunda camada: a
checagem de dono simplesmente não está escrita. E escrevê-la é uma linha.

**Conclusão: rebaixo A2 e B2 de ALTA para MÉDIA, e mantenho os dois como
correção obrigatória da Rodada 2, antes do primeiro paciente real.** O
rebaixamento é de urgência, não de obrigação. Reclassificar para MÉDIA e
depois nunca corrigir seria pior do que o rótulo inflado.

### Um pedaço de B2 que o guardião descreveu de menos

Duas coisas que achei rodando e que não estão no `SEGURANCA.md` com esta
precisão:

**(a) `photoFile` aceita texto que não é nome de arquivo, e esse texto chega
à tela do profissional.**

```
POST /me/meals {"photoFile":"../../etc/passwd"}   → http=201 (gravado)
GET  /feed  (nutricionista)  → "photoFile":"../../etc/passwd"
```

Não há travessia de caminho — `isValidPhotoName` barra na hora de servir. Mas
texto arbitrário do paciente atravessa o banco e sai no feed do nutricionista,
de onde o app monta `GET /photos/<valor>`. É um `z.string().max(80)` onde
devia estar o mesmo regex que já existe duas funções adiante.

**(b) A troca de dono é não determinística, não "quem chega primeiro".**
`photos.ts:21` é `SELECT ... WHERE photo_file = @file **LIMIT 1**`, sem
`ORDER BY`. Na minha execução, Mariana registrou primeiro e **Rafael tomou
404** ao tentar reler a foto que ele mesmo havia reivindicado. O resultado
depende da linha que o banco devolver. O guardião descreve como
"quem reivindica vira dono"; o correto é "**qualquer um dos dois** pode virar
dono, e ninguém sabe qual". O `UNIQUE` em `meal_logs.photo_file` que ele pede
continua sendo a correção certa.

### Os outros achados que eu confirmei com `curl`

```
POST /auth/register {"password":"123456"}        → http=201   ← B1 confere
```

---

## 6. Problemas em aberto, com dono e prioridade

| # | problema | arquivo:linha | dono | prioridade |
|---|---|---|---|---|
| R1 | Sem checagem de dono da foto: paciente B lê e reanalisa a foto de A (A2). Reproduzido por mim com `curl` | `api/src/routes/photos.ts:21-31`, `api/src/routes/me.ts:461` | funcional | **alta** (rebaixada de ALTA de segurança para MÉDIA de risco; **bloqueia o primeiro paciente real**) |
| R2 | `photoFile` sem validação de formato e sem `UNIQUE`; texto cru do paciente sai no feed do nutricionista (B2) | `api/src/routes/me.ts:275, 429, 506`; migração de `meal_logs` | funcional | **alta** |
| R3 | 15 componentes em `app/src/ui/` são **inalcançáveis**: nenhum arquivo de `app/app/**` importa `@/ui`. O design system não está no produto, está ao lado dele | `app/src/ui/**` (sem consumidor) | funcional (galeria F6, pedida pelo designer) | **alta** |
| R4 | `npm run eval` não existe; PRD §8 item 9 o exige | `api/package.json` | funcional | média |
| R5 | 2 vulnerabilidades altas em `app` (`domutils` via `react-native-svg`) convivendo como "aviso" desde a Rodada 0. Ninguém assumiu | `app/package.json` | funcional + guardião (parecer) | média |
| R6 | i18n em 6 de 31 telas; 25 com texto fixo | `app/app/**` | funcional | média |
| R7 | Feed sem ação de comentar, exigido pelo PRD §8 item 12; API já pronta | `app/app/(nutricionista)/feed.tsx` | funcional | média |
| R8 | TACO com 73 alimentos (F11) | `api/src/scripts/import-foods.ts` | funcional | média |
| R9 | M1 a M4, B1, B3, B4 do `SEGURANCA.md` §4 seguem abertos; `123456` é aceito hoje (confirmado) | ver `docs/SEGURANCA.md` §4 | funcional | média/baixa |
| R10 | Plano offline e lembretes locais ausentes — PRD §8 item 13 | `app/app/**` | funcional | ⏭ Rodada 2 (specs 01 e 02) |
| R11 | CI nunca executou: sem acesso de escrita ao GitHub, 5 commits presos | `.github/workflows/check.yml` | dono do projeto | média |

**Dependências novas:** nenhuma instalada sem pedido. Os três pedidos do
designer (`expo-haptics`, `expo-blur`, fontes) estão no BOARD §6 como
pendentes e **não** foram instalados. Confere com o que ele disse.

**Arquivo editado fora da área do dono:** uma só ocorrência, `api/src/app.ts`
pelo guardião — declarada no BOARD antes de eu perguntar, com 1 linha de
configuração mais o import, e a lógica na área dele. Aceito.

---

## 7. O que ninguém verificou

- **fps.** Nenhum número existe. O designer diz isso; está correto e continua
  pendente. Sem a galeria (R3) não há nem onde medir.
- **Aparelho Android real.** Câmera, push, permissões, APK instalado.
- **`expo export --platform android`.** Exige EAS e conta Expo.
- **Análise com `ANTHROPIC_API_KEY` real.** Tudo o que eu vi foi simulado.
- **O CI rodando.** O YAML é bom; nunca correu.
- **Os interruptores tela a tela.** Confirmei que a API não manda o número.
  Que nenhuma das 31 telas mostre número por conta própria (ou que nenhuma
  notificação o faça), ninguém conferiu.
- **README numa máquina limpa.** PRD §8 item 15.
- **Supabase em produção.** Auditei o código, não a função publicada.

---

## 8. Riscos

1. **Dado de saúde com duas falhas de autorização abertas.** Hoje o risco é
   zero porque não há paciente. O risco não é a exploração de hoje; é entrar
   um paciente real antes de R1 e R2 fecharem.
2. **Design system sem consumidor.** Quanto mais tempo `app/src/ui/` ficar
   sem ser importado, maior a chance de nascer errado e de divergir das 31
   telas. Código não exercitado apodrece.
3. **Custo da IA: não medido.** Há limite diário por paciente
   (`config.analysis.dailyLimit`) e nada de custo por chamada, porque nunca
   houve chamada real.
4. **Licença da TACO.** O PRD manda verificar os termos atuais antes de
   embutir. Não há registro de que isso tenha sido feito — e a base vai de 73
   para milhares em F11. Verificar **antes** de importar, não depois.
5. **`domutils` alta há duas rodadas**, tratada como aviso de rotina.
