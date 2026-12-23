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

## O que falta

**O app web.** Os arquivos estão prontos e apontam para a API, mas precisam de
uma hospedagem que sirva HTML. O Supabase recusa: tanto o Storage quanto as
funções devolvem páginas marcadas como texto puro, e aí o navegador mostra o
código-fonte em vez de abrir o app. Isso foi confirmado pelos dois caminhos.

O site chegou a ser enviado para o Netlify, mas o Netlify cria projetos
privados por padrão, e um projeto privado só abre para quem está logado na
conta. Para liberar: **Project configuration → Access & security → Visitor
access → Make public**.

Depois que o app web tiver endereço, falta liberar o login. Sem isso o app
abre mas a entrada não passa, porque o navegador bloqueia um site que fala com
uma API de outro endereço sem permissão declarada. No Supabase, em SQL Editor:

```sql
update app_config
   set value = 'https://o-endereco-do-app'
 where key = 'cors_origin';
```

Sem barra no fim. O APK não precisa disso — a regra vale só para navegador.

## Entrar

E-mail `profissional@nutriapp.app` e a senha enviada em separado. **Troque a
senha assim que entrar**, em Perfil → Trocar senha; na mesma tela dá para
trocar o e-mail.

## Publicar uma mudança da API

```
cd api
node scripts/empacotar-para-supabase.mjs
```

Isso gera `dist-supabase/api-bundle.mjs`. Substitua o objeto `api-bundle.mjs`
do balde `codigo`, no Storage do Supabase. A função lê o pacote a cada
partida, então não é preciso reimplantá-la.

## Reconstruir o APK

Precisa do SDK do Android (plataforma 37, build-tools 37.0.0, NDK
27.1.12297006, CMake 3.22.1) e de um JDK 17 ao lado do 21 — o Gradle pede o 17
para compilar os plugins.

```
cd app
npx expo prebuild --platform android --no-install
cd android
EXPO_PUBLIC_API_URL="https://hnehlfnthprertlyqrek.supabase.co/functions/v1/nutriapp/api"   ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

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
