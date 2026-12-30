# App do Nutricionista — API

API do aplicativo de acompanhamento nutricional: um nutricionista e os seus
pacientes. Postgres (Supabase), análise de foto em duas etapas e as chaves por
paciente aplicadas no servidor.

**Estado:** a API está completa e funcionando — 61 rotas, 320 testes
automatizados passando. O aplicativo também está pronto, em `../app`.

Para colocar os dois no ar de graça, siga o [PUBLICAR.md](../PUBLICAR.md) na
raiz do projeto: a API vira uma função na Vercel (`api/index.ts` e
`vercel.json` já estão prontos) e o banco continua no Supabase.

---

## O jeito mais rápido de ver funcionando

Você precisa do **Node.js 20 ou mais novo**. Para conferir o que tem
instalado:

```bash
node --version
```

Se não tiver, baixe em <https://nodejs.org> (a versão "LTS").

Depois, dentro da pasta `api`:

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
npm run import:foods
```

```bash
npm run seed
```

```bash
npm run dev
```

Pronto. A API está no ar em <http://localhost:3333>. **Não precisa instalar
banco de dados nenhum**: com `DATABASE_URL` vazia no `.env`, a API sobe um
Postgres embutido e guarda tudo na pasta `.banco-local`.

Para confirmar que subiu, abra outro terminal:

```bash
curl http://localhost:3333/health
```

A resposta deve ser algo como
`{"ok":true,"env":"development","aiEnabled":false,"photos":"disco"}`.

### Entrando com os dados de demonstração

O `npm run seed` criou uma nutricionista e três pacientes, todos com a senha
`demo1234`:

| Quem | E-mail | O que ele mostra |
|---|---|---|
| Dra. Ana Souza (nutricionista) | `nutricionista@exemplo.com` | a tela do profissional, com os três pacientes |
| Mariana Lopes | `mariana@exemplo.com` | paciente que segue bem (semana `full`) |
| Rafael Nunes | `rafael@exemplo.com` | paciente que registra pouco (semana `partial`) |
| Beatriz Alves | `beatriz@exemplo.com` | sumiu há 9 dias **e** está sem ver calorias nem peso |

Para entrar e olhar os dados pelo terminal:

```bash
curl -s -X POST http://localhost:3333/auth/login -H 'Content-Type: application/json' -d '{"email":"nutricionista@exemplo.com","password":"demo1234"}'
```

Copie o `token` da resposta e use-o nas outras chamadas:

```bash
curl -s http://localhost:3333/patients -H "Authorization: Bearer COLE_O_TOKEN_AQUI"
```

> As senhas do seed são públicas (estão escritas no código). Troque-as antes de
> colocar qualquer dado real. O script se recusa a rodar com `NODE_ENV=production`.

---

## Abrir o app no navegador: libere a origem

O app no celular não precisa de CORS. O app na web precisa: preencha no `.env`

    CORS_ORIGIN=http://localhost:8081

Sem isso o navegador recusa a resposta antes de o app vê-la, e a tela mostra
"Não conseguimos falar com o servidor".

**Aceita vários endereços, separados por vírgula** — o site publicado, o
ambiente de teste e a máquina de quem desenvolve ao mesmo tempo:

    CORS_ORIGIN=https://mktdigitalfreitas-rgb.github.io,https://nutriapp.netlify.app,http://localhost:8081

**Origem não tem caminho.** O site do dono mora numa subpasta
(`https://mktdigitalfreitas-rgb.github.io/NewAppForNutri/`), mas o navegador
manda no cabeçalho `Origin` só `https://mktdigitalfreitas-rgb.github.io` — sem
`/NewAppForNutri`. Configurar o endereço com a subpasta deixa o site **mudo,
sem erro e sem registro**, porque quem recusa é o navegador. A API reduz o
valor à origem e avisa (no log da subida e em `GET /health`, campo
`corsAvisos`), mas o certo é configurar sem caminho.

A resposta devolve no cabeçalho **a origem que bateu**, uma só, nunca a lista e
nunca `*`. Quem não está na lista não recebe cabeçalho nenhum e o navegador
barra. Trocar de hospedagem deixou de derrubar a anterior: acrescente a nova,
confirme que o site antigo ainda funciona, e só então tire a velha.

As variáveis do `.env` são lidas na subida. Uma variável já definida no
ambiente vence o arquivo, para o painel do servidor mandar em produção.

## Os comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | sobe a API recarregando a cada alteração |
| `npm test` | roda os 320 testes |
| `npm run eval` | mede a análise de foto (ver `eval/README.md`) |
| `npm run typecheck` | confere os tipos sem gerar arquivo |
| `npm run build` | gera a versão de produção em `dist/` |
| `npm start` | roda a versão de produção (precisa do `build` antes) |
| `npm run migrate` | aplica as migrações do banco |
| `npm run seed` | cria os dados de demonstração |
| `npm run import:foods` | carrega a base de alimentos |

---

## Ligando no Supabase (grátis)

O banco embutido serve para desenvolver. Para os dados ficarem na nuvem e o
celular alcançá-los, use o Supabase — o plano gratuito basta.

O projeto **já está criado**: `nutriapp`, referência `aensocnoxheqoqxvkjld`,
região São Paulo (`sa-east-1`), com as 19 tabelas e o bucket privado
`refeicoes` já no lugar.

1. Entre em <https://supabase.com/dashboard/project/aensocnoxheqoqxvkjld>
2. **Project Settings → Database → Connection string → Transaction pooler**
   (porta **6543**, não a conexão direta)
3. Copie o endereço e troque `[YOUR-PASSWORD]` pela senha do banco
4. Em **Project Settings → API**, copie a `service_role` key
5. Preencha no `.env`:

```bash
DATABASE_URL=postgresql://postgres.aensocnoxheqoqxvkjld:SUA_SENHA@aws-0-sa-east-1.pooler.supabase.com:6543/postgres
SUPABASE_URL=https://aensocnoxheqoqxvkjld.supabase.co
SUPABASE_SERVICE_ROLE_KEY=a_chave_service_role
```

6. Aplique as migrações e carregue os alimentos:

```bash
npm run migrate
```

```bash
npm run import:foods
```

**Duas coisas importantes sobre o plano gratuito:**

- O projeto **pausa depois de 7 dias sem uso**, e a API passa a responder
  "Database is possibly not accessible". É normal: entre no painel e clique em
  **Restore**. Nada se perde.
- A senha do banco só aparece **uma vez**, quando você a define. Se perdeu,
  gere outra em **Project Settings → Database → Reset database password**.

> A chave `service_role` ignora as regras de acesso do banco. Ela fica **só no
> servidor**, no `.env`, que está fora do git. Nunca no aplicativo.

---

## A chave da Anthropic (opcional)

Sem `ANTHROPIC_API_KEY`, a análise de foto roda em **modo simulado**: devolve um
resultado de exemplo e avisa que é simulado. Todo o resto do app funciona —
registro manual, plano, "Fiz ✓", peso, mensagens.

Para ligar de verdade, pegue uma chave em
<https://console.anthropic.com/settings/keys> e ponha no `.env`:

```bash
ANTHROPIC_API_KEY=sk-ant-...
```

**Essa chave nunca vai para o aplicativo.** O celular fala só com esta API, e é
a API que fala com a Anthropic. Se a chave estivesse no app, qualquer pessoa
poderia extraí-la do pacote instalado e gastar na sua conta.

Para controlar custo, cada paciente tem um limite de análises por dia
(`ANALYSIS_DAILY_LIMIT`, padrão 30).

---

## Pondo no ar de graça (Oracle Always Free)

A Oracle Cloud dá uma máquina ARM pequena sem prazo de validade. Em resumo:

1. Crie a conta em <https://www.oracle.com/cloud/free/> e uma instância
   **VM.Standard.A1.Flex** com Ubuntu
2. Libere a porta 3333 na *Security List* da rede
3. Na máquina:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs
```

```bash
git clone SEU_REPOSITORIO && cd api && npm ci && npm run build
```

4. Crie o `.env` lá (com `NODE_ENV=production` e um `JWT_SECRET` longo) e suba
   com um serviço do systemd apontando para `node dist/server.js`

A API **se recusa a subir em produção** com `JWT_SECRET` de menos de 32
caracteres. Gere um assim:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## Como o código está organizado

```
api/
  src/
    config.ts          todas as variáveis de ambiente num lugar só
    app.ts             monta o servidor, o tradutor de erros, os limites
    server.ts          sobe a API
    db/
      index.ts         conexão, parâmetros nomeados (@nome -> $1), migrações
      sql/             as migrações, em ordem
    data/              acesso ao banco, um módulo por assunto
    routes/
      guards.ts        AUTORIZAÇÃO — a regra central, num lugar só
      presenters.ts    o que sai pela API (e o que nunca sai)
      auth.ts          cadastro, entrada, troca de senha, exclusão da conta
      me.ts            rotas do paciente
      patients.ts      rotas do nutricionista
      foods.ts         base de alimentos
      photos.ts        entrega das fotos, autenticada
    analysis/          análise de foto em duas etapas
    lib/
      energy.ts        fórmulas de gasto energético, com a publicação citada
      photos.ts        armazenamento (Supabase, disco ou memória)
    scripts/           migrate, seed, import-foods
  test/                320 testes; test/security/ tem 179 deles
  data/foods/          a base de alimentos
  docs/                decisões, plano e PRD
```

Três coisas vale saber antes de mexer:

- **A autorização mora em `routes/guards.ts`.** O paciente só alcança os
  próprios dados porque nenhuma rota de `/me` aceita um id vindo do cliente: a
  ficha é resolvida pelo id do token. Na área do profissional, `owned()`
  responde **404 e não 403** quando o paciente é de outro — quem não tem acesso
  não deve nem descobrir que aquele paciente existe.
- **As chaves por paciente valem no servidor.** Com a exibição de calorias
  desligada, nenhum número de caloria sai da API: nem a meta, nem o total do
  dia, nem a kcal planejada. Não é a tela que esconde.
- **A data vem sempre do aparelho do paciente.** As datas são texto
  `AAAA-MM-DD`, não `date`, para o fuso do servidor nunca mudar o dia de
  ninguém.

---

## O que está pronto

- **Entrada:** cadastro do nutricionista; paciente criado pelo profissional
  (com senha temporária de uso único) ou entrando com Código do Profissional +
  PIN; troca de senha obrigatória no primeiro acesso; exclusão da conta pelos
  dois lados, com a senha como confirmação (LGPD)
- **Plano:** refeições com horário, descrição, substituições e dia da semana;
  rotina (água, exercício, sono, suplemento)
- **Dia do paciente:** tela "Hoje" numa chamada só; "Fiz ✓" idempotente;
  diário com foto; fome, humor e lugar; peso e medidas
- **Análise de foto em duas etapas:** o modelo diz o que está no prato e
  **quantos gramas**; o servidor casa com a tabela oficial e calcula os
  nutrientes por aritmética. O que não casou fica marcado como estimativa, e o
  app mostra a diferença
- **Aderência em 4 estados** (`full`, `partial`, `missed`, `no_data`), com
  `no_data` diferente de `missed`: "não sei" não é "não fez"
- **Acompanhamento:** lista de pacientes com alertas (sumido, pendente, sem
  resposta), feed de atividade, calendário de aderência, relatório de consulta,
  comentários nas refeições, mensagens
- **Calculadora de gasto energético:** Mifflin-St Jeor, Harris-Benedict
  revisada e Cunningham, cada uma com a publicação citada e conferida contra
  conta feita à mão
- **Base de alimentos:** a TACO 4ª edição inteira — 597 alimentos (590
  oficiais, da planilha do NEPA/UNICAMP, mais 7 complementos do dia a dia que
  a 4ª edição não traz), com sinônimos regionais e busca que tolera plural,
  acento, ordem das palavras e nome popular. Fonte citada na interface, como
  a licença exige (`docs/DECISOES.md` §24 e §27)

## O que falta

1. **O aplicativo de celular.** Esta é a parte grande que ainda não existe. A
   API está pronta para ele.
2. **Conferir os 7 complementos** de `data/foods/complementos.json` contra
   fonte primária (TBCA/USP). São alimentos que a TACO 4ª edição não traz com
   valor utilizável — macarrão cozido, leite líquido, muçarela, tilápia,
   grão-de-bico cozido, tapioca — e os valores deles vêm de digitação à mão,
   não da planilha oficial. Ver `docs/DECISOES.md` §27.
3. **Fotos pesadas na balança para o `npm run eval`.** O script existe e roda,
   mas sem foto ele mede só a segunda etapa (casamento com a TACO e
   aritmética); o erro de gramas fica "não medido". Como acrescentar fotos:
   `eval/README.md`.
4. **Envio de notificação (push).** O registro do aparelho já existe
   (`/me/push-token`); falta quem dispare.
5. **Pôr no git.** Não consegui enviar daqui: as credenciais do GitHub neste
   ambiente estão inválidas. É o passo mais urgente — foi a falta dele que
   custou todo o código uma vez.

## Próximos passos, na ordem que eu faria

1. Subir este código para o seu repositório no GitHub
2. Preencher o `.env` com a senha do Supabase e rodar `npm run migrate`
3. Substituir a base de alimentos pela TACO oficial
4. Começar o aplicativo pela tela "Hoje", que é a que o paciente abre todo dia
