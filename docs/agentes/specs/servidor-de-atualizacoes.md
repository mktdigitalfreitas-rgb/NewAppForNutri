# Servidor de atualizações pelo ar, no Supabase

Decisão do dono: **servidor próprio**, não o serviço da Expo. Sem conta nova,
sem fornecedor novo, usando Supabase — que já funciona e já está liberado na
rede desta sessão.

Esta especificação foi escrita a partir da **especificação oficial do
protocolo** (`expo-updates-1`, buscada em
`raw.githubusercontent.com/expo/expo/main/docs/pages/technical-specs/expo-updates-1.mdx`,
cópia em `/tmp/claude-0/s/258582398363/scratchpad/expo-updates-1.mdx`) e da
leitura do **plugin instalado** (`expo-updates@58.0.25`,
`@expo/config-plugins/build/android/Updates.js`). Não foi escrita de memória.

## O que o dono pediu

Parar de instalar APK a cada correção. "Tudo que faço aqui, atualiza no painel
sem necessidade de instalar novamente. E não quero burocracia para isso."

## O que isto resolve, e o que não resolve

**Resolve:** mudança de tela, texto, lógica em JavaScript, imagem — chega
sozinha, sem instalar nada.

**Não resolve:** mudança que mexe em código nativo (biblioteca nova com parte
nativa, permissão nova do Android, ícone do app). Essas continuam exigindo APK
novo. É limite da plataforma, não desta escolha.

**Custa uma última instalação.** O endereço do servidor fica gravado dentro do
APK e não pode ser trocado pelo ar. O dono instala **um** APK final, e depois
nunca mais — desde que o endereço esteja certo. Errar aqui custa mais uma
instalação, então confira o endereço antes de construir.

## Desenho

Três peças.

**1. A função `atualizacoes`** (Supabase Edge Function). Responde ao pedido de
manifesto do app.

O app manda, em cada verificação:
- `expo-protocol-version: 1`
- `expo-platform: android`
- `expo-runtime-version: <versão>`
- `accept: application/expo+json, application/json, multipart/mixed`

A função lê de Storage o manifesto publicado para aquele par
(versão de runtime, plataforma) e responde:

- **Há atualização:** `multipart/mixed` com uma parte de nome `manifest`,
  `content-type: application/json`, corpo = o manifesto. Cabeçalhos
  obrigatórios na resposta: `expo-protocol-version: 1`, `expo-sfv-version: 0`,
  `cache-control: private, max-age=0`.
- **Não há:** HTTP **204**, sem corpo. A especificação permite
  explicitamente resposta multipart sem partes como 204.
- **Versão de runtime desconhecida:** também 204. Nunca 500 — erro de servidor
  faz o app tentar de novo em laço.

Corpo do manifesto, exatamente estes campos (§"Manifest body"):

    id             UUID que identifica a atualização
    createdAt      ISO 8601
    runtimeVersion string
    launchAsset    { key, contentType: "application/javascript", url }  (sem fileExtension)
    assets         [ { hash, key, contentType, fileExtension, url } ]
    metadata       {}
    extra          {}

`hash` é **SHA-256 em base64url** (RFC 4648 §5: `+`→`-`, `/`→`_`, sem `=`).
Errar a codificação faz o app baixar e **rejeitar** a atualização em silêncio —
é o erro mais provável deste trabalho, então teste o hash isoladamente.

**2. Os arquivos**, em bucket **público** do Storage. Público de propósito:
assim as URLs dos assets não precisam de cabeçalho de autenticação. Não há
segredo nenhum num pacote de JavaScript que já vai no APK — mas **confirme com
o `guardiao-seguranca`** antes de criar o bucket.

Caminho sugerido, endereçado por conteúdo:
`atualizacoes/<runtimeVersion>/<platform>/<hash>` — assim publicar duas vezes
o mesmo arquivo não duplica, e nunca serve conteúdo velho de cache.

**3. O script de publicação** (`scripts/publicar-atualizacao.mjs`), que é o que
o orquestrador vai rodar a cada mudança:

1. `npx expo export --platform android` → gera `dist/` com `metadata.json`;
2. lê `metadata.json`, calcula o hash de cada asset e do bundle;
3. sobe cada arquivo para o Storage (pulando o que já está lá);
4. monta o manifesto e sobe como `manifest.json` daquele runtime/plataforma;
5. imprime o que publicou.

## Configuração do app (vai gravada no APK)

Em `app.json`, conforme as chaves que o plugin instalado realmente lê
(`getUpdateUrl`, `getUpdatesEnabled`, `getUpdatesCheckOnLaunch`,
`getUpdatesTimeout`, `getRuntimeVersionNullableAsync`):

    "updates": {
      "enabled": true,
      "url": "https://hnehlfnthprertlyqrek.supabase.co/functions/v1/atualizacoes",
      "checkAutomatically": "ON_LOAD",
      "fallbackToCacheTimeout": 0
    },
    "runtimeVersion": { "policy": "appVersion" }

`fallbackToCacheTimeout: 0` é deliberado: o app **não espera** pela rede para
abrir. A atualização baixa em segundo plano e vale na próxima abertura. O
contrário faria o app demorar a abrir no celular do paciente — inaceitável.

`policy: "appVersion"` amarra a atualização à versão do app. Quando houver
mudança nativa, suba a versão: aparelhos com o APK antigo param de receber
atualizações novas, que é o comportamento correto — pacote novo sobre código
nativo velho quebra o app.

**A função precisa responder sem autenticação.** Funções do Supabase pedem
cabeçalho por padrão; a função `nutriapp` já é servida sem isso, então siga o
mesmo caminho dela. Se não der, o `app.json` aceita `updates.requestHeaders`
com a chave **publicável** (que é pública por definição) — nunca a secreta.

## Como provar que funciona

Não aceite "deve funcionar". A prova é esta, nesta ordem:

1. `curl` com os três cabeçalhos → 200 e um `multipart/mixed` com o manifesto.
2. `curl` com uma versão de runtime inventada → **204**, não 500.
3. Baixar um asset pela URL do manifesto e conferir que o SHA-256 em base64url
   bate com o campo `hash`.
4. **O teste que vale:** instalar o APK, publicar uma mudança de texto visível,
   fechar e abrir o app duas vezes, e ver o texto novo — sem reinstalar.
   Enquanto isso não for visto, o trabalho não está pronto.

## Proibido

- Chave secreta no app, no `app.json` ou no git.
- Responder 500 quando não há atualização.
- Publicar sem antes conferir o endereço gravado no APK.
