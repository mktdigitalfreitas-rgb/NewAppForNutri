# Backlog de referências — Rodada 1

Agente: **pesquisador-referencias** · Data: 2026-12-28 · Projeto: NutriApp

Estrutura deste documento segue `design-skills:ux-strategy` (resultado →
oportunidade → solução → teste, JTBD, análise competitiva tipada, HEART) e
`design-skills:journey-mapping` (jornada de estado atual, momentos da verdade).
**As skills são o formato; a web é a fonte.** Cada afirmação sobre um
concorrente tem a URL ao lado.

---

## 0. Honestidade sobre as fontes (leia antes de confiar em qualquer número)

- **`WebFetch` está bloqueado nesta sessão.** `help.nutrium.com` e
  `help.gethealthie.com` **não resolveram**: "não verificado — host bloqueado
  nesta sessão". Tudo abaixo vem de `WebSearch`, que devolve trechos citados
  dessas páginas, não a página inteira. Onde só tenho o trecho, está dito.
- **Nenhum detalhe do Monju foi confirmado em fonte primária.** As buscas só
  trouxeram agregadores (screensdesign, mwm.ai). **Foto do prato e relatório em
  PDF, que o PRD §1.1 atribui ao Monju, não têm fonte.** Ver teardown.
- **Não confirmei o diário alimentar do paciente no Nutrium**, que o PRD §1.1
  afirma existir.
- Página de fabricante é **marketing**. Está marcado onde a fonte é o próprio
  produto.
- **Não houve nenhuma entrevista com paciente ou com o nutricionista dono do
  projeto.** As notas de importância e satisfação da seção 4 são **estimativas
  minhas** a partir das evidências citadas, não dado de pesquisa. A skill de
  estratégia é explícita: diagrama feito de suposição *é* uma suposição. Cada
  spec traz por isso uma **hipótese a validar** com o nutricionista real, e a
  Rodada 2 deveria incluir 5 conversas com pacientes antes de fechar a Rodada 3.

---

## 1. Frame estratégico

### Contexto de negócio

O app é de **um** nutricionista, com a marca dele. Não há paywall para o
paciente e não há aquisição paga: o paciente chega porque o profissional
mandou. Isso muda tudo em relação aos concorrentes de consumidor — o modelo
mais próximo é o **Cronometer Pro, onde o profissional paga e o cliente
conectado recebe o tier pago de graça** ([cronometer.com/pro](https://cronometer.com/pro)).

Consequência estratégica: **não competimos por download, competimos por
retenção dentro de um relacionamento que já existe.** Tudo o que os apps de
consumidor fazem para converter (paywall na entrada, corrente, ranking) é
ruído aqui, quando não é dano.

### Resultados (outcomes), não funcionalidades

| Tipo | Métrica | Dono |
|---|---|---|
| **Resultado de negócio** | O nutricionista renova o app e indica a colegas | dono do projeto |
| **Resultado de produto (paciente)** | % de pacientes **ativos na semana 4** depois do primeiro acesso | engenheiro-funcional |
| **Resultado de produto (nutricionista)** | % de registros de paciente que recebem **retorno do profissional em até 24 h** | engenheiro-funcional |
| **Métrica North Star** | **Semanas em que paciente e nutricionista interagiram pelo app** (registro de um lado + retorno do outro). Mede o valor real entregue — a relação —, é indicador antecedente da renovação e o time influencia direto. | — |

Por que esta North Star e não "registros por dia": contar registro premia
exatamente a mecânica que a ética proíbe (registrar qualquer coisa para não
quebrar a sequência). Foi o que aconteceu no Duolingo, segundo o relato do
jornalista do [PCWorld](https://www.pcworld.com/article/2924235/why-i-fell-out-of-love-with-duolingo.html):
"para não quebrar a sequência, me senti obrigado a pegar o atalho de XP fácil".

### HEART — as duas categorias desta rodada

A skill manda escolher 1–2, não as cinco. Escolhi:

| Categoria | Por que agora | Métrica |
|---|---|---|
| **Retention** | É o problema declarado: o app já existe e está no ar; o risco não é construir, é o paciente parar de usar na segunda semana | Pacientes ativos na semana 2 e na semana 4 |
| **Task success** | Três obrigações do PRD estão **ausentes do código** (plano offline, lembrete local, água). Enquanto o lembrete não dispara, nenhuma função nova retém ninguém | % de lembretes agendados que disparam; % de aberturas do plano sem rede que mostram o plano |

**Indicadores de dano, rastreados junto** (a skill pede isso explicitamente):
número de pacientes com `show_calories` desligado, quantos desligam
gamificação, e reclamações de tom nas mensagens do app.

---

## 2. Jobs to Be Done

### Paciente

- **Job principal**: *seguir o que combinei com a minha nutricionista no meio da minha vida normal.*
- **Jobs emocionais**: não me sentir julgado pelo que comi; sentir que alguém está vendo o meu esforço.
- **Job social**: ser visto pela família como alguém que está cuidando da saúde, sem virar "a pessoa da dieta" na mesa.
- **Jobs relacionados**: fazer a compra do mês, cozinhar para a casa, comer fora com outras pessoas.

### Nutricionista

- **Job principal**: *saber como cada paciente está indo entre uma consulta e outra, sem passar a noite olhando dado.*
- **Job emocional**: chegar na consulta preparado, não improvisando.
- **Job social**: ser o profissional que acompanha de perto — é o diferencial que justifica o preço da consulta.

### Mapa do job do paciente (8 estágios) e onde dói

| Estágio | O que o paciente faz | Satisfação hoje no mercado | Oportunidade |
|---|---|---|---|
| Definir | Combina a meta na consulta | Baixa: a meta é imposta, não aceita | ideia 15 |
| Localizar | Procura o que pode comer | Média: plano digital resolve (Nutrium, Dietbox) | ideia 7 (offline) |
| Preparar | Faz a compra, cozinha | **Muito baixa**: só Fitia e Dietbox dão lista de compras | ideias 12, 17 |
| Confirmar | Confere se o que fez bate com o plano | Baixa | ideia 26 (faixa) |
| Executar | Come, registra | Média: todo app faz, e faz mal (erro de porção) | ideias 10, 22, 30 |
| Monitorar | Vê se está indo bem | **Baixa e perigosa**: número cru do dia | ideias 25, 1, 41 |
| Modificar | Ajusta o plano | Baixa: depende de voltar ao consultório | ideias 14, 24 |
| Concluir | Encerra ou some | **Péssima em todo o mercado**: ninguém trata o retorno de quem sumiu | ideias 4, 5 |

Os dois buracos maiores do mercado inteiro — **Preparar** e **Concluir** — são
onde o nosso app pode ganhar, e são onde quase todo concorrente não olha.

### Quatro forças da troca (por que um paciente adota ou abandona)

| Força | O que é, aqui |
|---|---|
| **Empurra** (para fora do caderninho/WhatsApp) | Perder a foto no rolo da câmera; não lembrar o que comeu na consulta |
| **Puxa** (para o nosso app) | A nutricionista **responde** ali; o plano está no bolso |
| **Ansiedade** | "Vou ter que contar caloria?"; "ela vai ver que eu falhei" |
| **Hábito** | Já manda foto por WhatsApp e funciona |

Troca acontece quando Empurra + Puxa > Ansiedade + Hábito. **A maior alavanca
não é puxar mais — é reduzir a ansiedade.** É o que justifica as ideias 21
(triagem), 4 (retorno gentil) e 13 (marco que não zera) estarem no MVP, e é o
que todo concorrente de consumidor faz ao contrário.

---

## 3. Análise competitiva

### Tipagem dos concorrentes

| Tipo | Quem | Por que importa |
|---|---|---|
| **Direto** (mesma proposta, mesmo público) | Nutrium, Dietbox, WebDiet, Practice Better, Healthie, Cronometer Pro | Definem as **table stakes**: plano digital, diário com foto, comentário do profissional, interruptores por paciente |
| **Indireto, mesmo público** | Tecnonutri/Vitat (consumidor com nutricionista da própria empresa) | Disputa o mesmo paciente com outra proposta |
| **Indireto, mesma proposta** | Cal AI, Foodvisor, SnapCalorie, Fitia, MyFitnessPal, Lifesum, Yazio, Lose It!, Noom, MacroFactor | Definem a expectativa de **qualidade da foto e da estimativa** |
| **No nível do job** (o ponto cego perigoso) | **WhatsApp + rolo da câmera + papel da consulta**; planilha do nutricionista; **balança de cozinha** | É o que o paciente usa hoje. Se o nosso app for mais trabalhoso que mandar foto no WhatsApp, perdemos — por mais função que tenha |
| **Fora de nutrição, só pelo mecanismo** | Gentler Streak, Finch, Oura, Whoop, Apple Fitness, Headspace, Duolingo | Fonte dos mecanismos de retenção; Duolingo e Noom entram como **contraexemplo** |

### Matriz: onde está a vaga no mercado

| Atributo | Nutrium | Dietbox | Healthie / P. Better | Cal AI / Fitia | Oura / Whoop | **NutriApp hoje** |
|---|---|---|---|---|---|---|
| Plano prescrito pelo profissional | ✅ | ✅ | ✅ | ❌ | — | ✅ |
| Interruptores do que o paciente vê | ✅ | ? | ✅ (por cliente/grupo) | ❌ | — | ✅ (7 chaves) |
| Foto com IA + base nacional | parcial | base TACO/TBCA | ❌ (foto sem IA) | ✅ (base por país, Fitia) | — | ✅ (duas etapas, 73 alimentos) |
| Fome / humor / local por refeição | ❌ | ❌ | ✅ | ❌ | ✅ (journal) | ✅ |
| Comentário **e emoji** do profissional | mensagem | diário com retorno | ✅ **emoji** | ❌ | — | ✅ no diário, ❌ **no feed** |
| **Lembrete que dispara** | ✅ | ✅ (com bugs relatados) | e-mail/app | ✅ | ✅ | ❌ |
| **Plano offline** | ✅ ("sempre à mão") | ❌ (plano "sumiu") | ? | — | — | ❌ |
| **Resumo semanal automático** | ❌ | ❌ | ❌ | parcial (MFP Progress) | ✅ **WPA/MPA** | ❌ |
| **Volta gentil / modo descanso** | ❌ | ❌ | ❌ | ❌ | ✅ **Rest Mode** | ❌ |
| **Peso em tendência** | ❌ | ❌ | ❌ | ✅ **MacroFactor** | ✅ | ❌ |
| **Triagem de risco alimentar** | ❌ | ❌ | recursos p/ TA, sem triagem | ❌ | — | ❌ |
| Lista de compras | ✅ | ✅ | ? | ✅ | — | ❌ (só a chave) |

**Leitura da matriz.** As cinco linhas em negrito são, ao mesmo tempo, as de
nota mais alta e as vazias quase na fileira inteira. Três delas (lembrete,
offline, lista) são table stakes que **nós** não temos e os diretos têm —
dívida, não inovação. As outras quatro (resumo semanal, modo descanso, peso em
tendência, triagem) **ninguém em nutrição profissional tem**, e três delas já
estão provadas em outro mercado.

### Inovação de valor: qual padrão estamos usando

É um **new mash-up** (Levy): juntar o motor de retenção gentil dos apps de
saúde do corpo (Gentler Streak, Oura, Whoop) com a relação profissional ↔
paciente das plataformas clínicas, sobre uma base de alimentos nacional. Nenhum
dos dois lados fez isso.

- Oceano **vermelho**: foto com IA, contagem de caloria, plano digital. Não
  competir por atributo aqui — só não ficar atrás.
- Oceano **azul**: *acompanhamento que funciona para quem tem uma relação
  difícil com comida e peso, prescrito pelo profissional.* Ninguém está lá. A
  Healthie chega mais perto, com recursos para TA, mas **sem triagem** — e a
  própria literatura pede triagem dentro do app
  ([revisão Flinders](https://pmc.ncbi.nlm.nih.gov/articles/PMC8485346)).

---

## 4. Jornadas do estado atual

Feitas com `design-skills:journey-mapping`. **São mapas de estado atual
montados a partir do código deste repositório e das reclamações publicadas dos
concorrentes — não de entrevista.** Pela regra da skill, isto é um mapa de
suposição até cinco pacientes serem ouvidos. Sintaxe: ação com verbo,
pensamento em pergunta, sentimento em adjetivo, dor em gerúndio, oportunidade
com verbo de mudança.

Tipo de serviço: **contínuo e transformacional** (meses, o paciente muda de
estado). A skill diz que, nesse tipo, o mapa precisa cobrir o ciclo inteiro —
inclusive **recuperação e saída**, que é onde o mercado todo falha.

### 4.1 Paciente, primeiros 7 dias

| | Dia 0 — recebe o acesso | Dia 1 — primeira foto | Dias 2–3 — rotina | Dia 4 — primeiro deslize | Dias 5–7 — some ou fica |
|---|---|---|---|---|---|
| **Objetivo** | Entrar sem travar | Registrar uma refeição | Marcar "Fiz ✓", beber água | Entender que um dia ruim não derruba tudo | Decidir se isto faz parte da vida |
| **Ação** | Digita senha provisória, troca a senha, aceita o termo LGPD | Abre o "+", fotografa o prato, revisa gramas, salva | Abre o app de manhã, marca refeição | Não registra nada o dia todo | Abre, ou não abre mais |
| **Ponto de contato** | `entrada/trocar-senha`, termo | `registrar`, `analisar-foto` | `(paciente)/index` | nenhum | nenhum |
| **Pensamento** | "Vou ter que contar caloria?" | "Será que ela vai ver que isto é marmita de ontem?" | "Já marquei isso hoje?" | "Perdi tudo?" | "Alguém viu alguma coisa que eu fiz?" |
| **Sentimento** | Apreensivo | Curioso, depois inseguro | Neutro | Culpado | Esquecido |
| **Dor** | Aceitando um termo de dado sensível sem saber o que vem | Corrigindo gramas sem saber o certo | **Lembrando sozinho de abrir o app — não há lembrete nenhum no aparelho** | Encarando uma semana marcada como "não cumpriu" | **Não recebendo nada: nem retorno, nem resumo, nem volta gentil** |
| **Oportunidade** | **Triar risco alimentar** e já ligar "ocultar números" (21); **guiar a primeira foto** (42) | **Mostrar faixa em vez de número exato** (26) | **Agendar lembretes de verdade + água em um toque** (8, 30) | **Celebrar marco acumulado que não zera** (13); **oferecer pausa combinada** (5) | **Resumo semanal de segunda** (1); **retorno gentil após ausência** (4); **emoji da nutricionista em um toque** (19) |

**Momentos da verdade** (os dois que decidem a relação):
1. **Dia 1, a tela de revisão da análise.** É o "First Moment": se a estimativa
   parecer um chute, o paciente conclui que o app não serve. A evidência pesa
   contra nós — o estudo da American Society for Nutrition achou estimativas
   **cerca de um terço abaixo** do real em quatro apps de foto
   ([HealthDay](https://www.healthday.com/health-news/nutrition/how-accurate-are-photo-based-calorie-apps-4-are-put-to-the-test)).
   Daí a transparência "TACO × estimativa da IA" ser obrigatória, e nunca
   prometer precisão.
2. **Dia 4–5, o primeiro deslize.** É o momento de recuperação, e a skill diz
   que **uma falha bem tratada constrói mais lealdade que o sucesso liso**.
   Hoje o app não trata: não há nada entre "registrou" e "sumiu". É o buraco
   mais barato de tapar e o de maior retorno (ideias 4, 13, 5).

**Regra do pico-e-fim aplicada.** Hoje o fim da primeira semana é o silêncio.
Qualquer coisa que termine a semana com reconhecimento (ideia 1 + 19) muda a
memória que o paciente guarda do app inteiro.

### 4.2 Nutricionista, primeira semana com um paciente novo

| | Cadastra | Prescreve | Espera | Recebe o 1º registro | Fim da semana |
|---|---|---|---|---|---|
| **Objetivo** | Pôr o paciente no ar em minutos | Deixar plano e rotina prontos | — | Dar um retorno que valha | Saber quem precisa de atenção |
| **Ação** | Cria acesso ou passa o código | Edita dieta e rotina | Abre o feed "para ver se tem algo" | Abre a refeição, digita um comentário | Abre paciente por paciente |
| **Ponto de contato** | `novo-paciente`, `invite-code` | `paciente/[id]/plano` | `(nutricionista)/feed` | `POST /me/meals/:id/comments` | `(nutricionista)/index` |
| **Pensamento** | "Qual senha eu dei para ele?" | "Isto vai chegar no celular dele?" | "Será que ele registrou?" | "O que eu escrevo sem soar cobrança?" | "Quem eu esqueci esta semana?" |
| **Sentimento** | Ocupado | Confiante | Ansioso | Atento | Sobrecarregado |
| **Dor** | — | Não sabendo se o paciente foi avisado | **Abrindo o app no escuro, sem nada que o chame** | **Saindo do feed para o diário do paciente só para dar um emoji** (a reação existe no diário, não no feed) | **Varrendo paciente por paciente sem um resumo** |
| **Oportunidade** | — | Confirmar entrega da mudança do plano (9) | **Resumo semanal da carteira na segunda** (2); **alerta com motivo e ação** (6) | **Reagir sem sair do feed** (19) | **Relatório que se gera sozinho antes da consulta** (27+28) |

**Momento da verdade do profissional**: a primeira semana sem nenhum motivo
para abrir o app. Se o app não o chamar, ele volta à planilha — e aí o paciente
também para, porque ninguém responde. Healthie e Practice Better resolvem isso
notificando **cada** entrada
([Practice Better](https://practicebetter.io/food-mood-journal/)); o Whoop
resolve com o **resumo de segunda-feira**
([WPA](https://whoop.com/thelocker/new-weekly-performance-assessment)). O
resumo é melhor para nós: notificar cada entrada, com 30 pacientes, vira ruído.

**Ligação entre as duas jornadas** (o que a skill chama de dor do funcionário
virando dor do cliente): *o nutricionista não tem motivo para abrir o app →
ninguém comenta a refeição → o paciente se sente esquecido no dia 5 → para de
registrar → o nutricionista tem ainda menos motivo para abrir.* **Quebrar este
laço é o trabalho da Rodada 2**, e é por isso que as ideias 1, 2 e 19 entram
juntas: as três atacam o mesmo laço em pontos diferentes.

---

## 5. Teardowns

Máximo 10 linhas por app, conforme o meu arquivo de definição.

### Plataformas para o profissional (concorrentes diretos)

**Nutrium** — [App Store](https://apps.apple.com/app/nutrium/id1136652584) · [central de ajuda](https://help.nutrium.com/en/articles/4325678-nutrium-mobile-app-instruction-guide-for-nutrition-clients) *(não verificado — host bloqueado nesta sessão; os trechos abaixo vêm do resumo de busca sobre essa página)*
- Entrada: o app **só serve a quem já tem consulta** com um profissional que usa o Nutrium, e abre logo após a primeira consulta. Sem cadastro solto, sem paywall de entrada — igual ao nosso modelo.
- Primeiro minuto: plano 100% digital consultável a qualquer hora, sem papel; com planos diferentes por dia, dá para navegar entre eles.
- Chama de volta: **notificação antes da consulta** e **alertas no dia para beber água e comer**.
- Relação: mensagens com o profissional **inclusive por foto**; entre consultas o profissional **pede uma atualização de peso**.
- Mais: medidas ao longo do tempo, receitas recomendadas pelo nutricionista, atividade física via Apple Health / Google Fit ou manual.
- Reclamação com lição direta: um avaliador reclamou da **falta de um idioma para os pacientes** → i18n desde o início (BOARD F2).
- Ressalva: **não confirmei o diário alimentar do paciente** nesta sessão, embora o PRD §1.1 o afirme. Tratar como não reverificado.

**Practice Better** — [Food & Mood Journal](https://practicebetter.io/food-mood-journal/) · [ajuda](https://help.practicebetter.io/hc/en-us/articles/360048777452-Using-the-Food-Mood-Journal)
- Diário registra **local da refeição, fome antes e depois, humor antes e depois**; o fabricante diz que serve para acompanhar sintomas e dar retorno mais preciso.
- Log por busca, texto livre, **foto**, alimento próprio ou receita.
- Retenção: o profissional **comenta ou reage com emoji**, explicitamente "para manter o cliente motivado e engajado".
- Não verificado: como a foto aparece para o profissional, e se fome/humor ficam na mesma tela.

**Healthie** — [diário](https://help.gethealthie.com/article/781-food-journaling-in-healthie) *(host bloqueado; trechos via busca)* · [blog](https://www.gethealthie.com/blog/photo-food-journal-for-dietitians) · [Capterra](https://www.capterra.com/p/167439/Healthie/reviews/?page=5)
- Fluxo: o cliente fotografa, publica e **avalia métricas que o profissional definiu** — fome antes, saciedade depois, "healthiness" percebida.
- **Humores prontos** para escolher: Happy, Stressed, Tired, Confident, Anxious.
- Métricas: peso, altura, IMC, % de gordura e **métricas personalizadas**, em gráfico; sincroniza wearables e Fitbit sem wearable.
- Metas: o cliente vê metas e submetas, marca como feitas, manda mensagem; **lembretes por e-mail ou no app**.
- Retenção: o profissional é **notificado a cada entrada** e comenta nela.
- Fraqueza real (Capterra, não fabricante): faltam métricas e customização; um cliente disse que **só o peso tem gráfico**.

**Dietbox** — [paciente](https://apps.apple.com/BR/app/id648610153) · [profissional](https://apps.apple.com/app/id1089653522) · [guia editorial 2026](https://hackceleration.com/pt/labs/melhor/software-para-nutricionista)
- Paciente: plano, **lista de compras**, diário, metas, agendamento, chat e videoconferência; a loja promete "alertas nos horários corretos de cada refeição" e a descrição cita "lembretes de hidratação".
- Profissional: cálculo do plano, **substituições**, base **TBCA/TACO**, antropometria, prescrição de suplementos.
- Reclamações (guia editorial, pode ter viés comercial): bugs após atualizações, **refeições que não salvam no diário**, **fotos que somem ao editar**. Confirma o que o PRD §1.1 registra, e é a razão de "confiabilidade acima de enfeites".
- Não achei recordatório de 24 h entre as funções.

**WebDiet** — [paciente](https://apps.apple.com/us/app/id1195115431) · [profissional](https://apps.apple.com/us/app/id1397708457) · [termos de uso](https://webdietbk.com.br/termos_de_uso_webdiet.pdf)
- Dois apps separados; o do paciente é gratuito e serve a quem recebeu dieta prescrita na plataforma.
- **"Código Profissional" confirmado nos termos**: o profissional recebe um código depois do cadastro aprovado.
- **Mas**: os mesmos termos dizem que os pacientes "são cadastrados pelo profissional". Ou seja, a fonte confirma o **código**, não o **autocadastro do paciente por ele**, que o PRD §2.1 descreve. Nosso app já implementou as duas pontas (`invite-code` + `register-patient`), então a divergência não bloqueia nada — só não dá para dizer que "o WebDiet faz assim".

**Cronometer Pro** — [Pro](https://cronometer.com/pro) · [Capterra](https://www.capterra.com/p/265766/Cronometer-Pro/)
- Camada do profissional sobre o app de consumidor: metas por cliente, receitas compartilhadas, revisão dos dados, **chat 1:1, notas e documentação padronizada**, até **92 nutrientes**.
- **O cliente conectado recebe o Gold de graça** — o profissional paga para o paciente não ver paywall. É o nosso modelo, e vale citar para o dono do projeto.
- Conformidade declarada: HIPAA, GDPR, CCPA. Não achei preço atual do Pro nem evidência independente para a fama de "padrão ouro" dos dados.

**Tecnonutri / Technutri (marca Vitat)** — [App Store](https://apps.apple.com/app/id574794938) · [ajuda](https://intercom.help/tech-fit/pt-BR/articles/9444115-quer-melhorar-sua-saude-veja-porque-optar-pela-assinatura-pro) · [Vitat Cuida](https://vitat.com.br/vitat-cuida/planos/tn-web/)
- **Não é plataforma de profissional**: é consumidor com assinatura, e o Pro dá acesso a um nutricionista **da própria empresa**; o assinante **envia foto da refeição para um humano analisar**.
- Preços divergem entre páginas do próprio fabricante (R$ 249,90/mês com 12 meses sem cancelamento numa; garantia de 7 dias noutra; US$ 9,99/mês na loja). Condições pouco confiáveis.
- Único aprendizado: "foto revisada por humano" é um recurso vendável. No nosso caso o humano é o próprio nutricionista — já existe, via comentário e correção de itens.

### Apps de foto com IA (concorrentes indiretos)

**Cal AI** — [App Store](https://apps.apple.com/ee/app/cal-ai-calorie-tracker/id6480417616) · [estudo](https://www.healthday.com/health-news/nutrition/how-accurate-are-photo-based-calorie-apps-4-are-put-to-the-test) · [Newsweek](https://www.newsweek.com/popular-diet-tracking-apps-may-be-missing-hundreds-of-calories-study-finds-12252848)
- **A evidência mais forte de toda a pesquisa**: pesquisadores da American Society for Nutrition testaram quatro apps de foto, Cal AI entre eles, e caloria e gordura ficaram em média **cerca de um terço abaixo** do real. Um pesquisador do NIDDK recomendou tratar o resultado "com um grão de sal" quando não se ajusta a porção.
- Queixas recorrentes: dá a média da refeição e erra **óleo, molho e modo de preparo** — exatamente as perguntas rápidas que o PRD §2.3-7 já previu e o código já tem (`analysis/vision.ts` monta até 3 perguntas).
- Cobrança: resenhas relatam problemas; a alegação de remoção da App Store **não foi confirmada em fonte primária**.

**Foodvisor** — [App Store](https://apps.apple.com/app/id1064020872) · [teste de 1 mês](https://www.garagegymreviews.com/foodvisor-review)
- Câmera + **código de barras**; avaliadores dizem que o código de barras é mais confiável que a foto, e que a foto erra mais em **ensopados, pratos com molho, bowls com muitos ingredientes e receitas caseiras** — ou seja, feijoada, estrogonofe e marmita.
- **Coach com aulas diárias curtas** ligadas ao objetivo; 300+ receitas; log por voz e texto rápido; hidratação.
- Sem teste grátis do Premium; se o coaching humano continua incluso é **conflitante entre fontes**.

**SnapCalorie** — [TechCrunch](https://techcrunch.com/2023/06/26/snapcalorie-computer-vision-health-app-raises-3m/) · [revisão de porção, 2026](https://arxiv.org/html/2602.05078)
- Fundado por Wade Norris (ex-Google) e Scott Baron; o diferencial declarado é **sensor de profundidade** mais **revisores humanos**, com erro calórico alegado abaixo de 20% — e o fundador **não alega 100%**.
- Limite documentado: profundidade falha em **superfície reflexiva e transparente (sopa, talher metálico)**, piora ao ar livre por interferência de infravermelho e erra objeto pequeno.
- **Conclusão para nós: não investir em profundidade.** Investir em objeto de referência na foto (ideia 22) e na revisão do usuário, que já existe.

**Fitia** — [App Store](https://apps.apple.com/us/app/-/id1448277011) · [funcionalidades](https://fitia.app/features/) · [resenha](https://barbend.com/fitia-app-review/)
- Quatro entradas: **foto, código de barras, falar e digitar** (foto e voz só no pago).
- Construtor de plano semanal com troca de refeições; **a lista de compras sai do plano com a quantidade exata a comprar** (pago).
- Diferencial de verdade: **base de alimentos por país**, com prato regional (ceviche, bandeja paisa). É o argumento a favor de TACO/TBCA no nosso caso — e nós temos só 73 alimentos (BOARD F11).
- Contagens de receita divergem entre as próprias páginas (8 mil / 20 mil / 50 mil): marketing.

**MyFitnessPal** — [Progress Overview](https://support.myfitnesspal.com/hc/en-us/articles/45246617814669) · [Premium+](https://www.myfitnesspal.com/premium-plus)
- Oficial: aba **Progress** que transforma registro diário em **insights semanais**, com seção **Reports**; insights "dietitian-backed" e sugestão de macro ficam no pago.
- O **weekly digest por e-mail** (domingo, desligável nas configurações) só aparece em fontes de terceiro **conflitantes entre si** — não verificado em fonte oficial. Não usar como referência de desenho.

**Lose It! / Yazio / Lifesum** — [Lose It!](https://apps.apple.com/ca/app/lose-it/id297368629) · [Yazio](https://apps.apple.com/us/app/id946099227) · [Lifesum](https://apps.apple.com/us/app/id1498018285)
- Lose It!: **"Snap It — log food by simply taking a photo"**, na própria listagem.
- Yazio: **água com lembrete** e foto para estimar porção; jejum no Pro.
- Lifesum: grátis cobre log manual, código de barras e **resumo diário básico**.
- A tabela que atribui água e jejum ao Lifesum é de um **concorrente (Yazio)** — não verificado em fonte independente.
- Lição barata: **água com lembrete é função de base do mercado inteiro** e nós não temos (ideia 30).

**Noom** — [Healthline](https://healthline.com/nutrition/noom-diet-review) · [HelpGuide](https://helpguide.org/handbook/healthy-living/noom-review) · [Discover](https://www.discovermagazine.com/is-noom-really-all-that-different-from-other-diets-heres-what-the-experts-say)
- Faz: aulas curtas de psicologia e comportamento, log, mensagem com um "guide", comunidades.
- **O que não copiar, e é um dos achados centrais**: o semáforo vermelho/amarelo/verde. O HelpGuide liga o código de cores, somado à **pesagem diária incentivada**, a **sentimentos negativos sobre comida e imagem corporal**; uma nutricionista citada avisa que **pode ser gatilho para quem tem histórico de transtorno alimentar**.
- Crítica adicional: o conteúdo de psicologia é "algumas dicas simbólicas" sobre uma dieta de calorias como outra qualquer.

**MacroFactor** — [algoritmo](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/) · [v3](https://macrofactor.com/expenditure-v3/) · [ajuda](https://help.macrofactorapp.com/dashboard/expenditure)
- Calcula o gasto energético a partir de **duas** entradas: **tendência de peso** e **ingestão registrada** — e usa o que foi comido, não o plano.
- A tendência **separa sinal de ruído** (flutuação diária de água) e o valor calórico da mudança de peso revela o déficit real.
- Começa por uma fórmula e converge em **14–30 dias**; ajusta a meta **no check-in semanal**; o fabricante diz que a v3 aguenta bem dado faltando.
- Validação declarada contra **câmara metabólica**, sem números publicados nos resultados que achei — fabricante, trate como alegação.
- **Dois presentes para nós**: o **peso em tendência** (ideia 25, esforço P, nota máxima) e o **gasto adaptativo** (ideia 24, o diferencial técnico mais defensável que existe neste mercado).

### Retenção gentil e hábito (fora de nutrição)

**Gentler Streak** — [App Store](https://apps.apple.com/us/app/gentler-streak-fitness-tracker/id1576857102) · [TechRadar](https://www.techradar.com/au/computing/websites-apps/this-fitness-app-shows-apple-a-better-way-to-track-my-workouts)
- Mecanismo central, o oposto da corrente: **dia de descanso não quebra a sequência**; dá para descansar e voltar **sem culpa**, e o app "não derruba a sequência quando você não está a fim".
- Em vez de fechar anéis, responde à **prontidão do dia** — descanso, leve ou intenso — lendo sono e dados do relógio.
- Privacidade: dado fica no aparelho via HealthKit, **sem processamento externo**.
- Acessibilidade declarada: VoiceOver, texto maior, contraste suficiente, e **aviso de que não é dispositivo médico**. Os dois últimos são padrão de qualidade que devemos igualar (PRD §4 já pede o primeiro).

**Finch** — [App Store](https://apps.apple.com/br/app/id1528595748)
- Faz: exercícios de autocuidado personalizados, metas com **celebração do acumulado**, journaling guiado, check-in de humor de manhã, metas repetidas ("My Focus"), e o bichinho **cresce quando você cumpre tarefas**.
- **Não verificado — e era justamente a pergunta da pesquisa**: como o app trata dias perdidos e se o bichinho sofre quando se pula um dia. Nem a loja nem a busca respondem. Portanto **não** podemos citar o Finch como prova de "hábito sem culpa"; citamos só a celebração do acumulado.

**Oura** — [Readiness](https://ouraring.com/the-oura-readiness-score) · [Rest Mode](https://support.ouraring.com/hc/en-us/articles/360058599753)
- **Rest Mode**: em doença, lesão ou fase em que não dá para bater meta, o usuário **silencia temporariamente a pontuação de atividade**, e as tendências passam a mostrar só o que serve à recuperação. É a "pausa combinada" sem perda — copiar quase literal (ideia 5).
- **Tags**: o usuário marca comportamentos e vê a **correlação** deles com as tendências (ideia 41).
- Prontidão 0–100 junta sono, atividade e sinais do corpo; a assinatura entrega **resumo diário ao acordar**; tendências em visão diária, semanal e mensal.

**Whoop** — [WPA](https://whoop.com/thelocker/new-weekly-performance-assessment) · [MPA](https://www.whoop.com/thelocker/monthly-performance-assessment) · [Journal](https://whoop.com/thelocker/the-whoop-journal) · [guia de auto-experimento](https://www.whoop.com/us/en/thelocker/a-guide-to-self-experimentation-optimizing-your-habits-for-performance/)
- **Weekly Performance Assessment**: chega **toda segunda-feira** a quem registrou dado suficiente (uma página mais antiga fala em ao menos 5 dias, 7 recomendados), com o balanço da semana e as tendências recentes. É o molde direto das ideias 1 e 2.
- **Monthly**: a análise mais profunda, incluindo o **efeito isolado de um comportamento** sobre a recuperação.
- **Journal → Impacts**: o membro registra escolhas do dia (as páginas citam 100+, 140+ e 300+ conforme a data) e o app correlaciona cada uma com a recuperação.
- **Duas regras de ouro que herdamos**: registrar **no máximo 10 comportamentos por vez**, e olhar os Impacts **só depois de algumas semanas**. Isso define o tamanho da nossa rotina diária e a janela mínima da ideia 41.

**Apple Fitness (anéis)** — [ajuda](https://support.apple.com/108359) · [Newsroom jan/2026](https://www.apple.com/newsroom/2026/01/stay-active-in-the-new-year-with-apple-watch/)
- **Toda segunda-feira** chega o resumo da semana anterior e o usuário **ajusta a meta da semana seguinte**, com o aparelho **sugerindo meta pelo desempenho anterior**. Automação de meta sem humilhação — e é a prova de que segunda-feira é o dia certo (ideias 1, 2).
- **Awards** por recorde pessoal, sequência e marco, agrupados em categorias.
- **Compartilhar anéis e competição de 7 dias por pontos**: exatamente o que a nossa regra de ética proíbe entre pacientes → "não usar".
- Queixa anedótica: prêmio que "trava" numa métrica antiga depois que a meta é superada — cuidado de implementação para a ideia 13.

**Headspace** — [App Store](https://apps.apple.com/ca/app/id493145008)
- Faz: lembretes diários e acompanhamento de progresso; **Mindful Moments** (notificações) e mini-meditações de 2–3 min; sessões SOS para momento de estresse.
- **Não verificado**: se há corrente e como ela funciona — nenhuma das fontes fala. Não citar o Headspace como exemplo de "sem corrente".
- O "buddy" aparece em listagens antigas e um avaliador recente **sente falta** dele; status atual incerto. Em todo caso, nosso equivalente a "buddy" é o próprio nutricionista — não precisamos de outro paciente.
- Aprendizado aproveitável: **a sessão de 2–3 minutos como unidade**. O nosso equivalente é o conteúdo educativo curto do profissional (ideia 16).

**Duolingo** — estudado **como contraexemplo**, conforme a regra de ética — [Deceptive Patterns](https://deceptive.design/articles/when-a-user-uses-duolingo-on-a-series-of-consecutive-days-this-is-called-a-streak-if-users-miss-a-day-they-can-pay-to-repair-it) · [artigo de IHC](https://deceptive.design/articles/teaching-or-manipulating-on-the-adoption-of-bright-and-deceptive-patterns-by-duolingo) · [PCWorld](https://www.pcworld.com/article/2924235/why-i-fell-out-of-love-with-duolingo.html)
- O catálogo Deceptive Patterns registra a corrente que quebra e **pode ser "consertada" pagando** — o próprio catálogo diz que são exemplos de padrão, **não** acusação de ilegalidade.
- Artigo de 2025 (Castro e Valença, simpósio brasileiro de IHC) identifica **notificações excessivas e imagens emocionalmente carregadas** como padrões manipulativos, ao lado de práticas éticas.
- Relato de jornalista: "para não quebrar a sequência, me senti **obrigado** a pegar o atalho de XP fácil" — a corrente **desvia o comportamento do objetivo real**. Em nutrição isso vira registro falso, que contamina o dado clínico do nutricionista. É dano, não só chatice.
- Congelamento de sequência existe, mas é **escasso de propósito**.

### Evidência clínica que manda em tudo (não é app)

[Revisão sistemática Flinders, 38 estudos](https://pmc.ncbi.nlm.nih.gov/articles/PMC8485346) · [ensaio randomizado](https://pubmed.ncbi.nlm.nih.gov/39671845/) · [Duke Psychiatry](https://psychiatry.duke.edu/blog/trouble-tracking) · [Alliance for Eating Disorders](https://www.allianceforeatingdisorders.com/health-tracking-apps-and-disordered-eating/)
- Quem usa app de dieta e fitness **tem mais chance de ter alimentação desordenada** que quem não usa — **associação, não causalidade**.
- Contraponto honesto: um **ensaio randomizado** com universitárias de **baixo risco** não achou aumento de risco após 1 mês no MyFitnessPal. O ensaio **excluiu pessoas de alto risco** — ou seja, não absolve o desenho para quem mais importa aqui.
- Direção do efeito: quem já tem predisposição pode ser quem mais procura esses apps, e por isso os autores pedem **mais triagem dentro do app** → origem direta da ideia 21.
- Especialistas em TA apontam "**formação de culpa pela própria natureza dos modelos persuasivos**", alertam que visualização e mensagem podem disparar comportamento (ex.: **excesso de competição**) e recomendam **consultar recomendação de especialista durante o desenho** — no nosso caso, o próprio dono do app é esse especialista: toda spec de gamificação precisa passar por ele.
- Clínicos citam apps que deixam o usuário pôr **meta calórica baixa demais para qualquer adulto**; no nosso app só o nutricionista define meta, então acertamos por desenho — e isso **não pode mudar**.

---

## 6. Backlog — 42 ideias

Colunas obrigatórias do meu arquivo de definição, mais duas que o contexto
desta rodada exige:

- **Já implementado?** — conferido em `api/src/routes/`,
  `api/src/db/migrations.ts` e `app/app/` **deste** repositório, não no PRD. O
  app já está no ar; marcar só "está no PRD" levaria a reconstruir o que existe.
- **Opor.** — *opportunity score* de Ulwick, como pede `ux-strategy`:
  `importância + (importância − satisfação)`, cada uma de 0 a 10. **Acima de 10
  é oportunidade significativa; acima de 15 é extrema.** Satisfação é a do
  paciente/nutricionista **hoje**, considerando o nosso app e os concorrentes
  juntos. **Os dois números são estimativa minha**, derivada das evidências
  citadas na seção 5 — não de entrevista (ver seção 0).
- **Nota 1-5** continua sendo a nota do meu arquivo: valor para o paciente ×
  valor para o nutricionista × retenção saudável ÷ esforço.

Esforço: **P** até ~1 dia · **M** alguns dias · **G** mais que isso ou
dependente de terceiro.

| # | Função | Apps que fazem | Mecanismo de retenção/valor | Esforço | Risco (saúde, privacidade, ética) | Nota | Opor. | Já está no PRD? | Já implementado? |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Resumo semanal automático para o paciente (o que foi bem, uma coisa a ajustar) | Whoop WPA (segunda-feira), Apple (resumo de segunda), Oura, MFP Progress | Troca a cobrança diária por um ritual semanal previsível; dá sentido ao registro | M | Médio: texto elogio-primeiro, e **sem número** quando `show_calories` off | 5 | 14 | Não | **Não** |
| 2 | Resumo semanal da carteira para o nutricionista (todos os pacientes, segunda de manhã) | Whoop MPA; Healthie notifica por entrada | Dá ao profissional um motivo recorrente de abrir o app; quebra o laço da seção 4.2 | M | Baixo. **Não pode virar ranking de pacientes** | 5 | 15 | Não | **Não** |
| 3 | Lembrete que aprende o horário real do paciente | Ninguém em nutrição; Apple sugere meta pelo desempenho; Oura resumo matinal | Lembrete na hora certa é obedecido; na hora errada vira ruído e é desligado | M | Médio: mudança precisa ser visível e reversível; nunca mover sem avisar | 5 | 13 | Não | **Não** |
| 4 | Retorno gentil após dias sem uso (sem cobrança, sem "recuperar o atraso") | Gentler Streak (descanso não quebra), Oura Rest Mode | Recupera o paciente sumido — que é exatamente quem o app perde (jornada, dia 5–7) | P | Baixo com texto revisado. É o antídoto direto do padrão Duolingo | 5 | 15 | Não (o PRD só pede "sem tom de cobrança") | **Não** |
| 5 | Modo descanso / pausa combinada (viagem, doença, luto) | Oura Rest Mode | Evita a semana inteira marcada "não cumpriu", que é o que faz desinstalar | P | Baixo. O nutricionista precisa ver que houve pausa | 4 | 11 | Não | **Não** |
| 6 | Alerta ao nutricionista **com motivo e ação sugerida** | Nutrium (feed ao vivo), Healthie (notificação em tempo real) | Transforma dado em próxima ação; corta o tempo de triagem | M | Médio: **não** sugerir conduta clínica, só priorizar atenção | 4 | 10 | Parcial (§2.2.1 pede o alerta, não o motivo) | **Parcial** (`GET /feed` + alertas na lista) |
| 7 | Plano alimentar offline (cache no aparelho) | Nutrium ("sempre à mão"); lição dos bugs do Dietbox | Confiabilidade pura: "o plano sumiu" é a queixa nº 1 dos líderes brasileiros | M | Baixo; dado de saúde em cache exige limpeza no logout | 5 | 16 | **Sim, obrigatório** (§2.3-1b) | **Não** — nenhum cache nem AsyncStorage no app |
| 8 | Lembretes locais que disparam + "Testar agora" + diagnóstico de permissão | Dietbox (por refeição), Nutrium (água e refeição), Yazio (água) | Sem lembrete o paciente esquece; com lembrete que falha, desinstala | M | Baixo se o tom for acolhedor e desligável por tipo | 5 | **19** | **Sim, obrigatório** (§2.3-5) | **Não** — a API devolve horários em `GET /me/reminders`, o app não agenda nada |
| 9 | Push remoto do comentário do nutricionista | Healthie e Practice Better notificam na hora | A resposta do profissional é o que mais traz o paciente de volta | M | Baixo, **desde que nunca haja kcal/peso no corpo da notificação** | 4 | 12 | Sim, não obrigatório (§2.5) | **Parcial** (`push_tokens` + `POST /me/push-token`; nada é enviado) |
| 10 | Registro por texto livre ("2 ovos mexidos e 1 pão francês") | Fitia (type-to-track), Foodvisor (quick-add) | Cobre quem não pode ou não quer fotografar; menos abandono do registro | M | Médio: mesma incerteza de porção da foto, com menos pistas | 4 | 9 | Sim **[S]** (§2.3-6) | **Não** |
| 11 | Registro por voz (ditado do sistema → texto) | Fitia (speak-to-track), Foodvisor | Acessibilidade e velocidade; reaproveita a ideia 10 | P (após 10) | Baixo | 3 | 7 | Sim **[S]** (§2.3-6) | **Não** |
| 12 | Lista de compras gerada do plano, com itens marcáveis | Nutrium, Dietbox, WebDiet, Fitia (com quantidade exata) | Ataca o estágio "Preparar", o mais mal servido do job map | M | Baixo | 4 | 12 | Sim **[S]** (§2.3-6) | **Não** — só existe a chave `shopping_list_enabled` |
| 13 | Marcos de hábito acumulados que **nunca zeram** | Apple Awards (recorde, marco); Finch (celebra acumulado) | Reconhecimento sem medo de perder — o oposto exato da corrente | P | Baixo. **Exige interruptor por paciente** | 5 | 13 | Não (o PRD só cita streak "sem exageros") | **Não** (há `streak` em `adherence.ts`, sem marcos) |
| 14 | Desafio semanal prescrito pelo nutricionista (1 hábito, 7 dias) | Healthie (metas e submetas), Finch (My Focus), Foodvisor (aulas) | Foco em uma coisa só; vira assunto da próxima consulta | M | Médio: o desafio é do profissional, **nunca** do algoritmo | 5 | 13 | Não | **Não** |
| 15 | Metas combinadas: o paciente **aceita** a meta no app | Healthie (cliente vê e marca metas) | Adesão a meta aceita é maior que a imposta; fecha o ciclo da consulta | M | Baixo | 4 | 10 | Parcial (metas existem, só leitura) | **Não** |
| 16 | Biblioteca de conteúdo educativo do próprio nutricionista | Foodvisor Coach, Noom (aulas curtas), Nutrium (receitas do profissional), Headspace (2–3 min) | Motivo de abrir o app em dia sem registro; é a marca do profissional | M | Médio: conteúdo é do profissional; o app não prescreve nada | 4 | 11 | Não | **Não** |
| 17 | Receitas prescritas, ligadas às refeições do plano | Nutrium, Foodvisor (300+), Fitia | Resolve o "o que eu faço com isto" do plano (estágio Preparar) | M | Baixo | 3 | 7 | Não | **Não** |
| 18 | Respostas rápidas do nutricionista (modelos salvos) | Healthie (orienta começar pelo positivo) | Baixa o custo de responder → o profissional responde mais | P | Baixo | 3 | 2 | **Sim** (§2.5) | **Sim** (`GET/PUT /quick-replies`) |
| 19 | Comentar e reagir com emoji **direto do feed**, em um toque | Practice Better e Healthie (comentário **ou emoji**); Nutrium (feed ao vivo com ação rápida) | Retorno em 1 s em vez de 30 s; o paciente sente que foi visto todo dia | P | Baixo. Só emoji de acolhimento, **nenhum de punição** | 4 | 10 | **Sim** (§2.2.0 exige a ação rápida **no feed**) | **Parcial, e o recorte é estreito**: a API aceita `emoji` nos dois sentidos (`me.ts:394`, `patients.ts:457`) e a tela `paciente/[id]/diario.tsx` já tem os botões de emoji. **O feed (`(nutricionista)/feed.tsx`, 108 linhas) só marca "sem comentário" e não tem nenhuma ação de comentar.** |
| 20 | Visão sem números para quem tem "ocultar calorias" | Nutrium (interruptores), Healthie (recursos para TA) | Mantém no app quem seria prejudicado por ver número o dia todo | M | **Alto se falhar**: um número vazado numa tela quebra a promessa inteira | 4 | 12 | **Sim**, decisão obrigatória 2 | **Parcial** — chaves no banco e nos presenters; falta auditar tela a tela |
| 21 | Triagem breve de risco alimentar no 1º acesso → sugere ocultar números | **Ninguém.** Vem da literatura: os autores pedem "more in-app screening processes" | Protege quem mais corre risco e entrega ao profissional algo que ele não tinha | M | **Alto nos dois sentidos**: não é diagnóstico; resultado só para o nutricionista; **nunca** mostrado como rótulo ao paciente | 5 | 16 | Não | **Não** |
| 22 | Objeto de referência na foto (talher, mão) para calibrar porção | SnapCalorie (profundidade + revisor humano) | Ataca a maior fonte de erro: gramas, não identificação | M | Médio: não prometer precisão | 3 | 8 | Sim **[S]** (§2.4) | **Não** |
| 23 | Painel do erro da IA (estimado × corrigido) para o nutricionista | Ninguém no mercado de consumidor | Transparência: o profissional sabe quanto confiar na foto | P | Baixo | 3 | 7 | **Sim** (§2.4, `analysis_feedback`) | **Parcial** — tabela + `GET /analysis-feedback`, sem tela |
| 24 | Gasto energético **adaptativo** (peso em tendência × ingestão → sugestão de meta) | MacroFactor (expenditure v3) | O diferencial técnico mais defensável deste mercado; mata o chute da fórmula | G | **Alto**: sugestão **só para o nutricionista**; jamais ajuste automático da meta | 5 | 15 | Não (o PRD só pede fórmulas fixas) | **Não** (`POST /patients/:id/energy` usa fórmula) |
| 25 | Peso em **tendência** (média móvel) em vez do número cru do dia | MacroFactor (separa sinal de ruído), Oura (tendências) | Tira o pânico da flutuação diária de água | P | Baixo — e **reduz** risco: menos reação ao número do dia | 5 | 15 | Não | **Não** (`weight_logs` e gráfico mostram o valor cru) |
| 26 | Meta como **faixa** (±10%) em vez de número único | MacroFactor (faixas); crítica ao semáforo do Noom | "Dentro da faixa" é alcançável; "1.847 de 1.800" é fracasso diário | P | Baixo | 4 | 11 | Parcial (±10% já é regra de aderência, não de exibição) | **Parcial** — regra em `adherence.ts`; a tela mostra número |
| 27 | Relatório do período em PDF | Dietbox, Cronometer Pro (documentação); Monju **não confirmado** | O profissional leva para a consulta e para o médico | M | Médio: PDF com dado de saúde **sai** do app — precisa aviso e expiração | 4 | 10 | **Sim** (§2.2.4) | **Parcial** — `GET /patients/:id/report` devolve JSON, não PDF |
| 28 | Relatório gerado **sozinho** antes da consulta | Whoop MPA (mensal), Practice Better (documentação padronizada) | Automação pura: o profissional chega na consulta com o resumo pronto | M | Baixo | 4 | 11 | Não (o PRD pede o relatório, não o agendamento) | **Não** |
| 29 | Anamnese / questionário pré-consulta | Dietbox (QPC), Practice Better, Healthie | Encurta a consulta e melhora o plano | M | Médio: mais dado sensível, precisa entrar no termo LGPD | 3 | 9 | Sim **[C]** (§2.2.3) | **Não** |
| 30 | Água com botões +200/+300/+500 ml e lembrete próprio | Nutrium, Dietbox (hidratação), Yazio (água com lembrete) | O registro mais fácil que existe: cria o hábito de abrir o app | P | Baixo | 4 | 13 | **Sim** (§2.3-1) | **Não** — `routine_tasks` tem `unit`, mas não há botão nem tarefa pronta |
| 31 | Código de barras de alimento embalado | Fitia, Foodvisor, Lifesum, Lose It! | Precisão alta num caso específico | G | Médio: depende de base de terceiro com licença | 2 | 4 | Não — **fora de escopo** declarado (§1) | **Não** |
| 32 | Apple Saúde / Health Connect | Nutrium, Fitia, Healthie, Oura, Gentler Streak | Preenche a rotina sem digitação | G | Médio: mais dado sensível, mais termo | 2 | 5 | Sim **[C]** (§2.3-7, "só prepare o terreno") | **Não** |
| 33 | Agenda de consultas com lembrete | Nutrium (notifica antes), Dietbox, Healthie | Reduz falta à consulta | G | Baixo | 2 | 5 | Não — fora de escopo | **Não** |
| 34 | Videochamada | Dietbox, Healthie, Practice Better | — | G | Médio (dado de saúde em vídeo) | 1 | 3 | Não — **fora de escopo** declarado | **Não** |
| 35 | Assistente de IA do paciente | Monju (**via agregador, não confirmado**), Foodvisor Coach | Responde fora do horário do nutricionista | G | **Alto**: risco de o app parecer prescrever; exige limite duro e aviso | 3 | 9 | Sim **[S]** (BOARD F16) | **Não** |
| 36 | Modo escuro e fonte maior | Gentler Streak (VoiceOver, texto maior, contraste) | Conforto e acessibilidade; uso à noite | M | Baixo | 3 | 7 | Sim, "se couber" (§5; BOARD F14) | **Não** — dono: designer-ux |
| 37 | i18n (tirar texto fixo do código) | Lição da reclamação no Nutrium | Não é retenção: é dívida que trava tudo depois | M | Baixo | 4 | 11 | **Sim** (§2.1) | **Não** — BOARD F2, dono: engenheiro-funcional |
| 38 | Diário de sintomas / efeitos colaterais | Monju (**via agregador, não confirmado**) | Para paciente em GLP-1, é o motivo de abrir o app | M | Médio: sintoma é dado clínico; o app não interpreta | 3 | 7 | Não | **Não** |
| 39 | Fome, humor e local opcionais por refeição | Practice Better (antes/depois, local), Healthie (humores prontos) | Tira a conversa do número e leva para o comportamento | M | Baixo | 4 | 4 | **Sim** (§2.3-8) | **Sim** (`hunger_before/after`, `mood`, `place`, com `hunger_mood_enabled`) |
| 40 | Fotos de progresso privadas | Nutrium (evolução), Practice Better | Mostra mudança a quem o peso não muda | M | **Alto**: foto de corpo é o dado mais sensível do app | 2 | 7 | Sim **[S]** (§2.2.3) | **Não** (medidas existem, fotos não) |
| 41 | "Impactos": correlação entre uma tarefa da rotina e o resultado | Whoop Journal → Impacts, Oura Tags | Mostra ao paciente que o hábito **dele** fez diferença, com o dado dele | M | Médio: correlação não é causa; exige janela mínima e linguagem cuidadosa | 4 | 11 | Não | **Não** |
| 42 | Onboarding de um minuto com a primeira foto guiada | Lição invertida de Monju e Cal AI (onboarding longo e paywall na entrada são as queixas) | A primeira sessão decide se o paciente volta | P | Baixo | 4 | 11 | Parcial (§1.1 manda evitar onboarding longo) | **Parcial** — há troca de senha e termo, nenhum guia de primeira foto |

### Matriz importância × satisfação (resumo)

| Quadrante | Ideias | O que fazer |
|---|---|---|
| **Mal servido** (alta importância, baixa satisfação) | 8, 7, 21, 4, 2, 25, 24, 1, 13, 30, 3, 14, 12, 9, 20, 41, 28, 16, 42 | **Inovar aqui.** É de onde saem as 20 escolhidas |
| **Table stakes** (alta importância, alta satisfação) | 18, 39, e o que já está no ar (foto em duas etapas, interruptores, aderência, feed, mensagens) | **Manter, não reinvestir.** Nenhuma vantagem competitiva, mas quebrar é fatal |
| **Super servido** (baixa importância, alta satisfação) | — | — |
| **Baixa prioridade** | 31, 32, 33, 34, 40, 38, 17, 11 | Ignorar nesta fase |

---

## 7. Árvore de oportunidade e as escolhas

```
RESULTADO: paciente e nutricionista interagem pelo app na semana 4
│
├── OPORTUNIDADE A — "Eu esqueço de abrir o app, e quando abro o plano não carrega"
│   ├── 8  Lembretes locais que disparam de verdade        ← MVP 1
│   ├── 7  Plano offline                                   ← MVP 2
│   ├── 30 Água em um toque                                ← MVP 3
│   └── 3  Lembrete que aprende o horário real             ← fase seguinte
│
├── OPORTUNIDADE B — "Eu falhei um dia e senti que perdi tudo"
│   ├── 13 Marcos acumulados que não zeram                 ← MVP 4
│   ├── 4  Retorno gentil após ausência                    ← MVP 5
│   ├── 5  Modo descanso / pausa combinada                 ← fase seguinte
│   └── 26 Meta como faixa                                 ← fase seguinte (junto com 25)
│
├── OPORTUNIDADE C — "Ninguém viu nada do que eu fiz esta semana"
│   ├── 1  Resumo semanal do paciente                      ← MVP 6
│   ├── 19 Emoji em um toque                               ← MVP 7
│   ├── 2  Resumo semanal da carteira (lado do profissional) ← MVP 8
│   └── 16 Conteúdo educativo do profissional              ← fase seguinte
│
├── OPORTUNIDADE D — "O número do dia me assusta mais do que me ajuda"
│   ├── 25 Peso em tendência                               ← MVP 9
│   ├── 21 Triagem de risco no primeiro acesso             ← MVP 10
│   └── 24 Gasto energético adaptativo                     ← fase seguinte
│
└── OPORTUNIDADE E — "Eu sei o que comer, não sei o que comprar nem cozinhar"
    ├── 12 Lista de compras                                ← fase seguinte
    ├── 17 Receitas ligadas ao plano                       ← depois
    └── 10 Registro por texto livre                        ← fase seguinte
```

### As 10 do MVP (Rodada 2)

Ordenadas por dependência, não por nota. As três primeiras são **obrigações do
PRD ausentes do código**: função nova em cima de lembrete que não dispara não
retém ninguém.

| ordem | # | Função | Opor. | Por que entra agora |
|---|---|---|---|---|
| 1 | 8 | Lembretes locais + "Testar agora" + diagnóstico | **19** | Maior score do backlog. Obrigatório no PRD §2.3-5 e **ausente do app** (a API já devolve os horários). É o estágio "Monitorar" do job map e o dia 2–3 da jornada. |
| 2 | 7 | Plano alimentar offline | **16** | Obrigatório no PRD §2.3-1b e ausente. "O plano sumiu" é a queixa nº 1 dos líderes brasileiros; o Nutrium ganha aí. Task success, não enfeite. |
| 3 | 30 | Água com +200/+300/+500 ml | 13 | Esforço P, pedido no PRD §2.3-1, **função de base em todo o mercado** e nós não temos. É o registro mais barato que existe: cria o hábito de abrir o app em dia sem foto. |
| 4 | 13 | Marcos acumulados que nunca zeram | 13 | Esforço P. Dá o reconhecimento do Apple Awards **sem** a mecânica de perda do Duolingo, que a seção 8 proíbe. Com interruptor por paciente. |
| 5 | 4 | Retorno gentil após ausência | **15** | Esforço P e ataca o momento da verdade nº 2 da jornada (dia 4–5). Nenhum concorrente trata o estágio "Concluir". A skill é explícita: falha bem tratada constrói mais lealdade que sucesso liso. |
| 6 | 1 | Resumo semanal automático do paciente | 14 | Primeira automação de verdade (BOARD F4). Substitui pressão diária por ritual semanal — mecanismo do Whoop WPA e do resumo de segunda da Apple, ambos verificados. |
| 7 | 19 | Comentar e reagir com emoji direto do feed | 10 | **O menor item do pacote**: a API e os botões de emoji já existem no diário; falta só levá-los ao feed, que o PRD §2.2.0 exige e que hoje não tem ação nenhuma. Practice Better e Healthie mostram que é o retorno que o profissional **de fato** dá todo dia. |
| 8 | 2 | Resumo semanal da carteira do nutricionista | **15** | Reaproveita o cálculo do item 6 e é o que faz **ele** voltar toda semana. Sem isto, o laço da seção 4.2 não quebra: paciente registra, ninguém responde, paciente para. |
| 9 | 25 | Peso em tendência (média móvel) | **15** | Esforço P, dados já em `weight_logs`: é cálculo e gráfico. Reduz a reação ao número do dia — exatamente o que a literatura de TA pede — e é entrada obrigatória da ideia 24. |
| 10 | 21 | Triagem de risco alimentar no primeiro acesso | **16** | Nenhum concorrente faz e a revisão sistemática pede explicitamente. Liga sozinha a decisão obrigatória 2 do PRD ("ocultar calorias"), que hoje depende de o nutricionista adivinhar. É a nossa posição de oceano azul. |

**Soma do esforço**: 5 itens P (3, 4, 5, 7, 9) e 5 itens M (1, 2, 6, 8, 10).
Cabe numa rodada, e os cinco P entregam valor já na primeira semana.

**O que ficou de fora do MVP mesmo com score alto, e por quê**: 24 (score 15)
tem esforço G e **depende** do item 9; 3 (score 13) depende do item 1 existir e
ter semanas de dados reais; 14 (score 13) precisa do resumo semanal para ter
onde aparecer. Nenhum dos três foi descartado — são os três primeiros da fase
seguinte.

### As 10 da fase seguinte (Rodada 3 em diante)

| ordem | # | Função | Opor. | Por que só depois |
|---|---|---|---|---|
| 1 | 3 | Lembrete com horário aprendido pelo comportamento | 13 | **Depende** do MVP 1 existir e acumular algumas semanas de horário real de registro. |
| 2 | 14 | Desafio semanal prescrito pelo nutricionista | 13 | Precisa do resumo semanal (MVP 6) para ter onde aparecer e ser avaliado. |
| 3 | 24 | Gasto energético adaptativo | **15** | Maior diferencial técnico do backlog, mas esforço G e **exige o peso em tendência** (MVP 9) como entrada. Sugestão só ao nutricionista. |
| 4 | 12 | Lista de compras | 12 | Ataca o estágio "Preparar", o mais mal servido do job map. A chave `shopping_list_enabled` já existe sem função atrás; quatro dos cinco diretos têm. |
| 5 | 27+28 | PDF do relatório **e** geração automática antes da consulta | 10 / 11 | O conteúdo já existe em `GET /patients/:id/report`: falta renderizar e agendar. Entregar juntos — agendamento sem PDF não serve para nada. |
| 6 | 26+20 | Meta como faixa **e** auditoria tela a tela do "ocultar números" | 11 / 12 | A faixa é barata, mas as duas mexem na mesma superfície de exibição; fazer juntas evita passar duas vezes por todas as telas. |
| 7 | 15 | Metas combinadas aceitas pelo paciente | 10 | Fica barato depois que o desafio semanal (item 2) criar o conceito de "combinado" na interface. |
| 8 | 16 | Conteúdo educativo do próprio nutricionista | 11 | Dá cara de marca própria e motivo de abrir em dia sem registro. Unidade de 2–3 min, como no Headspace. |
| 9 | 41 | "Impactos": hábito da rotina × resultado | 11 | Só faz sentido com meses de `routine_checks`. O próprio Whoop manda olhar **depois de semanas** e limitar a **10 comportamentos**. |
| 10 | 10 | Registro por texto livre | 9 | [S] no PRD; cobre quem não fotografa. Depois porque reusa o pipeline de análise, que ainda está evoluindo (base TACO incompleta, BOARD F11). |

**Dependências externas que podem reordenar isto**: a ideia 9 (push remoto) não
entra em nenhuma das duas listas porque **depende de conta Expo**, que o BOARD
§2 registra como bloqueio do dono do projeto. Assim que a conta existir, ela
sobe para o topo da fase seguinte — é o que mais aproveita o MVP 6 e 7.

---

## 8. Teste de responsabilidade e o que não usar

`ux-strategy` manda submeter a direção a três perguntas antes de fechá-la, e
rodar pelo menos um teste ético. Feito aqui.

| Dimensão | Pergunta | Veredicto para este MVP |
|---|---|---|
| **Dano** | Isto pode machucar alguém, mesmo sem querer? | **Sim, em dois pontos.** (a) A ideia 13 é gamificação: nasce com interruptor por paciente, sem comparação entre pessoas e sem nada que se perca. (b) A ideia 21 cria um dado novo e delicado: fica **só** com o nutricionista, nunca vira rótulo na tela do paciente, e o texto não pode dar a entender diagnóstico. |
| **Acesso** | Quem fica de fora? | Aparelho antigo sem câmera boa, pessoa com pouca letra, quem não tem internet o tempo todo e quem usa leitor de tela. **As ideias 7 (offline), 30 (toque em vez de digitar) e 42 (onboarding curto) existem por causa disto.** O Gentler Streak declara VoiceOver, texto maior e contraste — é o patamar a igualar; o PRD §4 já pede toque ≥ 44 px e rótulo de leitor de tela. |
| **Sustentabilidade** | O que acontece em escala? | O app é de um nutricionista; "escala" aqui é ele atender mais gente sem perder qualidade. Os resumos semanais (1 e 2) servem a isso. **O risco é inverter**: se o resumo virar o único contato, o app substitui a relação em vez de sustentá-la. Por isso o resumo do profissional **lista quem precisa de atenção**, não "dispensa" ninguém. |

**Pré-mortem** — *é um ano depois e o app causou dano. O que aconteceu?* As três
respostas mais prováveis, e o que cada spec faz contra:
1. Um paciente com transtorno alimentar passou a usar o app para contar caloria
   com mais rigor do que antes → ideia 21 (triagem), ideia 25 (tendência),
   ideia 26 (faixa), e a auditoria do item 20.
2. O lembrete virou cobrança e a pessoa passou a sentir culpa ao ver o celular →
   todo texto de lembrete e de volta gentil (ideias 4 e 8) é revisado contra a
   lista de linguagem proibida do PRD §4; lembrete é desligável por tipo.
3. O marco de hábito criou medo de perder o marco → por desenho, **nada se
   perde**: o marco é acumulado, não consecutivo.

**Usuário em pior caso** (o que a skill chama de *worst-case user*): paciente em
recuperação de transtorno alimentar, encaminhado pelo nutricionista, com
`show_calories` e `show_weight` desligados. **Toda spec deste pacote precisa
funcionar inteira para essa pessoa, sem um número aparecer em lugar nenhum —
inclusive no corpo da notificação e no resumo semanal.** Esse é o critério de
aceite que corta transversalmente as dez.

### Não usar (descartado por ética, não por esforço)

Registrado para que ninguém reproponha. Cada linha tem onde existe e o motivo.

| Mecânica | Onde existe | Por que não |
|---|---|---|
| Ranking público ou competição entre pacientes | Apple Fitness (competição de 7 dias por pontos), Duolingo (ligas) | Regra de ética do agente, e um estudo com especialistas em TA cita **excesso de competição** como gatilho. Paciente não é concorrente de paciente. |
| Corrente que zera, com conserto pago ou escasso | Duolingo (registrado no catálogo Deceptive Patterns) | Mecânica de perda. O relato do PCWorld mostra que ela **desvia o comportamento do objetivo real** — em nutrição isso vira registro falso, que contamina o dado clínico. Substituída pela ideia 13. |
| Semáforo vermelho/amarelo/verde de alimentos | Noom | Nutricionista citada pela Healthline avisa que **pode ser gatilho para quem tem histórico de transtorno alimentar**; o HelpGuide liga o código de cores a sentimento negativo sobre comida e imagem corporal. Moraliza comida. |
| Pesagem diária cobrada por notificação | Noom | Mesma fonte: a pesagem diária incentivada aparece junto do risco de imagem corporal. Nosso peso é **em tendência**, no ritmo que o nutricionista combinar. |
| Notificação de pressão, escassez ou culpa | Duolingo (o artigo de IHC de 2025 identifica notificação excessiva e imagem emocionalmente carregada) | Regra de ética. Lembrete é serviço, não cobrança. |
| Paywall no primeiro acesso | Monju e Cal AI (principal queixa das resenhas) | Não se aplica ao modelo: a conta é do nutricionista, como no Cronometer Pro, onde **o profissional paga para o cliente não ver paywall**. |
| Prometer precisão da análise de foto | Cal AI e concorrentes | O estudo da American Society for Nutrition achou estimativa **cerca de um terço abaixo** do real em quatro apps de foto. O app diz "estimativa", sempre, e mostra a fonte por item. |
| Sensor de profundidade para porção | SnapCalorie | Descartado por custo/benefício, **não** por ética: a revisão de 2026 mostra falha em sopa, talher metálico, luz externa e objeto pequeno. Investir no objeto de referência (ideia 22) e na revisão do usuário. |
| Código de barras, wearables, agenda, videochamada | Fitia, Foodvisor, Nutrium, Dietbox, Healthie | **Fora de escopo do MVP** pelo PRD §1. Ficam no backlog com nota 1–2 só para registro. |

Toda mecânica de gamificação que entrar (ideias 13, 14, 41) nasce com
**interruptor por paciente** em `patient_settings`, como já acontece com
`hunger_mood_enabled`.

---

## 9. Especificações entregues

Em `docs/agentes/specs/`, uma por funcionalidade do MVP, na ordem da seção 7:

| arquivo | ideia |
|---|---|
| `01-lembretes-locais-confiaveis.md` | 8 |
| `02-plano-offline.md` | 7 |
| `03-registro-rapido-de-agua.md` | 30 |
| `04-marcos-de-habito-sem-corrente.md` | 13 |
| `05-retorno-gentil-apos-ausencia.md` | 4 |
| `06-resumo-semanal-do-paciente.md` | 1 |
| `07-comentar-direto-do-feed.md` | 19 |
| `08-resumo-semanal-da-carteira.md` | 2 |
| `09-peso-em-tendencia.md` | 25 |
| `10-triagem-de-risco-alimentar.md` | 21 |

Cada spec traz, além do que o meu arquivo de definição pede (história,
fluxo, regras, estados de erro e vazio, dados, analytics, critérios de aceite,
riscos), uma **hipótese no formato de `ux-research`** — porque nenhuma destas
dez foi validada com um paciente real, e a spec precisa dizer como saber se
acertou.

## 10. O que ficou sem verificar

1. `help.nutrium.com` e `help.gethealthie.com` — **host bloqueado nesta sessão**
   (`WebFetch` recusado). Só tenho os trechos que a busca citou.
2. **Monju inteiro.** Nenhuma fonte primária. Foto do prato e relatório em PDF,
   que o PRD atribui a ele, **sem confirmação**.
3. **Diário alimentar do paciente no Nutrium** — o PRD afirma; não achei fonte.
4. **Finch e dias perdidos** — a pergunta central sobre ele ficou sem resposta.
   Não usar o Finch como prova de "hábito sem culpa".
5. **Headspace e corrente** — nenhuma fonte diz se existe.
6. **WebDiet e autocadastro pelo código** — os termos confirmam o código, mas
   dizem que o paciente é cadastrado pelo profissional.
7. **Weekly digest do MyFitnessPal** — só em fontes de terceiro conflitantes.
8. **Precisão do MacroFactor** — validação contra câmara metabólica é alegação
   do fabricante, sem número publicado nas fontes que achei.
9. **Nenhuma entrevista com paciente ou com o nutricionista dono do projeto.**
   É a lacuna mais séria: as notas de importância e satisfação da seção 6 são
   estimativa fundamentada, não dado de pesquisa.
