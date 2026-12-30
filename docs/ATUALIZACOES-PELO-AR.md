# Atualizações pelo ar (servidor próprio, no Supabase)

Para o dono parar de instalar APK a cada correção. Desenho e justificativas em
`docs/agentes/specs/servidor-de-atualizacoes.md`; aqui está só o que se faz.

**Vale para:** tela, texto, lógica em JavaScript, imagem.
**Não vale para:** biblioteca com código nativo, permissão nova do Android,
ícone, mudança de `version`. Essas continuam exigindo APK novo — é limite da
plataforma Android, não desta escolha.

## As peças

| peça | onde | o que faz |
| --- | --- | --- |
| função `atualizacoes` | `supabase/functions/atualizacoes/` | responde ao pedido de manifesto do app |
| miolo testável | `.../atualizacoes/manifesto.ts` | protocolo, multipart, 204, hash, assinatura — roda igual no Deno e no Node |
| publicador | `scripts/publicar-atualizacao.mjs` | exporta o app, calcula hashes, **assina**, sobe para o Storage |
| certificado | `app/assinatura-de-atualizacoes/certificate.pem` | vai gravado dentro do APK; é com ele que o aparelho recusa pacote que não foi assinado por nós |
| chave privada | **fora do repositório**: `~/.chaves-nutriapp/private-key.pem` | assina o manifesto na hora de publicar. Nunca no git, nunca no servidor |
| teste | `scripts/verifica-atualizacoes.mjs` | 208 conferências, dentro do `npm run check` |
| teste do que vai no APK | `scripts/verifica-assinatura-no-apk.mjs` | confere endereço e certificado gravados, chamando as funções do `prebuild` |

## A assinatura, e por que ela existe

Sem assinatura, o balde do Storage é a fechadura: **quem escreve no balde
executa código no celular de todos os pacientes** — com câmera, fotos e a
sessão deles. Com assinatura, escrever no balde vira *atualização recusada*.

Como funciona: o publicador assina os bytes do manifesto com a chave privada
(RSA PKCS#1 v1.5 SHA-256) e guarda manifesto e assinatura juntos no balde. O
aparelho manda `expo-expect-signature`, recebe `expo-signature` e confere a
assinatura com o **certificado gravado dentro do APK**. Manifesto trocado por
quem não tem a chave privada = assinatura não bate = atualização recusada.

A chave privada **não sobe para o servidor** e **não entra no git**
(`*private-key.pem` está ignorado nos dois `.gitignore`). O servidor só repassa
a assinatura que já estava guardada: ele não assina nada e não tem com o que
assinar.

**Os bytes exatos.** A assinatura cobre os bytes do manifesto, não o seu
conteúdo lógico. Por isso o publicador serializa o manifesto **uma vez** e, dali
em diante, só copia aquele texto; e a função serve **aquele mesmo texto**, byte
por byte. Reordenar um campo ou reescrever `createdAt` no caminho já basta para
o aparelho recusar a atualização — sem mensagem na tela e sem log no servidor.
É a falha mais cara deste trabalho, e por isso `verifica-atualizacoes.mjs` §7.1
publica um manifesto de propósito torto (campos fora de ordem, espaços no meio,
data com `+00:00` em vez de `Z`) e exige byte a byte o que foi publicado.

## Publicar uma mudança

```bash
SUPABASE_SERVICE_ROLE_KEY=<a chave> npm run publicar:atualizacao
```

Duas chaves entram nisso, e são diferentes:

- a **chave de serviço** do Supabase, pelo ambiente, que autoriza escrever no
  balde;
- a **chave privada de assinatura**, lida de `~/.chaves-nutriapp/private-key.pem`
  (ou de `--chave <arquivo>`, ou de `CHAVE_DE_ASSINATURA_PEM`), que assina o
  manifesto.

Nenhuma das duas fica em arquivo do projeto. Para só conferir o que seria
publicado, sem subir nada e sem a chave de serviço:

```bash
npm run publicar:atualizacao -- --seco --sem-export
```

O publicador **se recusa a subir** quando acha `sb_secret_`, um JWT (`eyJ…`) ou
`sk-ant-` nos bytes do pacote. O balde é público e o pacote vai para o celular
de todos os pacientes: segredo ali dentro está exposto, e só rotação resolve.
Não há opção para ignorar a conferência.

Se a assinatura não bater com o certificado do repositório, o publicador para
antes de subir qualquer coisa e diz quais arquivos são de pares diferentes —
porque publicar assim faria todos os aparelhos recusarem a atualização em
silêncio.

No celular, depois de publicar: **feche o app, abra** (a atualização baixa em
segundo plano), **feche e abra de novo** — aí o texto novo aparece. São duas
aberturas de propósito: o app não espera a rede para abrir
(`fallbackToCacheTimeout: 0`), porque esperar atrasaria a abertura no aparelho
do paciente.

## Antes da primeira publicação (falta fazer)

1. **Criar o balde `atualizacoes` no Storage, público.** Público para os ativos
   não precisarem de cabeçalho de autenticação; não há segredo num pacote de
   JavaScript que já vai dentro do APK. **Pendente de revisão do
   `guardiao-seguranca`** (pedido registrado no BOARD).
2. **Publicar a função** `atualizacoes` com `verify_jwt` desligado, como a
   função `nutriapp`. Com JWT exigido, o app recebe 401 e nunca mais atualiza.
3. ~~Pôr a configuração no `app.json`~~ **FEITO.** Já está lá, com o
   certificado:

   ```json
   "updates": {
     "enabled": true,
     "url": "https://hnehlfnthprertlyqrek.supabase.co/functions/v1/atualizacoes",
     "checkAutomatically": "ON_LOAD",
     "fallbackToCacheTimeout": 0,
     "codeSigningCertificate": "./assinatura-de-atualizacoes/certificate.pem",
     "codeSigningMetadata": { "keyid": "root", "alg": "rsa-v1_5-sha256" }
   },
   "runtimeVersion": { "policy": "appVersion" }
   ```

   O `npm run check` confere isso chamando as funções do próprio `prebuild`
   (`atualizacoes:apk`), inclusive que o certificado gravado é o do
   repositório.

4. **Construir e instalar UM APK** com isso dentro. O endereço fica gravado no
   APK e não pode ser trocado pelo ar: errar aqui custa mais uma instalação.
   Confira o endereço antes de construir.
5. Só então publicar a primeira atualização e fazer o teste do celular.

## Conferir o servidor no ar

Há atualização para a versão instalada:

```bash
curl -i https://hnehlfnthprertlyqrek.supabase.co/functions/v1/atualizacoes \
  -H 'expo-protocol-version: 1' \
  -H 'expo-platform: android' \
  -H 'expo-runtime-version: 1.0.0' \
  -H 'accept: application/expo+json, application/json, multipart/mixed'
```

Esperado: `200`, `content-type: multipart/mixed; boundary=...`,
`expo-protocol-version: 1`, `expo-sfv-version: 0`,
`cache-control: private, max-age=0`, e o manifesto numa parte chamada
`manifest`.

Versão que não existe:

```bash
curl -i ... -H 'expo-runtime-version: 42.0.0-nao-existe'
```

Esperado: **204** sem corpo. Se vier 500, pare: o app passa a tentar de novo em
laço, gastando bateria e dados do paciente.

O cabeçalho `x-atualizacoes-motivo` diz por que veio 204
(`sem-publicacao`, `pacote-invalido`, `manifesto-invalido`,
`runtime-divergente`, `falha-ao-ler`, `sem-assinatura`, `keyid-divergente`,
`alg-divergente`).

Para ver a assinatura, mande também o cabeçalho que o app manda:

```bash
curl -i ... -H 'expo-expect-signature: sig=?1, keyid="root", alg="rsa-v1_5-sha256"'
```

Esperado: a parte `manifest` traz `expo-signature: sig="…", keyid="root",
alg="rsa-v1_5-sha256"`.

## A chave privada de assinatura

**Onde fica:** `~/.chaves-nutriapp/private-key.pem`, modo 600, fora do
repositório. Uma cópia de segurança tem de existir **fora desta máquina** — num
gerenciador de senhas, por exemplo.

**Por que a cópia importa:** perder a chave privada não é só perder um arquivo.
O certificado está gravado dentro do APK que está no celular dos pacientes, e
sem a chave privada correspondente **nenhuma atualização nova pode ser
assinada**. Voltar a atualizar exigiria gerar outro par e **instalar um APK
novo em todos os aparelhos** — exatamente o que este trabalho existe para
evitar.

**Quem tem a chave privada publica código no celular dos pacientes.** Ela vale
o mesmo que a chave de serviço do Supabase, e merece o mesmo cuidado: nunca em
chat, nunca em e-mail, nunca no git.

Rotação (só se a chave vazar): gerar outro par com
`npx expo-updates codesigning:generate`, trocar o certificado no repositório e
**construir e instalar um APK novo**. Não há como trocar o certificado pelo ar
— é essa impossibilidade que torna a fechadura uma fechadura.

## Quando o app não atualiza

1. `expo-runtime-version` que o app manda **é igual** à `version` do app.json
   usada para publicar? Diferente = 204 para sempre, e é o comportamento certo.
2. O balde é público? Ativo que volta 400/404 faz o app desistir em silêncio.
3. A assinatura bate? `x-atualizacoes-motivo: sem-assinatura` significa
   publicação sem assinar (impossível pelo publicador atual, possível se alguém
   escreveu no balde na mão). Assinatura presente mas recusada no aparelho
   aparece só no log dele, como `Code signing verification failed`: quase
   sempre é manifesto reserializado por algum intermediário.
4. O `hash` bate? Baixe o ativo pela URL do manifesto e compare:
   `sha256sum` não serve — é base64url:
   `openssl dgst -binary -sha256 arquivo | basenc --base64url | tr -d '='`.

## Publicando de dentro de uma sessão de nuvem (proxy que injeta a chave)

Em ambiente onde a credencial do Supabase é injetada por um proxy — como as
sessões de nuvem do Claude Code — o `fetch` do Node **não passa pelo proxy**,
ao contrário do `curl`. Sem isso o publicador manda o valor de marcação direto
ao Supabase e leva `Invalid Compact JWS` (403).

Publique assim:

    NODE_USE_ENV_PROXY=1 SUPABASE_SERVICE_ROLE_KEY=proxy-injected \
      node scripts/publicar-atualizacao.mjs --dist app/dist-android

`NODE_USE_ENV_PROXY=1` faz o Node honrar `HTTPS_PROXY`; o proxy então
substitui o cabeçalho pela chave real. Com uma chave de verdade no ambiente,
nada disso é necessário — é só `npm run publicar:atualizacao`.

**Não "conserte" isso tirando o cabeçalho `authorization` do publicador.** Eu
tentei, em 30/12/2026: a leitura passa a funcionar e o ENVIO quebra com
`headers must have required property 'authorization'`. O Storage exige os dois
no upload. O problema nunca foi o cabeçalho; era o caminho da requisição.
