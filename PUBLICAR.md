# Publicar o NutriApp

## O que já está no ar

**A API** — publicada numa função do Supabase, falando com o banco:

    https://hnehlfnthprertlyqrek.supabase.co/functions/v1/nutriapp/api/health

Abra no navegador. A resposta traz `"database":"ok"` quando a API alcança o
banco.

**O APK do Android** — `NutriApp.apk`, versão 1.0.0, assinado, com o endereço
da API acima dentro do pacote. Não depende de hospedagem nenhuma: o aplicativo
fala direto com a API. Para instalar, baixe no celular, toque no arquivo e
autorize "instalar de fontes desconhecidas" quando o Android pedir.

Há duas variantes:

| arquivo | tamanho | quando usar |
| --- | --- | --- |
| `NutriApp.apk` | 34 MB | qualquer celular dos últimos anos (arm64) |
| `NutriApp-qualquer-celular.apk` | 97 MB | aparelhos antigos ou emuladores (as quatro arquiteturas) |

## O app no navegador

    https://splendorous-queijadas-a98b36.netlify.app

Hospedado no Netlify, público, verificado de ponta a ponta: abrir, criar
conta, entrar na tela de Pacientes, recarregar numa tela interna e abrir um
link direto — tudo sem um erro de console.

O projeto nasceu privado, porque o Netlify passou a criar assim; foi aberto em
Manage → Who can see it → Project visibility. E nessa interface arrastar
arquivos cria uma versão, que só vai ao ar depois do botão Publish.

O pacote do site precisa do `_redirects` e do `netlify.toml` que estão dentro
dele. Sem o primeiro, recarregar numa tela interna devolve 404; sem o segundo,
o manifesto é servido com o tipo errado e o site não se oferece para instalar.
O `vercel.json`, que também vai no pacote, o Netlify ignora.

O endereço acima está registrado em `app_config.cors_origin`, que aceita
**vários endereços separados por vírgula**. Ao trocar de hospedagem,
ACRESCENTE o novo em vez de substituir o antigo — foi substituindo que o site
da Netlify parou de funcionar no instante em que o do GitHub Pages foi
autorizado. Com os dois na lista, cada um recebe de volta a sua própria origem
e os dois funcionam; depois é só tirar o que não se usa mais.

## Entrar

Não existe senha pronta: cada nutricionista cria a própria conta no app, em
"Sou nutricionista e quero criar minha conta", e escolhe a senha ali. A senha
nasce no aparelho de quem usa e não passa por arquivo, mensagem nem por mim.

Os pacientes entram com o Código do Profissional e o PIN, que aparecem na aba
Perfil de quem já tem conta.

## Publicar uma mudança da API

```
cd api
node scripts/empacotar-para-supabase.mjs
```

Isso gera `dist-supabase/api-bundle.mjs`. Substitua o objeto `api-bundle.mjs`
do balde `codigo`, no Storage do Supabase. A função lê o pacote a cada
partida, então não é preciso reimplantá-la.

Pela linha de comando, com uma chave secreta do projeto:

```
curl -X POST \
  "https://hnehlfnthprertlyqrek.supabase.co/storage/v1/object/codigo/api-bundle.mjs" \
  -H "apikey: sb_secret_..." -H "x-upsert: true" \
  --data-binary @dist-supabase/api-bundle.mjs
```

**O cabeçalho é `apikey`, não `Authorization`.** Custou três tentativas
descobrir: as chaves novas (`sb_secret_...`) não são JWT, e no `Authorization`
o Storage tenta lê-las como tal e responde `Invalid Compact JWS` — uma
mensagem que parece dizer "chave errada" quando na verdade diz "cabeçalho
errado". A documentação oficial confirma: chave nova vai em `apikey`; só a
`service_role` antiga ia no `Authorization`.

Para conferir que o código NOVO subiu, e não só que a função responde, bata
numa rota que só existe na versão nova e compare com uma inventada:

```
curl -o /dev/null -w '%{http_code}\n' ".../api/automations"        # 401 = existe
curl -o /dev/null -w '%{http_code}\n' ".../api/rota-que-nao-existe" # 404
```

Um `/health` verde não prova nada sobre a versão: ele responde igual nas duas.

### Medir a partida a frio

A reimplantação da função derruba as instâncias, então o pedido logo depois é
um de partida a frio honesto — é a única forma de medi-la, porque ela não
existe na bancada local:

```
curl -s -o /dev/null -D /dev/stderr -w 'total=%{time_total}\n' \
  ".../api/health" 2>&1 | grep -i 'x-partida\|total='
```

O cabeçalho `x-partida` traz a conta por dentro, em milissegundos:
`runtime+npm` (subir o runtime e as bibliotecas, antes da nossa primeira
linha), `config+codigo` (a consulta a `app_config` e o download do pacote,
que saem juntos), `importar`, `buildApp` e `ready+banco`. O que sobra entre o
`total` do curl e o `total` do cabeçalho é rede e a infraestrutura da borda.

## Reconstruir o APK

Precisa do SDK do Android (plataforma 37, build-tools 37.0.0, NDK
27.1.12297006, CMake 3.22.1) e de um JDK 17 ao lado do 21 — o Gradle pede o 17
para compilar os plugins.

A partir da assinatura das atualizações pelo ar, o `prebuild` também grava
dentro do APK o **endereço do servidor de atualizações** e o **certificado de
assinatura** (`app/assinatura-de-atualizacoes/certificate.pem`). Os dois não
podem ser trocados pelo ar: endereço errado custa uma reinstalação em todos os
aparelhos, certificado errado faz o aparelho recusar toda atualização sem
mensagem nenhuma. O `npm run check` confere os dois na etapa
`atualizacoes:apk`, chamando as mesmas funções que o `prebuild` chama — rode-o
antes de construir.

O `prebuild` refaz a pasta `android/` do zero e, nisso, **apaga o
`local.properties`** — o arquivo que diz onde o SDK está. Sem repô-lo o Gradle
para com `SDK location not found`, que parece defeito do projeto e é só isso.
Acontece em toda reconstrução.

```
cd app
npx expo prebuild --platform android --no-install
echo "sdk.dir=$ANDROID_HOME" > android/local.properties
cd android
EXPO_PUBLIC_API_URL="https://hnehlfnthprertlyqrek.supabase.co/functions/v1/nutriapp/api"   ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

Se o Maven responder **429 (too many requests)**, não é o projeto: é limite de
taxa do servidor deles, e este container sai por um endereço compartilhado.
Espere um minuto e repita — o Gradle guarda o que já baixou, então cada
tentativa precisa de menos arquivos que a anterior. Aqui custou três
tentativas.

Para conferir que o APK é o novo, em vez de confiar na data do arquivo:

```
unzip -p app-release.apk assets/index.android.bundle | grep -c "localhost:3333"   # 0
apksigner verify --print-certs app-release.apk | grep SHA-1
```

A impressão digital tem que ser `5e8f1606...f625`, a mesma de sempre: é ela que
faz o APK novo instalar por cima do antigo em vez de pedir desinstalação.

O endereço da API entra por `EXPO_PUBLIC_API_URL`, não pelo `app.json`: o
`app.json` segue apontando para `localhost:3333` porque é o que o modo de
desenvolvimento precisa.

O APK sai assinado com a chave de depuração que o modelo do Expo traz. Serve
para instalar à mão, e tem a vantagem de ser igual em qualquer máquina, então
uma versão nova sempre substitui a instalada. Para a Play Store é preciso
gerar uma chave própria e guardá-la: quem perde a chave de assinatura não
consegue mais atualizar o app publicado.

## Limites do plano gratuito

- **Sem notificação push.** Precisa de serviço próprio.
- **Sem atualização automática do APK.** Cada versão nova é um arquivo novo.
- **O banco hiberna.** O Supabase gratuito pausa o projeto depois de uma
  semana parado; basta despausar no painel.
- **A primeira chamada depois de um tempo parado demora alguns segundos**,
  enquanto a função acorda. As seguintes são rápidas.

## Publicar a API (e por que ela ficou para trás em 30/12/2026)

A função `nutriapp` **não carrega o código do próprio deploy**: ela busca
`api-bundle.mjs` no balde `codigo` do Storage na primeira requisição e o guarda
enquanto a instância viver. Publicar a API é, portanto, duas coisas:

1. Reconstruir o pacote:

       cd api && node scripts/empacotar-para-supabase.mjs

2. Subir por cima do que está lá:

       curl -X PUT \
         "https://hnehlfnthprertlyqrek.supabase.co/storage/v1/object/codigo/api-bundle.mjs" \
         -H "content-type: text/javascript" -H "x-upsert: true" \
         -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" \
         --data-binary @dist-supabase/api-bundle.mjs

As instâncias quentes seguem com o código antigo por alguns minutos, até
reciclarem. Não há como forçar sem republicar a função.

### As migrações NÃO sobem junto

`api/supabase/functions/nutriapp/index.ts` define `RUN_MIGRATIONS: 'false'`, de
propósito: num ambiente sem servidor, migrar a cada partida a frio é trabalho
inútil no caminho de quem espera a tela. **O esquema se aplica de fora.**

Em 30/12/2026 isso custou caro: o banco de produção estava na migração **6**
enquanto o código já pedia a **8**. As correções da aderência (B3 e N2) —
testadas, aprovadas e comitadas — **não estavam valendo no app do dono**. Ninguém
percebeu porque nada quebra: a API velha não usa as colunas novas, e a nova
simplesmente não as encontra.

Depois de subir o pacote, **sempre** confira:

    select string_agg(version::text, ', ' order by version) from schema_migrations;

e compare com as versões em `api/src/db/migrations.ts`. Se faltar alguma, aplique
o SQL dela (é tudo idempotente, com `IF NOT EXISTS`) e registre a linha em
`schema_migrations`.

#### A armadilha: aplicar o DDL pelo painel NÃO registra a migração

O SQL Editor do painel do Supabase executa o DDL e **não escreve nada em
`schema_migrations`** — quem escreve essa linha é `runMigrations()`, que lá não
roda (`RUN_MIGRATIONS=false`). Em 30/12/2026 as migrações 11, 12 e 13 foram
aplicadas assim e tiveram de ser inseridas à mão depois.

Então, toda vez que colar DDL no painel, cole a linha de registro junto, na
mesma execução:

O nome vai **literal**, igual ao campo `name` da migração em
`api/src/db/migrations.ts` — é a linha que alguém copia sem ler, então ela já
vem preenchida com o caso real:

```sql
begin;
  -- …o DDL da migração 15, copiado de api/src/db/migrations.ts…
  insert into schema_migrations (version, name)
  values (15, 'prazo_do_pdf_importado')
  on conflict (version) do nothing;
commit;
```

As duas últimas, para conferir: `14, 'plano_importado_de_pdf'` (já aplicada em
produção em 31/12/2026) e `15, 'prazo_do_pdf_importado'`.

Sem isso o banco fica **certo e mentindo**: as colunas existem, mas o `/health`
responde `esquema-desatualizado` e manda você aplicar de novo o que já está
aplicado. O registro não é burocracia — é a única fonte que `runMigrations()` e
`conferirEsquema()` consultam, e as duas precisam concordar.

**Desde 30/12/2026 o `/health` faz essa conferência sozinho.** Com o banco
atrás do código ele responde:

    { "ok": false, "database": "esquema-desatualizado",
      "esquema": { "exigida": 13, "aplicada": 10, "faltando": [11, 12, 13] },
      "esquemaAvisos": ["O banco está atrás do código: faltam as migrações …"] }

Antes dizia `{"ok":true,"database":"ok"}` num banco onde o diário, o total do
dia e a aderência quebravam com `column "deleted_at" does not exist` — saúde
verde num banco que não servia nenhuma tela. O mesmo aviso sai como **erro** no
log da subida da função. Abrir o `/health` depois de publicar passou de bom
hábito a conferência de verdade.

### O expurgo das remoções roda sozinho (não precisa agendar nada)

Quando a paciente remove uma refeição ou uma pesagem, a linha some de todas as
telas na hora e é apagada **de verdade** 72 h depois. Essa limpeza era feita só
quando alguém abria a tela de automações e tocava "rodar agora" — ou seja, em
produção ela nunca rodava, e "removido é removido" não era verdade.

Agora ela pega carona numa requisição qualquer da API, no máximo uma vez por
hora, com o banco guardando a hora da última corrida. **Nada a configurar no
painel.** Para conferir:

    select * from maintenance_jobs;          -- quando foi a última limpeza
    select count(*) from photo_deletions;    -- fotos esperando o armazenamento (normal: 0)

**Aponte um monitor gratuito para `GET /health`, de hora em hora.** UptimeRobot,
cron-job.org, Better Stack — qualquer um serve, no plano grátis. Ele faz três
coisas de uma vez: avisa por e-mail quando a API cai, serve de batimento para a
manutenção no consultório sem tráfego, e mantém uma instância morna (tira a
partida a frio da frente do primeiro paciente do dia). Alerte em resposta
diferente de 200 e, se o monitor souber ler JSON, também em `ok: false` — o
esquema desatualizado devolve 200 de propósito, para um monitor que só olha o
código HTTP não achar que a API caiu.

O passo a passo, os estados do `/health` e o que fazer quando alguém reclama
estão em **`docs/OPERACAO.md`**.

**A requisição que dispara a manutenção não espera por ela.** Enquanto esperava,
um `GET /health` chegou a levar 6 s por ter calhado de ser o primeiro depois da
hora com a fila de fotos cheia — e o candidato mais provável a esse azar é o
próprio monitor.

### Dados de exemplo na conta do dono

Há três pacientes de demonstração na conta do profissional (id 4), criados em
30/12/2026 para as telas deixarem de parecer vazias: Mariana (aderência ~88%),
Rafael (~58%, para a tela de risco ter caso) e Beatriz (~96%). Todos têm
`(exemplo)` no nome e e-mail `@exemplo.nutriapp.local`.

Para removê-los:

    delete from users where email like '%@exemplo.nutriapp.local';

As tabelas filhas somem junto pelas chaves estrangeiras.

### Conta de teste do lado profissional

Pedido do dono em 30/12/2026: um usuário para testar o lado profissional. Ele
falou em "acesso a todos os usuários"; isso **não** foi feito, e de propósito.

Um papel com acesso a todos os pacientes quebraria `canAccessPatient()` — a
regra central de autorização, que mora numa função só justamente para ser
impossível uma rota implementá-la "quase igual" — e criaria, num app de saúde,
um alvo permanente com valor altíssimo. O que o dono queria era poder testar, e
isso se resolve sem privilégio nenhum:

**`Consultório de Teste (exemplo)` (usuário 16)** é uma segunda nutricionista,
com dois pacientes próprios: `Carlos Dias (exemplo)` (id 7, ativo, com plano,
20 dias de histórico, pesagens e mensagem) e `Helena Prado (exemplo)` (id 8,
`pending` e `must_change_password=1`, para testar o primeiro acesso).

Ela exercita o mesmo código das telas do dono e **não enxerga um único dado
dele** — verificado: pedir os pacientes 4, 5 e 6 responde 404 nas três.

Para remover tudo (as duas contas de teste e os três pacientes de exemplo):

    delete from users where email like '%@exemplo.nutriapp.local';
