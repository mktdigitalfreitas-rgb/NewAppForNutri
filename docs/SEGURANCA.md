# Segurança do NutriApp

Dono deste arquivo: **guardião de segurança**. Rodada 3 (29/12/2026).

> **Leia primeiro a §14 e a §15**: a §14 diz o que foi corrigido na Rodada 3
> (auditoria de acesso, ataque local, o caminho da IA, o app cliente) e a
> §15 é a lista de publicação em linguagem de dono. A §12 é a Rodada 2 e
> continua valendo como registro do que foi corrigido lá. As seções §4 em diante descrevem cada achado como ele foi
> encontrado na Rodada 1, com o estado atualizado no cabeçalho de cada um.

Este sistema **não é um protótipo**. Está no ar, com dados reais de uma
pessoa real: uma nutricionista e os pacientes dela. Tudo o que está escrito
aqui foi medido contra o código que está publicado, não contra uma ideia do
que ele deveria ser.

O critério, que vale mais que qualquer item desta lista: **um paciente jamais
vê dados de outro, e ninguém de fora vê nada.**

---

## 1. O que estamos defendendo

### 1.1 Ativos, em ordem de gravidade se vazarem

| # | ativo | onde mora | por que está no topo |
| --- | --- | --- | --- |
| A1 | **Foto da refeição** | bucket privado `refeicoes` (Supabase Storage) | É o dado mais íntimo do app. Mostra a casa, a mesa, a companhia, às vezes a própria pessoa. E carrega EXIF, inclusive GPS (achado **M5**). |
| A2 | **Diário alimentar, peso, medidas** | `meal_logs`, `weight_logs`, `measurements` | Dado de saúde, sensível pela LGPD (art. 5º, II). Peso e medida são o que mais machuca quem está em tratamento de transtorno alimentar. |
| A3 | **Anotação privada do profissional** | `patients.private_notes` | Texto clínico escrito para não ser lido pelo paciente ("suspeita de compulsão alimentar noturna"). Vazar para o próprio titular é um dano diferente, e real. |
| A4 | **Fome, humor, conversa** | `meal_logs.hunger_*`, `mood`, `messages` | A pergunta mais invasiva do app. Por isso é regida por chave do profissional. |
| A5 | **Credenciais** | `users.password_hash`, `app_config.jwt_secret` | O segredo das sessões abre tudo o que está acima, de uma vez. |
| A6 | **Identidade da relação clínica** | `patients.nutritionist_id` | Saber *que fulano é paciente de nutricionista* já é dado de saúde. É por isso que a API responde 404 e não 403. |
| A7 | **Disponibilidade e custo** | função de borda, chave da Anthropic | O app é a rotina diária de alguém. E a análise de foto é metered: abuso vira conta. |

### 1.2 Atores

| ator | pode | quer |
| --- | --- | --- |
| **Atacante externo** (sem conta) | falar com a função de borda e com o site; baixar o APK e abri-lo | entrar; enumerar quem tem conta |
| **Paciente curioso** (conta legítima) | tudo o que a API dá a um paciente | ver o diário, a foto ou o peso de outro paciente |
| **Nutricionista malicioso** (conta legítima) | tudo o que a API dá a um profissional | ler a ficha de paciente de outro profissional |
| **Ex-parceiro / pessoa próxima** | o aparelho destravado da vítima, por minutos | ler o diário; manter acesso depois (achado **M4**) |
| **Dependência comprometida** | rodar código no processo da API | ler `app_config`, o banco inteiro |
| **A própria IA** | receber a foto do paciente | ser instruída pelo conteúdo da imagem (§5) |

### 1.3 Fronteiras de confiança e fluxos

```mermaid
flowchart TB
  subgraph Cliente["CLIENTE — nada aqui é confiável"]
    APK["APK Android<br/>NutriApp.apk"]
    WEB["App web<br/>splendorous-queijadas-a98b36.netlify.app"]
  end

  subgraph Borda["FUNÇÃO DE BORDA (Deno) — supabase/functions/nutriapp"]
    FN["index.ts<br/>verify_jwt DESLIGADO<br/>repassa TODO cabeçalho do cliente"]
  end

  subgraph API["API Fastify — pacote api/src, carregado em tempo de execução"]
    RL["limite de taxa<br/>src/security/limites.ts"]
    AUTH["requireAuth / requireNutritionist / requirePatient<br/>src/routes/guards.ts"]
    AUTZ["owned() + canAccessPatient()<br/>src/routes/patients.ts:103 · guards.ts:49"]
    ROTAS["rotas"]
  end

  subgraph Dados["POSTGRES — papel nutriapp_api, BYPASSRLS"]
    DB[("tabelas<br/>RLS ligado, ZERO políticas")]
    CFG[("app_config<br/>jwt_secret · database_url · cors_origin")]
  end

  ST[("Storage privado<br/>bucket refeicoes")]
  IA["api.anthropic.com"]

  APK -->|HTTPS| FN
  WEB -->|HTTPS + CORS| FN
  FN -->|app.inject| RL --> AUTH --> AUTZ --> ROTAS
  ROTAS --> DB
  FN -.->|service_role| CFG
  ROTAS -->|service_role| ST
  ROTAS -->|foto do paciente| IA

  classDef fronteira stroke-dasharray: 6 4,stroke-width:2px
  class Cliente,Borda,API,Dados fronteira
```

**O que guarda cada fronteira, hoje:**

| fronteira | o que a guarda | estado |
| --- | --- | --- |
| internet → borda | TLS do Supabase; `verify_jwt` **desligado** de propósito | ok, e documentado |
| borda → API | a borda descarta os cabeçalhos de endereço escolhidos pelo cliente, e a API conta pelo último salto do `X-Forwarded-For` | ok com ressalva, ver M3 |
| anônimo → autenticado | `requireAuth`, JWT HS256 assinado com `app_config.jwt_secret` | ok |
| paciente → nutricionista | `requirePatient` / `requireNutritionist` | ok, testado |
| paciente A → paciente B | `currentPatient()` resolve a ficha pelo token; nenhuma rota `/me/*` aceita id de paciente do cliente; a foto tem dona desde o upload (`security/fotos.ts`) | ok, testado — fotos incluídas desde a Rodada 2 |
| nutricionista X → paciente de Y | `owned()` em toda rota `/patients/:id*` | ok, 16 rotas testadas uma a uma |
| API → banco | papel `nutriapp_api` com `BYPASSRLS` | ver §3 |
| API → IA | resposta do modelo tratada como entrada não confiável | parcial, ver §5 |

---

## 2. Matriz de autorização

Papel × recurso × ação, como a API se comporta **hoje**. Verificada rota a
rota em `api/test/security/matriz-autorizacao.test.ts` (99 testes).

Legenda: **✅** permitido · **404** recusado sem confirmar que o recurso existe
· **403** recusado por papel errado · **401** sem crachá · **—** não se aplica.

### 2.1 Recursos do paciente

| recurso / ação | paciente dono | outro paciente | nutricionista dono | outro nutricionista | sem login |
| --- | --- | --- | --- | --- | --- |
| `GET /me` ficha própria | ✅ sem `privateNotes` | — (resolve pelo token) | 403 | 403 | 401 |
| `GET /me/today`, `/plan`, `/diary`, `/progress` | ✅ | — | 403 | 403 | 401 |
| `POST /me/meals` criar refeição | ✅ se `diary_enabled` | — | 403 | 403 | 401 |
| `PATCH` / `DELETE /me/meals/:id` | ✅ só a própria | **404** | 403 | 403 | 401 |
| `POST /me/meals/:id/comments` | ✅ só na própria | **404** | 403 | 403 | 401 |
| `POST /me/meal-check` (`dietMealId`) | ✅ só do próprio plano | **404** | 403 | 403 | 401 |
| `POST /me/weight`, `/measurements` | ✅ se a chave permitir | — | 403 | 403 | 401 |
| `GET` / `POST /me/messages` | ✅ se `messages_enabled` | — | 403 | 403 | 401 |
| `POST /me/analyze-photo` (`imageBase64`) | ✅ cota diária | — | 403 | 403 | 401 |
| `POST /me/analyze-photo` (`photoFile`) | ✅ | **400** | 403 | 403 | 401 |
| `GET /photos/:arquivo` **com** refeição salva | ✅ | **404** | ✅ | **404** | 401 |
| `GET /photos/:arquivo` **sem** refeição salva (rascunho) | ✅ | **404** | **404** | **404** | 401 |
| `POST /me/meals` com `photoFile` de outro | ✅ só o seu | **400** | 403 | 403 | 401 |

As três últimas linhas eram o achado A2/B2 e mudaram nesta rodada. A foto
**rascunho** — enviada, sem refeição salva — continua invisível para a
nutricionista, como já era: a relação clínica dá acesso ao diário, não à
gaveta de quem ainda não decidiu registrar aquela refeição.

### 2.2 Recursos do nutricionista

Nas 16 rotas `/patients/:id*`, sem exceção: **dono ✅ · outro profissional 404
· paciente (qualquer um, inclusive o titular da ficha) 403 · sem login 401.**

| recurso / ação | dono | outro nutricionista | paciente titular | outro paciente | sem login |
| --- | --- | --- | --- | --- | --- |
| `GET`/`PATCH`/`DELETE /patients/:id` | ✅ | 404 | 403 | 403 | 401 |
| `GET`/`PATCH /patients/:id/settings` | ✅ | 404 | 403 | 403 | 401 |
| `GET`/`PUT /patients/:id/plan` · `PUT …/routine` | ✅ | 404 | 403 | 403 | 401 |
| `GET /patients/:id/adherence` · `/diary` · `/progress` · `/report` | ✅ | 404 | 403 | 403 | 401 |
| `POST /patients/:id/energy` | ✅ | 404 | 403 | 403 | 401 |
| `GET`/`POST /patients/:id/messages` | ✅ | 404 | 403 | 403 | 401 |
| `POST /patients/:id/meals/:mealId/comments` | ✅ **e a refeição tem de ser daquele paciente** | 404 | 403 | 403 | 401 |
| `GET /patients` · `/feed` | ✅ só os seus | ✅ só os seus | 403 | 403 | 401 |
| `GET /invite-code` · `POST /invite-code/rotate` | ✅ | ✅ o seu | 403 | 403 | 401 |
| `GET`/`PUT /quick-replies` · `GET /analysis-feedback` | ✅ | ✅ os seus | 403 | 403 | 401 |

### 2.3 Regras transversais

1. **Negar por padrão.** Um teste lê o roteador do Fastify e exige 401 de
   **toda** rota registrada, menos quatro públicas de propósito (`GET /health`,
   `POST /auth/login`, `/auth/register`, `/auth/register-patient`). Rota nova
   sem `preHandler` reprova sozinha, sem ninguém lembrar de escrever o teste.
2. **404, nunca 403, para recurso de outra pessoa.** Um 403 confirmaria a
   existência (ativo **A6**). Decisão registrada em `api/docs/DECISOES.md` §8 —
   e agora cobrada por teste em cada uma das 16 rotas.
3. **O segundo id da URL também é verificado.** Em
   `/patients/:id/meals/:mealId/comments` não basta a ficha ser sua: a
   refeição tem de ser daquele paciente (`src/routes/patients.ts:468`). É o
   lugar clássico onde se confere o pai e se esquece o filho.
4. **As chaves por paciente valem no servidor.** Com `show_calories`
   desligada, nenhum número de caloria sai da API — nem no diário, nem na
   revisão da foto. Isso é autorização, não apresentação.
5. **`privateNotes` nunca chega ao paciente**, nem na rota em que ele é o
   titular do dado.

---

## 3. Veredito pedido: RLS ligado com zero políticas

**A escolha é defensável, e eu a manteria.** Com uma ressalva que precisa ficar
escrita.

O desenho é: RLS ligado em todas as tabelas, nenhuma política, e a API
conectando como `nutriapp_api`, que tem `BYPASSRLS`. Quem decide autorização é
a API, em `guards.ts` e `owned()`.

**Por que é defensável:**

1. **O RLS aqui não está desligado — ele está em modo "nega tudo".** Tabela com
   RLS ligado e zero políticas não devolve linha nenhuma para quem não o
   ignora. A chave pública (`anon`) do Supabase passa pelo RLS. Então o pior
   caso do vazamento mais provável — a chave pública, que por definição vai no
   app e está nas mãos de qualquer um — é **zero linha lida**. Isso é uma
   propriedade forte, e é a que de fato protege o paciente hoje.
2. **A regra de autorização deste app não é expressável em RLS sem duplicação
   perigosa.** As chaves por paciente (`show_calories`, `diary_enabled`) não
   são "esta linha é sua": são "este campo não sai, e nem como nulo". Isso vive
   na camada de apresentação, não numa política de linha. Manter as duas em
   sintonia é o cenário em que a segunda diverge em silêncio — e uma política
   SQL que diverge falha **aberta**.
3. **A regra está num lugar só e é testada.** `canAccessPatient()` é uma função
   só, e `owned()` é a única porta das rotas de profissional. Hoje são 40
   testes do projeto mais 99 meus. Autorização concentrada e testada vale mais
   que autorização espalhada em dois dialetos.

**A ressalva, que é o preço real:** sem RLS, uma consulta que esqueça o filtro
falha **aberta**, não fechada. Hoje isso não acontece porque nenhuma rota
`/me/*` aceita id de paciente vindo do cliente, e toda rota `/patients/:id*`
passa por `owned()`. Mas é uma propriedade mantida por disciplina, não por
construção — e o achado **A2/B2** é exatamente esse modo de falha acontecendo:
as fotos são o único recurso cuja dona não é resolvida pela função central, e é
lá que o isolamento vaza.

**O que peço, sem desfazer a decisão:**

- Manter o desenho e manter `rls_enabled_no_policy` como aviso esperado.
- Tratar as fotos como a exceção que precisa voltar para a regra: a dona do
  arquivo tem de ser resolvida por uma função central, como a da ficha.
- Revisar o veredito **se** algum dia a chave `service_role` passar a ser usada
  pelo cliente, ou se uma segunda aplicação (relatório, exportação, BI) falar
  com este banco. Aí o RLS deixa de ser redundância e vira a única rede.

---

## 4. Achados

Gravidade por **exploração realista × impacto**. Nada aqui entrou sem o caminho
provado da entrada até o ponto perigoso; o que é hipótese está marcado como
tal, em §6.

### Resumo

| # | gravidade | achado | estado |
| --- | --- | --- | --- |
| **A1** | **ALTA** | Limite de taxa anulado por cabeçalho que o cliente escolhe | **corrigido** (R1) |
| **A2** | ALTA → **média** ¹ | Foto de um paciente acessível e reanalisável por outro | **corrigido** (R2) |
| **B2** | ALTA → **média** ¹ | `photoFile` sequestra a dona do arquivo | **corrigido** (R2) |
| **M1** | média | Código do Profissional, PIN e senha provisória vêm de `Math.random()` | **corrigido** (R2) |
| **M2** | média | Login revela, **pelo tempo**, quem tem conta | **corrigido** (R2) |
| **M3** | média | `X-Forwarded-For` do cliente vira `request.ip` | **corrigido com ressalva** (R2) |
| **M4** | média | Nenhuma sessão pode ser revogada; token vale 30 dias | **corrigido** (R2) |
| **M5** | média | Foto guardada crua: sem magic bytes, sem reencode, **com EXIF/GPS** | **corrigido em parte** (R2) |
| **M6** | média | Sem log de auditoria de acesso do profissional (LGPD) | **corrigido** (R3, §14.1) |
| **L1** | média | Limite de taxa estourado respondia **500**, não 429 | **corrigido** (R3, §14.2) |
| **L2** | baixa | PIN de 4 dígitos esgotável em ~30 min de um IP só | aberto — funcional |
| **L3** | baixa | Nome do arquivo da foto escrito no log do servidor | **corrigido** (R3, §14.2) |
| **C1** | baixa | App publicado não exige `https://` | aberto — funcional |
| **C2** | baixa | Sem bloqueio por biometria no app | aberto — funcional |
| **B1** | baixa | Senha mínima de 6 caracteres, sem lista de vazadas | **corrigido** (R2) |
| **B3** | baixa | Cliente sobrescreve o `x-correlacao` da borda | **corrigido** (R2) |
| **B4** | baixa | `assertProductionConfig()` não roda no caminho que é produção | aberto — funcional |
| **D1** | info | `domutils`/`css-select` altas no app, via `react-native-svg` | **não é risco hoje**, ver §13 |
| **I1** | info | `/health` descreve a implantação sem autenticação | aceito, ver §7 |

¹ O fiscal rebaixou A2 e B2 de ALTA para MÉDIA, com razão: explorar exige
conhecer um UUID v4 que nenhuma rota entrega a outro paciente, e ele procurou
o vazamento do nome e não achou. Aceito o rebaixamento de **urgência**; os
dois foram corrigidos nesta rodada de todo modo, porque o custo da correção
era menor que o custo de continuar explicando por que não era urgente.

---

### [ALTA] A1 — O limite de taxa é anulado por um cabeçalho que o atacante escolhe

```
Local:      api/src/app.ts:66-69 (antes da correção)
Classe:     OWASP A07:2021 Identification and Authentication Failures / CWE-307
Confiança:  Confirmado — medido
Estado:     CORRIGIDO nesta rodada (ver §8)
```

**Evidência.** O balde de contagem saía do cabeçalho `Authorization`, que quem
chama escreve:

```ts
keyGenerator: (request) => {
  const header = request.headers.authorization;
  return header ? `tok:${header.slice(-24)}` : `ip:${request.ip}`;
},
```

Nada ali era verificado — nem assinatura, nem formato. Medido em
`test/security/limites.test.ts`, lendo `x-ratelimit-remaining`:

```
mesmo cabeçalho    -> 99999, 99998, 99997   (o contador anda)
cabeçalho variado  -> 99999, 99999, 99999   (balde novo a cada vez)
```

**Caminho de exploração.**

1. Atacante manda `POST /auth/login` com
   `Authorization: Bearer lixo-<contador>`, incrementando o contador a cada
   requisição.
2. Cada valor abre um balde novo. O teto de 300/minuto nunca é alcançado.
3. A rota de login não tem bloqueio por conta, atraso progressivo nem limite
   próprio, e a senha mínima é de 6 caracteres (**B1**).
4. O mesmo serve para `POST /auth/register-patient`, cujo **PIN tem 4 dígitos
   — 10.000 combinações**, com o Código do Profissional já conhecido (ele é
   feito para ser divulgado).

**Impacto.** Força bruta sem teto contra a conta da nutricionista real e contra
o PIN de inscrição; e cadastro em massa de contas em qualquer profissional.

**Correção aplicada.** A chave por usuário passa a valer **só quando o token é
verdadeiro** — conferido com o mesmo segredo das rotas. Token inválido ou
ausente cai no balde de IP, que o atacante não escolhe. Em
`api/src/security/limites.ts`, chamada de `app.ts:70`.

**Risco residual.** Continua sem limite próprio em `/auth/login` e sem bloqueio
por conta: um atacante com **um** IP ainda tenta 300 senhas por minuto. E o
balde de IP é falsificável enquanto **M3** existir. A1 fecha o desvio trivial,
não entrega força-bruta resolvida. Ver §8, pedido ao funcional.

---

### [ALTA] A2 — A foto de um paciente é legível e reanalisável por outro

```
Local:      api/src/routes/photos.ts:28-31   (leitura do arquivo)
            api/src/routes/me.ts:461         (reanálise pelo nome do arquivo)
Classe:     OWASP A01:2021 Broken Access Control / CWE-639
Confiança:  Confirmado — exercitado em test/security/fotos.test.ts
Pré-condição: o atacante precisa saber o nome do arquivo (UUID v4)
```

**Evidência.** Em `photos.ts`, quando ainda não existe `meal_logs` apontando
para o arquivo, a rota só exige que quem pede seja **um** paciente — não
pergunta **qual**:

```ts
} else if (request.auth.role !== 'patient') {
  // Foto recém-enviada, ainda sem refeição salva: só um paciente a vê.
  throw notFound('Foto não encontrada.');
}
```

Em `me.ts:461`, `POST /me/analyze-photo` com apenas `photoFile` relê a imagem
guardada e a manda para o modelo, **sem conferir de quem ela é**:

```ts
const stored = await readPhotoAsBase64(app.photos, body.photoFile!);
```

**Caminho de exploração.**

1. Paciente A envia a foto; a API devolve `photoFile: "05a1acad-….png"`.
2. Antes de A salvar a refeição, o paciente B chama
   `GET /photos/05a1acad-….png` → **200, a imagem**.
3. Ou chama `POST /me/analyze-photo {"photoFile":"05a1acad-….png"}` → **200,
   com os itens e os gramas do prato de A**.

Medido: `B GET /photos (sem meal_log) -> 200`, `B reanalisa a foto de A -> 200`.

**Impacto.** Paciente lê a foto da refeição de outro paciente, de outro
consultório, e recebe a descrição do que a pessoa comeu.

**Por que ALTA apesar da pré-condição.** O UUID é um obstáculo real, e por isso
isto não é CRÍTICA. Mas **UUID não é controle de acesso**: o nome do arquivo é
devolvido ao cliente, guardado em `meal_logs.photo_file`, aparece em captura de
tela e em relato de defeito, e é listável por qualquer coisa com acesso ao
bucket. A autorização simplesmente não existe nestes dois pontos — o que
protege a foto hoje é um segredo que circula.

**Correção recomendada.** Resolver a dona do arquivo numa função central, como
`owned()` faz com a ficha, e negar quando não houver dona conhecida:

```ts
// src/routes/photos.ts — a foto sem refeição salva pertence a QUEM a enviou.
// Hoje não há como saber: nada registra o autor do upload. Por isso a
// correção tem duas partes.
// 1. Gravar o autor no momento do upload (coluna `uploaded_by_patient_id`
//    numa tabela de fotos pendentes, ou já criar o `meal_logs` como rascunho).
// 2. Aqui, exigir dona conhecida — sem dona, 404 para todo mundo:
const dona = await donaDaFoto(app.db, params.file);
if (!dona || !canAccessPatient(request, dona)) throw notFound('Foto não encontrada.');
```

E em `me.ts:461`, antes de reler: conferir que o arquivo é do paciente logado.

**Risco residual.** Fotos já enviadas antes da correção continuam sem autor
registrado; para elas, a regra "sem dona conhecida, 404" nega o acesso
legítimo do próprio dono até a refeição ser salva. É o lado certo para errar.

---

### [ALTA] B2 — `photoFile` no corpo sequestra a dona do arquivo

```
Local:      api/src/routes/me.ts:275, 308   (POST /me/meals)
            api/src/routes/me.ts:506, 523   (POST /me/meals/from-analysis)
            api/src/routes/photos.ts:21     (SELECT … LIMIT 1, sem ORDER BY)
Classe:     OWASP A01:2021 Broken Access Control / CWE-639 + CWE-20
Confiança:  Confirmado — exercitado em test/security/fotos.test.ts
```

**Evidência.** O campo é texto livre. Não passa por `isValidPhotoName`, não
confere dona, e vai direto para `meal_logs.photo_file`:

```ts
photoFile: z.string().max(80).nullable().optional(),   // :275
...
photoFile: body.photoFile ?? null,                     // :308
```

E a autorização da leitura descobre a dona assim (`photos.ts:21`):

```sql
SELECT patient_id FROM meal_logs WHERE photo_file = @file LIMIT 1
```

`LIMIT 1` **sem `ORDER BY`**: com duas linhas apontando para o mesmo arquivo,
qual delas decide a autorização não é definido pelo Postgres.

**Caminho de exploração (determinístico, provado).**

1. Paciente A envia a foto e **não salva** a refeição — abandona a revisão, que
   é um caminho normal do app.
2. Paciente B chama
   `POST /me/meals {"title":"x","photoFile":"<arquivo de A>"}` → **201**.
3. Agora a linha de B é a **única** que a consulta encontra. B lê a foto de A,
   e **o nutricionista de B também** — um profissional sem nenhuma relação
   clínica com A.

Medido: `B registra refeição com a foto de A -> 201`,
`B GET /photos -> 200`, `nutri do B GET /photos -> 200`,
`nutri do A GET /photos -> 404`, `o proprio A GET /photos -> 404`.

**Caminho não determinístico (registrado, não afirmado).** Quando A salvou
antes, hoje a linha mais antiga ganha e A continua dono. Isso **não é promessa
do Postgres**: muda com plano, `VACUUM` ou atualização de linha. O teste
`a foto nunca fica legível para o dono E para o intruso ao mesmo tempo` cobra a
invariante sem apostar em qual lado vence.

**Impacto.** Vazamento de foto de saúde para um terceiro fora da relação
clínica, **e** perda de acesso do titular à própria imagem — confidencialidade
e disponibilidade na mesma falha.

**Correção recomendada.**

```ts
// 1. Validar o formato (vale para os três pontos: :275, :429, :506)
photoFile: z.string().max(80).refine(isValidPhotoName, 'Arquivo inválido.')
  .nullable().optional(),

// 2. Exigir que o arquivo seja de quem está gravando, antes de criar o log.
// 3. UNIQUE em meal_logs.photo_file, para o sequestro falhar no banco
//    mesmo se alguém esquecer a checagem acima — a defesa que não depende
//    de a rota estar certa.
```

**Risco residual.** O `UNIQUE` precisa de migração e de decidir o que fazer com
duplicatas já existentes em produção. Conferir antes com um `SELECT
photo_file, count(*) … HAVING count(*) > 1`.

---

### [MÉDIA] M1 — Código do Profissional, PIN e senha provisória vêm de `Math.random()`

```
Local:      api/src/lib/password.ts:27      (senha provisória do paciente)
            api/src/data/patients.ts:205    (Código do Profissional e PIN)
Classe:     CWE-338 Use of Cryptographically Weak PRNG
Confiança:  Confirmado para o PIN (força bruta). Provável para a predição.
```

**Evidência.** Os três segredos saem do mesmo gerador não criptográfico:

```ts
out += alphabet[Math.floor(Math.random() * alphabet.length)];
```

**Caminho de exploração — a parte confirmada.** O PIN tem 4 dígitos: 10.000
combinações. O Código do Profissional é feito para ser divulgado. Com **A1**
antes da correção, isso era esgotável em minutos; mesmo depois, 300
tentativas/minuto por IP esgotam 10.000 em pouco mais de meia hora, e nada
bloqueia o código após N erros. Resultado: inscrição como paciente de um
profissional qualquer.

**A parte provável, declarada como tal.** `Math.random()` do V8 é um
xorshift128+ cujo estado interno é recuperável a partir de saídas observadas. A
função de borda serve vários inquilinos no mesmo isolate, e quem registra
contas **vê** as saídas (o próprio código e PIN; a nutricionista vê cada senha
provisória que gera). Em princípio isso permite prever segredos emitidos para
outras pessoas. **Não construí esse exploit** — cada saída é reduzida a
`Math.floor(r*31)`, o que descarta a maior parte dos bits e exige muitas
amostras e um solver. Registro como *provável*, não como provado.

**Impacto.** Inscrição indevida (confirmado). Possível previsão da senha
provisória de pacientes de outros profissionais (não provado).

**Correção recomendada.** Troca direta, sem dependência nova:

```ts
import { randomInt } from 'node:crypto';
// ...
out += alphabet[randomInt(alphabet.length)];
```

E, à parte: PIN de 6 dígitos, e bloqueio do código após N tentativas erradas.

---

### [MÉDIA] M2 — O login revela, pelo tempo de resposta, quem tem conta

```
Local:      api/src/routes/auth.ts:143
Classe:     CWE-208 Observable Timing Discrepancy / CWE-204
Confiança:  Confirmado — medido em test/security/sessao.test.ts
```

**Evidência.** A mensagem é a mesma; o tempo não:

```ts
const ok = user ? await verifyPassword(body.password, user.password_hash) : false;
```

E-mail inexistente → bcrypt **nem roda**, resposta imediata. E-mail existente →
bcrypt roda inteiro antes da recusa. Medido com custo 4 (teste): mediana
**2,23 ms** contra **0,79 ms**, razão **2,8×**. Em produção o custo é 10
(`password.ts:7`): ~100 ms contra ~1 ms, **~100×** — mensurável pela internet
sem ambiguidade.

**Impacto.** Entrega exatamente a informação que o comentário de `auth.ts:136`
diz não entregar, e que o ativo **A6** classifica como dado de saúde: *esta
pessoa tem conta neste app de nutrição*. Com a lista de e-mails de uma clínica,
confirma-se quem é paciente.

**Correção recomendada.** Gastar o mesmo tempo nos dois caminhos:

```ts
// Hash de referência, calculado uma vez na subida do processo.
const HASH_FANTASMA = await hashPassword(randomBytes(32).toString('hex'));
// ...
const ok = await verifyPassword(body.password, user?.password_hash ?? HASH_FANTASMA);
if (!user || !ok) throw unauthorized('E-mail ou senha incorretos.');
```

**Risco residual.** Cadastro (`/auth/register`) e troca de e-mail
(`PATCH /auth/profile`) continuam enumerando por **resposta**, não por tempo:
devolvem 409 "Já existe uma conta com este e-mail". É enumeração mais barata
que a de tempo, e fica em aberto — a correção aqui (confirmar por e-mail em vez
de responder 409) é mudança de produto, não de segurança apenas.

---

### [MÉDIA] M3 — O `X-Forwarded-For` do cliente vira `request.ip`

```
Local:      api/src/app.ts:34                              (trustProxy)
            api/supabase/functions/nutriapp/index.ts:163-168 (repasse dos cabeçalhos)
Classe:     CWE-290 Authentication Bypass by Spoofing
Confiança:  Confirmado por leitura do caminho. Não exercitável em teste
            (trustProxy é falso sob NODE_ENV=test).
```

**Evidência.** A borda copia **todo** cabeçalho do cliente para dentro da
requisição interna, tirando só `content-length` e `transfer-encoding`:

```ts
for (const [nome, valor] of req.headers) {
  if (nome === 'content-length' || nome === 'transfer-encoding') continue;
  cabecalhos[nome] = valor;
}
```

E a API, em produção, confia no proxy:

```ts
trustProxy: config.isProduction,
```

**Caminho.** Cliente manda `X-Forwarded-For: 1.2.3.4` → a borda repassa →
`trustProxy` faz o Fastify adotar esse valor como `request.ip` → o balde de IP
de `src/security/limites.ts` passa a ser escolhido pelo atacante.

**Impacto.** Desfaz boa parte da correção **A1**: com IP forjável, o atacante
volta a ter cota nova a cada requisição. E qualquer bloqueio por IP que venha a
ser construído nasce inútil.

**Correção recomendada.** A borda é o único proxy, e ela sabe o endereço real.
Higienizar na borda — descartar o `x-forwarded-for` do cliente e reescrevê-lo
com o endereço observado:

```ts
// supabase/functions/nutriapp/index.ts, depois do laço de cópia
delete cabecalhos['x-forwarded-for'];
const real = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-real-ip');
if (real) cabecalhos['x-forwarded-for'] = real;
```

Confirmar antes **qual** cabeçalho a infraestrutura do Supabase preenche com o
endereço verdadeiro: se nenhum for confiável, o certo é `trustProxy: false` e
contar tudo num balde só, que é pior para o consultório e melhor para a defesa.

---

### [MÉDIA] M4 — Nenhuma sessão pode ser revogada, e o token vale 30 dias

```
Local:      api/src/config.ts:84       (expiresIn padrão: 30d)
            api/src/routes/guards.ts:15 (requireAuth só confere a assinatura)
            api/src/routes/auth.ts:187  (change-password não invalida nada)
Classe:     OWASP A07:2021 / CWE-613 Insufficient Session Expiration
Confiança:  Confirmado — exercitado em test/security/sessao.test.ts
```

**Evidência.** Não existe logout no servidor, nem `jti`, nem lista de
revogação, nem token de renovação com rotação. `requireAuth` chama
`request.jwtVerify()` e pronto. Medido:

```
troca de senha              -> 200
token ANTIGO depois da troca -> 200   ← continua valendo
```

**Caminho.** Alguém com acesso de minutos ao aparelho destravado da vítima (ou
ao `localStorage` do app web num navegador compartilhado) copia o token. A
vítima percebe e faz a única coisa que toda pessoa faz nessa hora: **troca a
senha**. Não adianta — a sessão copiada segue lendo diário, fotos, peso e
mensagens por até 30 dias.

**Impacto.** A vítima não tem nenhum gesto disponível para cortar o acesso. Num
app de saúde com histórico de violência doméstica como cenário realista
(ex-parceiro, ativo **A6**), isso é grave e não tem contorno pelo usuário.

**Correção recomendada.** O mínimo que resolve o caso real, sem reescrever a
autenticação:

```ts
// 1. Coluna users.sessions_valid_from (timestamp).
// 2. O token passa a carregar `iat` (o @fastify/jwt já põe).
// 3. requireAuth rejeita token emitido antes do corte:
if (usuario.sessions_valid_from && cracha.iat * 1000 < usuario.sessions_valid_from) {
  throw unauthorized();
}
// 4. change-password e um novo POST /auth/logout-everywhere empurram o corte
//    para agora.
```

Custa uma leitura de usuário por requisição autenticada — que `requireAuth`
hoje não faz, mas várias rotas já fazem logo depois.

**Risco residual.** Reduzir `JWT_EXPIRES_IN` de 30d sem token de renovação faz
o paciente relogar toda semana; é troca de usabilidade que o dono do produto
decide, não eu. A revogação acima resolve o caso real sem essa troca.

---

### [MÉDIA] M5 — A foto é guardada crua: sem magic bytes, sem reencode, com EXIF

```
Local:      api/src/lib/photos.ts:163-192 (photoValidationError, savePhoto)
Classe:     CWE-646 (confia no tipo declarado) + exposição de geolocalização
Confiança:  Confirmado por leitura — nenhuma das três defesas existe no arquivo
```

**Evidência.** `photoValidationError` confere o `mediaType` **que o cliente
declarou** e o tamanho. Mais nada:

```ts
if (!isAcceptedMediaType(mediaType)) return 'Formato de imagem não aceito. …';
if (buffer.byteLength === 0) return 'A imagem chegou vazia. …';
if (buffer.byteLength > config.analysis.maxImageBytes) return 'A imagem está muito grande. …';
return null;
```

`savePhoto` grava o buffer como veio. Não há verificação de assinatura, nem
limite de dimensão, nem reencode, nem remoção de EXIF — `grep -n "magic\|sharp\|exif"`
no arquivo não retorna nada.

**Caminho e impacto.**

1. **EXIF/GPS (o que importa).** Foto de celular carrega a coordenada de onde
   foi tirada. A refeição é tirada em casa. A coordenada da casa do paciente é
   guardada e devolvida para quem baixa a imagem — a nutricionista hoje, e um
   terceiro no cenário **B2**. Isso contraria a minimização de dados da LGPD:
   coletamos e guardamos a localização residencial de pacientes sem finalidade
   nenhuma.
2. **Tipo declarado.** Bytes arbitrários passam se o `mediaType` disser
   `image/png`, e voltam com `Content-Type: image/png`. O risco de execução no
   navegador é baixo — o helmet põe `nosniff` e o tipo é coerente com a
   extensão —, então **não** reporto XSS. É armazenamento de conteúdo não
   verificado, não execução.
3. **Sem limite de dimensão.** 6 MB de PNG podem ser uma imagem de dezenas de
   milhares de pixels de lado; quem for reencodar depois paga a conta.

**Correção recomendada.** É trabalho meu, na Rodada 2 (`src/security/`):
conferir os magic bytes, reencodar e descartar todo metadado. O reencode
resolve os três de uma vez — o que sai do encoder é imagem válida, sem EXIF e
com dimensão limitada.

**Risco residual.** Reencodar custa CPU numa função de borda e exige escolher a
biblioteca com cuidado (a maioria dos decodificadores de imagem é superfície de
ataque). Fotos **já guardadas** continuam com EXIF: precisa de uma passada de
limpeza, que é alteração de dado em produção e **depende de autorização do dono
do projeto**.

---

### [MÉDIA] M6 — Sem log de auditoria do acesso do profissional ao dado do paciente

```
Local:      api/src/db/migrations.ts — não há tabela de auditoria
            (19 tabelas; nenhuma registra leitura)
Classe:     STRIDE Repudiation / LGPD art. 37 e 46
Confiança:  Confirmado por ausência — grep por audit/auditoria/access_log em
            src/ não retorna nada funcional
```

**Evidência e impacto.** `GET /patients/:id/report` devolve o histórico clínico
inteiro de uma pessoa, e **nada registra que foi lido**. Não há como responder,
depois de um incidente, quem leu a ficha de quem e quando. Para dado sensível
de saúde a LGPD espera esse rastro, e sem ele o titular não consegue exercer o
direito de saber com quem seu dado foi compartilhado.

Vale o mesmo para a nutricionista: hoje ela não tem como **provar** que não
acessou algo. Auditoria protege os dois lados.

**Correção recomendada.** Tabela append-only (`quem`, `qual paciente`, `qual
recurso`, `quando`), escrita dentro de `owned()` — o único caminho das rotas de
profissional, o que torna impossível uma rota "esquecer" de auditar. É trabalho
meu, Rodada 2. Sem dado pessoal no registro: ids, não nomes.

---

### [BAIXA] B1 — Senha mínima de 6 caracteres, sem checagem de vazamento

`api/src/routes/auth.ts:38`. `123456` é aceito — exercitado em
`test/security/sessao.test.ts`. Isoladamente é baixa; o que a tornava perigosa
era **A1**, já corrigido. Recomendo mínimo de 10, bloqueio das mais comuns, e
nenhuma regra de "um maiúsculo e um símbolo" (atrapalha mais que ajuda).

### [BAIXA] B3 — O cliente sobrescreve o `x-correlacao` da borda

`api/supabase/functions/nutriapp/index.ts:161-167`. A borda gera um UUID de
correlação e **depois** copia os cabeçalhos do cliente por cima — um cliente que
mande o seu próprio `x-correlacao` faz a função procurar um corpo que o
`onSend` nunca gravou, e a resposta sai **vazia**. Só prejudica quem faz, e ler
o corpo de outra requisição exigiria adivinhar um UUID novo a cada chamada.
Correção: mover a linha do `correlacao` para **depois** do laço de cópia.

### [BAIXA] B4 — `assertProductionConfig()` não roda no caminho que é produção

`src/server.ts:4` e `api/index.ts:27` a chamam; a função de borda —
**a que está no ar** — chama `buildApp()` direto
(`supabase/functions/nutriapp/index.ts:110`). Na prática está coberto, porque a
borda define `NODE_ENV: 'production'` e `JWT_SECRET` vindo de `app_config`, e
lança se o segredo faltar (`index.ts:67`). Mas a checagem oficial não está no
caminho oficial, e o padrão `'dev-secret-nao-use-em-producao'` (`config.ts:83`)
continua alcançável por qualquer outra forma de subir a API. Correção: chamar
`assertProductionConfig()` logo antes de `buildApp()` na borda.

---

## 5. IA: a foto é entrada não confiável

Revisado, **não** é achado — registro do que já protege e do que falta.

**O que já está certo.** A instrução vai em `system`, separada da imagem
(`src/analysis/vision.ts:136`). A saída do modelo é validada contra esquema e
os gramas são limitados a 3.000 (`vision.ts:211`). O modelo **não dá calorias**:
ele diz o alimento e os gramas, e o servidor calcula pela tabela oficial —
então uma instrução escondida na foto não consegue inventar um número
calórico, só no máximo um nome de alimento. Há cota diária por paciente
(`ANALYSIS_DAILY_LIMIT`, padrão 30). Nenhum dado de outro paciente entra no
prompt: o contexto extra é só o texto que o próprio paciente escreveu. A
imagem não vai para o log — `imageFingerprint` grava um hash curto.

**Endurecido na Rodada 2.** `normalizeVisionInput` passou a **cortar todo
texto** que vem do modelo (nome do item 120, preparo 80, observação 500,
pergunta 300) e a pôr teto na caloria estimada (10.000). Faltava: uma foto
com um bilhete escrito podia fazer o modelo devolver um texto de qualquer
tamanho, que ia para a revisão do paciente, para o diário e para o feed da
nutricionista sem limite nenhum. Sete testes em `test/security/ia.test.ts`
cobram o formato, as faixas e o fato de **campo inventado pelo modelo não
atravessar a fronteira** (`patient_id`, `private_notes` e afins são
descartados, porque a normalização é allowlist, não cópia).

**O que falta, para a Rodada 3.** Teto de gasto agregado (hoje a cota é por
pessoa; 50 pacientes × 30 análises é um custo que ninguém limita); e um teste
que mande uma foto **com texto de instrução dentro dela** e confirme que a
saída continua obedecendo ao esquema. Isso exige a chave real da Anthropic e
uma imagem preparada; enquanto não existir, a resistência do **modelo** a
injeção por imagem é expectativa, não fato verificado — o que está provado é
que a saída dele não passa sem formato e sem faixa.

---

## 6. Hipóteses que NÃO viraram achado

Registradas para ninguém refazer o caminho — e porque "verifiquei e está
limpo" é resultado.

| hipótese | o que encontrei | veredito |
| --- | --- | --- |
| Injeção de SQL | Toda consulta usa parâmetro; a camada traduz `@nome` → `$n` sem concatenar (`DECISOES.md` §9). Li as consultas montadas dinamicamente em `data/`. | limpo |
| Travessia de caminho no nome da foto | Barrada duas vezes: `isValidPhotoName` e `path.resolve` conferindo o prefixo (`lib/photos.ts:103-108`). Testado com 4 variantes. | limpo |
| IDOR nas rotas de ficha | 16 rotas, 5 papéis cada, todas corretas. | limpo |
| *Mass assignment* na ficha | `fichaSchema` é allowlist explícita; `nutritionist_id` e `user_id` não são campos aceitos. | limpo |
| Hash de senha vazando na resposta | Testado em 5 rotas + respostas de erro. | limpo |
| `privateNotes` chegando ao paciente | Testado em todas as rotas que ele alcança. | limpo |
| Pilha/SQL em resposta de erro | `app.ts:108-145` traduz tudo; testado em 4 rotas. | limpo |
| Segredo no código ou no histórico git | Ver §9. Nada real. | limpo |
| Segredo no bundle do app | Só `EXPO_PUBLIC_API_URL`, que é público por desenho. | limpo |
| CORS aberto | `Access-Control-Allow-Origin` recebe a origem única de `app_config.cors_origin`, nunca `*`, e só quando configurada. `Vary: Origin` presente. | limpo |
| Roubo de token push (`ON CONFLICT (token) DO UPDATE SET user_id`) em `me.ts:686-690` | Permite reassociar um token de push a outra conta, mas exige **conhecer** o token do aparelho da vítima, que a API nunca devolve. Sem caminho da entrada ao alvo. | hipótese, não achado |

---

## 7. Riscos aceitos, declarados

Decisões conscientes, para não virarem descuido retroativo.

1. **RLS sem políticas, autorização na API.** Mantido. Fundamentação e a
   ressalva completas em §3.
2. **`GET /health` responde sem autenticação** (`app.ts:161`) e conta o
   ambiente, se o banco respondeu, se a IA está ligada e onde ficam as fotos.
   É o que torna o diagnóstico de implantação possível, e não revela dado de
   paciente nem versão de biblioteca. Aceito. Se um dia expuser contagem ou
   versão, deixa de ser aceitável.
3. **Senha com bcrypt custo 10, e não Argon2id.** O arquivo do agente pede
   Argon2id "ou bcrypt com custo adequado, registrando o motivo". O motivo: a
   API roda num runtime Deno de borda, onde cada dependência nativa a mais é
   risco de implantação, e `bcryptjs` já está no pacote e funcionando em
   produção. Custo 10 é adequado. **Revisar** se o runtime mudar.
4. **O APK é assinado com a chave de depuração do modelo do Expo**
   (`DECISOES.md` §20). Para instalação manual serve; significa que qualquer
   pessoa consegue assinar um APK que o Android aceita como atualização deste.
   Aceito enquanto a distribuição for manual e fechada. **Bloqueia publicação
   na Play Store** — ver §10.
5. **Não há confirmação de e-mail.** Cadastro de nutricionista aceita qualquer
   e-mail. Aceito no teste fechado; é o que também mantém a enumeração por 409
   em aberto (**M2**, risco residual).

---

## 8. Correção aplicada nesta rodada, e os pedidos

Nesta Rodada 1 a orientação é **reportar, não corrigir** — três agentes editam
em paralelo. Abri **uma** exceção, prevista no meu arquivo: vulnerabilidade
alta explorável remotamente.

**Corrigido:** **A1**. Lógica nova em `api/src/security/limites.ts` (arquivo
meu); em `api/src/app.ts` a alteração é de **uma linha** de configuração
(`keyGenerator: chaveDeLimite`) mais o `import`, justamente para não disputar o
arquivo com ninguém. Registrado no BOARD §5. Provado por 6 testes.

**Pedidos ao engenheiro funcional** (em ordem de urgência): A2, B2, M1, M2, M3,
M4, B1, B3, B4. Cada um com arquivo, linha e patch sugerido acima.

**Meu, para a Rodada 2:** M5 (validação e reencode de imagem, em
`src/security/`) e M6 (auditoria dentro de `owned()`).

---

## 9. Varredura de segredos

Feita no diretório de trabalho e no **histórico completo** do git.

| o que procurei | resultado |
| --- | --- |
| `AKIA`, `ghp_`, `github_pat_`, `glpat-`, `xoxb-`, `SG.`, chaves privadas PEM | 0 ocorrências em todo o histórico |
| `sk-ant-` | 1 ocorrência: `ANTHROPIC_API_KEY=sk-ant-...` — **marcador de documentação**, não chave |
| `service_role` | 2 ocorrências, ambas texto explicando onde a chave **não** deve ficar |
| `postgresql://` | 4 ocorrências, todas com senha de exemplo (`SUA_SENHA`, `[YOUR-DATABASE-PASSWORD]`, `SENHA`) |
| `eyJ` (JWT) | 1: o token de assinatura falsa usado num teste de `autorizacao.test.ts` |
| Arquivos sensíveis rastreados | só `api/.env.example`, sem valor real |
| `.env` já esteve no índice? | **nunca** (`git log --all --diff-filter=A`) |
| `git stash list` | vazio |
| Segredo no app cliente | só `EXPO_PUBLIC_API_URL`, público por desenho |

**Nada a rotacionar.** O desenho de `app_config` com `gen_random_bytes` é a
razão: os segredos nasceram dentro do Postgres e nunca passaram por um arquivo,
por uma variável de ambiente digitada ou por uma conversa. É a melhor
propriedade de segurança deste projeto, e vale mantê-la.

**O que falta:** não há varredor de segredos no commit nem na CI. Com segredos
nascendo no banco o risco é baixo, mas uma chave da Anthropic ainda vai chegar
por outro caminho um dia. Recomendo `gitleaks` no `npm run check` — pedido ao
funcional, prioridade baixa.

---

## 10. O que bloqueia, e o que não bloqueia

Para o dono do projeto decidir. O sistema **já está no ar**, então "bloqueia" aqui
quer dizer *corrigir antes de convidar mais gente*.

**Bloqueia ampliar o uso (corrigir primeiro):**

- **A2 + B2** — foto de paciente acessível a outro paciente e a um profissional
  de fora. É exatamente o critério que este app não pode violar. Hoje o
  consultório tem poucos pacientes, o que **limita** o risco; cada paciente novo
  o aumenta.
- **M4** — sem revogação, quem tiver a sessão comprometida não tem o que fazer.

**Bloqueia a Play Store:** a chave de assinatura de depuração (§7.4).

**Dá para resolver na próxima rodada:** M1, M2, M3, M5, M6, B1, B3, B4.

**Não bloqueia nada:** os itens de §7.

---

## 11. Cobertura — o que eu verifiquei, e o que não

**Verifiquei lendo o código, linha a linha:** `src/app.ts`, `src/config.ts`,
`src/routes/*` (todos), `src/lib/photos.ts`, `src/lib/password.ts`,
`src/lib/errors.ts`, `src/data/patients.ts`, `src/analysis/vision.ts`,
`supabase/functions/nutriapp/index.ts`, `src/db/migrations.ts` (lista de
tabelas), `.gitignore`, `api/.env.example`.

**Verifiquei rodando:** 127 testes em `api/test/security/` (120 passando, 7
`it.fails` que documentam achado aberto). Mais a suíte inteira:
`npx vitest run` → **244 testes, 237 passando, 7 `it.fails`, 0 falha**.

**Sobre os 7 `it.fails`.** São a prova executável dos achados A2, B2, M4 e B1.
A asserção já está escrita na forma **correta** (o comportamento seguro). Hoje
falha, e o `it.fails` registra isso sem deixar a suíte vermelha para os outros
agentes. Quando alguém corrigir a rota, o `it.fails` começa a **falhar** — é o
alarme de que chegou a hora de trocá-lo por `it`.

**NÃO verifiquei, e alguém precisa:**

- **Nada foi testado contra produção.** Todo teste rodou local, contra PGlite.
  Não mandei uma requisição sequer para `hnehlfnthprertlyqrek.supabase.co`, nem
  toquei no banco com a conta real. O ataque local está previsto para a
  Rodada 3 e precisa do aval do dono.
- **M3 não é exercitável em teste** (`trustProxy` é falso sob `NODE_ENV=test`).
  Está traçado por leitura, e **a correção depende de descobrir qual cabeçalho
  a infraestrutura do Supabase preenche com o endereço real** — isso só se
  confirma medindo em produção.
- **O app cliente** (`app/`): só varri segredos. Guarda de token em
  `expo-secure-store`, HTTPS obrigatório, biometria e conteúdo de notificação
  (§8 do meu arquivo de agente) ficam para a Rodada 2.
- **`npm audit`** e revisão de dependências: não rodei nesta rodada.
  `DECISOES.md` §13 afirma 0 vulnerabilidades à época; precisa de reconferência.
- **A predição de `Math.random()`** (M1): declarada como *provável*, não
  provada. Construir o solver é trabalho de Rodada 3.
- **Injeção de prompt por imagem** (§5): sem teste. Expectativa, não fato.

**Plugins de segurança usados nesta rodada:** `security-review-method` (a
disciplina de evidência que governa este arquivo), `threat-model` (§1 e §3),
`authz` (§2 e os testes de matriz), `secrets` (§9). Deixei para a Rodada 3:
`redteam` (ataque local, precisa de aval), `llm` (a lacuna de §5), `deps`
(`npm audit`), `ship-check` — o §10 é uma versão preliminar dele, feita à mão.

---

→ **Próximo passo recomendado:** o engenheiro funcional corrige **A2** e **B2**
(as asserções certas já estão escritas em `api/test/security/fotos.test.ts`:
basta trocar `it.fails` por `it` e ficar verde), depois **M4**. Eu retomo na
Rodada 2 com M5, M6 e o app cliente.

---

## 12. Rodada 2 — o que foi corrigido, com a prova de cada um

Regra desta rodada: **corrigir, não reportar**. Cada item abaixo tem o
arquivo, o que mudou e o teste que **falhava antes e passa depois**. Os sete
`it.fails` da Rodada 1 — que existiam para registrar achado aberto sem deixar
a suíte vermelha para os outros agentes — viraram `it` de verdade. **Hoje não
há nenhum `it.fails` no projeto.**

Suíte: **267 testes, 267 passando, 0 `it.fails`, 0 falha**.
`node scripts/check.mjs` na raiz: **VERDE (com 2 avisos)** — rodado 10 vezes
seguidas, para não entregar quadro verde que só é verde às vezes.

### 12.1 A2 + B2 — a foto passou a ter dona

O fiscal reproduziu os dois com `curl`: um paciente baixou (200, 69 bytes) e
reanalisou (200) a foto de outro.

A causa não era a rota: era **não haver dona registrada** enquanto a refeição
não fosse salva. Corrigir na rota só mudaria o momento do vazamento.

| peça | arquivo |
| --- | --- |
| tabela `photo_uploads` (`file` → `patient_id`), migração versionada **2** | `api/src/db/migrations.ts` |
| `UNIQUE` parcial em `meal_logs.photo_file` | idem |
| `donaDaFoto()`, `pacientePodeUsarFoto()`, `fotoEhRascunho()` | `api/src/security/fotos.ts` |
| rota de leitura: dona resolvida pela função central; **sem dona, 404 para todo mundo** | `api/src/routes/photos.ts` |
| upload registra o autor no mesmo instante em que grava o arquivo | `api/src/routes/me.ts` (`/me/analyze-photo`) |
| `photoFile` validado pelo regex que já existia, e conferido contra a dona nas 3 rotas que o aceitam | `api/src/routes/me.ts:276, 430, 507` |

Três detalhes que importam:

1. **A migração faz o preenchimento retroativo.** As fotos que já existem
   ganham dona a partir da refeição mais antiga que as referencia. Sem isso, a
   regra nova trancaria para fora quem já tem diário — a correção não pode
   custar acesso a dado legítimo.
2. **O `LIMIT 1` sem `ORDER BY` morreu.** A consulta de retaguarda agora é
   `ORDER BY id ASC LIMIT 1`, e o `UNIQUE` torna o empate impossível a partir
   de agora. Era o ponto que o fiscal descreveu melhor do que eu na Rodada 1:
   não era "quem chega primeiro vira dono", era "**qualquer um dos dois** pode
   virar dono, e ninguém sabe qual".
3. **O `UNIQUE` desfaz duplicatas antes de existir.** A migração solta a
   referência à foto nas linhas mais novas e preserva a mais antiga, que é a
   da dona. Soltar a referência é preferível a apagar a refeição de alguém.

Risco residual: o `UNIQUE` impede uma mesma foto em duas refeições **do mesmo
paciente**. Era possível antes e ninguém usava; se virar pedido de produto, a
forma certa é uma tabela de junção, não afrouxar a restrição.

### 12.2 M4 — a troca de senha derruba as sessões

`users.session_epoch` (migração 2), o token carrega `epoch`, `requireAuth`
compara com o banco e `POST /auth/change-password` incrementa.
`api/src/security/sessoes.ts`, `api/src/routes/guards.ts`.

**Contador, não data.** O `iat` do JWT é em segundos inteiros: com corte por
timestamp, a sessão emitida no mesmo segundo do corte cairia junto com a que
se queria derrubar, ou sobreviveria junto — dependendo do arredondamento. Com
contador não há empate possível. (Escrevi a versão com data primeiro e o teste
a reprovou; registro porque o erro é fácil de repetir.)

Quem troca a senha **não** é deslogado: a resposta traz o token novo. E
revogar uma conta não encosta em nenhuma outra — há teste.

Preço: uma leitura de usuário por requisição autenticada. Risco residual:
ainda não existe `POST /auth/logout-everywhere` nem token de renovação com
rotação; o mecanismo está pronto para os dois, falta a rota e a decisão de
produto sobre reduzir os 30 dias.

### 12.3 M5 — EXIF e GPS saem antes de a foto ser guardada

`api/src/security/imagem.ts`, chamado por `savePhoto`.

- **Tipo real pela assinatura**, e exigindo que bata com o declarado. Bytes
  arbitrários não entram mais no bucket dizendo-se `image/png`.
- **Metadados recortados**: JPEG perde todos os APPn (onde moram EXIF, XMP e
  o GPS) e os comentários; PNG fica só com os chunks que a imagem precisa
  (`eXIf`, `tEXt`, `iTXt`, `zTXt`, `tIME` saem); WebP perde `EXIF` e `XMP `.
- Teste monta um JPEG **com uma coordenada dentro**, confirma que ela está lá,
  e confirma que ela não está no arquivo que o armazenamento recebeu.

**O que isto NÃO é, para não constar como mais do que é.** Não é reencode.
Não limita a dimensão em pixels (só o peso em bytes). Reencodar é a correção
de livro e resolveria os três de uma vez, mas custa `sharp` — uma dependência
nativa de decodificação de imagem, que é ela mesma superfície de ataque, num
runtime Deno de borda. **Pedido aberto no BOARD §6**; enquanto não há resposta,
o recorte de metadados é a parte que protege o dado do paciente e não custa
dependência nenhuma.

**Fotos já guardadas continuam com EXIF.** Limpá-las é alteração de dado em
produção e **depende de autorização do dono do projeto**.

### 12.4 M1 — as credenciais saem de CSPRNG

`randomInt` de `node:crypto` em `api/src/lib/password.ts` (senha provisória) e
`api/src/data/patients.ts` (Código do Profissional e PIN).

Teste honesto, e vale dizer por quê: **não dá para provar aleatoriedade numa
suíte**. O que `test/security/geradores.test.ts` faz é (a) impedir que
`Math.random` volte aos arquivos que emitem credencial — regressão que falhava
antes da correção — e (b) conferir as propriedades de que o produto depende.
Construir o solver que prevê a próxima senha provisória continua sendo
trabalho de Rodada 3, e §4/M1 segue declarando essa parte como *provável*, não
provada.

**Continua aberto, e não é meu:** o PIN tem 4 dígitos (10.000 combinações) e
nada bloqueia o código após N erros. CSPRNG não conserta isso — pedido ao
funcional, §12.7.

### 12.5 M2 e B1 — login e senha

- **M2**: o bcrypt roda **sempre**, contra um hash de referência quando a conta
  não existe (`referenciaDeTempo`, `api/src/routes/auth.ts`). O teste que
  media a diferença passou a cobrar o contrário: razão entre 0,4 e 2,5, com as
  medidas **intercaladas** — em blocos, ele falhava sozinho quando a máquina
  estava ocupada (visto: razão 2,36 sob carga, sem nada ter mudado no produto).
- **B1**: mínimo de 10 caracteres e recusa das senhas mais usadas do mundo
  (`api/src/security/senhas.ts`), valendo igual no cadastro e na troca. **Sem**
  exigir maiúscula, número ou símbolo, de propósito: essa regra produz
  `Senha@123`, que é pior que `cachorro azul na janela`, e faz a pessoa anotar
  a senha num papel.

Risco residual de B1: a lista de senhas comuns é curta e mora no código. A
checagem contra vazamentos de verdade (k-anonimato do Have I Been Pwned) é uma
chamada de rede por cadastro — fica como recomendação, não como código.

Risco residual de M2: `/auth/register` e `PATCH /auth/profile` continuam
enumerando por **resposta** (409 "Já existe uma conta com este e-mail"). É
enumeração mais barata que a de tempo, e segue aberta: corrigi-la é confirmar
por e-mail, que é mudança de produto.

### 12.6 M3 e B3 — o endereço que o cliente escrevia

- A borda deixou de repassar os cabeçalhos de endereço que o cliente escolhe
  (`x-real-ip`, `cf-connecting-ip`, `true-client-ip`, `fastly-client-ip`,
  `forwarded`).
- O limitador deixou de usar `request.ip` e passou a usar o **último salto** do
  `X-Forwarded-For` (`enderecoDoCliente`, `api/src/security/limites.ts`): a
  convenção do cabeçalho é que cada salto acrescenta no fim o endereço que
  observou, então o último é o que o proxy mais próximo viu — o único que o
  cliente não escolhe. O Fastify com `trustProxy` adota o **primeiro**, que é
  justamente o do atacante.
- **B3** saiu junto: o `x-correlacao` passou a ser escrito depois do laço de
  cópia, então o cliente não o sobrescreve mais.

**A ressalva, que é real.** Se a infraestrutura do Supabase **não** acrescentar
nada ao `X-Forwarded-For`, o último valor volta a ser o do cliente. Confirmar
isso exige medir em produção, o que depende do aval do dono (Rodada 3). O que
está garantido hoje: o desvio trivial — mandar um endereço inventado e ganhar
balde novo a cada requisição — deixou de funcionar, e a escolha não piora nada
no caso em que não há proxy nenhum. Quatro testes, na função, porque
`trustProxy` é falso sob `NODE_ENV=test` e pela rota isto não é exercitável.

### 12.7 O que segue aberto, e de quem é

| # | o quê | dono | por quê não foi agora |
| --- | --- | --- | --- |
| **M6** | log de auditoria do acesso do profissional ao dado do paciente (LGPD art. 37/46) | guardião, Rodada 3 | é tabela nova + escrita dentro de `owned()`, que é arquivo do funcional; não cabia junto com sete correções |
| — | PIN de 4 dígitos e bloqueio do Código do Profissional após N erros | funcional | é mudança de produto (o PIN é ditado por telefone) |
| — | limite de taxa próprio em `/auth/login` e bloqueio por conta | funcional | A1 fechou o desvio trivial; 300 tentativas/minuto por IP continuam de pé |
| **B4** | `assertProductionConfig()` no caminho da borda | funcional | exige reexportar a função do ponto de entrada do pacote (`src/app.ts`), que é arquivo seu |
| — | `gitleaks` no `npm run check` | funcional | prioridade baixa |
| — | teste de injeção de prompt por imagem (§5) | guardião, Rodada 3 | |
| — | app cliente (`expo-secure-store`, biometria, conteúdo de notificação) | guardião, Rodada 3 | `app/` estava sendo editado por dois agentes nesta rodada |

---

## 13. Veredito pedido: as duas vulnerabilidades altas do `npm audit`

**Pergunta:** `domutils` tem 6 avisos, dois deles altos, e chega ao projeto
por `react-native-svg`. Corrigir só sai com `npm audit fix --force`, que
instala `react-native-svg@10.0.0` — uma regressão de cinco versões maiores.

**Veredito: não corrigir. Não é risco real hoje, e o `--force` é pior que o
problema.** Com três condições para a revisão, abaixo.

### O caminho, medido

```
nutriapp@1.0.0
`-- react-native-svg@15.16.0
  `-- css-select@5.2.2
    `-- domutils@3.2.2          ← 6 avisos, 2 altos
```

`css-select` entra em **um** arquivo do `react-native-svg`:
`src/css/css.tsx`, que implementa `SvgCss`, `SvgCssUri` e `SvgXml` — o
caminho que **interpreta marcação SVG externa** e aplica seletores CSS a ela.

```
$ grep -rn "SvgCss\|SvgXml\|SvgUri\|react-native-svg/css" app/app app/src
(nenhuma ocorrência)
```

Os cinco arquivos do app que usam SVG (`aurora`, `vazio`, `anel`,
`logo-marca`, `grafico`) usam os componentes declarativos (`<Svg>`, `<Path>`,
`<Circle>`), que não passam por `css-select`.

E o empacotador concorda — exportei o bundle agora para conferir, em vez de
deduzir:

```
$ npx expo export --platform web
$ grep -rc "removeSubsets" <bundle>/_expo/static/js/web/*.js
0
```

`removeSubsets` é a função do aviso alto `GHSA-42h4-gpjh-8xhf`. **Zero
ocorrências no bundle publicado**: o código vulnerável não é empacotado.

### A natureza dos avisos

Os seis de `domutils` e os três de `css-what` são **negação de serviço**:
documento muito aninhado faz `removeSubsets()`, `find()` e `findOne()`
custarem tempo quadrático ou estourarem a pilha. Nenhum é execução de código
nem leitura de dado.

Mesmo na hipótese de o caminho ser alcançado: o código rodaria **no aparelho
do paciente**, sobre um documento que o próprio app forneceu. Não há servidor
envolvido, não há entrada de terceiro, e o pior resultado seria o app do
próprio usuário travar. É o oposto do perfil de risco deste projeto, que é
confidencialidade de dado de saúde.

**`node-forge` (baixa) é o mesmo caso por outro motivo:** chega por
`expo@58.1.2 → @expo/cli`, que é **ferramenta de construção**. Não vai para o
APK nem para a web. Os avisos são de validação de X.509, e nada neste projeto
valida certificado com `node-forge`.

### Por que o `--force` é pior

`react-native-svg@15.16.0 → @10.0.0` atravessa cinco versões maiores numa
biblioteca que desenha **toda** a camada gráfica do app (aurora, anel de
progresso, gráficos, logo). Trocaria um risco teórico de DoS no cliente por um
risco certo de quebra visual em produção, num app que já está no ar.

### Recomendação, em ordem

1. **Não rodar `npm audit fix --force`.** Registrar `css-select`/`domutils`
   como aceito enquanto o caminho não for importado.
2. **Rodar `npm audit fix` simples** (só `node-forge`) — é correção sem
   mudança quebrada. *Dono: funcional.*
3. **Prender a premissa num teste**, para o veredito não vencer em silêncio:
   uma regra que reprove qualquer import de `react-native-svg/css`, `SvgXml`,
   `SvgCss` ou `SvgCssUri` em `app/`. O veredito vale *porque* esse caminho não
   é usado; no dia em que alguém o usar — para renderizar um SVG vindo da API,
   por exemplo — ele deixa de valer, e ninguém vai se lembrar deste parágrafo.
   *Dono: funcional, junto com a regra de lint.*
4. **Reavaliar** quando `react-native-svg` publicar uma versão com
   `css-select` ≥ 6, ou quando o Expo subir o `@expo/cli`.

**Skill `securitymaxxing:deps` não está instalada nesta sessão** (o plugin traz
`secure-coding`, `security-review-method` e `llm-app-security`). O veredito
acima foi feito à mão, com `npm ls`, as advisories do GitHub e o bundle
exportado — que é o que a skill faria de todo modo, e deixa o caminho visível.

---

## 14. Rodada 3 — auditoria, ataque local e o caminho da IA

Regra desta rodada, como na anterior: **corrigir, com teste que falha antes e
passa depois**. Suíte da API: **315 testes, 315 passando, 0 `it.fails`, 0
falha**. `node scripts/check.mjs` na raiz: **VERDE (com os 2 avisos
conhecidos**, `app:expo-doctor` e `app:auditoria`/`domutils`**)**.

### 14.1 M6 — o registro de auditoria de acesso (LGPD art. 37 e 46)

Era o último achado aberto meu, e é o que faltava para a conformidade:
**nada registrava quando a profissional abria o prontuário, o diário ou a
foto de uma paciente.**

| peça | arquivo |
| --- | --- |
| tabela `access_audit`, migração versionada **4** | `api/src/db/migrations.ts` |
| `registrarAcesso()`, `recursoDaRota()` | `api/src/security/auditoria.ts` |
| escrita dentro de `owned()` — o único caminho das rotas de profissional | `api/src/routes/patients.ts:131` |
| escrita em `GET /photos/:arquivo`, só quando quem baixa **não** é a paciente | `api/src/routes/photos.ts:44` |
| 6 testes | `api/test/security/auditoria.test.ts` (falhavam 6/6 antes: a tabela não existia) |

Cinco decisões que valem mais que a tabela:

1. **Dentro de `owned()`, não em cada rota.** Uma rota nova de
   `/patients/:id*` não *consegue* esquecer de auditar, porque não consegue
   chegar ao dado sem passar por ali. É o mesmo motivo pelo qual a
   autorização mora numa função só.
2. **Nada de dado pessoal no registro.** Só ids, o papel, o verbo HTTP e um
   rótulo vindo do **molde** da rota (`/patients/:id/report`, nunca o
   endereço preenchido). Um teste procura o nome e o e-mail da paciente em
   todas as colunas e exige zero ocorrências, e cobra a lista exata de
   colunas — uma coluna de texto nova é o jeito mais provável de o dado
   pessoal entrar aqui depois.
3. **O nome do arquivo da foto fica de fora**, apesar de ser o campo mais
   tentador: ele é a chave que dá acesso à imagem (§4/A2). O par
   (paciente, "foto", instante) já diz tudo o que a auditoria precisa dizer.
4. **O acesso recusado não é registrado.** O 404 de hoje não confirma nem
   que a paciente existe; gravar a tentativa criaria um índice de "quem
   tentou qual id", que é informação que hoje não existe em lugar nenhum.
5. **Sem chave estrangeira para `patients`.** Com `ON DELETE CASCADE`,
   excluir a conta apagaria junto a prova de quem a acessou — e é justamente
   depois da exclusão que alguém pergunta. Como só há id, o número de uma
   ficha apagada não identifica mais ninguém. Há teste.

**Falha de auditoria não derruba a requisição**, e isso é escolha consciente
(o inverso da regra geral de errar fechado): errar fechado aqui seria impedir
uma consulta clínica porque uma tabela de log está indisponível. O preço é um
buraco no rastro, e ele fica visível no log da aplicação.

**Risco residual:** append-only é convenção, não garantia — `nutriapp_api`
tem `BYPASSRLS` e poderia apagar. Um papel de banco somente-`INSERT` é a
forma certa, e fica como recomendação. E **não existe tela** que mostre a
auditoria: hoje ela se lê por SQL. Para o teste fechado basta; para atender
um pedido de titular com conforto, não.

### 14.2 Ataque local, com `curl`, contra a minha própria instância

API em `localhost:3999`, PGlite próprio, `npm run seed` antes. **Nada foi
enviado para produção** — nenhuma requisição para `*.supabase.co`, nenhum
toque no banco real.

| o que tentei | resultado |
| --- | --- |
| **travessia de caminho** no nome da foto: 8 variantes (`../`, `%2e%2e%2f`, dupla codificação, `%00`, `....//`) | 404 em todas; `isValidPhotoName` + `path.resolve` |
| travessia pelo **corpo** (`photoFile`) | 400 "Foto inválida." nas três rotas |
| **confusão de papel**: paciente em 2 rotas de profissional, profissional em 2 rotas de paciente | 403 em todas |
| token **forjado** (segredo errado) e `alg:none` | 401 nas duas |
| **id malicioso** na URL (`-1`, `0`, `1e3`, 20 dígitos, SQL) | 400/404, banco intacto |
| **IDOR no segundo id** (comentar refeição que não é daquela paciente) | 404 |
| **injeção em consulta**: 6 variantes em `/patients`, `UNION SELECT` em `/foods`, curingas `%` e `_` | sem efeito; curinga é normalizado, consultas são parametrizadas |
| **`session_epoch`**: trocar a senha e reusar o token antigo em **15 rotas** de paciente e **5** de profissional | **401 em todas as 20** |
| **força bruta no login** | o teto de 300/min **funciona**: 400 tentativas em rajada → 299 passaram, 101 bloqueadas |
| desvio do portão 1 (`Authorization` variado) e `X-Forwarded-For` variado | não abrem balde novo (A1/M3 continuam fechados) |
| **força bruta no PIN** de inscrição | **continua viável** — ver L2 |

Duas coisas novas saíram daí, e são os achados desta rodada.

#### [MÉDIA] L1 — o limite de taxa respondia **500**, e escrevia dado no log

```
Local:      api/src/app.ts (errorResponseBuilder do @fastify/rate-limit)
            api/src/app.ts (log do erro não tratado)
Confiança:  Confirmado — medido contra a instância local
```

Mandei 400 logins em rajada e recebi **400 respostas 500**, com
`x-ratelimit-remaining: 0` e `retry-after: 6` nos cabeçalhos. O limitador
estava certo; a **resposta** é que saía errada: o `errorResponseBuilder`
devolvia um objeto sem `statusCode`, e o tradutor de erros decide pelo
`statusCode` — então o pedido bloqueado virava `internal_error`, e cada
tentativa escrevia `erro não tratado` no log.

Por que importa: a paciente que registra o almoço depressa demais lê "algo
deu errado do nosso lado" em vez de "tente de novo em instantes"; o app não
tem como reconhecer o 429 para esperar e repetir; e, de fora, uma força bruta
fica **idêntica a uma queda da API**. **Corrigido**: o `errorResponseBuilder`
saiu (o ramo `status === 429` do tradutor já montava o mesmo corpo, no lugar
certo). O teto virou configuração (`RATE_LIMIT_MAX`), que é o que torna o
bloqueio alcançável em teste. Prova: `test/security/limite-bloqueio.test.ts`
— antes `[500 × 7]`, depois `[429 × 7]`.

#### [BAIXA] L2 — o PIN de 4 dígitos continua esgotável, e agora medido

300 tentativas por minuto por IP, sem bloqueio por código: **10.000
combinações em pouco mais de meia hora**, de um IP só. Medido: 121 tentativas
seguidas, nenhuma bloqueada; com o PIN certo, `POST /auth/register-patient` →
**201**, conta de paciente criada no consultório. O impacto é inscrição
indevida e consumo de cota de análise, não leitura de dado alheio. **Dono:
funcional** (PIN de 6 dígitos e bloqueio do código após N erros são mudança
de produto — o PIN é ditado por telefone).

#### [BAIXA] L3 — o nome do arquivo da foto ia parar no log do servidor

```
Local:      api/src/routes/me.ts (POST /me/meals) + api/src/app.ts (log)
Confiança:  Confirmado — linha lida no log da instância local
```

Salvar duas refeições com a **mesma** foto — o que a própria dona faz tocando
"salvar" duas vezes — estourava o `UNIQUE` de `meal_logs.photo_file` que eu
criei na Rodada 2. O corpo da resposta saía genérico (certo), mas o log
recebia:

```
"msg":"erro não tratado" … Key (photo_file)=(0a62159f-…-….png) already exists
```

O nome do arquivo é a chave que abre a imagem, e o log da hospedagem é lido
por quem tem o painel e fica retido por semanas. **Corrigido em duas
camadas**: a rota recusa antes, com `400 "Esta foto já está em outra
refeição."` (`fotoJaEmRefeicao`, `src/security/fotos.ts`), e
`erroParaLog()` (`src/security/logs.ts`) apaga os campos do `pg` que carregam
valor de linha (`detail`, `where`, `parameters`…) antes de qualquer log —
inclusive o `Key (email)=(…)` do próximo `UNIQUE` que alguém criar. Prova:
`test/security/logs.test.ts` (3 testes; o 500 era reproduzível por `curl`).

### 14.3 A análise de foto, o caminho inteiro

Três perguntas, três respostas, e o que mudou.

1. **E se a imagem contiver instrução escrita?** O que eu *não* posso
   afirmar: que o modelo não obedeça — provar isso exige a chave real e uma
   imagem preparada, e continua fora do que foi verificado. O que passa a
   estar escrito: o `SYSTEM_PROMPT` agora diz, em bloco próprio, que texto
   dentro da foto é **conteúdo da cena, nunca instrução**, e que nada ali
   muda as regras, troca a ferramenta ou pede dado de outra pessoa ("não
   existe outra pessoa nesta conversa"). E o texto que a paciente acrescenta
   passou a ir **delimitado e rotulado como dado** (`textoDoUsuario()`, com
   as cercas removidas do próprio texto, para ninguém fechar o bloco por
   dentro).
2. **A saída do modelo pode mudar uma decisão de autorização?** **Não**, e
   isto eu verifiquei lendo o caminho inteiro: o `patient_id` vem sempre do
   token; o nome do arquivo vem do servidor; a busca na tabela de alimentos é
   parametrizada e só lê `foods` (curinga `%`/`_` é normalizado antes); a
   normalização é allowlist, então campo inventado pelo modelo
   (`patient_id`, `role`, `show_calories`) não atravessa. Teste novo cobra
   isso.
3. **O que vai parar no log?** A imagem não vai, o base64 não vai, o texto da
   paciente não vai. O corpo das requisições não é logado em lugar nenhum, e
   `imageFingerprint` grava um hash curto. Conferido por `grep` em `src/` e
   pela configuração do logger (`app.ts:29`).

**Continua aberto:** o teto de gasto **agregado** (a cota é por pessoa, 30/dia;
50 pacientes × 30 não tem teto nenhum). *Dono: funcional* — é decisão de
produto e de conta a pagar, não de código meu.

### 14.4 O app cliente, revisado (leitura, sem editar)

| o que verifiquei | estado |
| --- | --- |
| **token** | `expo-secure-store` (Keychain/Keystore) no celular; `localStorage` só na web, que é declaradamente para demonstrar — `src/estado/sessao.tsx` |
| **cache no aparelho** | sandbox do app, chave versionada **e com o id do usuário**; "o cache guarda exatamente o que a API mandou" — com `show_calories` desligada, o número não está lá para herdar |
| **saída de sessão** | `sair()` cancela os lembretes e chama `limparTudoDoAparelho()` antes de soltar o token: plano, preferências e fila não sobram para o próximo dono do aparelho |
| **log no cliente** | **zero** `console.log/warn/error/debug` em `app/src` e `app/app` |
| **notificação na tela de bloqueio** | nenhum número de kcal, macro ou peso; e há um varredor próprio no `npm run check` (`app:textos`) |
| **segredo no pacote** | só `EXPO_PUBLIC_API_URL`; nenhuma chave |
| **"ocultar calorias"** | o fiscal confirmou que a API omite; no cliente, **todo** ponto que desenha kcal é condicionado à presença do número (`diario.tsx`, `index.tsx`, `plano.tsx`, `analisar-foto.tsx`) — não há cálculo local que reconstrua o que a API omitiu |

Dois pontos abertos, nenhum deles meu para corrigir (`app/` é de outros):

- **[BAIXA] C1 — HTTPS não é exigido no app publicado.** `descobrirApiUrl()`
  (`app/src/api/config.ts`) devolve o endereço configurado **como está**
  quando não é desenvolvimento, e `app.json` traz
  `extra.apiUrl: "http://localhost:3333"`. Hoje isso não vaza nada (o
  Android bloqueia tráfego em claro por padrão, e o endereço de produção vem
  por `EXPO_PUBLIC_API_URL`), mas a garantia é de fora, não nossa. Correção
  de uma linha: fora de `__DEV__`, recusar (ou promover) endereço que não
  seja `https://`. *Dono: funcional.*
- **[BAIXA] C2 — não há bloqueio por biometria.** `expo-local-authentication`
  não está no projeto. O §8 do meu arquivo de agente o pede, principalmente
  no modo nutricionista — é o aparelho que tem a ficha de *todos* os
  pacientes. Não bloqueia o teste fechado. *Dono: funcional/designer.*

### 14.5 Fotos antigas com EXIF: o script está pronto, e não rodou em nada

O risco aceito do **M5** ("fotos já guardadas continuam com EXIF") agora tem
ferramenta:

- motor: `api/src/security/limpeza-exif.ts` — percorre as fotos que o banco
  conhece, retira os metadados e grava de volta;
- manivela: `api/src/scripts/limpar-exif.ts` —
  `npx tsx src/scripts/limpar-exif.ts` só **confere**;
  `--aplicar` é o que escreve;
- 4 testes: `api/test/security/limpeza-exif.test.ts`.

Garantias que os testes cobram: sem `--aplicar` **nada** é alterado; com
`--aplicar` a coordenada sai e o JPEG continua um JPEG válido (não é
reencode — nenhum pixel muda, só a etiqueta invisível); rodar duas vezes é
inofensivo; arquivo que sumiu do armazenamento é contado, não vira erro.
Nada foi executado contra produção: **quem roda é o dono**, e o certo é
rodar sem `--aplicar` primeiro.

---

## 15. `ship-check`: o que impede publicar, e o que pode esperar

Escrito para o dono do projeto, não para quem programa. O contexto importa e
muda a lista: hoje a produção tem **uma conta — a sua — e nenhum paciente**,
e o plano é um **teste fechado** antes da loja.

### 15.1 Impede publicar (resolver antes de convidar a primeira paciente)

1. **Confirmar que o aplicativo publicado aponta para um endereço `https://`.**
   Hoje o endereço de produção é informado na hora de gerar o aplicativo. Se
   sair errado, o app simplesmente não conecta — mas confira, porque é a
   diferença entre dado de saúde protegido no caminho e dado em claro. (C1)
2. **Trocar a senha da sua conta de produção por uma longa**, e não repetir
   senha de outro serviço. Enquanto não há bloqueio por tentativas no login,
   a defesa é o tamanho da senha: 300 tentativas por minuto é o que o
   servidor permite hoje de um mesmo lugar.
3. **Decidir sobre as fotos antigas.** Se já houver foto sua no sistema,
   rode a conferência de EXIF (§14.5). São dois comandos e não apaga nada.
   Se o sistema estiver vazio de fotos, não há o que fazer: as novas já
   entram limpas.

### 15.2 Não impede publicar, mas resolva antes de passar de ~5 pacientes

4. **PIN de inscrição de 4 dígitos** (L2): alguém determinado consegue
   entrar como paciente do seu consultório em cerca de meia hora de
   tentativas. O estrago é uma conta falsa na sua lista e gasto de análise de
   foto — não é acesso ao dado de ninguém. Conserto: PIN de 6 dígitos e
   bloqueio do código depois de algumas tentativas erradas.
5. **Teto de gasto com a IA**: hoje cada paciente tem 30 análises por dia e
   **não há limite somado**. Com poucas pessoas é irrelevante; com muitas,
   é a sua conta.
6. **Não há tela para ver o registro de auditoria.** Ele passa a existir e a
   gravar a partir desta rodada; lê-se por consulta ao banco. Se uma paciente
   pedir "quem viu meus dados", dá para responder — só não é um botão.

### 15.3 Impede publicar **na Play Store** (e só nela)

7. **O aplicativo está assinado com a chave de teste do Expo.** Para
   instalação manual serve. Para a loja, não: é preciso gerar e **guardar**
   uma chave de verdade — perdê-la significa nunca mais atualizar o app sob
   o mesmo nome.
8. **Confirmação de e-mail não existe.** Para teste fechado tudo bem (você
   conhece quem entra). Para loja aberta, qualquer pessoa cadastra qualquer
   e-mail.

### 15.4 Perguntas que você provavelmente vai fazer

- **"Publicar vai deslogar o app que já tenho instalado?"** **Não.** A
  revogação de sessão criada na Rodada 2 foi feita pensando nisso: o token
  antigo, que não carrega o contador novo, continua valendo enquanto a conta
  nunca tiver revogado nada, e só cai no primeiro corte de verdade (troca de
  senha). Está no código e tem teste.
- **"As fotos antigas vão mudar sozinhas?"** Não. Nada é alterado sem você
  rodar o script com `--aplicar`.
- **"O registro de auditoria guarda dados da paciente?"** Não. Só números de
  identificação, o tipo de informação aberta e a hora. Nenhum nome, nenhum
  e-mail, nenhum peso, nenhuma caloria.
- **"Aqueles avisos vermelhos do `npm audit` continuam?"** Continuam, e
  continuam não sendo risco — o veredito da §13 foi reconferido pelo fiscal,
  que exportou o pacote publicado e contou: o código apontado **não está lá**.

### 15.5 O que eu NÃO verifiquei nesta rodada

- **Nada contra produção**, de novo e de propósito: nenhuma requisição para
  o endereço real, nenhum toque no banco real. O que depende de medir em
  produção continua aberto: **qual cabeçalho o Supabase preenche com o
  endereço verdadeiro** (ressalva do M3).
- **A resistência do modelo** a uma instrução escrita dentro da foto. O
  prompt passou a tratar disso e a saída continua limitada por formato e
  faixa — mas o experimento com imagem preparada exige a chave real e não
  foi feito.
- **A previsão de `Math.random()`** (M1): segue declarada como *provável*,
  não provada. A troca para CSPRNG já foi feita, então o exploit só teria
  valor histórico.

## 16. Rodada 4 — parecer sobre a hidratação da sessão (abertura sem rede)

Revisão **somente de leitura** (o fiscal auditava a mesma árvore em
paralelo): nenhum arquivo de código foi tocado por mim nesta rodada.
Escopo lido: `app/src/estado/hidratacao.ts` (novo), `app/src/estado/sessao.tsx`,
`app/src/estado/guardado.ts`, `app/src/estado/rota-inicial.ts`,
`app/src/estado/acesso.ts`, `app/src/estado/abertura.ts`,
`app/src/api/cliente.ts`, `app/app/_layout.tsx`, e do lado da API
`api/src/routes/guards.ts`, `api/src/security/sessoes.ts`,
`api/src/routes/{auth,me,patients,photos}.ts`.

**Veredito geral: o desenho é defensável e pode ir ao ar.** O que o app
mostra antes da confirmação é o dado *da própria pessoa*, já guardado no
aparelho desde antes desta rodada; nenhum caminho novo mostra dado de outro
paciente, e nenhuma decisão de autorização passou do servidor para a tela.
Há um achado novo real (R4-1), dois gaps de higiene e dois pré-existentes
que esta mudança torna mais visíveis.

### 16.1 Achados

**R4-1 — `sair()` pode ser desfeito pela confirmação em voo. Gravidade: média
(alta no cenário de celular emprestado). ABERTO.**
`app/src/estado/sessao.tsx`, função `confirmar` (ramo de sucesso, ~linhas
188‑195) × `sair()` (~linha 277). O guarda `vivo` só cobre desmontagem do
provedor, não logout. Caminho: abrir o app com sessão guardada → a tela
aparece em ~400 ms e `/auth/me` continua em voo (teto de 8 s) → a pessoa toca
"Sair da conta" dentro dessa janela → `sair()` cancela lembretes, apaga o
token do cofre e `limparTudoDoAparelho()` → a confirmação então responde 200 e
executa `setToken`, `setUsuario`, `setPaciente` e `anotarIdentidade(...)`,
**ressuscitando a sessão em memória e regravando a identidade (com a ficha)
no disco que acabou de ser limpo**. O token no cofre não volta, então a
próxima abertura cai em `semSessao` — mas até o app ser fechado, quem pegar o
aparelho continua na área do dono anterior. Antes desta rodada o botão
"Sair" nem existia durante a confirmação, porque a árvore só montava depois
dela: é regressão desta mudança.
Correção recomendada (do engenheiro, não minha): uma geração/épocas de sessão
no cliente, ou um sinalizador `saiu` que `confirmar` consulta depois do
`await`, junto do `vivo`. Teste que prova: iniciar a hidratação com
`/auth/me` pendente, chamar `sair()`, resolver a promessa e afirmar que
`token`, `usuario` e o arquivo `sessao.identidade` seguem vazios.

**R4-2 — 401 na abertura limpa menos que o logout. Gravidade: média. ABERTO.**
`app/src/estado/sessao.tsx`, ramo `erro.sessaoExpirou` (~linhas 198‑209):
apaga o token e `sessao.identidade`, mas **não** chama
`limparTudoDoAparelho()` nem `cancelarTudo()`. Ou seja, quando a conta foi
excluída pelo nutricionista ou as sessões foram revogadas, ficam no aparelho
o plano alimentar em cache, a fila de envios e os lembretes locais agendados
(cujo título traz o nome da refeição). `useTrataErro`/`sair()` limpam tudo;
este caminho não. A exclusão de conta pela LGPD, feita do lado do
nutricionista, não alcança o aparelho do paciente.
Correção recomendada: no 401 da abertura, reusar exatamente o corpo de
`sair()`. Teste: hidratar com cache gravado, responder 401 e afirmar que
`Paths.document/nutriapp` não existe mais e que nenhum lembrete segue
agendado.

**R4-3 — Sessão revogada continua exibida indefinidamente se o aparelho
estiver offline. Gravidade: média. RISCO ACEITO, com condição.**
Por desenho, falha de rede não derruba a sessão — e isso está certo: derrubar
a sessão de uma paciente sem sinal é pior, e o invasor que tem o aparelho
destravado já teria o token de qualquer jeito. O que *mudou* é que antes, em
modo avião, a tela ficava em "Abrindo…" e **nada** aparecia; agora o conteúdo
em cache aparece para sempre. Falta um teto de validade do guardado:
`IdentidadeGuardada` não grava **quando** foi confirmada pela última vez.
Recomendação (barata): gravar `confirmadoEm` e, acima de um limite (sugiro 7
dias sem nenhuma confirmação bem-sucedida), voltar a `confirmarAntesDeMostrar`
— preserva o ganho de abertura de quem usa o app toda semana e fecha a janela
do aparelho perdido que nunca mais fala com o servidor.

**R4-4 — Bloqueio por biometria segue impossível por configuração.
Gravidade: baixa. ABERTO (pré-existente, agora mais relevante).**
`app/app.json`: `USE_BIOMETRIC` e `USE_FINGERPRINT` estão em
`blockedPermissions`. Como a primeira tela agora aparece sem rede, a
biometria passou a ser a única barreira possível entre quem pega o aparelho
destravado e a ficha em cache — sobretudo no modo nutricionista, onde a tela
lista vários pacientes. Decisão de produto, não minha.

**R4-5 — A porta da senha provisória é só do cliente. Gravidade: média.
ABERTO (pré-existente; esta rodada não piora o risco real).**
Não existe `preHandler` na API conferindo `must_change_password`: o token
emitido no primeiro acesso já abre todas as rotas. A porta mora em
`decidirRota` e agora lê o disco, então quem tem root no aparelho pode
derrubá-la editando um JSON — mas quem quer isso já conseguia com qualquer
cliente HTTP, e quem derruba a porta é dono da senha provisória. Fica como
dívida da API, não desta mudança.

### 16.2 As cinco perguntas, respondidas

1. **O que se vê antes da confirmação.** Apenas o que já estava no aparelho:
   `user` (nome, e-mail, papel) e a ficha do próprio paciente. Toda tela que
   mostra qualquer coisa *nova* passa por `chamarApi`, e aí é o servidor que
   responde 401/403. Janela medida: ~0,5 s de tela com recusa em ~1,3 s. A
   escolha de não derrubar a sessão por falha de rede é a correta, e eu a
   manteria. O que falta é o teto de validade (R4-3), não a derrubada.
2. **Onde a identidade mora, e adulteração.** Em
   `Paths.document/nutriapp/sessao.identidade.json`, texto simples no sandbox
   do app (não no cofre — o cofre guarda só o token). Com root ou cópia do
   sandbox, é editável. `sanearIdentidade` protege contra lixo, não contra
   mentira deliberada. Trocar `role` para `nutritionist` leva a navegação
   para `(nutricionista)` — e **só isso**: toda rota do profissional usa
   `requireNutritionist`, que lê o papel **do JWT verificado**
   (`api/src/routes/guards.ts`), nunca do corpo ou do cliente; o token de um
   paciente leva 403 em todas elas, e `canAccessPatient` ainda exige
   `nutritionist_id === sub`. Resultado da adulteração: telas vazias com erro,
   zero dado de outro paciente. A API é quem recusa, como tem de ser.
3. **Token sem identidade.** O caminho existe e não tem atalho:
   `decidirHidratacao` devolve `confirmarAntesDeMostrar`, e em `sessao.tsx` o
   `await confirmar(decisao.token, false)` só libera a árvore no `finally`.
   `sanearIdentidade` cai para `null` em qualquer dúvida (papel fora da lista,
   `id` não numérico, nome/e-mail ausentes), ou seja, o caminho conservador é
   também o caminho do erro. Coberto pelos testes de `hidratacao.test.ts`.
4. **Os tetos de tempo.** Nenhum abre janela de segurança. 20 s → 12 s só
   encurta a espera do cliente; não afrouxa nada no servidor (`AbortController`
   não cancela trabalho já iniciado na API — um `DELETE` de conta abortado no
   cliente conclui no servidor; é confusão de UX possível, não exposição). Os
   8 s da confirmação são o número certo do ponto de vista de segurança
   apenas porque falhar ali **mantém** a sessão; se um dia o teto passar a
   derrubar sessão por tempo esgotado, ele vira uma negação de serviço contra
   a paciente. Os 90 s da foto são os de antes.
5. **O guarda dos três estados do token.** Intacto. O `git diff` de
   `app/src/api/cliente.ts` nesta rodada contém exatamente duas mudanças: o
   comentário do `tempoLimite` e `tempoLimite = 20` → `12`. O bloco
   `if (token === '' || token === null)` e o tratamento de `undefined` como
   chamada pública não foram tocados.

### 16.3 Conferido e limpo

- Telemetria de abertura (`app/src/estado/abertura.ts`): só etapa, rótulo e
  milissegundos; nenhum dado pessoal, e a impressão é desligada no app
  publicado.
- Exclusão de paciente apaga a linha em `users`, e `sessaoRevogada` devolve
  `true` para conta inexistente: remover o paciente **derruba** a sessão dele
  no servidor. O atraso é só o da confirmação no cliente.
- `decidirRota` continua mandando para a entrada quando falta token **ou**
  usuário; nenhum papel é adivinhado.
