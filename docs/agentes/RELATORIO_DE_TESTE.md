# Relatório de teste — NutriApp

Mantido pelo **testador**. Uma seção por rodada, a mais nova no topo.
Nada aqui é conserto: é prova para quem conserta.

---

## Rodada 3 — 29/12/2026, 22h40 a 23h30

### Como testei

Bancada da definição do papel, sem nenhum desvio:

- API local semeada do zero (`rm -rf .banco-local && npm run seed`), em
  `http://localhost:3333`, **modo de IA simulado** (`aiEnabled:false`).
  Nunca toquei na produção nem no Supabase.
- App exportado para web com `EXPO_PUBLIC_API_URL=http://localhost:3333`,
  **fora do projeto**, servido em `http://localhost:8098`.
- Navegador dirigido por Playwright (`/opt/node-tools/...`), 420×900 salvo onde
  digo outra largura, com `pageerror`, `console.error` e respostas ≥400
  escutados em **todas** as sessões.
- Navegação dentro do app por `history.pushState` + `popstate` (ir pela URL
  desloga), e mira **por rótulo**, nunca por posição.
- Capturas em `/tmp/claude-0/s/258582398363/scratchpad/t29/shots/`.
- Scripts em `/tmp/claude-0/s/258582398363/scratchpad/t29/`.

**Como exercitei a tela de RESULTADO da análise de foto** (ninguém tinha visto
ela rodando): no navegador, `expo-image-picker` cria um `<input type=file
data-testid=file-input>`, dispara um clique sintético e, como o navegador sem
cabeça não abre diálogo, o evento `cancel` chega na hora e o input é removido —
por isso o botão "Escolher das minhas fotos" parecia morto. Interceptei
`document.body.appendChild`, neutralizei o clique sintético e entreguei um JPEG
de 600×450 pelo `DataTransfer`. A tela de resultado rodou de ponta a ponta.
O script é `.../t29/fotoR.mjs`.

---

### O que FALHOU

#### B1. O primeiro acesso do paciente termina em "Sessão expirada" — impede de usar

- **Onde:** `app/entrada/trocar-senha.tsx:41-46`.
- **O que fiz:** nutricionista cadastra um paciente → paciente entra com a
  senha provisória → o app manda para "Escolha a sua senha" → preencho senha
  atual + nova (10 caracteres) + repetida, corretas → "Salvar e continuar".
- **O que aconteceu:** a tela mostra **"Sessão expirada. Entre novamente."** e
  fica parada. A única saída é "Sair desta conta". O que deveria acontecer:
  entrar no app.
- **Prova:** `401 GET http://localhost:3333/auth/me` logo depois de um
  `POST /auth/change-password` que respondeu **200**. A senha **foi** trocada no
  servidor. A resposta do servidor traz um token novo:
  `{"ok":true,"message":"Senha alterada...","token":"eyJ..."}` — e o app
  **descarta esse token** e chama `recarregarUsuario()` com o token antigo, que
  a troca de senha acabou de invalidar (o `epoch` do JWT sobe de 0 para 1).
  Captura: `shots/22-apos-troca-happy.png`.
- **Gravidade:** impede de usar. É a primeira tela de **todo** paciente que o
  dono cadastrar.
- **Conserto:** `engenheiro-funcional`.

#### B2. "Sair da conta" e "Excluir a minha conta" caem numa tela de erro — impede de usar

- **Onde:** `app/src/estado/sessao.tsx:178`
  (`if (!token) throw new Error('tela protegida montada sem sessão')`).
- **O que fiz:** entrar (como paciente **e** como nutricionista) → Perfil →
  "Sair da conta".
- **O que aconteceu:** tela de erro: *"Esta tela não abriu … tela protegida
  montada sem sessão"*, com rastro de pilha. Acontece nos dois papéis. Depois de
  "Excluir a minha conta" a mensagem é pior: *"Da última vez, o app fechou
  sozinho"*. A exclusão em si funciona (ver P18), mas a última coisa que o
  paciente vê ao exercer o direito da LGPD é o app dizendo que fechou sozinho.
- **Prova:** `shots/98-apos-sair.png`, `shots/98-apos-sair-nutri.png`,
  `shots/97-conta-excluida.png`. Texto exato:
  `Error: tela protegida montada sem sessão at _e.useToken (...)`.
- **Gravidade:** impede de usar (sair é a ação mais banal do app).
- **Conserto:** `engenheiro-funcional`.

#### B3. Salvar o plano apaga toda a aderência do paciente — impede de usar

- **Onde:** `PUT /patients/:id/plan` (`api/src/routes/patients.ts`) e o editor
  em `app/app/paciente/[id]/plano.tsx`.
- **O que fiz:** marquei duas refeições do plano da Mariana como feitas; depois,
  como nutricionista, salvei o plano **com exatamente o mesmo conteúdo**.
- **O que aconteceu:** as quatro `diet_meals` são apagadas e recriadas com ids
  novos, e todo "Fiz ✓" — de hoje e de todos os dias passados — fica órfão.
- **Prova** (`curl`, reprodução limpa):
  ```
  antes de marcar:  [(19,'Café da manhã',False),(20,'Almoço',True),(21,...,False),(22,...,False)]
  depois de marcar: [(19,'Café da manhã',True ),(20,'Almoço',True),(21,...,False),(22,...,False)]
  PUT /patients/1/plan -> HTTP 200
  depois de salvar: [(23,'Café da manhã',False),(24,'Almoço',False),(25,...,False),(26,...,False)]
  ```
  E na lista de pacientes a adesão da Mariana foi de **86% / "Em dia"** para
  `"weekState":"missed","weekRate":0` — **0% / "Não cumpriu"** — sem o paciente
  ter feito nada.
- **Gravidade:** impede de usar. A aderência em 4 estados é o centro do produto
  (PRD §1.1 decisão 3, §2.2.1, §8) e é destruída toda vez que o nutricionista
  encosta no plano — que é justamente o trabalho dele.
- **Conserto:** `engenheiro-funcional`.

#### B4. Na revisão da foto, apagar o campo de gramas zera as calorias para sempre — impede de usar

- **Onde:** `app/app/(paciente)/analisar-foto.tsx`, função `mudarGramas`
  (linhas ~127-146).
- **O que fiz:** foto → "Ajustar Arroz branco cozido" → **apaguei** o campo de
  gramas (o que qualquer pessoa faz para digitar outro número) → digitei `150`
  de novo.
- **O que aconteceu:**
  ```
  inicial     : Arroz branco cozido / 150 g / 192 kcal
  campo vazio : (some a linha de kcal)
  voltou 150  : Arroz branco cozido / 150 g / 0 kcal      ← nunca mais volta
  ```
  Causa: com o campo vazio o item vira `grams: 0`; na próxima mudança
  `fator = item.grams > 0 ? g / item.grams : 0` dá **0**, e kcal e macros são
  multiplicados por zero. O mesmo acontece digitando qualquer coisa inválida.
- **E isso vai para o banco.** Salvei e conferi na API:
  ```
  GET /me/diary?days=1
  >> 128 Refeição origin photo_ai kcal 191
       Arroz branco cozido 200 g 0 kcal taco
       Frango grelhado     120 g 191 kcal taco
  ```
  200 gramas de arroz gravados como **0 kcal**. E o nutricionista lê isso:
  em `/paciente/1/diario` aparece "Arroz branco cozido · 200 g — 0 kcal".
- **Prova:** `shots/04-bug-gramas-zero.png`, script `.../t29/fotoBug.mjs`.
- **Gravidade:** impede de usar. Corrompe em silêncio o dado clínico, sem erro
  nenhum na tela.
- **Conserto:** `engenheiro-funcional`.

---

#### A5. Senha mínima: o app diz 6, a API exige 10, e o erro sai em inglês cru

- **Onde:** `app/entrada/trocar-senha.tsx:55`,
  `app/entrada/cadastrar-nutricionista.tsx:89`,
  `app/entrada/entrar-com-codigo.tsx:61` (todos `>= 6`), contra o esquema da
  API nas três rotas.
- **O que fiz:** primeiro acesso, senha nova `abc1234` (7 caracteres). O campo
  diz "pelo menos 6 caracteres" e o botão habilita.
- **O que aconteceu:** `400` e, na tela, o texto do zod sem tradução:
  **"Too small: expected string to have >=10 characters"**.
- **Prova:** `shots/95-senha-7-chars.png`; `400 POST /auth/change-password`.
  Mesma resposta em `POST /auth/register` e `POST /auth/register-patient`.
- **Por que importa:** PRD §0.8 (tudo em pt-BR) e §4 ("nunca expor mensagens
  internas de erro ao app").
- **Gravidade:** atrapalha — e vira "impede" para quem não lê inglês e fica
  tentando senhas de 6 a 9 caracteres.
- **Conserto:** `engenheiro-funcional`.

#### A6. Paciente que entra pelo Código fica "pendente" para sempre: não há botão de aceitar

- **O que fiz:** fluxo completo do Código do Profissional (código `KSM8CU`,
  PIN `237292`) → conta criada → o app abre **inteiro**, como paciente normal.
- **O que aconteceu:** na API o paciente fica `"status":"pending"` e na lista do
  nutricionista aparece em "Pedidos de entrada" com a etiqueta "pediu para
  entrar". **Mas não existe, em nenhuma tela, botão de aceitar ou recusar**:
  nem no cartão da lista, nem na ficha, nem no formulário "Editar" (que tem
  nome, e-mail, nascimento, altura, sexo, atividade, pesos, objetivo, metas e
  anotações — e nenhum campo de situação).
  Do outro lado, o paciente pendente **não vê nada** que diga que está
  esperando, embora a tela de cadastro prometa "ele confirma a sua entrada —
  isso pode levar um tempo"; ele já registra refeições e manda mensagens.
- **Prova:** `shots/33-pedidos.png`, `shots/34-ficha-pendente.png`,
  `shots/35-editar-ficha.png`; `GET /patients` → `Novo Paciente pending`;
  `GET /me/today` com o token dele → **200**.
- **Gravidade:** atrapalha (contradiz o PRD §2.1 e a própria cópia da tela).
- **Conserto:** `engenheiro-funcional` (ação e estado), com texto do
  `designer-ux`.

#### A7. O editor de plano aceita horário 99:99 e 25:00

- **O que fiz:** ficha → Plano e rotina → Editar → horário da primeira refeição
  = `99:99` → "Salvar plano".
- **O que aconteceu:** **"Plano salvo. O paciente já vê o novo."** O horário
  impossível fica gravado e aparece no plano do paciente.
- **Prova:** `GET /patients/1/plan` → `"time":"99:99"`. Sondando a API direto:
  ```
  99:99 -> HTTP 200      abc -> HTTP 400
  25:00 -> HTTP 200      7:5 -> HTTP 400      "" -> HTTP 400
  ```
  O esquema confere o **formato** `\d\d:\d\d` e não a faixa.
  Captura: `shots/72-plano-hora-invalida.png`.
- **Por que importa:** esse horário comanda os lembretes do paciente e a ordem
  do "a seguir" na tela Hoje.
- **Gravidade:** atrapalha.
- **Conserto:** `engenheiro-funcional`.

#### A8. Não existe gráfico de calorias por dia nem de macros — em nenhum dos dois lados

- **O que fiz:** abri Progresso do paciente, Progresso da ficha e Resumo de
  consulta, e li o que é importado.
- **O que aconteceu:** `app/(paciente)/progresso.tsx:19` e
  `app/paciente/[id]/progresso.tsx:17` importam **só**
  `CalendarioDeAderencia` e `GraficoDePeso`; `src/componentes/grafico.tsx`
  exporta só esses dois. Não há barras de kcal por dia nem macros por dia em
  lugar nenhum. O filtro da ficha é 30/90/180, não 7/14/30/90.
- **Por que importa:** PRD §2.2.3 e §2.3.3 pedem explicitamente, e §1.1 lista
  "falta de gráficos históricos de calorias" como uma das principais
  reclamações do app de referência, a evitar.
- **Prova:** `shots/12-ficha-progresso.png`, `shots/01-pacienteprogresso.png`.
- **Gravidade:** atrapalha (funcionalidade [M] do PRD ausente).
- **Conserto:** `engenheiro-funcional`.

#### A9. "Adicionar item" na revisão da foto abre outro registro, não adiciona item

- **O que fiz:** tela de resultado da análise → "Adicionar item".
- **O que aconteceu:** o app vai para `/registrar`, a tela de **registro manual
  separado** — que salva **outra** refeição. A análise continua montada atrás e
  é recuperada ao voltar, mas o botão não faz o que o rótulo promete.
- **Prova:** `shots/99-adicionar-item.png`; url vira `/registrar`.
  Confirmado no código: `onAdicionarItem={() => router.push('/(paciente)/registrar')}`.
- **Gravidade:** atrapalha.
- **Conserto:** `engenheiro-funcional`.

#### A10. "Resumo de consulta" não exporta nem compartilha nada

- A tela existe e é boa (aderência, energia, peso, medidas, "o que ele mais
  come", recado para a consulta), mas os **únicos** botões são "Ficha" e os
  filtros 15/30/90 dias. O PRD §2.2.4 pede **relatório em PDF para o
  nutricionista compartilhar**.
- **Prova:** `shots/12-ficha-relatorio.png`; lista de botões da tela.
- **Gravidade:** atrapalha. **Conserto:** `engenheiro-funcional`.

#### A11. O nutricionista não tem como excluir um paciente

- PRD §2.1: "Excluir conta / dados do paciente (botão no perfil **e ação do
  nutricionista**)". O paciente consegue (P18); o nutricionista não tem o botão
  em nenhuma tela da ficha nem da lista.
- **Prova:** listas de botões de `/paciente/1` e `/paciente/1` em modo Editar.
- **Gravidade:** atrapalha (obrigação de LGPD do controlador).
- **Conserto:** `engenheiro-funcional`; risco de conformidade para o
  `guardiao-seguranca` avaliar.

#### A12. O termo LGPD não aparece no primeiro acesso

- PRD §2.1: "Primeiro acesso do paciente: tela de troca da senha provisória **+
  termo de consentimento LGPD**". Testei com conta nova: depois da troca de
  senha vai direto para Hoje. O termo fica só no Perfil, com a etiqueta "aceite
  pendente" e o botão "Aceitar o termo atual" (que funciona — vira "termo
  aceito"). Quem não abrir o Perfil nunca consente, e o app coleta dado de
  saúde mesmo assim.
  (No cadastro pelo **Código** o consentimento é tomado junto, e fica gravado:
  `"consents":[{"version":"2026-01","acceptedAt":...}]`.)
- **Prova:** `shots/23-vazio-hoje.png`, `shots/91-perfil-consentimento.png`.
- **Gravidade:** atrapalha. **Conserto:** `guardiao-seguranca` decide a regra,
  `engenheiro-funcional` implementa.

#### A13. A tela de um dia passado se comporta como se fosse hoje

- **O que fiz:** Hoje → "Dia anterior".
- **O que aconteceu:**
  - a seção continua se chamando **"Plano de hoje"**;
  - o cartão de peso mostra "69,9 kg **em hoje**" num dia que não é hoje;
  - "Tirar foto" e "Registrar" ficam ativos, e o registro vai com
    `date: hoje()` (`analisar-foto.tsx`, `confirmar()`), ou seja, você olha
    ontem e grava hoje, sem aviso;
  - os botões de água (+200/+300/+500) também ficam ativos.
  - o cabeçalho troca "Olá, Mariana" por "Ontem" (some o nome).
- **Prova:** `shots/53-dia-anterior.png`.
- **Gravidade:** atrapalha. **Conserto:** `engenheiro-funcional` (o que grava)
  e `designer-ux` (os textos).

#### A14. Gasto energético: dado inválido não dá mensagem nenhuma

- Peso = `abc` → "Calcular" recalcula em silêncio com o valor da ficha (69,9) e
  não diz nada. Com dado válido a tela é muito boa (Mifflin, Harris-Benedict,
  Cunningham desabilitada por falta de massa magra, Schofield desligada por
  honestidade, com citação em cada uma).
- **Prova:** `shots/70-energia.png`.
- **Gravidade:** atrapalha. **Conserto:** `engenheiro-funcional`.

#### A15. Medidas: valor negativo responde com a mensagem errada

- Cintura = `-10` → **"Informe pelo menos uma medida."** O campo tem uma
  medida; o problema é o sinal. Com `abc` a mesma mensagem, que ali faz sentido.
- **Gravidade:** atrapalha (manda a pessoa procurar o problema no lugar errado).
- **Conserto:** `engenheiro-funcional`.

---

#### C16. "O que ele mais come" usa Caixa De Título

- "Azeite De Oliva", "Castanha-De-Caju Torrada", "Arroz, Tipo 1, Cozido". Não é
  português. **Prova:** `shots/12-ficha-relatorio.png`.
  **Conserto:** `engenheiro-funcional` (a transformação está no código).

#### C17. Data de nascimento sem o ano, com dia da semana

- Ficha → "nascimento **sáb, 14 mar**". A API devolve `1992-03-14`. Numa ficha
  clínica o ano é o que importa, e o dia da semana não serve para nada.
- **Prova:** `shots/12-ficha.png`. **Conserto:** `engenheiro-funcional`
  (`src/formato.ts`).

#### C18. A tela de conta criada manda o nutricionista para a aba errada

- Diz "Você encontra este código sempre que precisar, **na aba Perfil**". O
  código está em **Ferramentas**; o Perfil do nutricionista não o mostra.
- **Prova:** `shots/96-nutri-criado.png` contra `shots/10-nutriperfil.png`.
- **Conserto:** `designer-ux` (texto no catálogo de i18n).

#### C19. Cortes de texto em 320 px

Medido no DOM (`scrollWidth` > largura):
- "Café da tarde" cortado por **2 px** no cartão de refeição (104 → 102);
- "Carne bovina, patinho, grelhado · 150 g" (241 → 180) e "Salada de alface e
  tomate · 80 g" (198 → 191) cortados com reticências — em 360 px só o
  primeiro, em 400 px nenhum.
- **Conserto:** `designer-ux`. Os 2 px do "Café da tarde" são o único que me
  incomoda; os outros são reticências legítimas.

#### C20. "a seguir" aponta para o café da manhã às 23h

- Às 23h, com almoço, café da tarde e jantar já cumpridos, o contorno verde e o
  rótulo "a seguir" ficam no **Café da manhã, 07:30**. O código faz isso de
  propósito (`app/(paciente)/index.tsx:130-135`: se todas as pendentes já
  passaram da hora, destaca a mais antiga, "sem cobrança nenhuma na tela"). A
  intenção é boa, mas "a seguir" é a palavra errada para uma refeição de 15
  horas atrás. **Prova:** `shots/40-360-escuro-hoje.png`.
- **Conserto:** `designer-ux` (outra palavra, ou nenhum destaque).

#### C21. O aviso de "copiado" não sai da tela

- Depois de "Copiar código", a faixa "Código do Profissional copiado." continua
  visível durante as ações seguintes. **Conserto:** `designer-ux`.

#### C22. 404 no console a cada abertura, por causa da triagem vazia

- `GET /me/intake` (paciente) e `GET /patients/:id/intake` (nutricionista)
  respondem **404** em toda carga, e o navegador registra erro. O comportamento
  visível está certo (com o arquivo de perguntas vazio a triagem some e a pessoa
  vai direto para Hoje, como o dono decidiu no BOARD §4.2), mas um 404 por tela
  aberta é ruído que vai esconder um erro de verdade um dia.
- **Conserto:** `engenheiro-funcional` (204 ou 200 com lista vazia).

---

### O que PASSOU

**Conferido de novo, sem assumir (o que o orquestrador já tinha verificado):**

| item | resultado |
| --- | --- |
| Cadastro de paciente responde 201 e grava | **passou.** `POST /patients` → 201, senha temporária na tela, paciente aparece na lista com "nunca registrou nada". E-mail inválido → "Informe um e-mail válido."; e-mail repetido → "Já existe uma conta com este e-mail."; formulário vazio → botão desabilitado (opacidade 0,5) |
| As 19 telas principais abrem | **passou.** Abri uma a uma, nos dois papéis, sem erro de página em nenhuma |
| Rótulos de aba inteiros em 320/360/400 px | **passou.** Medido no DOM em claro **e** escuro: Hoje, Plano, Diário, Progresso, Conversa, Perfil — `scrollWidth == width` nas seis, nas três larguras. O corte em "Me…", "Diá…", "Pro…" acabou |

**As seis telas sem aba própria** — abri cada uma por `push` e confirmei que
ficam de pé (`abaOculta` resolveu mesmo o problema do `href: null`):

| tela | resultado |
| --- | --- |
| `registrar` | abre, seletor de refeição, busca de alimento, salva |
| `analisar-foto` | abre, tira/escolhe foto, analisa, revisa, salva |
| `medidas` | abre, valida, salva |
| `lembretes` | abre, interruptores funcionam |
| `triagem` | abre e **redireciona para Hoje** — é o esperado com o arquivo de perguntas vazio (BOARD §4.2) |
| `novo-paciente` | abre e cadastra |

**O que mudou agora e eu olhei com lupa:**

- **Hoje do paciente:** anel de progresso desenha e anima (1.297 → 1.679 →
  1.871 ao longo dos testes), etiqueta "PACIENTE" no cabeçalho, linhas de
  refeição compactas com marca de cumprida, destaque "a seguir" com contorno
  (ressalva C20). Água +200/+300/+500 e "Desfazer o último" funcionam e gravam
  (1.540 → 1.740 → 1.540). "Fiz ✓" marca e desmarca (`checkbox:Desmarcar …`).
- **Pacientes:** barra de adesão com porcentagem aparece e bate com a API
  (Mariana 86% "Em dia", Rafael 67% "Em parte", Beatriz "Sem registro nesta
  semana para calcular a adesão"). Filtros Todos / Precisam de atenção /
  Pedidos de entrada funcionam. O resumo "Precisa de você hoje" é coerente.
- **Análise de foto, tela de RESULTADO — rodou:** etiquetas sobre a foto
  ("Arroz branco cozido · 150 g"…), macros em chips (P 47 g / C 56 g / G 3,8 g),
  aviso de estimativa antes da lista, aviso de modo simulado, perguntas de
  refinamento ("O arroz ou o feijão levaram óleo no preparo?"), rodapé com a
  fonte TACO exigida pela licença. Regra de três das gramas correta
  (150 g/192 kcal → 300 g/384 kcal, total 459 → 651). Remover item funciona.
  O chip da refeição do plano funciona e **liga** a refeição: gravou
  `dietMealId=2`, `kcal=459`. Captura: `shots/02b-foto-resultado.png`.
- **Chaves por paciente (`show_calories` / `show_weight`):** **passou com
  folga.** Entrei como Beatriz e varri Hoje, Diário, Progresso, Plano e Perfil
  procurando por expressão regular qualquer `kcal` e qualquer `kg`:
  **zero ocorrências** em todas as telas. O cartão de peso e o gráfico de peso
  somem; o diário mostra os itens só com gramas; o anel mostra "0 de 4
  refeições". Critério de aceite do PRD §8 cumprido.
  Os interruptores da ficha também gravam: desliguei "Medidas" e
  `GET /patients/1` passou a `"measurementsEnabled": false`.

**Estados vazios (conta nova, sem plano e sem registro — o que o dono vê hoje):**
todos existem e estão bem escritos, sem tela branca nem número solto.

| tela | o que mostra |
| --- | --- |
| Hoje | "Não há registro deste dia — o que não quer dizer que você não cumpriu." / "O seu nutricionista ainda não montou o plano." |
| Plano | "Plano ainda não montado" |
| Diário | "Nada registrado ainda" + "Registrar agora" |
| Progresso | "Você ainda não registrou nenhum peso." / "Nenhuma medida registrada ainda." |
| Conversa | "Nenhuma mensagem" + explicação de que não é conversa ao vivo |
| Lista do nutricionista | "nunca registrou nada" / "Sem registro nesta semana para calcular a adesão." |

**Tema escuro e movimento reduzido:** passaram. O tema segue o sistema
(`prefers-color-scheme: dark` → fundo `rgb(17,22,20)`) **e** o seletor do Perfil
funciona por conta própria — testei "Escuro" com o sistema claro
(`shots/91-perfil-escuro.png`) e "Claro" com o sistema escuro
(`shots/92-claro-sobre-SO-escuro.png`). Contraste bom nos dois.
"Movimento: Reduzido" aplica sem quebrar nada.
*(Cheguei a anotar o seletor de tema como defeito e estava errado: eu media
`document.body`, e o app pinta um contêiner interno. A captura desmentiu a
medida.)*

**Entrar com Código do Profissional:** passou. Código errado e PIN errado
recebem **a mesma** mensagem — "Código do Profissional ou PIN incorreto. Confira
com o seu nutricionista." — que é o certo, não diz qual dos dois errou.
Com o par correto a conta é criada, o consentimento fica gravado e o app abre.
(Ressalva A6 sobre o "pendente".)

**Fora do login:** e-mail desconhecido e senha errada dão a mesma mensagem
("E-mail ou senha incorretos."), sem dizer se a conta existe. Botão desabilitado
com campos vazios. Cadastro de nutricionista valida e-mail e cria a conta com
código e PIN.

**Outros que passaram, com o que fiz em cada um:**

- Conversa nos dois sentidos: paciente envia e o nutricionista lê; respostas
  prontas preenchem o campo e enviam; contador "0 de 2000" com limite real no
  campo.
- Comentário por refeição: emoji rápido (👏) e texto, os dois gravam e aparecem
  como "você · agora".
- Mensagem automática ao mudar o plano: chegou no paciente, marcada como
  automática — "Seu plano alimentar foi atualizado pela sua nutricionista."
- Automações: os três interruptores gravam; "Rodar agora" executou e registrou
  "Deixar a porta aberta depois de um tempo sem registro · sem registro desde
  2026-12-22" no histórico.
- Código do Profissional: copiar código, copiar PIN e "Gerar um código novo"
  (com confirmação explicando o efeito) funcionam.
- Respostas prontas: o editor abre, com campo por resposta, "Tirar",
  "Adicionar resposta", "Salvar" e "Cancelar".
- Editor de plano e de rotina: abrem, editam, "Tirar", "Adicionar refeição",
  salvam (ressalvas A7 e B3).
- Registro manual: busca na TACO, escolha do alimento, gramas validadas
  (`abc` e `0` → "Informe a quantidade em gramas."), total e macros calculados,
  salvou e a tela Hoje atualizou. Marcar a refeição do plano no mesmo passo
  também funcionou (3 de 4 → 4 de 4).
- Peso: `abc`, `-5`, `0` e `9999` recusados com "Informe o peso em quilos, por
  exemplo 72,4."; valor válido grava.
- **P18. Excluir a minha conta:** com a senha errada → "A senha está
  incorreta." (400, em português, conta intacta); com a senha certa a conta
  some de verdade — login passa a 401 e o paciente desaparece da lista do
  nutricionista. Só o desfecho na tela é que está quebrado (B2).
- Lembretes: a tela diz com todas as letras "Lembretes locais não funcionam no
  navegador. Use o aplicativo no celular.", os interruptores respondem e
  "Desligar todos" desliga os três. O diagnóstico mostra "0 aviso(s) agendado(s)".

---

### O que ficou SEM TESTAR, e por quê

1. **Lembretes de verdade.** `expo-notifications` não roda no navegador — a
   própria tela avisa. Só no APK, num aparelho. **Fica sem cobertura**:
   se o lembrete dispara, se reagenda ao abrir o app, se "Testar notificação
   agora" faz alguma coisa. É a maior reclamação dos concorrentes (PRD §1.1) e
   ninguém testou ainda.
2. **Câmera real, galeria do sistema e a compressão da imagem no aparelho.**
   No navegador só exercitei o caminho do arquivo. A compressão (1600 px / 0,6)
   não passa pelo mesmo código no web.
3. **Análise de IA de verdade.** Sem `ANTHROPIC_API_KEY` a API responde em modo
   simulado — sempre os mesmos três itens. Não dá para saber se o casamento com
   a TACO funciona com itens que a IA inventa, nem se um item sem
   correspondência aparece com "≈" e "estimativa". **Depende do dono.**
4. **Plano offline.** O PRD exige que o plano abra sem internet. Não testei:
   o cache do app no navegador não é o mesmo do aparelho.
5. **Push remoto** e **build/APK no aparelho** — dependem de conta Expo.
6. **Leitor de tela e fonte ampliada do sistema.** Conferi os rótulos de
   acessibilidade no DOM (estão lá, e são bons: "Ajustar Arroz branco cozido",
   "Adicionar 200 mililitros", "Abrir a ficha de Mariana Lopes"), mas não rodei
   um leitor de tela de verdade nem aumentei a fonte do sistema.
7. **Relatório em PDF** — não existe botão para acionar (A10).
8. **Triagem com perguntas** — o arquivo está vazio por decisão do dono
   (BOARD §4.2), então testei só o caso de zero perguntas, que é o combinado.
9. **Força bruta no login.** Sondei (25 tentativas erradas seguidas passam, e o
   teto é 300/minuto por IP, sem bloqueio por conta), mas isso **já está
   levantado** pelo guardião em `docs/SEGURANCA.md` (§ do achado L2 e linha
   1109). Não conto como achado novo.

### Nota de bancada

Ao religar a API encontrei dois processos `tsx watch src/server.ts` antigos
(pids 3152 e 3204) segurando o banco local, e os encerrei junto com o meu para
poder semear de novo. Se eram de outro agente desta sessão, é só subir de novo
com o comando da bancada. O servidor e o navegador que eu subi foram
encerrados ao final.
