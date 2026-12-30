<!-- GERADO por scripts/gerar-api-md.mjs. Não edite à mão: o `npm run check`
     compara este arquivo com o que sai do código e reprova se divergir.
     Para mudar a descrição de um grupo, edite o mapa DESCRICOES do script. -->

# API do NutriApp

**81 rotas.** Servidor Fastify em `api/`, Postgres (Supabase em produção,
Postgres embutido em desenvolvimento). Endereço local: `http://localhost:3333`.

## Como falar com ela

```bash
curl http://localhost:3333/health

# entrar e guardar o token
TOKEN=$(curl -s -X POST http://localhost:3333/auth/login \
  -H "content-type: application/json" \
  -d '{"email":"nutricionista@exemplo.com","password":"demo1234"}' | sed 's/.*"token":"\([^"]*\)".*/\1/')

curl http://localhost:3333/patients -H "Authorization: Bearer $TOKEN"
```

Tudo é JSON. O token é um JWT de 30 dias, com a época da conta dentro: trocar a
senha derruba as sessões antigas na hora.

## Erros

Sempre o mesmo formato, com código estável em `error` e texto para a pessoa em
`message`:

```json
{ "error": "too_many_requests", "message": "Muitas tentativas com este Código do Profissional. Tente de novo em 15 minuto(s)." }
```

| estado | quando |
| --- | --- |
| `400 bad_request` | corpo inválido (validado com zod) ou regra de negócio |
| `401 unauthorized` | sem token, token vencido ou sessão revogada |
| `403 forbidden` | papel errado, ou ficha que não é sua |
| `404 not_found` | não existe — ou não existe **para você** |
| `409 conflict` | já existe (e-mail repetido, foto já usada) |
| `429 too_many_requests` | limite de taxa, ou código trancado por PIN errado |

## As rotas

### Entrada e conta

Criar conta, entrar, trocar senha, consentimento da LGPD e exclusão da conta. O cadastro de paciente exige o Código do Profissional **e** o PIN de 6 dígitos; cinco PINs errados trancam aquele código por 15 minutos.

| método | caminho | quem pode |
| --- | --- | --- |
| `POST` | `/auth/change-password` | qualquer sessão |
| `POST` | `/auth/consent` | qualquer sessão |
| `POST` | `/auth/login` | pública |
| `DELETE` | `/auth/me` | qualquer sessão |
| `GET` | `/auth/me` | qualquer sessão |
| `PATCH` | `/auth/profile` | qualquer sessão |
| `POST` | `/auth/register` | pública |
| `POST` | `/auth/register-patient` | pública |

### O lado do paciente (`/me`)

Tudo que o paciente vê do próprio dado. Nenhuma destas rotas aceita um id de outra pessoa: a ficha sai sempre do token. Quando o nutricionista desliga "mostrar calorias", o campo `kcal` **não sai** da resposta — esconder na tela seria burlável olhando a requisição.

| método | caminho | quem pode |
| --- | --- | --- |
| `GET` | `/me` | paciente |
| `POST` | `/me/analyze-photo` | paciente |
| `POST` | `/me/analyze-text` | paciente |
| `GET` | `/me/diary` | paciente |
| `DELETE` | `/me/intake` | paciente |
| `GET` | `/me/intake` | paciente |
| `POST` | `/me/intake` | paciente |
| `POST` | `/me/meal-check` | paciente |
| `POST` | `/me/meals` | paciente |
| `DELETE` | `/me/meals/:id` | paciente |
| `PATCH` | `/me/meals/:id` | paciente |
| `POST` | `/me/meals/:id/comments` | paciente |
| `POST` | `/me/meals/from-analysis` | paciente |
| `POST` | `/me/measurements` | paciente |
| `GET` | `/me/messages` | paciente |
| `POST` | `/me/messages` | paciente |
| `POST` | `/me/milestones/:code/seen` | paciente |
| `GET` | `/me/plan` | paciente |
| `GET` | `/me/plan/conclusao` | paciente |
| `GET` | `/me/progress` | paciente |
| `POST` | `/me/push-token` | paciente |
| `GET` | `/me/reminders` | paciente |
| `GET` | `/me/removals` | paciente |
| `POST` | `/me/removals/:id/undo` | paciente |
| `POST` | `/me/routine-check` | paciente |
| `GET` | `/me/shopping-list` | paciente |
| `POST` | `/me/shopping-list/check` | paciente |
| `GET` | `/me/today` | paciente |
| `GET` | `/me/unread` | paciente |
| `POST` | `/me/weight` | paciente |
| `DELETE` | `/me/weights/:date` | paciente |

### O lado do nutricionista

Lista de pacientes, ficha, plano, rotina, aderência, diário, relatório, mensagens, feed e Código do Profissional. Toda rota com `:id` passa por `owned()`, que confere que aquela ficha é deste profissional e grava a leitura no registro de auditoria (LGPD art. 37/46).

| método | caminho | quem pode |
| --- | --- | --- |
| `GET` | `/analysis-feedback` | nutricionista |
| `GET` | `/automations` | nutricionista |
| `PATCH` | `/automations/:key` | nutricionista |
| `POST` | `/automations/run` | nutricionista |
| `GET` | `/digests` | nutricionista |
| `GET` | `/digests/latest` | nutricionista |
| `GET` | `/feed` | nutricionista |
| `GET` | `/invite-code` | nutricionista |
| `POST` | `/invite-code/rotate` | nutricionista |
| `GET` | `/patients` | nutricionista |
| `POST` | `/patients` | nutricionista |
| `DELETE` | `/patients/:id` | nutricionista |
| `GET` | `/patients/:id` | nutricionista |
| `PATCH` | `/patients/:id` | nutricionista |
| `GET` | `/patients/:id/adherence` | nutricionista |
| `GET` | `/patients/:id/diary` | nutricionista |
| `POST` | `/patients/:id/energy` | nutricionista |
| `GET` | `/patients/:id/intake` | nutricionista |
| `POST` | `/patients/:id/meals/:mealId/comments` | nutricionista |
| `DELETE` | `/patients/:id/meals/:mealId/comments/:commentId` | nutricionista |
| `GET` | `/patients/:id/messages` | nutricionista |
| `POST` | `/patients/:id/messages` | nutricionista |
| `GET` | `/patients/:id/plan` | nutricionista |
| `PUT` | `/patients/:id/plan` | nutricionista |
| `GET` | `/patients/:id/progress` | nutricionista |
| `GET` | `/patients/:id/report` | nutricionista |
| `PUT` | `/patients/:id/routine` | nutricionista |
| `GET` | `/patients/:id/settings` | nutricionista |
| `PATCH` | `/patients/:id/settings` | nutricionista |
| `GET` | `/quick-replies` | nutricionista |
| `PUT` | `/quick-replies` | nutricionista |

### Importar o plano de um PDF

O plano pronto, feito fora do app, lido e transcrito. O resultado é sempre um **rascunho**: ele só entra em vigor em `/aprovar`, depois de a nutricionista revisar. O PDF original fica guardado e sai em `/arquivo`, para conferir a transcrição contra a fonte. O que o documento diz do paciente (nome, idade, profissional que assina) é **conferência** e nunca escreve no cadastro — a resposta avisa quando o nome do PDF não parece o do paciente. PDF cujo miolo é imagem é recusado com `422` e uma frase honesta, nunca transcrito como plano vazio.

| método | caminho | quem pode |
| --- | --- | --- |
| `GET` | `/patients/:id/plan-imports` | nutricionista |
| `POST` | `/patients/:id/plan-imports` | nutricionista |
| `DELETE` | `/patients/:id/plan-imports/:importId` | nutricionista |
| `GET` | `/patients/:id/plan-imports/:importId` | nutricionista |
| `PATCH` | `/patients/:id/plan-imports/:importId` | nutricionista |
| `POST` | `/patients/:id/plan-imports/:importId/aprovar` | nutricionista |
| `GET` | `/patients/:id/plan-imports/:importId/arquivo` | nutricionista |

### Tabela de alimentos

Busca na TACO (4ª edição, NEPA/UNICAMP, 2011) carregada por `npm run import:foods`. É o que dá o nutriente de cada item: a IA diz o que é e quantos gramas, a tabela diz o resto.

| método | caminho | quem pode |
| --- | --- | --- |
| `GET` | `/foods` | qualquer sessão |
| `GET` | `/foods/:id` | qualquer sessão |

### Fotos das refeições

O endereço **não é público**: exige `Authorization`, e só a dona da foto ou o nutricionista dela recebem o arquivo. Os metadados EXIF (inclusive GPS) são removidos antes de guardar.

| método | caminho | quem pode |
| --- | --- | --- |
| `GET` | `/photos/:file` | qualquer sessão |

### Saúde do servidor

| método | caminho | quem pode |
| --- | --- | --- |
| `GET` | `/health` | pública |

## O que a documentação não substitui

O corpo exato de cada rota está no esquema zod, dentro do próprio arquivo de rota —
é a única descrição que não pode ficar desatualizada, porque é ela que valida. Para
ver uma rota funcionando de verdade, `api/test/` tem um teste por caminho.
