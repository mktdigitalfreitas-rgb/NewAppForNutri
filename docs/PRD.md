# PROMPT PARA O CLAUDE CODE — App do Nutricionista (MVP completo)

> Como usar: crie uma pasta vazia (ex.: `nutri-app`), coloque dentro a pasta `api/` que acompanha este arquivo (código já testado), abra o Claude Code nessa pasta e cole **tudo abaixo da linha** no primeiro prompt. Salve também este arquivo como `docs/PRD.md` no projeto.

---

## 0. Como você deve trabalhar

Você é um engenheiro sênior fullstack e vai construir, de ponta a ponta, o MVP descrito abaixo. Meu objetivo é ter, **nesta sessão, um app quase pronto para uso real em teste fechado** (um nutricionista e seus pacientes), rodando no meu celular.

Regras de trabalho:

1. **Primeiro, planeje.** Leia este documento inteiro e a pasta `api/` existente. Depois escreva um plano curto (fases e ordem) em `docs/PLANO.md` e siga. Só me pergunte algo se for bloqueante; para o resto, decida, siga em frente e registre a decisão em `docs/DECISOES.md`.
2. **Não confie na sua memória sobre Expo.** O Expo muda a cada versão. Antes de escrever código que use Expo, EAS ou React Native, leia a versão do pacote `expo` no `package.json` e consulte a documentação dessa versão (`https://docs.expo.dev/versions/v<major>.0.0/`, e `https://docs.expo.dev/llms.txt`). Instale pacotes sempre com `npx expo install <pacote>`.
3. **Use lista de tarefas** e marque o progresso. Trabalhe em fases pequenas e verificáveis; ao fim de cada fase rode typecheck, lint e testes, e corrija antes de seguir.
4. **Teste de verdade.** A API precisa de testes automatizados (já existem 7; amplie). No app, rode `npx tsc --noEmit` e `npx expo lint` e suba o app (`npx expo start`) para conferir que compila. Explique no final o que você **não** conseguiu testar (ex.: câmera em aparelho real) e como eu testo.
5. **Faça commits** git pequenos por fase, com mensagens claras em português.
6. **Leia a seção 1.1 (referências de mercado) antes de projetar telas**; as sete "decisões de produto" dela são obrigatórias.
7. **Segredos nunca vão no app.** A chave `ANTHROPIC_API_KEY` fica só na API (arquivo `.env`, fora do git). O app só fala com a minha API.
8. **Escreva em português do Brasil** toda a interface, mensagens de erro e documentação. Código e nomes de variáveis em inglês.
9. Ao terminar, entregue: README com passo a passo para rodar tudo (API + app + celular), lista do que está pronto, do que ficou de fora e próximos passos.

---

## 1. Visão do produto

Um aplicativo **exclusivo de um nutricionista** (marca própria dele) para **acompanhar o desenvolvimento dos seus pacientes**. O nutricionista concentra, num só lugar, todas as informações e análises de cada paciente; o paciente usa o app no dia a dia para seguir a dieta e a rotina e registrar o que come **tirando uma foto do prato**, que a IA analisa e devolve as calorias e macronutrientes.

Inspiração de mercado: o app **Monju** (acompanhamento de pacientes em tratamento com GLP-1: foto do prato com IA, lembretes, gráficos de peso, relatório em PDF para o médico, assistente de IA) foi o ponto de partida, e depois estudamos plataformas profissionais (Nutrium, Dietbox, WebDiet, Healthie, Practice Better) e apps de foto com IA (Cal AI, Foodvisor, Fitia). A seção 1.1 resume o que aprendemos; **leia-a antes de projetar qualquer tela**. Em uma frase: o Monju é um app de *consumidor* com foto por IA; as plataformas profissionais são fortes na *relação nutricionista ↔ paciente* e na *dieta prescrita*; nós queremos juntar os dois, com o centro na relação e na dieta, não no medicamento nem no paywall.

**Quem usa:**
- **Nutricionista** (1 conta por clínica no MVP; arquitetura já pronta para vários): cadastra pacientes, define metas, dieta e rotina, acompanha tudo, deixa recados.
- **Paciente**: segue o plano, registra refeições, peso e tarefas, vê seu progresso e recebe lembretes.

**Plataforma:** app mobile **iOS e Android** com **Expo (React Native + TypeScript + Expo Router)**. Um único app com dois "modos" conforme o papel do usuário no login. Backend próprio em Node/TypeScript.

**Fora de escopo do MVP (não construir, apenas deixar o terreno preparado):** pagamentos/assinaturas, painel web, integração com wearables, banco de alimentos com leitura de código de barras, videochamada, múltiplos nutricionistas por clínica.

### 1.1 Referências de mercado: o que copiar e o que evitar

> Fonte: pesquisa em páginas oficiais de lojas de apps, central de ajuda e blogs dos próprios produtos (nov/2026). Números de precisão de IA vêm, em boa parte, de comparativos publicados por **concorrentes** (marketing): trate como ordem de grandeza, nunca como garantia. Se precisar de um dado exato, confirme na fonte.

**Plataformas para o profissional, com app do paciente**

| App | O que fazem bem (copiar) | Fraquezas / bugs relatados (evitar) |
|---|---|---|
| **Nutrium** (Portugal, internacional) | App do paciente com plano 100% digital, lembretes de refeição e água, peso, medidas, receitas, lista de compras, chat. **O nutricionista liga/desliga, por paciente, o que o app mostra** (diário alimentar, mensagens, informação nutricional). Botão central **"+" de registro rápido** (água, peso, atividade, mensagem). Painel do profissional com **feed ao vivo** das atualizações dos pacientes e calendário semanal/mensal que classifica a aderência em **Cumpriu / Com dificuldade / Não cumpriu / Sem dados**. Mensagem automática quando o plano muda. Diário com IA por foto, texto ou voz. Paciente pode só **marcar a refeição como feita**, sem registrar calorias. | Material antigo da própria Nutrium indica que diário e registro de peso ficavam em pacote pago; um avaliador reclamou da falta de um idioma para os pacientes (lição: textos do app não podem ser fixos no código, usar i18n desde o início). |
| **Dietbox** (Brasil, ~2 mi de downloads, nota 4,9 na App Store BR) | Plano alimentar **calculado ou livre**, alertas nos horários de cada refeição, lembrete de hidratação, diário com foto e **retorno do nutricionista**, avaliação física (IMC, peso), agenda, chat e videoconferência, pedido de exames, prescrição de suplementos, anamnese e questionário pré-consulta, cálculo de gasto energético (com nível de atividade e METs). | Reclamações reais de usuários: **notificações que param de chegar, diário gravando na data do dia anterior por padrão, plano alimentar que "some" em uma versão**. Esses são exatamente os bugs que não podemos ter (ver 2.3 e 4). |
| **WebDiet** (Brasil) | **Código do Profissional**: o paciente se cadastra sozinho no app com um código único do nutricionista (mais um PIN), sem o profissional digitar nada. Lista de compras, diário, evolução física, chat. | Módulos extras (venda de suplementos, treino/meditação) dispersam o foco: fora de escopo. |
| **Healthie** e **Practice Better** (EUA) | **Diário fotográfico** com campos opcionais de **fome antes/depois, humor e local da refeição**; o profissional recebe **notificação em tempo real** de cada entrada e **comenta com texto ou emoji**. Metas de diário (água, atividade, sono). Configurações por paciente, por grupo ou globais. Orientam a **sempre incluir algo positivo em cada comentário**. Há recursos específicos para pacientes com transtornos alimentares. | Foco em consultório americano (convênio, cobrança): ignorar. |

**Apps de foto com IA (consumidor)**

| App | Lição |
|---|---|
| **Cal AI**, **Foodvisor**, **SnapCalorie**, **Fitia** | O ponto mais difícil de todos é **estimar a porção (gramas) a partir de uma foto 2D**; identificar o alimento é mais fácil do que dizer quanto tem no prato. Os melhores combinam a IA com uma **base de alimentos verificada** para calcular os nutrientes, em vez de deixar o modelo "chutar" kcal. Oferecem também voz, texto e código de barras (Fitia). Cal AI é só foto e foi criticado por errar porções em pratos mistos; SnapCalorie diz usar sensor de profundidade onde há. **Conclusão: foto é a porta de entrada rápida, mas precisa de revisão do usuário e de uma base de referência.** |

**Referência brasileira de composição de alimentos**
- **TACO** (Tabela Brasileira de Composição de Alimentos, NEPA/UNICAMP, 4ª edição, 2011) e **TBCA** (USP/FoRC) são as bases nacionais mais usadas na prática clínica. Os documentos da TACO permitem reprodução desde que citada a fonte; **verifique a licença/termos atuais de cada base antes de embutir os dados** e cite a fonte na interface. Usá-las deixa a análise mais confiável para arroz com feijão, farofa, mandioca etc., que apps estrangeiros erram.

**Monju (o app de partida)**: pegar a foto com IA, o registro rápido, o painel simples, o relatório em PDF para o profissional e o lembrete. **Evitar:** paywall logo no primeiro acesso, onboarding muito longo, cobranças confusas e falta de gráficos históricos de calorias e de evolução da dieta (principais reclamações).

**Decisões de produto que saem dessa pesquisa (obrigatórias no MVP):**
1. **Controle por paciente do que o app mostra** (como no Nutrium): ligar/desligar diário, mensagens, números de calorias, peso.
2. **Opção "ocultar calorias e peso" para o paciente**, ativada pelo nutricionista. Para pessoas com histórico de transtorno alimentar, ver números o dia inteiro pode piorar o quadro; a Healthie tem recursos específicos para isso. O nutricionista continua vendo tudo.
3. **Aderência em 4 estados** (Cumpriu / Com dificuldade / Não cumpriu / Sem dados) por dia e semana, calculada a partir do plano vs registros.
4. **Marcar refeição como feita** em um toque, sem foto nem calorias (ajuda quem não quer ou não consegue registrar tudo).
5. **Foto → itens e gramas pela IA → nutrientes calculados na base TACO/TBCA** quando houver correspondência, com marca visível "fonte: TACO" vs "estimativa da IA" (ver 2.4).
6. **Feed de atividade ao vivo para o nutricionista** (novas refeições, peso, mensagens) e comentário rápido por texto ou emoji, com a orientação de sempre começar pelo positivo.
7. **Confiabilidade acima de enfeites**: lembretes que realmente disparam, data de registro sempre = hoje no fuso do usuário (editável), plano alimentar guardado offline no aparelho. São as maiores reclamações dos apps brasileiros líderes.

---

## 2. Funcionalidades

> **Prioridade:** **[M]** = obrigatório no MVP · **[S]** = desejável, entra se houver tempo depois dos [M] · **[C]** = pode ficar para depois. Item sem marca é [M]. Faça todos os [M] com acabamento antes de começar qualquer [S].

### 2.1 Acesso e conta
- Nutricionista cria conta (nome, e-mail, senha). Paciente **não** se cadastra sozinho: o nutricionista cria o acesso (e-mail + senha provisória) e passa ao paciente.
- **[S] Código do Profissional** (inspirado no WebDiet): o nutricionista tem um código único e curto; o paciente instala o app, informa o código e se cadastra sozinho (nome, e-mail, senha), ficando como "pendente" até o nutricionista aprovar. O fluxo de criar o acesso manualmente continua existindo.
- Login por e-mail e senha; sessão persistida com `expo-secure-store`; logout.
- **Textos da interface em arquivo de i18n** (começando só com pt-BR), nunca espalhados no código.
- Primeiro acesso do paciente: **tela de troca da senha provisória** + **termo de consentimento LGPD** (dados de saúde são dados sensíveis; explicar o que é coletado, para quê, quem vê — o nutricionista — e como pedir exclusão).
- Recuperação de senha: no MVP, o nutricionista pode **redefinir a senha provisória** do paciente (fluxo de e-mail fica para depois).
- Excluir conta / dados do paciente (botão no perfil e ação do nutricionista).

### 2.2 Modo Nutricionista
0. **Feed de atividade** (tela inicial do nutricionista): linha do tempo ao vivo com novas refeições (miniatura da foto), pesos, tarefas e mensagens dos pacientes, com ação rápida de **comentar com texto ou emoji** direto do feed. Dica de UX exibida no campo de comentário: "comece pelo que o paciente fez bem".
1. **Lista de pacientes** com busca e, em cada cartão: nome, kcal de hoje vs meta, dias com registro nos últimos 7, último peso, **status de aderência** (Cumpriu / Com dificuldade / Não cumpriu / Sem dados) e **alertas** (ex.: "sem registro há 3 dias", "passou 15% da meta de kcal").
2. **Novo paciente**: nome, e-mail, senha provisória, data de nascimento, altura, peso-meta, objetivo (texto livre), metas diárias de kcal/proteína/carboidrato/gordura, observações clínicas privadas.
3. **Detalhe do paciente** (tela mais importante), em abas ou seções:
   - **Resumo**: cartões do dia (kcal e macros vs meta com barras), peso atual vs meta, IMC, aderência da semana (%), alertas, e **calendário semanal/mensal** colorido pelos 4 estados de aderência (regra: dia "Cumpriu" = refeições do plano marcadas/registradas e kcal dentro de ±10% da meta; "Com dificuldade" = parcial; "Não cumpriu" = quase nada ou muito fora; "Sem dados" = sem registro. Deixe os limites configuráveis em um único arquivo).
   - **Evolução**: gráfico de **peso** (linha, com linha da meta), gráfico de **calorias por dia** (barras com linha da meta) e **macros** por dia, com filtro 7 / 14 / 30 / 90 dias.
   - **Diário alimentar**: refeições por dia, com **foto**, descrição, itens, kcal e macros; abrir a foto em tela cheia; comentar/comentário do nutricionista por refeição (ver 2.5).
   - **Dieta**: editor do plano alimentar (refeições do dia: nome, horário, descrição do que comer, kcal), com duplicar refeição, reordenar e total de kcal do plano comparado à meta. Dois modos, como no Dietbox: **plano livre** (texto + kcal estimada, o que já existe) e **[S] plano calculado** (escolher alimentos da base TACO/TBCA com quantidade; kcal e macros somados automaticamente). **[S] Substituições**: por refeição, lista de equivalentes que o paciente pode trocar. **[S] Lista de compras** gerada a partir do plano e exibida ao paciente. **[S] Planos diferentes por dia da semana** (ex.: dia de treino vs descanso). Ao salvar mudanças, o paciente recebe automaticamente um recado "seu plano foi atualizado".
   - **Rotina**: editor de tarefas diárias (água em ml, exercício em min, sono em horas, suplementos, outras), cada uma com meta e unidade; histórico de cumprimento.
   - **Medidas [S]**: registro de circunferências (cintura, quadril etc.) e % de gordura informado pelo nutricionista, com gráfico; fotos de progresso do paciente (privadas).
   - **Ficha**: dados do paciente, metas, observações privadas, e o painel **"O que este paciente vê no app"** (interruptores por paciente): diário alimentar, mensagens, **mostrar calorias/macros**, **mostrar peso**, medidas, lista de compras. Padrão: tudo ligado, exceto quando o nutricionista desligar. Quando "mostrar calorias" estiver desligado, o paciente vê apenas se cumpriu o plano (sem números) e a IA continua calculando para o nutricionista.
   - **[S] Calculadora de gasto energético**: o nutricionista escolhe a fórmula (liste as que o Brasil usa na prática clínica, ex.: Harris-Benedict, Mifflin-St Jeor, Cunningham quando há massa magra, e FAO/OMS; **confirme as equações em fonte confiável antes de codificar**), informa nível de atividade e a calculadora sugere kcal e macros, que ele ajusta e salva como metas.
   - **[C] Anamnese e questionário pré-consulta** (Dietbox/QPC): formulário configurável que o paciente responde antes da consulta.
4. **Relatório em PDF** do paciente por período (peso, calorias médias, aderência, principais observações), para o nutricionista compartilhar. (Gerar no servidor ou usar `expo-print` + `expo-sharing`; escolha e registre a decisão.)

### 2.3 Modo Paciente
Navegação inferior: **Hoje · Plano · (+) central · Progresso · Perfil**. O **botão "+" central** (padrão Nutrium e Monju) abre um menu de registro rápido: **Foto do prato** (destaque), refeição manual, água, peso, atividade, mensagem ao nutricionista. A câmera é a ação principal desse botão.
1. **Hoje**: saudação, anel/barras de kcal e macros do dia vs meta (ou apenas "plano cumprido" se o nutricionista ocultou números), **plano do dia** (refeições da dieta com horário e o que comer; cada refeição tem o botão **"Fiz ✓"** de um toque, e também permite adicionar foto/comentário depois), **rotina do dia** com marcação rápida (toque para marcar; para água, botões +200/+300/+500 ml), recado do nutricionista.
1b. **Plano**: o plano alimentar completo, por dia da semana, com substituições e lista de compras [S]. **Disponível offline** (cache local; o plano nunca pode "sumir" por falta de internet).
2. **Registrar refeição por foto (fluxo central — precisa ser impecável e rápido):**
   1. Abrir câmera (ou escolher da galeria), com permissão tratada de forma amigável.
   2. Reduzir/comprimir a imagem **no aparelho** antes de enviar (lado maior ~1280 px, JPEG ~0,7) para economizar dados e custo.
   3. Enviar para a API → IA devolve descrição, **itens com gramas e kcal**, total de kcal, proteína, carboidrato, gordura, **nível de confiança** e observações de incerteza.
   4. Tela de **revisão editável**: o paciente pode corrigir o nome de um item, ajustar as gramas (recalcular kcal proporcionalmente), remover/adicionar item, escolher a qual refeição do plano pertence (café, almoço…), e ver um aviso claro de que é uma **estimativa**.
   5. Salvar → atualiza "Hoje" na hora. Estados de carregamento, erro e "sem internet" bem tratados (guardar a foto e permitir tentar de novo). **A data do registro é sempre "hoje" no fuso do aparelho** (nunca o dia anterior por padrão), editável.
   6. Alternativas ao fluxo da foto: **manual** (descrição e calorias), **[S] texto livre** ("2 ovos mexidos e 1 pão francês", a IA estima) e **[S] voz** (ditado do sistema transformado em texto). Isso cobre quando a foto não é possível.
   7. **Perguntas rápidas após a análise**, quando a IA indicar incerteza: "Foi preparado com óleo/azeite?", "Tem molho?", "O prato era maior ou menor que o normal?". As respostas ajustam o resultado (óleo e molho são as maiores fontes de erro invisíveis na foto).
   8. Campos **opcionais** (o nutricionista liga por paciente): fome antes/depois (escala 1–5), humor e local da refeição, como no Healthie e Practice Better.
3. **Progresso**: gráfico de peso, calorias por dia, aderência semanal; registrar peso (com data); sequência de dias com registro (streak), sem exageros de gamificação.
4. **Perfil**: dados, metas (somente leitura, quem define é o nutricionista), configurar lembretes, trocar senha, sair, excluir minha conta, termos.
5. **Lembretes locais** (`expo-notifications`): para cada refeição do plano (no horário), água e pesagem; o paciente liga/desliga. Reagendar quando o plano mudar **e a cada abertura do app** (garante que não parem de disparar, queixa recorrente no Dietbox). Tela "Meus lembretes" com um botão **"Testar notificação agora"** e diagnóstico de permissão (mostra se o sistema bloqueou). Lembretes nunca em tom de cobrança.
6. **[S] Lista de compras** gerada do plano, com itens marcáveis.
7. **[C] Integração com Apple Saúde / Health Connect** para passos e atividade (Nutrium e Fitia fazem). Só prepare o terreno.

### 2.4 Análise de foto com IA (servidor)
- A API já tem `POST /me/meals/analyze` usando o Claude (visão) com **saída estruturada via ferramenta** e um modo simulado quando não há `ANTHROPIC_API_KEY`. Mantenha e melhore.
- **Por que mudar a arquitetura da análise (lição da pesquisa):** o difícil é a **porção**, não identificar o alimento, e deixar o modelo "chutar" kcal e macros é a pior fonte de erro. Implemente um pipeline em duas etapas:
  1. **IA (visão)** devolve, para cada item, `nome canônico em português`, `termos de busca`, `gramas estimadas`, `modo de preparo` (cozido, frito, grelhado...) e **confiança por item**.
  2. **Servidor** casa cada item com a **base TACO/TBCA** (importada para uma tabela local `foods`, com a fonte citada; busca por texto com normalização de acentos e sinônimos como "frango grelhado", "arroz agulhinha cozido") e **calcula kcal e macros pela base × gramas**. Se não achar correspondência confiável, usa a estimativa da IA para aquele item e o marca como `source: "ia"`. O app mostra a origem de cada item ("TACO" ou "estimativa da IA").
  3. Devolve também `confidence` geral, `uncertainties` (ex.: "óleo não visível", "molho", "prato fundo ou raso?") que alimentam as **perguntas rápidas** do app (2.3, item 7).
- **Itens de referência para melhorar a porção (opcional [S])**: sugerir ao paciente, de forma discreta, fotografar de cima com um talher ou a mão ao lado; o prompt da IA deve usar objetos de tamanho conhecido na imagem quando existirem.
- **Aprendizado por correção:** guarde (tabela `analysis_feedback`) o que a IA estimou vs o que o paciente/nutricionista corrigiu (gramas, itens), sem a imagem, para medir erro e melhorar o prompt.
- **Mini-avaliação:** crie `api/eval/` com um script que roda um conjunto pequeno de fotos de teste com pesos conhecidos (eu vou fornecer as fotos; use placeholders até lá) e imprime o erro médio de kcal e de gramas. Rodar `npm run eval` é o jeito de saber se uma mudança de prompt ajudou ou piorou. **Não prometa uma precisão no app**: apresente sempre como estimativa.
- Requisitos gerais: prompt orientado à **culinária brasileira** (feijoada, farofa, pão de queijo, açaí, marmita...); itens com gramas e kcal consistentes com o total; recusar imagem sem comida com mensagem clara; **limite de tamanho** e de **taxa** por usuário (ex.: 30 análises/dia) para controlar custo; nunca expor mensagens internas de erro ao app; registrar no log (sem a imagem) tempo e custo aproximado.
- Modelo configurável por variável de ambiente (`ANALYSIS_MODEL`, padrão `claude-sonnet-5-5`). Confirme na documentação da Anthropic o formato atual do SDK `@anthropic-ai/sdk` e os modelos de visão disponíveis antes de alterar.
- Se a IA estiver indisponível, o app deve oferecer o registro manual sem perder a foto.
- Deixe claro na interface que as calorias são estimativas e **não substituem orientação profissional**.

### 2.5 Comunicação nutricionista ↔ paciente (versão enxuta)
- **Recados**: o nutricionista envia mensagens de texto ao paciente (uma linha do tempo simples por paciente, nos dois sentidos). Sem tempo real obrigatório; atualização ao abrir a tela / puxar para atualizar.
- **Comentário por refeição**: o nutricionista pode comentar uma refeição registrada ("troque o suco por água") com texto ou emoji; o paciente vê no diário e é avisado. O nutricionista também pode **corrigir** itens e gramas de uma refeição registrada (a correção alimenta o `analysis_feedback`).
- **Mensagens automáticas do sistema** (aparecem na linha do tempo, marcadas como automáticas): "seu plano foi atualizado", "novas metas definidas".
- **Respostas rápidas** do nutricionista (modelos de mensagem salvos, ex.: "Ótimo registro hoje!").
- Notificação push remota **não** é obrigatória no MVP; se sobrar tempo, prepare o registro do token (`expo-notifications`) e deixe documentado.

---

## 3. Arquitetura e stack

- **App:** Expo (SDK conforme `create-expo-app` mais recente), React Native, TypeScript estrito, Expo Router (rotas em `src/app`). Estado de servidor com **TanStack Query**; formulários com **react-hook-form + zod**. Gráficos com **react-native-svg** (componentes simples e próprios de linha/barras) — evite bibliotecas pesadas. Módulos: `expo-image-picker`, `expo-image-manipulator`, `expo-secure-store`, `expo-notifications`, `expo-print`/`expo-sharing`.
- **API:** a pasta `api/` fornecida (Fastify 5 + SQLite via `better-sqlite3` + JWT + zod + vitest). Mantenha a base e evolua: migrações versionadas em vez de `CREATE TABLE IF NOT EXISTS` solto, camada de acesso a dados isolada para trocar por **PostgreSQL** depois sem reescrever rotas, limite de requisições (`@fastify/rate-limit`), cabeçalhos de segurança (`@fastify/helmet`), logs estruturados.
- **Contrato:** gere tipos TypeScript compartilhados entre API e app (pasta `packages/shared` ou arquivo de tipos copiado por script) para evitar divergência. Documente os endpoints em `docs/API.md`.
- **Configuração do app:** URL da API em variável (`EXPO_PUBLIC_API_URL`), com instrução clara para aparelho físico (usar o IP da máquina na rede local, não `localhost`).
- **Deploy (preparar, não executar):** `Dockerfile` da API, `.env.example`, instruções para publicar a API (Railway/Render/Fly.io) com volume persistente para `nutri.db` e `uploads/`, e perfil de build `eas.json` (development / preview / production) para gerar APK/IPA de teste.

### Modelo de dados (já existente; estender)
`users(role: nutritionist|patient)`, `patients` (perfil e metas), `diet_meals`, `routine_tasks`, `routine_checks`, `meal_logs` (data, kcal, macros, itens em JSON, foto, origem manual|photo_ai), `weight_logs`. **Adicionar:** `messages` (recados, com flag `automatic`), `meal_comments`, `consents` (data/versão do termo), `analysis_usage` (contagem diária por usuário), `analysis_feedback` (estimado vs corrigido), `foods` (base TACO/TBCA importada: id, nome, grupo, kcal/proteína/carboidrato/gordura/fibra por 100 g, fonte), `patient_settings` (interruptores por paciente: `show_calories`, `show_weight`, `diary_enabled`, `messages_enabled`, `measurements_enabled`, `hunger_mood_enabled`), `meal_checks` (refeição do plano marcada como feita, com data), `adherence` calculada por consulta (não armazenar se der para derivar), `measurements`, `invite_codes` [S], `push_tokens` (opcional), e campos `must_change_password` em `users` e `hunger_before`/`hunger_after`, `mood`, `place` (opcionais) em `meal_logs`. Em `meal_logs.items_json`, cada item passa a ter `source: "taco"|"tbca"|"ia"|"manual"` e `food_id` quando houver.

### Endpoints já prontos (em `api/src/app.ts`)
`POST /auth/register`, `POST /auth/login`, `GET /me`; nutricionista: `GET/POST /patients`, `GET/PUT /patients/:id`, `PUT /patients/:id/plan`, `PUT /patients/:id/routine`; paciente: `GET /me/overview`, `POST /me/meals/analyze`, `POST/DELETE /me/meals`, `POST /me/weights`, `PUT /me/routine/:taskId/check`; `GET /photos/:file` (autenticado, só dono ou nutricionista responsável).
**Falta criar:** troca de senha, redefinição pelo nutricionista, exclusão de conta/paciente, consentimento, recados e mensagens automáticas, comentários de refeição, feed de atividade, aderência em 4 estados, configurações por paciente, marcação "Fiz ✓", importação e busca da base TACO/TBCA, pipeline de análise em duas etapas, `analysis_feedback`, relatório, limite diário de análises, filtros de período nos gráficos, edição de refeição pelo paciente e pelo nutricionista.

---

## 4. Segurança, privacidade e qualidade

- **Bem-estar do paciente:** o app não faz prescrição própria nem diagnóstico; evite linguagem de culpa ("você estourou", "falhou"), emojis de punição e contagem regressiva agressiva; **não exiba kcal/peso quando o nutricionista tiver ocultado**; nunca use o relatório de aderência para humilhar. Inclua em Perfil um aviso de que, em caso de desconforto com comida ou peso, o paciente deve falar com seu nutricionista.
- Dados de saúde são **sensíveis (LGPD)**: HTTPS obrigatório em produção, JWT com expiração, senhas com bcrypt, fotos privadas (nunca URL pública), autorização **sempre** checando que o paciente pertence ao nutricionista logado (já há testes — mantenha e amplie com casos de acesso cruzado).
- Validação de toda entrada com zod; limites de tamanho de imagem; sanitizar nomes de arquivo; sem dados pessoais nos logs.
- Fotos e dados do paciente devem poder ser **excluídos** a pedido.
- Acessibilidade: tamanhos de toque ≥ 44 px, contraste adequado, suporte a fonte maior, rótulos para leitor de tela nos botões principais.
- Tratar sempre: carregando, vazio, erro, offline. Nada de tela branca.

---

## 5. Design (não deixe com cara de template)

- Visual limpo, acolhedor e profissional de saúde; **verde-sálvia/esmeralda** como cor principal, fundos claros, cartões com cantos arredondados, tipografia legível. Suporte a modo escuro se couber sem atrasar.
- Estabeleça um mini design system em `src/theme` (cores, espaçamentos, tipografia) e componentes reutilizáveis (`Card`, `Button`, `ProgressBar`, `MacroRing`, `Chart`, `EmptyState`).
- O botão de câmera no centro da navegação do paciente é o protagonista. A tela de revisão da análise deve passar confiança e transparência (mostrar itens, gramas, aviso de estimativa).
- Nome do app e logo: use o placeholder **"NutriApp"** e deixe nome, cor e logo centralizados em um único arquivo de configuração para eu trocar pela marca do nutricionista (white-label simples).

---

## 6. Dados de demonstração

Crie `npm run seed` na API que gera: 1 nutricionista (`nutri@demo.com` / `demo123`), 3 pacientes com **30 dias** de histórico realista (peso variando, refeições com kcal e macros, tarefas cumpridas em graus diferentes de aderência, um paciente "sumido" para testar o alerta), dieta e rotina preenchidas, alguns recados, refeições com itens de origem `taco` e `ia`, um paciente com "mostrar calorias" desligado e dias em cada um dos 4 estados de aderência. Assim eu consigo ver todos os gráficos e telas sem precisar digitar nada. Fotos de exemplo podem ser imagens geradas/placeholder (não baixe fotos protegidas por direitos autorais).

---

## 7. Fases sugeridas (ajuste se achar melhor)

1. **Base**: ler `api/`, rodar testes, criar migrações, `.env.example`, seed. Criar o app Expo, tema, i18n, navegação por papel, login e sessão.
2. **Base de alimentos**: importar TACO (e TBCA se a licença permitir) para a tabela `foods`, busca com normalização, citação da fonte. Documentar a origem e a licença em `docs/DECISOES.md`.
3. **Paciente core**: Hoje, "Fiz ✓", rotina, registrar peso, botão "+" central, câmera → análise em duas etapas → revisão → salvar (com compressão da imagem), plano offline.
4. **Nutricionista core**: feed de atividade, lista de pacientes com aderência e alertas, novo paciente, detalhe com resumo/evolução/diário, interruptores por paciente.
5. **Prescrição**: editores de dieta e rotina; metas; lembretes locais com diagnóstico; mensagem automática ao mudar o plano.
6. **Comunicação e conformidade**: recados, comentários com emoji, troca de senha, consentimento LGPD, exclusão de conta.
7. **Relatório PDF**, limite de uso da IA, `npm run eval`, rate limit/helmet, ajustes de UX e acessibilidade.
8. **Itens [S]** na ordem de valor: código do profissional, lista de compras, plano calculado, texto livre/voz, medidas.
9. **Entrega**: testes finais, README, `docs/API.md`, Dockerfile, `eas.json`, lista de pendências.

---

## 8. Critérios de aceite (verifique um a um no final e me reporte)

- [ ] API: `npm test` e `npm run typecheck` passam; testes cobrem autorização cruzada, fluxo completo e erros da IA.
- [ ] App: `npx tsc --noEmit` e `npx expo lint` sem erros; abre no Expo sem crash.
- [ ] Login como nutricionista demo mostra 3 pacientes com alertas coerentes; o detalhe exibe gráficos de peso e calorias com 30 dias.
- [ ] Como paciente: fotografar (ou escolher) um prato → ver análise → editar gramas → salvar → "Hoje" atualiza kcal e macros.
- [ ] Sem `ANTHROPIC_API_KEY`, o fluxo funciona em modo simulado e o app avisa que é simulado; com chave, a análise é real.
- [ ] Nutricionista edita dieta e rotina e o paciente vê a mudança ao atualizar; lembretes são reagendados.
- [ ] Paciente A nunca acessa dados do paciente B; nutricionista X nunca acessa pacientes do nutricionista Y (testado).
- [ ] Termo LGPD no primeiro acesso, troca de senha provisória, exclusão de conta funcionando.
- [ ] Pipeline de análise em duas etapas funcionando: itens da IA casados com a base TACO/TBCA (mostrando a fonte por item), fallback para estimativa da IA, perguntas rápidas sobre óleo/molho, e `npm run eval` rodando.
- [ ] Interruptores por paciente funcionam: com "mostrar calorias" desligado, o paciente não vê números de kcal/macros em nenhuma tela (nem em notificações); o nutricionista vê tudo.
- [ ] Aderência em 4 estados aparece na lista de pacientes e no calendário; marcar "Fiz ✓" muda o status sem precisar de foto.
- [ ] Feed de atividade do nutricionista mostra novas refeições/pesos/mensagens e permite comentar com texto ou emoji; o paciente recebe o comentário.
- [ ] Confiabilidade: o plano abre sem internet; registros usam a data de hoje no fuso do aparelho; "Testar notificação agora" dispara; lembretes são reagendados ao abrir o app.
- [ ] Todos os itens [M] concluídos e testados antes de qualquer item [S]; liste no README quais [S] e [C] ficaram de fora.
- [ ] README permite que eu rode tudo do zero em uma máquina nova e instale no meu celular.

Comece lendo `api/` e escrevendo o plano. Depois execute as fases sem esperar minha aprovação a cada passo, e me mostre um resumo curto ao final de cada fase.
