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
| miolo testável | `.../atualizacoes/manifesto.ts` | protocolo, multipart, 204, hash — roda igual no Deno e no Node |
| publicador | `scripts/publicar-atualizacao.mjs` | exporta o app, calcula hashes, sobe para o Storage |
| teste | `scripts/verifica-atualizacoes.mjs` | 95 conferências, dentro do `npm run check` |

## Publicar uma mudança

```bash
SUPABASE_SERVICE_ROLE_KEY=<a chave> npm run publicar:atualizacao
```

A chave vem do **ambiente**, nunca de arquivo do projeto. Para só conferir o
que seria publicado, sem subir nada e sem chave nenhuma:

```bash
npm run publicar:atualizacao -- --seco --sem-export
```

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
3. **Pôr a configuração no `app.json`** (é o orquestrador quem aplica, depois do
   testador):

   ```json
   "updates": {
     "enabled": true,
     "url": "https://hnehlfnthprertlyqrek.supabase.co/functions/v1/atualizacoes",
     "checkAutomatically": "ON_LOAD",
     "fallbackToCacheTimeout": 0
   },
   "runtimeVersion": { "policy": "appVersion" }
   ```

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
(`sem-publicacao`, `manifesto-invalido`, `runtime-divergente`, `falha-ao-ler`).

## Quando o app não atualiza

1. `expo-runtime-version` que o app manda **é igual** à `version` do app.json
   usada para publicar? Diferente = 204 para sempre, e é o comportamento certo.
2. O balde é público? Ativo que volta 400/404 faz o app desistir em silêncio.
3. O `hash` bate? Baixe o ativo pela URL do manifesto e compare:
   `sha256sum` não serve — é base64url:
   `openssl dgst -binary -sha256 arquivo | basenc --base64url | tr -d '='`.
