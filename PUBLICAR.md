# Publicar o NutriApp na Vercel (de graça)

Dois projetos na Vercel, saídos do **mesmo repositório**:

| Projeto | Pasta raiz | Vira |
|---|---|---|
| `nutriapp-api` | `api` | a API (`https://nutriapp-api.vercel.app`) |
| `nutriapp` | `app` | o site/app (`https://nutriapp.vercel.app`) |

O banco continua no Supabase, que já está de pé: o esquema, os 73 alimentos, a
conta do profissional e o bucket das fotos já estão lá. A Vercel só roda o
código.

---

## Antes de começar: a senha do banco

Você precisa de uma coisa que só aparece no painel do Supabase e que eu não
consigo pegar daqui: **a senha do banco**.

1. Abra <https://supabase.com/dashboard> e entre no projeto **NewAppForNutri**.
2. Clique em **Connect** (botão no topo).
3. Escolha a aba **Transaction pooler** — é a porta **6543**, não a 5432.
   Função em nuvem abre e fecha conexão o tempo todo; a conexão direta não
   aguenta isso, o pooler sim.
4. Copie a linha inteira. No seu projeto ela é exatamente esta:

   ```
   postgresql://postgres.hnehlfnthprertlyqrek:[YOUR-DATABASE-PASSWORD]@aws-2-us-east-1.pooler.supabase.com:6543/postgres
   ```

5. Troque `[YOUR-DATABASE-PASSWORD]` — **os colchetes também** — pela senha do
   banco. O resto fica igual. Se você não sabe qual é a senha:
   **Settings → Database → Reset database password**.

   A senha vai direto do painel do Supabase para o campo da Vercel. Ela não
   precisa passar por lugar nenhum no meio: nem por arquivo, nem por conversa,
   nem por mensagem.

Guarde essa linha. Ela é a `DATABASE_URL` do passo 2.
**Ela não vai no app, não vai no git, não me mande por mensagem.**

---

## Passo 1 — criar o projeto da API

1. Entre em <https://vercel.com> com a conta do GitHub.
2. **Add New → Project** e escolha o repositório `NewAppForNutri`.
3. Em **Root Directory**, clique em *Edit* e escolha a pasta **`api`**.
   Isto é o mais importante da tela — sem isso a Vercel tenta construir o
   repositório inteiro e falha.
4. **Framework Preset**: *Other*. Deixe os comandos como vieram: o
   `api/vercel.json` já diz o que fazer.
5. **NÃO clique em Deploy ainda.** Abra **Environment Variables** e siga o
   passo 2.

## Passo 2 — as variáveis da API

Marque as três caixas (*Production*, *Preview*, *Development*) em cada uma:

| Nome | Valor |
|---|---|
| `DATABASE_URL` | a linha do pooler (porta 6543) do passo anterior |
| `DATABASE_POOL_MAX` | `1` |
| `JWT_SECRET` | um valor longo e aleatório — veja abaixo |
| `RUN_MIGRATIONS` | `false` |
| `NODE_ENV` | `production` |
| `CORS_ORIGIN` | deixe em branco por enquanto; preenche no passo 5 |

Para gerar o `JWT_SECRET`, rode isto no seu computador e cole o resultado:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Esse segredo assina as sessões. Se ele vazar, qualquer pessoa consegue entrar
como qualquer usuário. Com menos de 32 caracteres a API **se recusa a subir**
em produção, de propósito.

Opcionais, só se você for usar:

| Nome | Para quê |
|---|---|
| `ANTHROPIC_API_KEY` | ligar a análise de foto de verdade (sem ela o app avisa que está em modo simulado) |
| `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` | guardar as fotos no Supabase Storage |

**Sobre as fotos:** o disco da Vercel é só de leitura. Sem essas duas
variáveis do Supabase, a análise por foto não consegue salvar nada em
produção. O registro manual e por texto funcionam do mesmo jeito. O bucket
`refeicoes` já existe no seu Supabase.

Agora sim: **Deploy**.

## Passo 3 — conferir que a API subiu

Abra, no navegador, o endereço do projeto + `/health`:

```
https://nutriapp-api.vercel.app/health
```

Você tem de ver:

```json
{"ok":true,"env":"production","database":"ok","aiEnabled":false,"photos":"disco"}
```

O que olhar:

- `"database":"ok"` — a API falou com o Supabase. Se vier `"erro"`, a
  `DATABASE_URL` está errada: confira que é a porta **6543** e que a senha
  está no lugar de `[YOUR-PASSWORD]`.
- `"ok":true` — tudo de pé.

Anote esse endereço. É a `EXPO_PUBLIC_API_URL` do passo seguinte.

## Passo 4 — criar o projeto do app

1. **Add New → Project**, mesmo repositório.
2. **Root Directory**: a pasta **`app`**.
3. **Framework Preset**: *Other*.
4. Em **Environment Variables**, uma só:

   | Nome | Valor |
   |---|---|
   | `EXPO_PUBLIC_API_URL` | o endereço da API, **sem barra no fim** — `https://nutriapp-api.vercel.app` |

   O prefixo `EXPO_PUBLIC_` significa que esse valor **vai junto no código que
   roda no navegador**. É por isso que ali só entra o endereço da API, nunca
   uma chave. Todo segredo fica no projeto da API.

5. **Deploy**.

## Passo 5 — ligar os dois (CORS)

Agora o app tem um endereço. Volte ao projeto **da API**:

**Settings → Environment Variables → `CORS_ORIGIN`** = o endereço do app,
sem barra no fim:

```
https://nutriapp.vercel.app
```

Mudar variável não republica sozinho: vá em **Deployments**, no último, menu
`···` → **Redeploy**.

Esse campo é o que diz ao navegador quais sites podem falar com a sua API.
Deixar em branco não "libera geral" — a API simplesmente não manda os
cabeçalhos, e o navegador bloqueia o login.

## Passo 6 — entrar

Abra o endereço do app no celular e entre com a conta que já está criada no
banco de produção:

- **E-mail:** `profissional@nutriapp.app`
- **Senha:** mandei na conversa, fora do repositório. Senha não entra em
  arquivo versionado — quem clona o projeto leria junto.

**Troque essa senha assim que entrar**, em **Perfil → Trocar senha**. Na mesma
aba dá para trocar o e-mail para o seu.

## Passo 7 — instalar na tela de início

O site é um PWA: dá para instalar e ele abre sem a barra do navegador, com
ícone próprio.

- **Android (Chrome):** menu `⋮` → *Instalar aplicativo* (ou *Adicionar à tela
  inicial*). Costuma aparecer sozinho uma barra oferecendo.
- **iPhone (Safari):** botão de compartilhar → *Adicionar à Tela de Início*.
  No iPhone **tem de ser o Safari** — Chrome e Firefox lá não instalam.

---

## E o APK, o app de verdade da Play Store?

O PWA resolve o uso diário sem custo nenhum. O aplicativo instalável de
verdade (`.apk` / `.aab`) sai do mesmo código, pelo EAS Build da Expo, que tem
camada gratuita com fila:

```bash
cd app
npx eas-cli login
npx eas-cli build:configure
npx eas-cli build --platform android --profile preview
```

O `--profile preview` gera um `.apk`, que instala direto no celular. Para a
Play Store é `--profile production`, que gera `.aab`, e aí entra a taxa única
de 25 dólares da conta de desenvolvedor do Google — o único custo que existe
nesse caminho.

Antes de rodar, ponha a `EXPO_PUBLIC_API_URL` no `app/eas.json`, dentro do
perfil, em `"env"`: o build nativo não enxerga as variáveis da Vercel.

## O que não dá para fazer de graça

- **Notificação push** — precisa de serviço próprio; hoje o app não tem.
- **Função acima de 60 segundos** — é o teto do plano gratuito da Vercel. A
  análise de foto no app espera até 90 segundos; se a foto demorar demais, lá
  ela corta antes.
- **Banco sempre acordado** — o Supabase gratuito pausa o projeto depois de
  uma semana parado. Basta abrir o painel e despausar.
