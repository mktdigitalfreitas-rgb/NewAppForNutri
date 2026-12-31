/**
 * As migrações do banco, EMBUTIDAS no código.
 *
 * Elas já moraram em arquivos `.sql` lidos do disco, e isso estava quebrado
 * de um jeito silencioso: `npm run build` não copiava os `.sql` para `dist/`,
 * e o carregador devolvia lista VAZIA quando não achava a pasta. O resultado
 * é que `node dist/server.js` — o comando de produção que o README documenta
 * — subia anunciando "banco já está atualizado" com zero migrações
 * aplicadas, e só quebrava na primeira consulta, com "relation users does
 * not exist". Num banco que já tivesse as tabelas, nem isso: o sistema de
 * migração estaria morto sem ninguém notar.
 *
 * Embutido, o SQL acompanha o código para onde ele for — `dist/`, um pacote
 * de função serverless, um contêiner — e não há caminho de arquivo para dar
 * errado. O preço é escrever SQL dentro de uma string, e ele é pequeno perto
 * de uma migração que não roda sem avisar.
 *
 * Para acrescentar uma migração: some um objeto a esta lista, com `version`
 * maior que a última. NUNCA edite uma que já foi aplicada em produção.
 */
export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'esquema_inicial',
    sql: `
-- Esquema do NutriApp — PostgreSQL.
--
-- Três decisões deste arquivo que não são óbvias:
--
--  1. As DATAS DE CALENDÁRIO são \`text\` no formato AAAA-MM-DD, não \`date\`.
--     É de propósito. O dia de um registro é o dia do aparelho do paciente,
--     não o do servidor; guardar como data convidaria o fuso do servidor a
--     deslocar o dia de alguém que registrou o jantar às 23h.
--
--  2. Os BOOLEANOS são \`integer\` 0/1, não \`boolean\`. Assim a camada de dados
--     não precisa traduzir nada ao ler nem ao escrever, e o app recebe o
--     mesmo 0/1 em toda a API.
--
--  3. O RLS fica LIGADO e SEM NENHUMA POLÍTICA em todas as tabelas. A API
--     entra no banco como dona das tabelas, e por isso enxerga tudo; a chave
--     pública do Supabase, que é a que pode vazar, não enxerga nada. Quem
--     decide quem vê o quê é a API, com as regras que os testes cobrem — não
--     uma segunda camada no banco, que teria de ser mantida em paralelo e
--     discordaria da primeira algum dia.

-- ---------------------------------------------------------------------------
-- Contas

CREATE TABLE IF NOT EXISTS users (
  id                   bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  role                 text        NOT NULL CHECK (role IN ('nutritionist', 'patient')),
  name                 text        NOT NULL,
  email                text        NOT NULL UNIQUE,
  password_hash        text        NOT NULL,
  -- Primeiro acesso do paciente: entra com a senha provisória e é obrigado a
  -- trocá-la antes de usar o resto do app.
  must_change_password integer     NOT NULL DEFAULT 0,
  created_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);

-- Aceite do termo de uso e privacidade (LGPD). Guardamos a versão aceita,
-- para saber quem aceitou qual texto.
CREATE TABLE IF NOT EXISTS consents (
  id          bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     bigint      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version     text        NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, version)
);

-- Código do Profissional: como o paciente se vincula ao nutricionista sem
-- que ninguém digite um id. O PIN evita que um código adivinhado baste.
CREATE TABLE IF NOT EXISTS invite_codes (
  code            text        PRIMARY KEY,
  nutritionist_id bigint      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pin             text        NOT NULL,
  active          integer     NOT NULL DEFAULT 1,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_invite_codes_nutritionist ON invite_codes (nutritionist_id);

-- ---------------------------------------------------------------------------
-- Ficha do paciente

CREATE TABLE IF NOT EXISTS patients (
  id              bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id         bigint      NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  nutritionist_id bigint      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status          text        NOT NULL DEFAULT 'active'
                              CHECK (status IN ('active', 'pending', 'archived')),
  birth_date      text,
  height_cm       double precision,
  start_weight_kg double precision,
  target_weight_kg double precision,
  goal            text,
  kcal_goal       integer,
  protein_goal_g  integer,
  carb_goal_g     integer,
  fat_goal_g      integer,
  -- Anotações que SÓ o nutricionista vê. Nunca saem em nenhuma rota do
  -- paciente; os testes de autorização cobrem isso.
  private_notes   text,
  sex             text CHECK (sex IN ('female', 'male')),
  activity_level  text CHECK (activity_level IN
                      ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  energy_formula  text,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_patients_nutritionist ON patients (nutritionist_id);

-- As chaves por paciente do PRD. Quando \`show_calories\` está desligada,
-- NENHUM valor de caloria ou macro sai da API para aquele paciente — isso é
-- aplicado no servidor, não escondido na tela.
CREATE TABLE IF NOT EXISTS patient_settings (
  patient_id            bigint  PRIMARY KEY REFERENCES patients(id) ON DELETE CASCADE,
  show_calories         integer NOT NULL DEFAULT 1,
  show_weight           integer NOT NULL DEFAULT 1,
  diary_enabled         integer NOT NULL DEFAULT 1,
  messages_enabled      integer NOT NULL DEFAULT 1,
  measurements_enabled  integer NOT NULL DEFAULT 1,
  -- Fome e humor começam DESLIGADOS: é a pergunta mais invasiva do app, e
  -- quem decide se cabe naquele acompanhamento é o profissional.
  hunger_mood_enabled   integer NOT NULL DEFAULT 0,
  shopping_list_enabled integer NOT NULL DEFAULT 1
);

-- ---------------------------------------------------------------------------
-- Prescrição

CREATE TABLE IF NOT EXISTS diet_meals (
  id            bigint  GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id    bigint  NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  name          text    NOT NULL,
  time          text,
  description   text,
  kcal          integer,
  substitutions text,
  -- NULL = vale todos os dias. 0..6 = só naquele dia da semana (0 = domingo).
  weekday       integer,
  position      integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_diet_meals_patient ON diet_meals (patient_id, "position");

CREATE TABLE IF NOT EXISTS routine_tasks (
  id         bigint  GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id bigint  NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  kind       text    NOT NULL DEFAULT 'other'
                     CHECK (kind IN ('water', 'exercise', 'sleep', 'supplement', 'other')),
  label      text    NOT NULL,
  target     double precision,
  unit       text,
  position   integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_routine_tasks_patient ON routine_tasks (patient_id, "position");

-- ---------------------------------------------------------------------------
-- Diário

CREATE TABLE IF NOT EXISTS meal_logs (
  id            bigint  GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id    bigint  NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  date          text    NOT NULL,
  time          text,
  -- Qual refeição do plano este registro cumpre. SET NULL se a refeição for
  -- removida do plano: o registro do paciente não desaparece por isso.
  diet_meal_id  bigint  REFERENCES diet_meals(id) ON DELETE SET NULL,
  meal_slot     text,
  title         text    NOT NULL,
  description   text,
  kcal          double precision NOT NULL DEFAULT 0,
  protein_g     double precision NOT NULL DEFAULT 0,
  carb_g        double precision NOT NULL DEFAULT 0,
  fat_g         double precision NOT NULL DEFAULT 0,
  -- Os itens da refeição, cada um com nome, gramas, nutrientes e a ORIGEM
  -- (base TACO ou estimativa da IA). Fica como JSON porque é sempre lido e
  -- escrito inteiro, junto do registro.
  items_json    text    NOT NULL DEFAULT '[]',
  photo_file    text,
  origin        text    NOT NULL DEFAULT 'manual'
                        CHECK (origin IN ('manual', 'photo_ai', 'text_ai')),
  confidence    text,
  hunger_before integer,
  hunger_after  integer,
  mood          text,
  place         text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_meal_logs_patient_date ON meal_logs (patient_id, date);
CREATE INDEX IF NOT EXISTS idx_meal_logs_created ON meal_logs (created_at);
CREATE INDEX IF NOT EXISTS idx_meal_logs_diet_meal ON meal_logs (diet_meal_id);

-- "Fiz ✓": o paciente marca a refeição do plano como cumprida sem foto e sem
-- caloria nenhuma. É o caminho mais curto do app, e conta para a aderência.
CREATE TABLE IF NOT EXISTS meal_checks (
  id           bigint  GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id   bigint  NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  diet_meal_id bigint  NOT NULL REFERENCES diet_meals(id) ON DELETE CASCADE,
  date         text    NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (diet_meal_id, date)
);
CREATE INDEX IF NOT EXISTS idx_meal_checks_patient_date ON meal_checks (patient_id, date);

CREATE TABLE IF NOT EXISTS routine_checks (
  id         bigint  GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id bigint  NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  task_id    bigint  NOT NULL REFERENCES routine_tasks(id) ON DELETE CASCADE,
  date       text    NOT NULL,
  value      double precision,
  done       integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (task_id, date)
);
CREATE INDEX IF NOT EXISTS idx_routine_checks_patient_date ON routine_checks (patient_id, date);

CREATE TABLE IF NOT EXISTS weight_logs (
  id         bigint  GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id bigint  NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  date       text    NOT NULL,
  weight_kg  double precision NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (patient_id, date)
);
CREATE INDEX IF NOT EXISTS idx_weight_logs_patient_date ON weight_logs (patient_id, date);

CREATE TABLE IF NOT EXISTS measurements (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id   bigint NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  date         text   NOT NULL,
  waist_cm     double precision,
  hip_cm       double precision,
  arm_cm       double precision,
  thigh_cm     double precision,
  chest_cm     double precision,
  body_fat_pct double precision,
  notes        text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (patient_id, date)
);

-- ---------------------------------------------------------------------------
-- Comunicação

CREATE TABLE IF NOT EXISTS messages (
  id             bigint  GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id     bigint  NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  sender_role    text    NOT NULL CHECK (sender_role IN ('nutritionist', 'patient', 'system')),
  -- SET NULL para a conversa não sumir se a conta do autor for apagada.
  sender_user_id bigint  REFERENCES users(id) ON DELETE SET NULL,
  body           text    NOT NULL,
  -- Mensagem gerada pelo sistema (ex.: aviso de boas-vindas). Marcada para a
  -- tela não dar a entender que o profissional escreveu aquilo.
  automatic      integer NOT NULL DEFAULT 0,
  read_at        timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_messages_patient ON messages (patient_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages (sender_user_id);

CREATE TABLE IF NOT EXISTS meal_comments (
  id             bigint  GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  meal_log_id    bigint  NOT NULL REFERENCES meal_logs(id) ON DELETE CASCADE,
  author_user_id bigint  REFERENCES users(id) ON DELETE SET NULL,
  author_role    text    NOT NULL CHECK (author_role IN ('nutritionist', 'patient')),
  body           text,
  emoji          text,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_meal_comments_meal ON meal_comments (meal_log_id, created_at);
CREATE INDEX IF NOT EXISTS idx_meal_comments_author ON meal_comments (author_user_id);

-- Respostas prontas do nutricionista, para responder o diário em um toque.
CREATE TABLE IF NOT EXISTS quick_replies (
  id              bigint  GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nutritionist_id bigint  NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body            text    NOT NULL,
  position        integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_quick_replies_nutritionist ON quick_replies (nutritionist_id);

CREATE TABLE IF NOT EXISTS push_tokens (
  id         bigint  GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    bigint  NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token      text    NOT NULL UNIQUE,
  platform   text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON push_tokens (user_id);

-- ---------------------------------------------------------------------------
-- Base de alimentos e análise de foto

CREATE TABLE IF NOT EXISTS foods (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source          text   NOT NULL CHECK (source IN ('taco', 'tbca')),
  source_code     text,
  name            text   NOT NULL,
  -- Nome sem acento, minúsculo e sem pontuação: é por aqui que a busca
  -- tolerante a acento e plural começa.
  name_normalized text   NOT NULL,
  synonyms        text   NOT NULL DEFAULT '',
  group_name      text,
  -- Todos os valores são POR 100 g do alimento.
  kcal            double precision NOT NULL,
  protein_g       double precision NOT NULL,
  carb_g          double precision NOT NULL,
  fat_g           double precision NOT NULL,
  fiber_g         double precision,
  UNIQUE (source, name)
);
CREATE INDEX IF NOT EXISTS idx_foods_normalized ON foods (name_normalized);

-- Quantas análises de foto cada conta fez em cada dia. É o controle de custo
-- da IA, e o limite vive em config.analysis.dailyLimit.
CREATE TABLE IF NOT EXISTS analysis_usage (
  user_id bigint  NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date    text    NOT NULL,
  count   integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, date)
);

-- O que a IA estimou e o que a pessoa corrigiu, lado a lado. Serve para medir
-- o erro da análise com dados reais (npm run eval) — sem guardar a imagem.
CREATE TABLE IF NOT EXISTS analysis_feedback (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id        bigint NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  meal_log_id       bigint REFERENCES meal_logs(id) ON DELETE SET NULL,
  estimated_json    text   NOT NULL,
  corrected_json    text   NOT NULL,
  corrected_by_role text   NOT NULL CHECK (corrected_by_role IN ('nutritionist', 'patient')),
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_analysis_feedback_patient ON analysis_feedback (patient_id);
CREATE INDEX IF NOT EXISTS idx_analysis_feedback_meal_log ON analysis_feedback (meal_log_id);

-- ---------------------------------------------------------------------------
-- RLS ligado, sem políticas (ver o comentário no topo do arquivo).

ALTER TABLE users             ENABLE ROW LEVEL SECURITY;
ALTER TABLE consents          ENABLE ROW LEVEL SECURITY;
ALTER TABLE invite_codes      ENABLE ROW LEVEL SECURITY;
ALTER TABLE patients          ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_settings  ENABLE ROW LEVEL SECURITY;
ALTER TABLE diet_meals        ENABLE ROW LEVEL SECURITY;
ALTER TABLE routine_tasks     ENABLE ROW LEVEL SECURITY;
ALTER TABLE meal_logs         ENABLE ROW LEVEL SECURITY;
ALTER TABLE meal_checks       ENABLE ROW LEVEL SECURITY;
ALTER TABLE routine_checks    ENABLE ROW LEVEL SECURITY;
ALTER TABLE weight_logs       ENABLE ROW LEVEL SECURITY;
ALTER TABLE measurements      ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages          ENABLE ROW LEVEL SECURITY;
ALTER TABLE meal_comments     ENABLE ROW LEVEL SECURITY;
ALTER TABLE quick_replies     ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_tokens       ENABLE ROW LEVEL SECURITY;
ALTER TABLE foods             ENABLE ROW LEVEL SECURITY;
ALTER TABLE analysis_usage    ENABLE ROW LEVEL SECURITY;
ALTER TABLE analysis_feedback ENABLE ROW LEVEL SECURITY;
`,
  },
  {
    version: 2,
    name: 'dona_da_foto',
    sql: `
-- A DONA DA FOTO, desde o upload.
--
-- Até aqui, de quem era um arquivo de foto só se sabia DEPOIS de o paciente
-- salvar a refeição que o referencia — e, enquanto isso não acontecia,
-- \`GET /photos/:arquivo\` entregava a imagem a qualquer paciente logado
-- (achado A2 de docs/SEGURANCA.md) e qualquer paciente podia reivindicar o
-- arquivo para si gravando uma refeição com o nome dele (achado B2).
--
-- Esta tabela registra o autor no momento do upload. A partir dela a dona
-- é uma pergunta com resposta única, feita a uma função central
-- (src/security/fotos.ts), e "sem dona conhecida" passa a significar 404
-- para todo mundo, em vez de 200 para qualquer um.
CREATE TABLE IF NOT EXISTS photo_uploads (
  file       text   PRIMARY KEY,
  patient_id bigint NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_photo_uploads_patient ON photo_uploads (patient_id);
ALTER TABLE photo_uploads ENABLE ROW LEVEL SECURITY;

-- Fotos que já existem: a dona é quem registrou a refeição mais antiga que
-- aponta para o arquivo. Sem isto, a regra nova trancaria para fora os
-- pacientes que já têm diário — e a correção não pode custar acesso a dado
-- legítimo.
INSERT INTO photo_uploads (file, patient_id, created_at)
SELECT DISTINCT ON (photo_file) photo_file, patient_id, created_at
  FROM meal_logs
 WHERE photo_file IS NOT NULL
 ORDER BY photo_file, id ASC
ON CONFLICT (file) DO NOTHING;

-- Um arquivo, uma refeição. É a defesa que NÃO depende de a rota lembrar de
-- conferir: mesmo que alguém esqueça a checagem de dona, o sequestro do
-- arquivo falha no banco.
--
-- Duplicatas anteriores (se houver) perdem a referência à foto nas linhas
-- mais novas; a linha mais antiga, que é a da dona, fica intacta. Soltar a
-- referência é preferível a apagar a refeição de alguém.
UPDATE meal_logs SET photo_file = NULL
 WHERE photo_file IS NOT NULL
   AND id NOT IN (
     SELECT MIN(id) FROM meal_logs WHERE photo_file IS NOT NULL GROUP BY photo_file
   );
CREATE UNIQUE INDEX IF NOT EXISTS uq_meal_logs_photo_file
    ON meal_logs (photo_file) WHERE photo_file IS NOT NULL;

-- REVOGAÇÃO DE SESSÃO (achado M4).
--
-- Não havia gesto nenhum capaz de derrubar um token: trocar a senha deixava
-- a sessão copiada valendo por até 30 dias.
--
-- O corte é um CONTADOR, não uma data. O token carrega o valor que a conta
-- tinha quando ele foi emitido; revogar é somar 1. Com data haveria o
-- problema de o \`iat\` do JWT ser em segundos inteiros: a sessão emitida no
-- mesmo segundo do corte cairia junto, ou sobreviveria junto com a sessão
-- que se queria derrubar — dependendo do arredondamento. Com contador não
-- há empate possível.
ALTER TABLE users ADD COLUMN IF NOT EXISTS session_epoch integer NOT NULL DEFAULT 0;
`,
  },
  {
    version: 3,
    name: 'triagem_primeiro_acesso',
    sql: `
-- RESPOSTAS DO PRIMEIRO ACESSO (spec 10).
--
-- Guarda a RESPOSTA, e só isso. Não há \`risk_score\`, não há
-- \`risk_level\`, não há faixa, não há cor. Não é instrumento clínico, não
-- produz escore e não classifica ninguém: o que o app faz é mostrar as
-- respostas literais ao profissional responsável, que decide.
--
-- Se alguém propuser somar pontos aqui, a spec 10 foi mal lida: o semáforo
-- de risco é exatamente o que ela existe para impedir.
--
-- A tabela nasce mesmo com o arquivo de perguntas vazio
-- (\`src/intake/perguntas.ts\`). Com ele vazio, nenhuma rota responde e
-- nada é gravado — mas a estrutura está pronta para o dia em que o
-- nutricionista escrever as perguntas.
CREATE TABLE IF NOT EXISTS intake_answers (
  id            serial PRIMARY KEY,
  patient_id    integer NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  question_code text    NOT NULL,
  answer_code   text    NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (patient_id, question_code)
);

CREATE INDEX IF NOT EXISTS idx_intake_answers_patient ON intake_answers (patient_id);

ALTER TABLE intake_answers ENABLE ROW LEVEL SECURITY;
`,
  },
  {
    version: 4,
    name: 'auditoria_de_acesso',
    sql: `
-- REGISTRO DE AUDITORIA DE ACESSO (achado M6; LGPD art. 37 e 46).
--
-- Dado de saúde é dado sensível. Sem este rastro não há como responder,
-- depois de um incidente, QUEM leu a ficha de QUEM e QUANDO — e a paciente
-- não consegue exercer o direito de saber com quem o dado dela foi
-- compartilhado. Protege os dois lados: a profissional também passa a poder
-- PROVAR que não acessou algo.
--
-- Três decisões que importam, e o motivo de cada uma:
--
-- 1. **Nada de dado pessoal aqui dentro.** Só ids e um rótulo curto de
--    recurso (\`ficha\`, \`diario\`, \`foto\`...). Nenhum nome, nenhum
--    e-mail, nenhum valor de peso, nenhum texto clínico. Um log de auditoria
--    que copia o dado sensível vira um segundo vazamento, com a agravante de
--    ser o arquivo que ninguém lembra de proteger.
--
-- 2. **Sem chave estrangeira para \`patients\`.** De propósito. Com
--    \`ON DELETE CASCADE\`, excluir a conta apagaria junto a prova de quem
--    a acessou — e é exatamente depois da exclusão que alguém pergunta. Como
--    aqui só há id, o número de uma ficha apagada não identifica mais
--    ninguém: o rastro sobrevive sem guardar pessoa.
--
-- 3. **Append-only por convenção, e nada mais.** A API só faz INSERT; não há
--    rota de leitura nem de remoção. Um papel de banco somente-INSERT seria
--    melhor, e fica registrado como recomendação — \`nutriapp_api\` tem
--    BYPASSRLS e poderia apagar.
CREATE TABLE IF NOT EXISTS access_audit (
  id            bigserial PRIMARY KEY,
  actor_user_id integer     NOT NULL,
  actor_role    text        NOT NULL,
  patient_id    integer     NOT NULL,
  resource      text        NOT NULL,
  action        text        NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_access_audit_patient ON access_audit (patient_id, created_at);
CREATE INDEX IF NOT EXISTS idx_access_audit_actor ON access_audit (actor_user_id, created_at);

ALTER TABLE access_audit ENABLE ROW LEVEL SECURITY;
`,
  },
  {
    version: 5,
    name: 'pin_do_codigo_com_bloqueio',
    sql: `
-- PIN DO CÓDIGO DO PROFISSIONAL: contador de erro por CÓDIGO (achado L2/R17).
--
-- O PIN tinha 4 dígitos e nada contava os erros: o único freio era o balde de
-- taxa por IP, 300 por minuto. 10.000 combinações saem em ~33 minutos de um
-- IP só — medido pelo guardião e confirmado pelo fiscal. Subir para 6 dígitos
-- multiplica por 100 o espaço de busca, mas sozinho não resolve: 1.000.000 /
-- 300 por minuto ainda são 2 dias de uma máquina barata.
--
-- O que resolve é o contador POR CÓDIGO, que não depende de qual endereço a
-- tentativa veio. Duas colunas bastam:
--
--   pin_attempts     erros seguidos desde o último acerto
--   pin_locked_until até quando este código recusa qualquer PIN
--
-- O bloqueio é por tempo e não permanente de propósito: bloquear para sempre
-- daria a um estranho o poder de derrubar o cadastro de pacientes de uma
-- nutricionista só errando o PIN dela. Quem é bloqueado espera minutos; quem
-- ataca perde a conta.
ALTER TABLE invite_codes ADD COLUMN IF NOT EXISTS pin_attempts     integer     NOT NULL DEFAULT 0;
ALTER TABLE invite_codes ADD COLUMN IF NOT EXISTS pin_locked_until timestamptz;
`,
  },
  {
    version: 6,
    name: 'automacoes',
    sql: `
-- MOTOR DE AUTOMAÇÕES: interruptor e registro, por automação.
--
-- "Cada automação com interruptor e log" é parte do pedido, não enfeite.
-- Sem o interruptor, uma mensagem automática que não combina com o jeito de
-- uma nutricionista vira motivo para ela desligar o app inteiro. Sem o
-- registro, ninguém consegue responder "o sistema mandou isso mesmo?" — e
-- mensagem automática que ninguém sabe explicar destrói confiança mais rápido
-- do que mensagem nenhuma.
--
-- O interruptor é do NUTRICIONISTA, não do paciente: é ele quem responde pelo
-- que chega ao paciente em nome do consultório.
CREATE TABLE IF NOT EXISTS automation_settings (
  nutritionist_id bigint      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key             text        NOT NULL,
  enabled         integer     NOT NULL DEFAULT 1,
  updated_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (nutritionist_id, key)
);

-- O \`UNIQUE (key, patient_id, period)\` é o que torna a execução IDEMPOTENTE.
--
-- Um agendador é chamado duas vezes mais cedo ou mais tarde: a máquina
-- reinicia, o cron dispara em duplicata, alguém clica "rodar agora" duas
-- vezes. Sem esta restrição, a paciente recebe o mesmo resumo semanal duas
-- vezes e conclui que o app está quebrado. Com ela, a segunda execução
-- esbarra no banco e não manda nada. \`period\` é a janela da automação:
-- '2026-W52' para o resumo semanal, '2026-12-29' para o que é diário, e o id
-- do plano para o que dispara por evento.
CREATE TABLE IF NOT EXISTS automation_log (
  id              bigserial   PRIMARY KEY,
  key             text        NOT NULL,
  nutritionist_id bigint      NOT NULL,
  patient_id      integer     NOT NULL,
  period          text        NOT NULL,
  status          text        NOT NULL,
  detail          text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (key, patient_id, period)
);

CREATE INDEX IF NOT EXISTS idx_automation_log_nutri ON automation_log (nutritionist_id, created_at DESC);

ALTER TABLE automation_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation_log      ENABLE ROW LEVEL SECURITY;
`,
  },
  {
    version: 7,
    name: 'plano_sem_perder_aderencia',
    sql: `
-- PLANO ARQUIVADO EM VEZ DE APAGADO (achado B3 do testador).
--
-- Salvar o plano apagava todas as \`diet_meals\` do paciente e reinseria com
-- ids novos. Como \`meal_checks\` referencia \`diet_meals\` com ON DELETE
-- CASCADE, todo "Fiz ✓" de todos os dias passados sumia junto: salvar o plano
-- com o MESMO conteúdo derrubava a aderência de 86% para 0%.
--
-- A rota agora casa as refeições enviadas com as que já existem e atualiza no
-- lugar. O que o nutricionista tirou de verdade do plano não é mais apagado:
-- ganha \`archived_at\` e some das listas. Assim o histórico de quem cumpriu
-- aquela refeição continua existindo, e o diário continua achando o nome dela.
-- Apagar um plano velho é decisão de retenção de dado, não efeito colateral
-- de clicar em "Salvar plano".
ALTER TABLE diet_meals    ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE routine_tasks ADD COLUMN IF NOT EXISTS archived_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_diet_meals_ativas
  ON diet_meals (patient_id) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_routine_tasks_ativas
  ON routine_tasks (patient_id) WHERE archived_at IS NULL;
`,
  },
  {
    version: 8,
    name: 'validade_por_refeicao',
    sql: `
-- VALIDADE POR REFEIÇÃO (achado N2 do testador, irmão do B3).
--
-- O denominador da aderência de TODO dia passado era o plano de HOJE. Então
-- acrescentar uma "Ceia" ao plano reescrevia o passado: dias cumpridos
-- inteiros viravam "em parte" e a adesão da paciente caía de 79% para 50%
-- sem ela ter feito nada. Arquivar tinha o efeito espelhado: o dia encolhia.
--
-- A cura é a refeição saber DESDE QUANDO e ATÉ QUANDO fez parte do plano.
-- Com isso o passado fica congelado nos dois sentidos — acrescentar e tirar
-- — e a aderência só muda quando o paciente faz algo.
--
--   effective_from NULL = sempre fez parte (dado anterior a esta migração)
--   effective_to   NULL = ainda faz parte
ALTER TABLE diet_meals ADD COLUMN IF NOT EXISTS effective_from text;
ALTER TABLE diet_meals ADD COLUMN IF NOT EXISTS effective_to   text;

-- O que já estava arquivado valeu até a véspera do arquivamento: sem isto
-- \`effective_to\` nulo as faria voltar a contar para sempre.
UPDATE diet_meals
   SET effective_to = to_char((archived_at AT TIME ZONE 'UTC')::date - 1, 'YYYY-MM-DD')
 WHERE archived_at IS NOT NULL AND effective_to IS NULL;

CREATE INDEX IF NOT EXISTS idx_diet_meals_validade
  ON diet_meals (patient_id, effective_from, effective_to);
`,
  },
  {
    version: 9,
    name: 'marcos_que_nunca_zeram',
    sql: `
-- MARCOS DE HÁBITO (spec 04) — o oposto da corrente do Duolingo.
--
-- Um marco é concedido pelo ACUMULADO (10 refeições registradas, 4 semanas
-- com algum registro) e, uma vez concedido, nunca é retirado: a linha fica
-- no banco com a data em que aconteceu. Ficar dez dias sem abrir o app não
-- apaga nada, porque não há nada aqui que dependa de dias seguidos.
--
-- \`seen_at\` é do SERVIDOR, não do aparelho: é ele que garante que o cartão
-- de parabéns apareça uma vez só, mesmo que o paciente reinstale o app.
CREATE TABLE IF NOT EXISTS milestones (
  id          bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id  bigint      NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  code        text        NOT NULL,
  achieved_on text        NOT NULL,
  seen_at     timestamptz,
  UNIQUE (patient_id, code)
);

CREATE INDEX IF NOT EXISTS idx_milestones_paciente ON milestones (patient_id);

-- Interruptor por paciente: nem todo mundo quer marco nenhum, e quem decide
-- é o profissional. Nasce ligado, como as outras chaves de leitura.
ALTER TABLE patient_settings
  ADD COLUMN IF NOT EXISTS milestones_enabled integer NOT NULL DEFAULT 1;

ALTER TABLE milestones ENABLE ROW LEVEL SECURITY;
`,
  },
  {
    version: 10,
    name: 'resumo_semanal_da_carteira',
    sql: `
-- RESUMO SEMANAL DA CARTEIRA (spec 08) — do profissional, nunca do paciente.
--
-- Guarda o resumo PRONTO: a segunda de daqui a quatro semanas precisa poder
-- ser aberta como foi vista, e recalcular o passado daria outro resultado
-- (o paciente registrou depois, o profissional respondeu depois).
--
-- UNIQUE (nutritionist_id, week_start) é a idempotência: o agendador pode
-- rodar dez vezes na mesma segunda que o resumo é um só.
--
-- O que NÃO existe nesta tabela, de propósito: nota, pontuação ou posição por
-- paciente. O resumo é ordem de urgência de cuidado, não um placar.
CREATE TABLE IF NOT EXISTS nutritionist_weekly_digests (
  id              bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nutritionist_id bigint      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week_start      text        NOT NULL,
  payload_json    text        NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (nutritionist_id, week_start)
);

CREATE INDEX IF NOT EXISTS idx_digests_nutri
  ON nutritionist_weekly_digests (nutritionist_id, week_start DESC);

ALTER TABLE nutritionist_weekly_digests ENABLE ROW LEVEL SECURITY;
`,
  },
  {
    version: 11,
    name: 'desfazer_com_recibo',
    sql: `
-- DESFAZER COM RECIBO.
--
-- Até aqui, \`DELETE /me/meals/:id\` apagava a linha na hora: o registro sumia
-- sem rastro, e nem o paciente nem ninguém tinha como voltar atrás. Em dado
-- de saúde isso é grave pelos dois lados — some o que a pessoa não queria
-- apagar, e some também a prova de que existiu.
--
-- A regra escolhida: REMOÇÃO LÓGICA COM PRAZO. A linha ganha \`deleted_at\` e
-- desaparece de TODA leitura no mesmo instante (diário, aderência, feed do
-- profissional, marcos, resumo da carteira, relatório). Durante a janela, e
-- só durante ela, quem removeu pode desfazer; vencida a janela, o expurgo
-- apaga a linha e a foto de verdade.
--
-- Por que não apagar na hora e guardar uma cópia: a refeição tem comentário
-- do profissional pendurado (\`meal_comments ON DELETE CASCADE\`). Apagar
-- levaria o comentário junto, e desfazer não o traria de volta — a conversa
-- clínica sumiria para sempre por causa de um toque errado.
CREATE TABLE IF NOT EXISTS removal_receipts (
  id             bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id     bigint      NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  -- Quem apertou o botão. Hoje é sempre o próprio paciente (o profissional
  -- não remove registro de paciente), e a coluna existe para que, no dia em
  -- que isso mudar, o recibo diga de quem foi a mão.
  actor_user_id  bigint      REFERENCES users(id) ON DELETE SET NULL,
  actor_role     text        NOT NULL CHECK (actor_role IN ('patient', 'nutritionist')),
  entity         text        NOT NULL CHECK (entity IN ('meal_log', 'weight_log')),
  entity_id      bigint      NOT NULL,
  -- O dia DO REGISTRO (não o da remoção): é o que o recibo mostra à pessoa.
  entity_date    text        NOT NULL,
  -- Uma linha curta descrevendo o que saiu ("Almoço"). Sem caloria e sem
  -- peso: o recibo é lido por quem pode ter os números desligados.
  summary        text        NOT NULL,
  removed_at     timestamptz NOT NULL DEFAULT now(),
  undo_until     timestamptz NOT NULL,
  -- Fechado quando deixou de ser desfazível, com o motivo:
  --   desfeito     = voltou atrás dentro da janela
  --   vencido      = a janela passou e o expurgo apagou de verdade
  --   substituido  = o registro foi regravado por cima (peso do mesmo dia)
  closed_at      timestamptz,
  closed_reason  text        CHECK (closed_reason IN ('desfeito', 'vencido', 'substituido')),
  UNIQUE (entity, entity_id, removed_at)
);

CREATE INDEX IF NOT EXISTS idx_recibos_paciente
  ON removal_receipts (patient_id, removed_at DESC);
-- O expurgo procura por isto: recibo aberto e vencido.
CREATE INDEX IF NOT EXISTS idx_recibos_abertos
  ON removal_receipts (undo_until) WHERE closed_at IS NULL;

ALTER TABLE removal_receipts ENABLE ROW LEVEL SECURITY;

ALTER TABLE meal_logs   ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE weight_logs ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- Os índices são PARCIAIS: toda consulta de leitura pede
-- \`deleted_at IS NULL\`, e o que está removido não precisa ser indexado.
CREATE INDEX IF NOT EXISTS idx_meal_logs_vivos
  ON meal_logs (patient_id, date) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_weight_logs_vivos
  ON weight_logs (patient_id, date) WHERE deleted_at IS NULL;
`,
  },
  {
    version: 12,
    name: 'lista_de_compras',
    sql: `
-- LISTA DE COMPRAS — só o que o aparelho não pode guardar sozinho.
--
-- A lista em si NÃO é armazenada: ela é derivada do plano a cada leitura. Se
-- fosse uma cópia, o plano que o nutricionista muda na quarta-feira deixaria
-- a lista desatualizada sem ninguém perceber — e lista de compras errada é
-- pior do que lista nenhuma.
--
-- O que precisa de banco é o que a PESSOA marcou, porque ela marca no
-- mercado, no celular, e precisa reencontrar no mesmo estado depois.
--
-- A marcação é POR SEMANA (\`week_start\`, a segunda-feira): compra é semanal,
-- e sem isso a lista da semana que vem nasceria toda marcada.
CREATE TABLE IF NOT EXISTS shopping_checks (
  id         bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id bigint      NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  week_start text        NOT NULL,
  -- A chave do item é o nome NORMALIZADO (sem acento, minúsculo, singular).
  -- É o que sobrevive a o nutricionista reescrever "Arroz integral" como
  -- "arroz integral" no meio da semana.
  item_key   text        NOT NULL,
  checked_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (patient_id, week_start, item_key)
);

CREATE INDEX IF NOT EXISTS idx_compras_semana
  ON shopping_checks (patient_id, week_start);

ALTER TABLE shopping_checks ENABLE ROW LEVEL SECURITY;
`,
  },
  {
    version: 13,
    name: 'expurgo_que_roda_sozinho',
    sql: `
-- O EXPURGO QUE RODA SOZINHO.
--
-- \`expurgarRemocoesVencidas\` tinha UM chamador: \`POST /automations/run\`, que
-- alguém precisa bater. Em produção, sem cron em lugar nenhum, "removido é
-- removido" era mentira: a linha e a foto ficavam guardadas, invisíveis,
-- indefinidamente. Dado de saúde que a pessoa mandou apagar e que não some é
-- exatamente o que a LGPD não permite.
--
-- Duas tabelas pequenas resolvem, sem processo vivo e sem ninguém abrir tela:

-- 1) O RELÓGIO COMPARTILHADO. A função de borda não tem memória entre
-- requisições, e existem vários processos ao mesmo tempo. O banco é o único
-- lugar onde "a última limpeza foi às 14h" é verdade para todos. A tomada do
-- serviço é um UPDATE condicionado: dois processos tentando, só um pega.
CREATE TABLE IF NOT EXISTS maintenance_jobs (
  job         text        PRIMARY KEY,
  -- Quando a corrida atual começou. Uma corrida que ficou pendurada (processo
  -- morto no meio) é retomada depois do tempo de expiração — por isso o
  -- começo é guardado, e não só o fim.
  started_at  timestamptz,
  finished_at timestamptz,
  last_error  text
);

ALTER TABLE maintenance_jobs ENABLE ROW LEVEL SECURITY;

-- 2) A FILA DE FOTOS A APAGAR.
--
-- Apagar a linha do banco e o arquivo do armazenamento são duas operações em
-- dois sistemas: a segunda pode falhar, ou o processo pode ser congelado no
-- meio dela (é serverless). Sem fila, o arquivo — que é uma FOTO DE COMIDA
-- de uma pessoa identificada — ficaria no armazenamento para sempre, órfão,
-- sem nenhuma linha apontando para ele e portanto sem ninguém que soubesse
-- que ele existe. A fila é gravada na MESMA passagem que apaga a linha, e a
-- entrada só sai depois que o armazenamento confirmou.
CREATE TABLE IF NOT EXISTS photo_deletions (
  file       text        PRIMARY KEY,
  queued_at  timestamptz NOT NULL DEFAULT now(),
  attempts   integer     NOT NULL DEFAULT 0,
  last_error text
);

CREATE INDEX IF NOT EXISTS idx_fotos_a_apagar ON photo_deletions (queued_at);

ALTER TABLE photo_deletions ENABLE ROW LEVEL SECURITY;
`,
  },
  {
    version: 14,
    name: 'plano_importado_de_pdf',
    sql: `
-- ===========================================================================
-- IMPORTAR O PLANO DE UM PDF, E O PLANO EM VARIANTES
-- ===========================================================================
--
-- Duas mudanças que andam juntas, porque a primeira não cabe no modelo
-- antigo sem a segunda.
--
-- 1) O PLANO NÃO É UM DIA — SÃO VARIANTES.
--
--    O plano real que serviu de exemplo tem quatro dias inteiros
--    alternativos: "DIA A DIA OPÇÃO 1", "DIA A DIA OPÇÃO 2", "2 REFS
--    (JEJUM)" e "DIA DE REF LIVRE". O paciente escolhe um por dia. O modelo
--    antigo tinha UM plano por paciente, com \`weekday\` opcional — que é
--    outra coisa: "toda terça" não é "quando você quiser jejuar".
--
--    \`diet_meals.variant_id\` NULL continua significando o plano único de
--    sempre. Nenhum paciente existente muda de comportamento, nenhuma
--    aderência é recalculada, e o app que não conhece variante continua
--    funcionando.
--
-- 2) CADA ITEM É UM CONJUNTO DE EQUIVALENTES.
--
--    "2 escumadeiras de arroz (170 g) ou 4 colheres de arroz, picada de
--    batata (240 g) ou …" é UM item com três opções, e o paciente escolhe
--    uma. Guardar isso como texto corrido em \`description\` perderia o
--    plano: a tela não teria como oferecer a troca, a lista de compras não
--    saberia o que comprar, e a conta de nutrientes não teria onde se
--    apoiar. Por isso são duas tabelas, e não uma coluna de texto.
--
--    Dentro de um equivalente ainda há variações — "(acém OU musculo OU
--    file mignon)". Elas ficam em \`variations\`, separadas das opções: são
--    o mesmo equivalente escrito de outro jeito, não uma escolha a mais.
--    Misturar as duas coisas inventaria comida que o plano não deu.

-- ---------------------------------------------------------------------------
-- A importação: o PDF, o rascunho e a conferência

-- O RASCUNHO é o ponto do desenho inteiro: o que sai da transcrição NUNCA
-- entra em vigor sozinho. A nutricionista revisa, corrige o que o leitor não
-- entendeu e aprova. Este formato é de um consultório; o próximo PDF será
-- diferente, e errar calado aqui é errar na comida de um paciente.
CREATE TABLE IF NOT EXISTS plan_imports (
  id              bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id      bigint      NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  -- Quem importou. É o profissional do app, e NÃO quem assina o PDF.
  nutritionist_id bigint      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind            text        NOT NULL CHECK (kind IN ('plano', 'explicacao')),
  status          text        NOT NULL DEFAULT 'rascunho'
                              CHECK (status IN ('rascunho', 'aprovado', 'descartado')),

  -- O ARQUIVO ORIGINAL fica guardado junto. Quando a transcrição estiver
  -- errada — e vai estar, em algum PDF —, alguém vai querer conferir com a
  -- fonte. Dentro do Postgres, e não no armazenamento de fotos, por três
  -- razões: o balde só aceita imagem e tem regras de expurgo pensadas para
  -- foto de refeição; a cascata daqui apaga o arquivo junto com a ficha, sem
  -- segundo sistema para dar errado; e um PDF de plano tem centenas de
  -- quilobytes, não dezenas de megabytes.
  file_name       text        NOT NULL,
  file_bytes      bytea       NOT NULL,
  file_size       integer     NOT NULL,
  file_sha256     text        NOT NULL,
  pages           integer     NOT NULL DEFAULT 0,

  -- O que o PDF diz do paciente: nome, idade, profissional que assina,
  -- consultório. É CONFERÊNCIA, e nada disso encosta no cadastro. O arquivo
  -- pode ser de outra pessoa — é o erro mais provável do mundo real, e o
  -- mais grave, porque plano trocado é comida errada.
  header_json     text,
  -- Os avisos da conferência ("este PDF diz ser de Fulano, e esta ficha é de
  -- Beltrana").
  warnings_json   text,
  -- O rascunho transcrito: variantes, refeições, seções, itens, opções.
  draft_json      text,
  -- O que o leitor NÃO entendeu, com o trecho original do PDF do lado.
  unparsed_json   text,
  -- A "Conclusão" (meta de água, macros, justificativa), quando kind =
  -- 'explicacao'.
  conclusion_json text,
  read_ms         integer,

  created_at      timestamptz NOT NULL DEFAULT now(),
  approved_at     timestamptz,
  approved_by     bigint      REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_plan_imports_paciente
  ON plan_imports (patient_id, created_at DESC);

ALTER TABLE plan_imports ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- As variantes do plano

CREATE TABLE IF NOT EXISTS plan_variants (
  id         bigint  GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  patient_id bigint  NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  name       text    NOT NULL,
  position   integer NOT NULL DEFAULT 0,
  -- A variante que a tela abre quando o paciente não escolheu nenhuma.
  is_default integer NOT NULL DEFAULT 0,
  source_import_id bigint REFERENCES plan_imports(id) ON DELETE SET NULL,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_plan_variants_paciente
  ON plan_variants (patient_id, "position");

ALTER TABLE plan_variants ENABLE ROW LEVEL SECURITY;

-- NULL = a refeição vale para o plano inteiro, que é todo paciente que já
-- existe. Nada muda para quem não usa variante.
ALTER TABLE diet_meals
  ADD COLUMN IF NOT EXISTS variant_id bigint REFERENCES plan_variants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_diet_meals_variante ON diet_meals (variant_id);

-- ---------------------------------------------------------------------------
-- Os itens e os equivalentes

CREATE TABLE IF NOT EXISTS diet_meal_items (
  id        bigint  GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  meal_id   bigint  NOT NULL REFERENCES diet_meals(id) ON DELETE CASCADE,
  -- 'ENTRADA', 'SOBREMESA'… NULL = os itens antes de qualquer seção nomeada.
  section   text,
  position  integer NOT NULL DEFAULT 0,
  -- "SALADA A VONTADE", "REFEIÇÃO LIVRE": sem quantidade, de propósito.
  free_amount integer NOT NULL DEFAULT 0,
  -- O texto CRU do PDF. É o que permite conferir a transcrição contra a
  -- fonte, e é o que a tela mostra quando o leitor não entendeu a linha.
  raw_text  text,
  -- 0 = o leitor não conseguiu separar alimento de quantidade. A tela pinta.
  parsed    integer NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_diet_meal_items_refeicao
  ON diet_meal_items (meal_id, "position");

ALTER TABLE diet_meal_items ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS diet_meal_item_options (
  id          bigint  GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  item_id     bigint  NOT NULL REFERENCES diet_meal_items(id) ON DELETE CASCADE,
  position    integer NOT NULL DEFAULT 0,
  description text    NOT NULL,
  grams       double precision,
  -- A medida caseira: "2 escumadeiras médias cheias". É o que o paciente usa
  -- na cozinha, e o que a tela mostra em letra grande.
  measure     text,
  -- As variações de dentro dos parênteses, separadas por '|'. NÃO são
  -- equivalentes a mais: são o mesmo equivalente dito de outro jeito.
  variations  text
);

CREATE INDEX IF NOT EXISTS idx_diet_meal_item_options_item
  ON diet_meal_item_options (item_id, "position");

ALTER TABLE diet_meal_item_options ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- A "Conclusão": o PDF de explicação, separado do plano

-- O dono pediu isto explicitamente separado: a explicação não se mistura com
-- as refeições, e fica atrás de um botão "Conclusão". São coisas de uso
-- diferente — uma se consulta todo dia na hora de comer, a outra se lê uma
-- vez e se relê quando bate a dúvida de por que a dieta é assim.
CREATE TABLE IF NOT EXISTS plan_conclusions (
  patient_id    bigint  PRIMARY KEY REFERENCES patients(id) ON DELETE CASCADE,
  water_ml      integer,
  kcal          double precision,
  protein_g     double precision,
  carb_g        double precision,
  fat_g         double precision,
  fiber_g       double precision,
  -- O texto corrido da justificativa, como estava no PDF.
  body          text,
  source_import_id bigint REFERENCES plan_imports(id) ON DELETE SET NULL,
  updated_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE plan_conclusions ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- O perfil: quem cadastrou

-- "Nutricionista responsável pelo cadastro" é quem criou a ficha NO
-- APLICATIVO — e é por isso que ele não vem do PDF. O profissional que
-- assina o documento importado é outra coisa, mora em
-- \`plan_imports.header_json\` e nunca sobe para cá. Num consultório com mais
-- de um profissional, \`nutritionist_id\` pode mudar de dono; esta coluna
-- guarda quem abriu a ficha.
ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS registered_by_user_id bigint REFERENCES users(id) ON DELETE SET NULL;

-- Ficha que já existe: quem cadastrou foi o nutricionista dela.
UPDATE patients SET registered_by_user_id = nutritionist_id WHERE registered_by_user_id IS NULL;
`,
  },
  {
    version: 15,
    name: 'prazo_do_pdf_importado',
    sql: `
-- ===========================================================================
-- O PDF IMPORTADO GANHA PRAZO DE VALIDADE
-- ===========================================================================
--
-- \`plan_imports.file_bytes\` guarda o PDF inteiro, e ele é DADO PESSOAL DE
-- TERCEIRO: traz o nome, a idade e às vezes a foto do rosto da pessoa para
-- quem aquele plano foi escrito — que pode nem ser a paciente desta ficha,
-- porque o erro mais provável do mundo real é importar o arquivo errado.
--
-- Até aqui esse arquivo ficava guardado para sempre. Descartar a importação
-- só trocava o \`status\` para 'descartado' e deixava os bytes no banco: um
-- rascunho RECUSADO, que ninguém mais vai abrir, continuava carregando o
-- documento de alguém. E a manutenção automática, que expurga foto de
-- refeição vencida, não sabia que este arquivo existe.
--
-- Agora o arquivo some em dois momentos, e os dois são automáticos:
--
--   • ao DESCARTAR, na hora — rascunho recusado não tem por que guardar nada;
--   • ao vencer o PRAZO (PDF_DO_PLANO_DIAS, 180 dias por padrão), contado da
--     importação, mesmo para o que foi aprovado. O arquivo existe para
--     conferir a transcrição contra a fonte, e essa conferência acontece nos
--     primeiros dias; passado meio ano, o que resta é risco.
--
-- A LINHA FICA. Ela é o histórico de que aquele plano veio de um PDF, com
-- nome do arquivo, impressão digital e data — e o rascunho transcrito, que é
-- o que virou comida. O que sai são os bytes do documento de terceiro.

ALTER TABLE plan_imports ALTER COLUMN file_bytes DROP NOT NULL;
ALTER TABLE plan_imports ADD COLUMN IF NOT EXISTS file_purged_at timestamptz;

-- O expurgo procura por isto: importação que ainda tem arquivo. O índice
-- parcial é pequeno de propósito — ele encolhe à medida que os arquivos saem.
CREATE INDEX IF NOT EXISTS idx_plan_imports_com_arquivo
  ON plan_imports (created_at)
  WHERE file_bytes IS NOT NULL;
`,
  },
];

/**
 * As versões que ESTE código exige, e só os números.
 *
 * **O defeito que isto conserta, e que custou vinte minutos de caça.** O
 * pacote publicado (`scripts/empacotar-para-supabase.mjs`) viaja sem o SQL:
 * o esquema já está no banco e `RUN_MIGRATIONS` fica desligado lá, então os
 * 16 KB de DDL não têm por que acompanhar. Só que `conferirEsquema()` pedia
 * a lista a `loadMigrations()`, que com `MIGRATIONS` vazio **lança**. Em
 * produção o `/health` respondia `{"ok":false,"database":"erro"}` com o
 * banco perfeitamente são, atendendo todas as outras rotas — um alarme falso
 * no único instrumento que existe para saber se a implantação está de pé, e
 * um que nenhuma rota normal dispara porque nenhuma outra chama
 * `conferirEsquema()`.
 *
 * A lista de NÚMEROS sobrevive ao empacotamento (o script a reescreve com os
 * valores de verdade); o SQL, não. São duas perguntas diferentes — "o que
 * este código exige" e "qual é o DDL" — e só a primeira o `/health` precisa.
 */
export const VERSOES_EXIGIDAS: number[] = MIGRATIONS.map((migracao) => migracao.version).sort(
  (a, b) => a - b,
);
