# NutriApp

Aplicativo de acompanhamento nutricional entre um nutricionista e os seus
pacientes: plano alimentar, diário de refeições (texto, busca na tabela de
alimentos ou foto), medidas, progresso e mensagens.

**Já está no ar?** [PUBLICAR.md](PUBLICAR.md) — endereços, APK e o passo a
passo para publicar de novo.

---

## Do zero, numa máquina nova

Testado nesta ordem. O passo 3 é o que mais gente esquece: sem ele o app
abre, mas a busca de alimentos encontra quase nada.

**O que precisa estar instalado:** [Node.js 22 ou mais novo](https://nodejs.org)
(`node --version`) e o `git`. Mais nada — **nem banco de dados**: com
`DATABASE_URL` vazia a API sobe um Postgres embutido e guarda tudo em
`api/.banco-local`.

```bash
# 1. baixar
git clone <endereço-do-repositório> nutriapp && cd nutriapp

# 2. instalar as dependências das duas pastas
npm run instalar

# 3. preparar o banco: a tabela TACO e os dados de demonstração
cp api/.env.example api/.env
npm run preparar

# 4. ligar o servidor (deixe este terminal aberto)
npm run dev:api
```

Confira num segundo terminal:

```bash
curl http://localhost:3333/health
```

Depois, ainda num segundo terminal, o aplicativo:

```bash
npm run dev:app
```

Aperte `w` para abrir no navegador, ou leia o QR Code com o aplicativo
**Expo Go** no celular. Para o celular funcionar, ele tem de estar na **mesma
rede Wi-Fi** que o computador — o endereço da API é descoberto sozinho a
partir do que o Expo informa.

**Entre com:** `nutricionista@exemplo.com`, senha `demo1234`. Os pacientes de
demonstração (`mariana@`, `rafael@`, `beatriz@exemplo.com`) usam a mesma
senha. O passo 3 imprime o Código do Profissional e o PIN de 6 dígitos no
final, que é por onde um paciente novo se cadastra.

### Os comandos da raiz

| comando | o que faz |
|---|---|
| `npm run instalar` | dependências de `api/` e de `app/` |
| `npm run preparar` | tabela TACO (597 alimentos) + dados de demonstração |
| `npm run dev:api` | servidor em <http://localhost:3333> |
| `npm run dev:app` | aplicativo (navegador, Expo Go, emulador) |
| `npm run check` | **a régua**: testes, tipos, lint, auditoria. Nada entrega com uma linha vermelha |
| `npm run seed` | só os dados de demonstração, de novo |
| `npm run importar:alimentos` | só a tabela de alimentos |
| `npm run eval` | mede a análise de foto (`api/eval/`) |
| `npm run docs:api` | regera `docs/API.md` a partir das rotas |

### Se der errado

| sintoma | causa quase sempre |
|---|---|
| a busca de alimentos não acha nada | faltou o `npm run preparar` (ou só o `npm run importar:alimentos`) |
| `npm run check` reprova em `api:documento` | você mexeu nas rotas: rode `npm run docs:api` |
| o celular não abre o app | não está na mesma rede Wi-Fi do computador |
| a análise de foto responde um exemplo | é o modo simulado: falta `ANTHROPIC_API_KEY` no `api/.env`. Está escrito na tela, de propósito |
| quer recomeçar do zero | apague `api/.banco-local` e rode `npm run preparar` de novo |

---

## As duas pastas

| Pasta | O que é |
|---|---|
| [`api/`](api) | o servidor: 61 rotas, 320 testes automatizados, Postgres (Supabase) |
| [`app/`](app) | o aplicativo: Expo / React Native, roda em Android, iPhone e navegador |

Cada uma tem o seu próprio README com o passo a passo para rodar na sua
máquina.

## As duas decisões que explicam o resto do código

**Segredo nenhum vai no app.** A chave da Anthropic, a senha do banco e a
chave de serviço do Supabase ficam só na API. O app conversa só com a API, e
guarda apenas o token da sessão, no cofre do aparelho. O que vai no app é
público: qualquer pessoa consegue ler o que está lá dentro.

**As chaves por paciente valem no servidor.** O nutricionista pode desligar
"mostrar calorias" para um paciente. Desligado, o número de caloria **não
sai** do servidor para aquele paciente — não é escondido na tela. Isso importa
para quem tem histórico de transtorno alimentar: tela escondida se burla
olhando a requisição, resposta sem o campo não.

## Onde está escrito o porquê

- [`api/docs/PRD.md`](api/docs/PRD.md) — o que o aplicativo tem de fazer
- [`api/docs/PLANO.md`](api/docs/PLANO.md) — como foi dividido o trabalho
- [`api/docs/DECISOES.md`](api/docs/DECISOES.md) — cada decisão que não era
  óbvia, e o motivo dela
- [`docs/ROTEIRO_DE_TESTE.md`](docs/ROTEIRO_DE_TESTE.md) — o passo a passo
  para testar no celular o que teste automático não alcança
- [`api/eval/README.md`](api/eval/README.md) — como medir a precisão da
  análise de foto (`npm run eval`)
- [`docs/API.md`](docs/API.md) — as 61 rotas, com quem pode chamar cada uma.
  **Gerado do código** por `npm run docs:api`; o `npm run check` reprova se
  ficar desatualizado
- [`docs/SEGURANCA.md`](docs/SEGURANCA.md) — modelo de ameaças, achados e o
  que foi corrigido
- [`docs/DESIGN.md`](docs/DESIGN.md) — o sistema visual: tokens, componentes
  e as regras por trás deles
