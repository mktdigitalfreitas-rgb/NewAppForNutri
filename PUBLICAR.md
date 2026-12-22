# Publicar o NutriApp

## O que já está no ar

**A API está publicada e funcionando.** Não falta nada nela.

```
https://hnehlfnthprertlyqrek.supabase.co/functions/v1/nutriapp/api
```

Confira a qualquer momento abrindo este endereço no navegador:

```
https://hnehlfnthprertlyqrek.supabase.co/functions/v1/nutriapp/api/health
```

A resposta é `{"ok":true,"env":"production","database":"ok","aiEnabled":false,"photos":"supabase"}`.
O `"database":"ok"` quer dizer que ela conversou com o banco; o
`"photos":"supabase"` quer dizer que a análise por foto já tem onde guardar as
imagens.

Também já estão de pé, no mesmo projeto do Supabase:

| Peça | Onde |
| --- | --- |
| Banco com 20 tabelas e os 73 alimentos | Postgres do projeto |
| Conta do nutricionista | `profissional@nutriapp.app` |
| Usuário próprio da API no banco | papel `nutriapp_api` |
| Segredo das sessões e conexão | tabela `app_config` |
| Pasta das fotos | balde `refeicoes` |
| Código da API | balde `codigo` |

Nenhum desses segredos foi digitado por ninguém: a chave de sessão nasceu
dentro do Postgres, com `gen_random_bytes`.

## O que falta: um endereço para o app

Falta **uma coisa só**, e ela não depende de código — depende de uma
hospedagem para os arquivos do app.

O Supabase não serve essa parte. Ele recusa entregar HTML: tanto o Storage
quanto as funções devolvem a página como `text/plain`, e o navegador mostra o
código-fonte em vez de abrir o app. Os dois caminhos foram testados.

Os arquivos prontos estão em `nutriapp-web.zip` (2,8 MB, 80 arquivos). É um
site estático comum: não precisa de build, nem de Node, nem de configuração.
Ele já aponta para a API publicada.

### Qualquer uma destas serve

**Vercel** — `vercel.com`, entrar com o GitHub, *Add New* → *Project*, e na
tela seguinte arrastar a pasta descompactada. Ou, mais rápido: criar um token
em *Settings* → *Tokens* e me passar pelo formulário seguro; eu publico e
configuro o resto.

**Netlify Drop** — `app.netlify.com/drop`. Arrasta a pasta descompactada na
página e sai com um endereço na hora.

**Cloudflare Pages** — `pages.cloudflare.com`, *Upload assets*.

**GitHub Pages** — precisa que o acesso de escrita ao repositório volte; hoje
esta sessão só consegue ler.

### Depois que o app tiver endereço

Falta uma linha, e sem ela o login não funciona: o navegador bloqueia um site
que fala com uma API de outro endereço sem permissão explícita.

No Supabase, em *SQL Editor*, trocando pelo endereço real do app:

```sql
update app_config
   set value = 'https://o-endereco-do-app'
 where key = 'cors_origin';
```

Sem barra no fim. A função lê esse valor quando sobe, então vale em poucos
minutos. Se preferir, me diga o endereço e eu rodo.

## Entrar

| Campo | Valor |
| --- | --- |
| E-mail | `profissional@nutriapp.app` |
| Senha | a que mandei na conversa |

Troque a senha logo que entrar, em *Perfil* → *Trocar senha*. Na mesma tela dá
para trocar o e-mail para o seu.

## Instalar no celular

Com o app num endereço, abra-o no celular:

- **Android, no Chrome:** menu `⋮` → *Instalar aplicativo*.
- **iPhone, no Safari:** botão de compartilhar → *Adicionar à Tela de Início*.
  Tem de ser o Safari; Chrome e Firefox no iPhone não instalam.

Instalado, ele ganha ícone próprio e abre em tela cheia, sem a barra do
navegador.

## Mexer na API depois

O código da API não vai dentro da função: ela o busca no Storage ao subir.
Para publicar uma mudança:

```bash
cd api
node scripts/empacotar-para-supabase.mjs
```

Isso gera `dist-supabase/api-bundle.mjs`, que precisa substituir o
`api-bundle.mjs` do balde `codigo` — pelo painel do Supabase, em *Storage*. A
função pega a versão nova na próxima partida a frio.

A função em si está versionada em `api/supabase/functions/nutriapp/index.ts`,
e `api/docs/DECISOES.md` (decisão 19) explica por que ela é do jeito que é.

## O que o plano gratuito não dá

- **Notificação push.** Precisa de serviço próprio; hoje o app não tem.
- **Banco sempre acordado.** O Supabase gratuito pausa o projeto depois de uma
  semana parado. Para voltar, basta abrir o painel e despausar.
- **Partida a frio.** A primeira requisição depois de um tempo parado leva
  alguns segundos: a função busca o código e abre a conexão. As seguintes são
  rápidas.

## O aplicativo de loja, se um dia quiser

O ícone na tela de início resolve o dia a dia sem custo. O aplicativo de loja
sai do mesmo código, pelo EAS Build da Expo:

```bash
cd app
npx eas-cli login
npx eas-cli build:configure
npx eas-cli build --platform android --profile preview
```

O perfil `preview` gera um `.apk`, que instala direto no celular. Para a Play
Store é `production`, e aí entra a taxa única de 25 dólares da conta de
desenvolvedor do Google — o único custo em todo este caminho. Antes de rodar,
ponha `EXPO_PUBLIC_API_URL` no campo `"env"` do perfil em `app/eas.json`: o
build nativo não enxerga variáveis de hospedagem.
