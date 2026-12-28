# Spec 10 — Triagem de risco alimentar no primeiro acesso

Ideia 21 do backlog · Opportunity score **16** · Esforço **M** · Dono: engenheiro-funcional
**Esta spec não pode ser implementada sem a aprovação prévia do nutricionista dono do app.** Ver "Bloqueio" no fim.

## Origem
É a única ideia do backlog que **nenhum concorrente pesquisado tem**, e a única
que vem direto da literatura em vez de um app:

- A revisão sistemática da Flinders (38 estudos) encontra que quem usa app de
  dieta e fitness **tem mais chance de ter alimentação desordenada** — é
  associação, não causalidade — e, como a direção do efeito pode ser que quem
  já tem predisposição seja quem mais procura esses apps, os autores sugerem
  que **"more in-app screening processes may be needed"**
  ([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8485346)).
- Um ensaio randomizado não achou aumento de risco com 1 mês de MyFitnessPal —
  **mas excluiu pessoas de alto risco**
  ([PubMed](https://pubmed.ncbi.nlm.nih.gov/39671845/)). Ou seja, não absolve o
  desenho para quem mais importa aqui.
- Estudos com especialistas em TA recomendam **consultar recomendação de
  especialista durante o desenho** e apontam que visualização e mensagem podem
  disparar comportamento.
- A Healthie tem recursos para pacientes com transtorno alimentar, mas
  **nenhuma triagem** — chega mais perto e para antes.

O PRD §1.1 já tem a decisão obrigatória 2 ("ocultar calorias e peso", ativada
pelo nutricionista) e a chave já existe (`patient_settings.show_calories`).
**O que falta é como o nutricionista descobre que deve ligá-la.** Hoje ele
adivinha.

## História de usuário
> Como nutricionista, quero uma informação estruturada, logo no primeiro
> acesso, sobre a relação do paciente com comida, peso e números, para decidir
> se devo esconder os números dele **antes** de ele passar um mês vendo caloria
> todo dia.
>
> Como paciente com histórico difícil, quero poder dizer isso uma vez, sem
> precisar explicar, e que o app se ajuste.

## Hipótese a validar
Acreditamos que **perguntar sobre conforto com números no primeiro acesso**
para **todo paciente novo** fará o nutricionista desligar os números para quem
precisa, em vez de descobrir tarde. Saberemos que acertamos quando, dos
primeiros 20 pacientes, o nutricionista **agir** (ligar ou manter a chave) em
pelo menos 15 dos casos sinalizados, e quando ele disser, por escrito, que pelo
menos um caso ele não teria percebido sozinho.

## Fluxo
1. No primeiro acesso, **depois** da troca de senha e do termo LGPD, e **antes**
   da tela Hoje: uma tela de 3 a 5 perguntas, com o título "Como você se sente
   com números" e um texto curto do próprio nutricionista.
2. Cada pergunta é de escolha simples, com uma opção neutra. Há um botão
   **"Prefiro não responder"** visível em todas, e "Pular" no rodapé.
3. Ao terminar, o paciente vê **uma** tela: "Obrigado. Sua nutricionista vai
   ver isto." — **e nada mais**. Sem resultado, sem pontuação, sem classificação.
4. No lado do nutricionista: a ficha do paciente ganha o bloco **"Respostas do
   primeiro acesso"**, com as respostas literais e, quando houver sinalização,
   uma sugestão — "considere desligar *mostrar calorias* e *mostrar peso* para
   este paciente" — com dois botões que acionam as chaves existentes.
5. A decisão é **sempre dele**. O app nunca muda uma chave sozinho.

## Regras — as que fazem esta função ser segura
- **Não é diagnóstico, não é escala clínica, não produz escore.** O app não
  classifica ninguém. O que ele faz é **mostrar as respostas ao profissional**
  e sugerir uma configuração.
- **O conjunto de perguntas é definido e aprovado pelo nutricionista**, num
  único arquivo de configuração. O time de engenharia **não inventa** as
  perguntas, nem copia um instrumento clínico sem a decisão dele — instrumento
  validado tem licença, população-alvo e regra de aplicação, e isso é decisão
  do profissional habilitado, não nossa.
- **O paciente nunca vê um rótulo** sobre si: nem "risco", nem cor, nem faixa,
  nem a palavra "triagem" na interface dele.
- Responder é **sempre** opcional, pergunta a pergunta. Pular não bloqueia nada
  no app.
- As respostas ficam **visíveis só ao nutricionista responsável**, pelo mesmo
  `guards.ts` que protege o resto, e entram no termo LGPD como dado de saúde —
  o texto do consentimento precisa citá-las explicitamente, com finalidade.
- O paciente pode ver as próprias respostas e **apagá-las** em Perfil. Apagar
  não muda as chaves que o nutricionista já configurou.
- Se a resposta indicar desconforto, o app mostra ao paciente o aviso que o
  PRD §4 já pede: em caso de desconforto com comida ou peso, falar com a
  nutricionista. Sem número de serviço de emergência e **sem** encaminhamento
  automático — isso é conduta clínica, e não é do app.
- A triagem é feita **uma vez**. Repetir fica para o nutricionista pedir.

## Estados
| Estado | O que a tela mostra |
|---|---|
| Paciente pula tudo | Vai para Hoje normalmente; a ficha mostra "não respondeu" |
| Paciente responde parcialmente | Guarda o que respondeu, sem insistir no resto |
| Falha de rede ao enviar | Guarda no aparelho e reenvia; **não** trava o primeiro acesso |
| Ficha sem triagem | Bloco com "este paciente não respondeu" + botão para pedir |
| Nutricionista aceita a sugestão | As chaves mudam e entra uma linha no histórico da ficha |

## Dados
- Tabela nova `intake_answers (id, patient_id, question_code, answer_code,
  created_at)`, `UNIQUE (patient_id, question_code)`.
- Nada de coluna `risk_score`, `risk_level` ou equivalente. **Se alguém propuser
  armazenar um escore, esta spec foi mal lida.**
- Novas rotas: `POST /me/intake` (paciente), `GET /patients/:id/intake`
  (nutricionista responsável), `DELETE /me/intake` (paciente apaga).
- `consents`: nova versão do termo, citando estas respostas.

## Analytics
`intake_started`, `intake_question_answered{questionCode}` (sem a resposta),
`intake_skipped{atQuestion}`, `intake_completed`,
`intake_suggestion_shown`, `intake_suggestion_accepted{setting}`,
`intake_answers_deleted`.
**Nenhum evento carrega o conteúdo de uma resposta.** Isso é inegociável: é o
dado mais sensível que o app vai guardar.

## Critérios de aceite (testáveis)
1. O paciente consegue chegar à tela Hoje pulando a triagem inteira.
2. Nenhuma tela do paciente mostra escore, faixa, cor de risco ou a palavra
   "triagem" / "risco".
3. `GET /patients/:id/intake` de outro nutricionista devolve 403 (autorização
   cruzada, PRD §8).
4. Aceitar a sugestão grava `show_calories = 0` e `show_weight = 0` e, a partir
   daí, **nenhuma rota do paciente devolve kcal, macro ou peso** (reaproveitar
   o teste que já existe para as chaves).
5. `DELETE /me/intake` apaga as respostas e **não** reverte as chaves.
6. O banco não tem nenhuma coluna de escore ou nível de risco.
7. Nenhum evento de analytics contém `answer_code`.
8. O texto do termo LGPD cita estas respostas, com finalidade e com quem as vê.

## Riscos
- **O maior risco do pacote inteiro, nos dois sentidos.** Perguntar mal pode
  constranger ou dar a entender diagnóstico; não perguntar deixa sem proteção
  exatamente quem a literatura aponta como mais exposto.
- Risco de escopo: alguém "melhorar" a função somando pontos e criando um
  semáforo de risco. É o semáforo do Noom pela porta dos fundos — o HelpGuide
  liga aquele código de cores a sentimento negativo sobre comida e imagem
  corporal. O critério de aceite 6 existe para impedir isso.
- Risco jurídico e de LGPD: dado de saúde de categoria sensível. O
  **guardião-seguranca** precisa revisar esta spec antes de qualquer linha de
  código, e o modelo de ameaças (BOARD F7) deve cobrir `intake_answers`.

## Bloqueio
Esta spec **não entra em implementação** enquanto:
1. o nutricionista dono do app não escrever e aprovar as perguntas e os textos; e
2. o guardião-seguranca não revisar o armazenamento e o termo LGPD.

Se a Rodada 2 chegar nela sem esses dois aprovados, **as outras nove do MVP
seguem e esta espera** — é preferível atrasá-la a implementá-la por conta.
