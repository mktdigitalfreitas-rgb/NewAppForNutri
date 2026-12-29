# NutriApp

Aplicativo de acompanhamento nutricional entre um nutricionista e os seus
pacientes: plano alimentar, diário de refeições (texto, busca na tabela de
alimentos ou foto), medidas, progresso e mensagens.

**Por onde começar:** [PUBLICAR.md](PUBLICAR.md) — o passo a passo para pôr os
dois no ar de graça e instalar no celular.

## As duas pastas

| Pasta | O que é |
|---|---|
| [`api/`](api) | o servidor: 59 rotas, 320 testes automatizados, Postgres (Supabase) |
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
