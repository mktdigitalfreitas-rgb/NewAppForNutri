# Decisões

Registro das decisões que não são óbvias, com o motivo. Serve para quem mexer
no código depois (inclusive eu, daqui a um mês) não desfazer algo por achar
que foi descuido.

---

## 1. Datas são `text` no formato AAAA-MM-DD, não `date`

O dia é o do aparelho do paciente, não o do servidor. Com `date` ou
`timestamp`, um registro feito às 23h no Brasil cairia no dia seguinte num
servidor em UTC, e o paciente veria a refeição de ontem contada em hoje.

Como texto, a data que o app manda é exatamente a que fica guardada. O
servidor só usa a própria data como último recurso, quando o app não informa.

## 2. Booleanos são `integer` 0/1

Para a camada de dados não traduzir nada entre o banco e o código. A conversão
para `true`/`false` acontece num lugar só, em `routes/presenters.ts`, na saída
da API.

## 3. RLS ligado em todas as tabelas, com ZERO políticas

Parece erro de configuração, e não é.

A API se conecta como dona das tabelas, e quem é dono ignora o RLS. Já a chave
pública do Supabase passa pelo RLS, e sem nenhuma política ela não vê nada.
Resultado: mesmo que a chave pública vaze, ela não lê uma linha.

A autorização de verdade mora na API, em `routes/guards.ts`, onde 40 testes a
cobrem. Duplicá-la em políticas SQL significaria duas regras para manter em
sintonia, e a segunda a divergir em silêncio.

**O aviso `rls_enabled_no_policy` do painel do Supabase é esperado.** Não é
para ser "corrigido".

## 4. Aderência em 4 estados, com duas regras aprendidas no uso

`no_data` é diferente de `missed`: **"não sei" não é "não fez"**. Registrar só
o peso já tira o dia de `no_data`.

E o critério de calorias só se aplica quando o dia foi registrado **com**
calorias:

1. Quem cumpriu o plano inteiro só com "Fiz ✓" não informou total nenhum.
   Reprová-lo por um número que ninguém digitou seria punir o caminho mais
   curto que o próprio app oferece.
2. Um único registro parcial também não autoriza o julgamento: três refeições
   marcadas e uma registrada com 300 kcal não dizem que o dia teve 300 kcal. O
   total só vale quando todas as refeições cumpridas vieram com valor.

## 5. As chaves por paciente valem no SERVIDOR

Com a exibição de calorias desligada, **nenhum número de caloria sai da API**:
nem a meta, nem o total do dia, nem a kcal planejada de cada refeição. Não é a
tela que esconde.

Para quem está em tratamento de transtorno alimentar, um número que chega ao
aparelho é um número que pode aparecer — num cache, num log, numa tela que
esqueceu a condição. Os testes em `test/chaves.test.ts` procuram o **valor** no
JSON inteiro da resposta, não o campo.

O campo é **omitido**, não enviado como nulo: um campo presente é um lugar onde
a tela desenha espaço para caloria.

O nutricionista continua vendo todos os valores. A chave existe para poupar o
paciente de números, não para cegar quem o acompanha.

## 6. Análise de foto em duas etapas

**Etapa 1:** o modelo diz o que está no prato e **quantos gramas** — nunca
calorias.
**Etapa 2:** o servidor casa cada item com a tabela oficial e calcula
`valor da base × gramas`.

O ganho não é de precisão, é de **honestidade**: cada item diz de onde veio o
seu número. Quando casou, a origem é `taco` e o valor é auditável contra uma
publicação. Quando não casou, a origem é `ia`, e o app mostra que aquilo é
estimativa.

Nesse caso os macros ficam em zero em vez de serem inventados: um macro
fabricado é pior que um ausente, porque soma sem avisar.

## 7. Fórmulas de gasto energético: três entregues, uma desligada

Entregues e conferidas contra conta feita à mão a partir da publicação
original:

- **Mifflin-St Jeor** — Mifflin MD et al. *Am J Clin Nutr.* 1990;51(2):241-247
- **Harris-Benedict revisada** — Roza AM, Shizgal HM, 1984
- **Cunningham** — Cunningham JJ. *Am J Clin Nutr.* 1980;33(11):2372-2374

**Schofield (FAO/OMS/UNU, 1985) vem desligada.** Encontrei dois conjuntos de
coeficientes conflitantes publicados sob esse nome e não consegui decidir qual
é o correto. Entregá-la funcionando seria entregar um número que não sei
defender, num app que calcula dieta de gente. Ela aparece na lista dizendo por
que não calcula, e só liga com `ENERGY_ALLOW_UNVERIFIED=true`.

A estimativa **não grava nada**: é apoio à decisão do profissional, e a meta só
muda quando ele a define na ficha.

## 8. 404 em vez de 403 para recurso de outra pessoa

Um 403 confirma que aquele paciente existe. O 404 não conta nada. É por isso
que `owned()` em `routes/patients.ts` responde "Paciente não encontrado" para
um id que existe mas é de outro profissional.

Pelo mesmo motivo, código do profissional inexistente e PIN errado devolvem a
**mesma** mensagem: contar a diferença ajudaria quem está tentando adivinhar um
dos dois.

## 9. Parâmetros nomeados no SQL (`@nome` → `$1`)

O Postgres usa `$1, $2, $3`, que fica ilegível em consulta com dez parâmetros e
quebra em silêncio quando alguém insere um campo no meio. A camada de banco
traduz `@nome` para `$n` antes de executar.

Continua sendo consulta com parâmetro de verdade — nada é concatenado na SQL.

## 10. Senha temporária devolvida uma vez, nunca guardada

Quando o profissional cria o paciente, a API devolve uma senha temporária na
resposta daquela chamada e **só ali**. No banco vai o hash. O paciente entra com
ela e é obrigado a trocá-la.

## 11. Exclusão apaga o usuário, e a cascata faz o resto

`DELETE` no usuário leva ficha, diário, fotos referenciadas, mensagens, medidas
e marcações — pelas cascatas do esquema, não por código que precisa lembrar de
cada tabela. É o direito de exclusão da LGPD cumprido no banco.

Há teste conferindo que **nenhuma** das 10 tabelas filhas fica com linha.

E exige a senha para confirmar: a exclusão é definitiva, e isso impede um
aparelho desbloqueado na mão de outra pessoa de destruir o histórico de alguém.

## 12. Banco embutido (PGlite) quando `DATABASE_URL` está vazia

`npm run dev` funciona sem instalar banco nenhum, e cada arquivo de teste abre
o seu Postgres em memória. É Postgres de verdade compilado para WebAssembly,
com as mesmas migrações que vão para o Supabase: um teste que passa aqui passa
em produção pelo mesmo motivo.

## 13. Versões conferidas lendo o código instalado

Durante a reconstrução, 9 vulnerabilidades apareceram no `npm audit`, incluindo
uma **crítica de desvio de autenticação JWT** no `fast-jwt` (via `@fastify/jwt`
≤ 9). Para um app de dado de saúde isso não era aceitável, então subi todas as
dependências para as versões atuais: hoje são **0 vulnerabilidades**.

Em vez de confiar na memória sobre API de biblioteca, li o `UPGRADING.md` e os
tipos do `@fastify/jwt`, e rodei scripts de verdade para confirmar o
comportamento do zod 4 e do PGlite 0.6.

## 14. O `.env` passa a ser lido de verdade

Durante a verificação do app no navegador descobri que **nada carregava o
`.env`**. O arquivo existia, o `.env.example` o documentava, o README mandava
preenchê-lo — e `config.ts` lia `process.env` direto, onde aquelas variáveis
nunca chegavam.

Não apareceu antes porque os valores padrão cobriam o desenvolvimento local
inteiro: porta, banco embutido, fotos em disco, IA simulada. O defeito só se
revelou na primeira configuração que precisava mesmo fazer efeito — a origem
do CORS — e teria se revelado em produção com a `DATABASE_URL` sendo ignorada.

A leitura é feita em `config.ts`, sem dependência nova, e **uma variável já
presente no ambiente vence o arquivo**: em produção quem manda é o painel do
servidor, e um `.env` esquecido no disco não deve sobrescrever o que foi
configurado lá.

## 15. CORS: os cabeçalhos não bastavam

Os cabeçalhos `Access-Control-*` estavam certos, mas o app no navegador ainda
não conseguia entrar. Antes de um POST com `Content-Type: application/json` o
navegador manda um **OPTIONS de sondagem**, e o Fastify respondia 404 a ele,
porque nenhuma rota declara OPTIONS — e um 404 reprova a sondagem, então a
requisição de verdade nunca saía.

Duas correções, as duas só ativas quando `CORS_ORIGIN` está preenchida:

- uma rota `OPTIONS /*` que responde 204;
- `crossOriginResourcePolicy` passa de `same-site` para `cross-origin`, porque
  o helmet barrava a leitura da resposta pelo app rodando em outra porta,
  antes de o JavaScript ver qualquer coisa.

Sem `CORS_ORIGIN` — o caso do celular, que não precisa de CORS — tudo fica no
padrão restritivo.

## 16. O esquema vira código TypeScript, não um arquivo `.sql` ao lado

O esquema morava em `src/db/sql/001_esquema_inicial.sql` e era lido do disco em
tempo de execução. O `tsc` não copia `.sql` para `dist/`, e o
`loadMigrations()` devolvia lista vazia quando não achava a pasta — então o
comando de produção que o próprio README mandava rodar (`npm run build` e
`node dist/server.js`) subia anunciando que o banco estava em dia **sem ter
criado uma tabela sequer**. Falhava calado, que é o pior jeito de falhar.

O SQL passou para `src/db/migrations.ts`, dentro de um template literal, e
`loadMigrations()` agora **lança erro** se a lista vier vazia: isso nunca é um
estado legítimo. O `.sql` foi apagado para não existir uma segunda fonte da
verdade. Conferido byte a byte antes de apagar.

## 17. A API na Vercel: uma função só, e migração desligada por padrão lá

`api/index.ts` é a função que a Vercel executa. Ela monta o Fastify uma vez por
processo e entrega a requisição com `app.server.emit('request', ...)`; o
`vercel.json` manda **todas** as rotas para ela, então o roteamento continua
sendo do Fastify, não da Vercel.

Em produção a migração não deve rodar a cada chamada: várias instâncias da
função sobem ao mesmo tempo e todas tentariam migrar juntas. Daí a variável
`RUN_MIGRATIONS` (padrão ligado, para não quebrar quem roda na própria
máquina) — na Vercel ela vai em `false`, e o esquema é aplicado uma vez, à
mão, pelo Supabase.

O `/health` passou a perguntar ao banco (`SELECT 1`) em vez de só responder
"ok": implantação com banco mal configurado é o erro mais comum, e ele tem de
aparecer no primeiro teste. A mensagem do erro **não** vai na resposta — ela
carrega o endereço e o usuário do banco.

## 18. O app web é uma página só, e isso dita a configuração da Vercel

O Expo exporta com `output: "single"`: um `index.html` e o roteamento acontece
no navegador. Se a Vercel responder 404 para `/plano`, quem abrir um link
direto ou recarregar a página cai num erro — por isso o `vercel.json` do app
reescreve tudo que não for arquivo real para `/`.

Com `output: "single"` o Expo **ignora** `app/+html.tsx` (esse arquivo só vale
na renderização estática). O ponto de customização do HTML é
`public/index.html`, que o CLI lê no lugar do modelo padrão e onde ele
substitui `%LANG_ISO_CODE%` e `%WEB_TITLE%`. É lá que entram o manifesto, os
ícones e as metas do iPhone — foi isso que tornou o site instalável.

## 19. A API mora numa função do Supabase, e o app web mora fora

A API está no ar em
`https://hnehlfnthprertlyqrek.supabase.co/functions/v1/nutriapp/api`, dentro
do mesmo projeto que já guardava o banco. O app web, não — e isso não foi
escolha.

**Por que o Supabase e não a Vercel.** A Vercel precisa da senha do banco numa
variável de ambiente, e essa senha só existe no painel de quem é dono do
projeto. Dentro de uma função do Supabase o banco está do lado: a conexão sai
de `app_config`, uma tabela cujos valores o próprio Postgres gerou com
`gen_random_bytes`. Nenhum segredo foi digitado, nenhum passou por conversa.
A API também ganhou um usuário só dela no banco, `nutriapp_api`, com
`BYPASSRLS` — a senha mestra do projeto não entra em lugar nenhum.

**Por que o app web ficou de fora.** O Supabase recusa servir HTML: tanto o
Storage quanto as funções devolvem `text/plain` para uma página, e o navegador
mostra o código em vez de abrir o app. Testado nos dois caminhos. Então os
arquivos do app precisam de uma hospedagem comum — qualquer uma serve, o build
é estático e não exige configuração.

**O que isso custou em desenho.** Como o app sai de outro endereço, o CORS
voltou a importar: a origem permitida fica em `app_config.cors_origin` e é
lida quando a função sobe.

**As três pedras do caminho**, que valem para qualquer um que mexa nisto:

- `Deno.env.set` não existe nesse runtime. A configuração entra por um prólogo
  colado na frente do pacote, que troca só `process.env` — trocar o `process`
  inteiro derruba tudo com `process.cwd is not a function`.
- O runtime fecha a lista de dependências na implantação. O pacote chega
  depois, em tempo de execução, então cada biblioteca que ele usa precisa
  estar citada num `import` da própria função, mesmo sem ser usada ali.
- `app.inject()` devolve `rawPayload` vazio lá: os cabeçalhos chegam certos e
  o corpo chega com zero byte. O corpo é colhido num gancho `onSend`, antes de
  passar pelos fluxos imitados do Node.

## 20. O APK é a entrega principal no Android, e o site passa a ser o extra

**Decisão:** construir um APK nativo aqui mesmo, com o SDK do Android
instalado no contêiner, e tratá-lo como o caminho principal de instalação no
Android. O site web continua existindo, mas deixa de ser a única porta.

**Por quê:** o app web depende de uma hospedagem que sirva HTML, e esse foi o
único pedaço que nenhuma conta disponível resolveu sozinha — o Supabase
recusa HTML, o Netlify cria projetos privados por padrão e a Vercel exigia um
token que nunca chegou válido. O APK não depende de hospedagem nenhuma: ele
fala direto com a API publicada. Some a dependência, some o problema.

**Como o endereço da API entra no pacote:** por `EXPO_PUBLIC_API_URL` na hora
de empacotar, não pelo `app.json`. O `app.json` continua apontando para
`localhost:3333` de propósito, porque em desenvolvimento o código deriva o
endereço da máquina a partir dessa porta; trocá-lo por um endereço `https`
quebraria o modo de desenvolvimento sem avisar.

**Assinatura:** o APK sai assinado com a chave de depuração que o modelo do
Expo já traz. Para instalar à mão isso basta, e tem uma vantagem real: a
chave é a mesma em qualquer máquina, então uma versão futura sempre consegue
substituir a instalada. Para publicar na Play Store é preciso gerar uma chave
própria e guardá-la — quem perde a chave de assinatura não consegue mais
atualizar o app publicado.

**O que o APK não tem:** notificação push (precisa de serviço próprio) e
atualização automática (cada versão nova é um arquivo novo para instalar).

## 21. O site vive no Netlify, e as armadilhas da interface nova

**Decisão:** hospedar o app web no Netlify, com `_redirects` e `netlify.toml`
dentro do próprio pacote.

**Por quê:** foi a única hospedagem alcançável sem credencial que nenhuma
conta conseguiu produzir. A Vercel pedia um token que nunca chegou válido; o
Supabase recusa servir HTML; o GitHub Pages depende de escrita no repositório.

**Três coisas que custaram tempo e não estão na documentação óbvia:**

- O Netlify passou a criar todo projeto **privado**. Um projeto privado
  responde 401 com uma tela de login para quem não está na conta — inclusive
  para um teste automatizado, que não tem como saber que a causa é essa. Abre
  em Manage → Who can see it → Project visibility.
- Na interface nova, **arrastar arquivos cria uma versão, não publica**. Os
  arquivos sobem, o endereço continua servindo o conteúdo antigo, e nada
  avisa. É preciso clicar em Publish depois.
- O Netlify **ignora o `vercel.json`**. Sem `_redirects`, recarregar numa rota
  interna devolve 404, porque o servidor procura um arquivo que não existe:
  num app de página única quem decide o que mostrar é o próprio app. Sem
  `netlify.toml`, o manifesto sai como `application/octet-stream` e o
  navegador não oferece instalar o site como aplicativo.

**Verificado no site publicado**, em navegador emulando um Pixel 7: criar
conta devolveu 201 e o Código do Profissional, a tela de Pacientes carregou,
recarregar manteve a sessão, e um link direto para uma rota interna abriu.
Nenhum erro de console. As contas de teste foram apagadas do banco.

## 22. O Vulnify entra como trilha de auditoria da publicação, não como portão

O dono do projeto pediu que cada publicação em produção da Rodada 4 passasse
pelo Vulnify. Antes de combinar isso no plano, consultei o que existe
configurado na organização dele:

- `list_policies` devolveu `{"policies": []}` — nenhuma política cadastrada.
- O ensaio com `check_action` sobre um recurso de produção foi recusado com
  `400 unknown resource`: nem o recurso nem o agente estão registrados ainda.

Então a decisão é registrar com honestidade o que isso faz hoje. Com zero
políticas, o Vulnify **não bloqueia nada**: ele devolve a decisão e grava o
evento. Isso continua valendo a pena, porque passa a existir um registro
datado de cada publicação em produção, com agente, recurso e destino — que é
mais do que havia antes. Mas chamar isso de "portão" seria mentira: um portão
que aprova tudo é um carimbo.

Não criei um evento de exemplo para registrar o recurso. O servidor sugere
isso, mas seria uma entrada falsa no histórico de auditoria de uma pessoa real.
O recurso será registrado na primeira chamada de verdade, na Rodada 4, quando a
publicação acontecer.

Para o Vulnify realmente impedir alguma coisa, é preciso escrever ao menos uma
política no painel dele. Fica anotado na lista de pendências do dono do
projeto, e não como algo que eu possa resolver daqui.

## 23. A triagem de risco alimentar entra como estrutura, com as perguntas vazias

A spec 10 propõe perguntar ao paciente, no primeiro acesso, como ele se sente
com números, para o nutricionista saber se deve desligar calorias e peso antes
de o paciente passar um mês vendo número todo dia. A chave de ocultar já
existe no código; o que falta é como o profissional descobre que precisa
ligá-la.

A spec proíbe que a engenharia escreva as perguntas, e com razão: perguntar a
alguém sobre a relação dela com comida e peso, mal formulado, faz mal, e
instrumento clínico validado tem licença, população-alvo e regra de aplicação.
Isso é decisão de profissional habilitado.

O dono do projeto escolheu construir a estrutura inteira com o arquivo de
perguntas vazio, para que no dia em que o nutricionista escrever as perguntas
seja só preencher.

**A regra que torna isso seguro, e que é inegociável na implementação:** com o
arquivo vazio, a função fica **desligada de ponta a ponta**. A tela não entra
no fluxo de primeiro acesso, o bloco não aparece na ficha, e nenhuma rota de
API responde. Nada de tela em branco com um botão "pular", que é pior do que
não ter a função: o paciente leva um susto sem motivo e o nutricionista acha
que perguntou algo.

Vale um teste que garanta isso: com zero perguntas configuradas, o primeiro
acesso vai direto da troca de senha para a tela Hoje.

## 24. A licença da TACO permite o uso, desde que a fonte seja citada

O fiscal apontou, no portão 1, que a licença da TACO nunca tinha sido
verificada, e que a base vai sair de 73 alimentos para centenas. Verificado
agora na fonte primária, não em blog nem em repositório de terceiro.

O PDF oficial da 4ª edição foi baixado de `nepa.unicamp.br` e a frase está na
**página 4**, duas vezes, com palavras diferentes e o mesmo sentido:

> "Tabela Brasileira de Composição de Alimentos – TACO é uma publicação do
> NEPA. É permitida a reprodução total ou parcial do material, desde que seja
> citada a fonte."

> "2011. Núcleo de Estudos e Pesquisas em Alimentação – NEPA. Universidade
> Estadual de Campinas – UNICAMP. É permitida a reprodução parcial ou total
> desta obra, desde que citada a fonte."

**O que isso quer dizer para o projeto:** podemos embutir os dados. A única
obrigação é citar a fonte, e o PRD §2.4 já exige mostrar a origem de cada
item na interface ("TACO" ou "estimativa da IA"), então a exigência legal e a
de produto são a mesma coisa.

**O que NÃO está escrito, e por isso não vamos afirmar.** Procurei no
documento inteiro por "uso comercial", "Creative Commons", "autorização
prévia" e "fins lucrativos": **nenhuma ocorrência**. A permissão é ampla e
sem ressalva de uso comercial, mas também não existe uma licença formal que
diga "uso comercial permitido". Na prática a frase não distingue, e é a
mesma permissão usada por dezenas de aplicativos clínicos brasileiros. Se o
app um dia for vendido como produto, vale um e-mail para `taco@unicamp.br`
confirmando — custa um e-mail e encerra o assunto.

**Edição vigente:** continua a 4ª, de 2011. Não existe 5ª. A página do NEPA
foi atualizada em setembro de 2023 e ainda destaca a 4ª edição.

**Como citar**, conforme a ficha catalográfica da própria obra:

> NEPA–UNICAMP. *Tabela brasileira de composição de alimentos*. 4. ed. rev. e
> ampl. Campinas: NEPA-UNICAMP, 2011.

**Arquivos oficiais, para a importação (F11):**

- Planilha: `https://nepa.unicamp.br/wp-content/uploads/sites/27/2023/10/Taco-4a-Edicao.xlsx`
  (322 KB, 3 abas, ~696 linhas na primeira)
- PDF: `https://nepa.unicamp.br/wp-content/uploads/sites/27/2023/10/taco_4_edicao_ampliada_e_revisada.pdf`
  (744 KB, 164 páginas)

Importar da planilha, não do PDF: extrair tabela de PDF introduz erro de
número em dados que vão virar conselho nutricional. Os hosts `nepa.unicamp.br`,
`www.nepa.unicamp.br` e `cfn.org.br` foram liberados na rede da sessão para
esta verificação.

## 24. O convite de lembretes é um cartão na tela Hoje, não uma tela do primeiro acesso

A spec 01 desenha o passo 1 como uma tela única do primeiro acesso ("Quer ser
lembrado?"), depois do termo LGPD e antes de Hoje. A decisão §23, do dono do
projeto, fixa o contrário para o mesmo trecho do fluxo: **com o arquivo de
perguntas vazio, o primeiro acesso vai da troca de senha direto para Hoje**, e
há teste cobrando isso.

Duas telas disputando o mesmo lugar: uma delas tinha de sair. Saiu a de
lembretes, porque o objetivo dela — pedir a permissão do sistema no momento em
que ela faz sentido, e **nunca** na primeira abertura — é atendido igual por um
cartão em Hoje (`app/src/funcionalidades/lembretes/convite.tsx`), e um cartão
não interrompe ninguém.

O cartão aparece uma vez, some quando respondido (a resposta fica no aparelho),
e **não volta** se a pessoa disser "Agora não" nem se o sistema negar a
permissão — a spec proíbe insistir mais de uma vez. Quem mudar de ideia liga em
Perfil → Meus lembretes.

## 25. Dado local do app fica em `expo-file-system`, não no cofre nem em AsyncStorage

O plano alimentar em cache (spec 02), as preferências de lembrete (spec 01) e a
fila de água pendente (spec 03) precisam de um armazenamento no aparelho.

Não é `expo-secure-store`: o cofre existe para a **credencial**, e o token
continua lá. O Keystore do Android tem limite prático de poucos KB por valor, e
o plano inteiro passa disso. Falhar em silêncio no aparelho de alguém é o pior
defeito possível numa função cujo propósito é justamente não sumir.

Não é `@react-native-async-storage/async-storage`: seria dependência nova, e
`expo-file-system` já está instalado e resolve as dez chaves pequenas do app.

Fica em `Paths.document/nutriapp/`, dentro do sandbox do app — isolado de outros
apps pelo sistema e apagado na desinstalação. Na web cai em `localStorage`. A
fachada é `app/src/estado/guardado.ts`, e `sair()` chama
`limparTudoDoAparelho()`: nada do dono anterior sobrevive ao logout.

## 26. Água: em dois aparelhos, o último envio vence

`routine_checks` é único por `(task_id, date)` e os botões mandam o total
acumulado do dia, não o incremento. Dois aparelhos somando no mesmo dia fazem o
último `POST` sobrescrever o outro. Resolver de verdade pediria um log de
eventos por aparelho — estrutura nova para um caso que, nesta fase, quase não
existe. Aceito e registrado, como a própria spec 03 pede.

## 27. A TACO entra inteira da planilha, e o que ela não cobre fica separado

Importada a 4ª edição completa a partir da **planilha oficial**
(`Taco-4a-Edicao.xlsx`, SHA-256 `a66b8ec5…49302d14`), não do PDF: extrair
tabela de PDF troca dígito, e aqui o dígito vira conselho nutricional. A
conversão é feita por `scripts/taco/converter-planilha.py` — script de autor,
como o `gerar_icones.py` do designer — e o que entra no produto é o JSON
gerado, versionado e revisável linha a linha.

**Resultado: 597 alimentos** (eram 73). São 590 oficiais + 7 complementos.

**O que foi descartado da planilha, e por quê** (o script imprime a lista toda
a cada execução):

| caso | o que fizemos |
| --- | --- |
| 6 alimentos com energia `*` ("análises em reavaliação"): iogurte de abacaxi, leite de vaca integral e desnatado UHT, sal dietético, sal grosso, coco verde | fora. Sem energia não há o que calcular |
| 9 alimentos com macro `NA` e energia presente (os 8 óleos e a aguardente) | entram, com o macro como 0. Óleo não tem proteína nem carboidrato; a TACO só não analisou |
| alimento **540**, cujo nome na planilha oficial é a letra `"L"` | fora. Inventar o nome de uma linha nutricional é pior que perdê-la |
| 7 notas de rodapé lidas como se fossem alimento | fora |

**Os 7 complementos** (`data/foods/complementos.json`): macarrão cozido, leite
de vaca integral e desnatado (líquido), queijo muçarela, tilápia, grão-de-bico
cozido e massa de tapioca. São alimentos do dia a dia brasileiro que a 4ª
edição não traz com valor utilizável. Vinham dos 73 digitados à mão numa
rodada anterior. **Pendência honesta:** esses 7 não foram conferidos contra
fonte primária nesta rodada; a TBCA (USP) é o próximo passo, com verificação
de licença própria. Os outros 66 do subconjunto antigo saíram da importação
padrão, porque a planilha oficial já os cobre — 19 deles com nome ligeiramente
diferente ("Ovo, galinha" × "Ovo, de galinha"), e o de-para
(`APELIDOS`, no conversor) transfere os sinônimos curados à mão para a linha
oficial, senão a busca pioraria justamente nos alimentos mais registrados.

**Citação na interface**, que é ao mesmo tempo a exigência da licença (§24) e
a do PRD §2.4: a etiqueta por item diz `TACO`, e a frase de fonte aparece na
revisão da foto e na busca de alimento (`comum.fonteTaco` no catálogo de
textos).

## 28. `npm run eval` mede a etapa 2 enquanto não houver foto

O PRD §2.4 pede um conjunto de fotos com peso conhecido e o erro médio de kcal
e de gramas. As fotos dependem do dono do projeto, e o PRD manda usar
placeholder até lá. O que **não** podia continuar é não existir medição
nenhuma: três rodadas com o app prometendo caloria e nenhum número sobre a
qualidade dela.

`api/eval/casos.json` tem 6 refeições brasileiras típicas com os gramas e o
kcal de referência **escritos como literal**, calculados dos valores oficiais
da TACO. Com foto e `ANTHROPIC_API_KEY`, o script mede as duas etapas, que é o
que o PRD pede. Sem foto, ele injeta na etapa 2 os termos e os gramas da
referência e mede o que dá para medir hoje: **casamento com a tabela e
aritmética**. O erro de gramas então aparece como "não medido" em vez de
aparecer como zero — fingir precisão aqui seria pior que não medir.

Isso não é consolo: a etapa 2 regride em silêncio. Na primeira execução, o
eval pegou a busca de "carne bovina grelhada" casando com uma linha digitada à
mão em vez da oficial, e foi o que motivou separar os complementos em §27.
`npm run eval` sai com código 1 quando passa dos limites do próprio arquivo
(`erroKcalPct`, `erroGramasPct`, `acertoDeAlimentoMin`), então serve de portão
quando alguém quiser usá-lo assim.

**Modelo de visão conferido na documentação oficial** antes de mexer aqui, como
o PRD §2.4 exige: todos os modelos da linha atual aceitam imagem, o cabeçalho
`anthropic-version: 2023-06-01` continua o vigente, e o `claude-sonnet-5-5`
configurado em `ANALYSIS_MODEL` segue disponível. Trocar de modelo passa a ter
uma régua: rodar o eval antes e depois.

## 29. O app fica em teste fechado até alguém pesar comida numa balança

O fiscal reprovou a loja por um motivo só, repetido em dois portões: o app
estima caloria a partir de uma foto e **ninguém nunca mediu se a estimativa
presta**. O `npm run eval` existe e roda, mas mede a busca na tabela, não a
IA: os valores esperados saem da mesma TACO que o código consulta.

Para fechar isso é preciso o que nenhum agente pode produzir — de 10 a 15
fotos de pratos reais **pesados numa balança**, e a chave da Anthropic. O dono
não consegue fazer isso agora.

**Decisão: o app fica em teste fechado.** Não vai para loja, não recebe
paciente que não saiba que está ajudando a testar. Isso é adequado e não é
pouco: o nutricionista dono pode usar com ele mesmo e com um ou dois pacientes
de confiança, que é exatamente o que o PRD chamou de teste fechado.

**O que isso obriga na interface**, e que já está no PRD §2.4: a caloria
aparece sempre marcada como estimativa, nunca como medida. Com a precisão
não medida, essa marca deixa de ser elegância e passa a ser a única coisa
honesta que o app tem a dizer sobre aquele número.

Quando as fotos existirem, o caminho está pronto: largar os arquivos em
`api/eval/photos/`, preencher os pesos em `api/eval/casos.json` e rodar
`npm run eval`. O README de lá explica. Não é trabalho de programação, é
trabalho de balança.

## 30. A partida a frio da função: paralelizar o que dava, e medir o resto

A primeira requisição depois de a função ficar ociosa custava **1.844 ms** e
**1.824 ms** (duas medições contra produção); as seguintes, 131 a 355 ms. O
despertador do `pg_cron` batendo em `/health` de minuto em minuto **não
resolveu**: as chamadas chegam (confirmadas em `net._http_response`, quatro
seguidas, todas 200), e mesmo assim o primeiro pedido de fora continuou em
1,8 s — a instância aquecida não é necessariamente a que atende quem chega por
outro caminho de rede. Aquecer não garante; encurtar a partida garante.

Dentro de `iniciar()` eram **quatro idas e voltas de rede em fila** antes de a
API existir: `jwt_secret`, `database_url`, o download de 102 KB do pacote e
`cors_origin`, cada uma esperando a anterior. Agora são **duas, em paralelo**:
uma consulta só a `app_config` (`in` com as três chaves) ao mesmo tempo que o
download do pacote. Três esperas a menos.

Junto disso, a primeira conexão com o Postgres passou a ser aberta durante a
partida, em paralelo com `app.ready()`. O `pg.Pool` não conecta ao ser criado:
quem pagava o TCP, o TLS e a autenticação do banco era o primeiro pedido de
verdade — depois de o usuário já ter esperado a partida inteira. O ganho é o
tempo que as duas coisas se sobrepõem, não a conexão inteira; o resto apenas
mudou de lugar.

**O que não dá para cortar daqui** ficou medido em vez de suposto: a função
responde com o cabeçalho `x-partida`, escrito uma vez por instância, com
`total`, `runtime+npm` (subir o runtime e avaliar as sete bibliotecas npm, que
rodam antes da nossa primeira linha), `config+codigo`, `importar` (base64 +
`import` do módulo por `data:`), `buildApp` e `ready+banco`. A mesma linha vai
para o log da função.

O cabeçalho é **trancado**: só sai para quem manda `x-medir` com o valor de
`app_config.medir_partida`, comparado em tempo constante
(`timingSafeEqual`), e sem essa chave no banco ele não sai para ninguém —
falha fechado, e o normal é não existir chave. Não entra em
`Access-Control-Expose-Headers`, então JS de outra origem não o lê. **E tempo
POR PEDIDO nunca entra nele**: hoje o valor é constante dentro da instância e
por isso não conta nada sobre quem está do outro lado; um tempo que varie com
o que o pedido faz (usuário existe, senha quase certa, consulta que achou
linha) seria canal lateral. Se um dia for preciso medir pedido, vai para o log
da função, atrás de autenticação — não para uma resposta que o cliente lê.

E a função de borda **passou a ter régua**: `npm run check` ganhou
`borda:tipos` (o `tsconfig.edge.json`, com os `npm:pacote@versao` apontando
para o `node_modules` e o `deno.d.ts` do pouco que ela usa do Deno) e
`borda:fumaca` (`test/funcao-de-borda/fumaca.test.mjs`, que roda a função
contra dublês). Antes, o `tsconfig.json` cobria só `src`, `test` e `eval` —
ou seja, o arquivo que apaga os cinco cabeçalhos de endereço (M3) e sobrescreve
o `x-correlacao` (B3) não era nem compilado. Um erro de digitação ali devolve
ao atacante a escolha do balde de limite de taxa e nada falha, igual ao
defeito do `Buffer`, que só apareceu em produção.

Dois passos seguintes ficam à espera desse número, porque cada um tem custo:

- **`@supabase/supabase-js` fora do topo da função.** Ela está lá só para duas
  chamadas HTTP da partida; a API em si já a carrega sob demanda (`src/lib/
  photos.ts`, `import()` dentro da função). Trocada por `fetch` cru, o pacote
  sai do caminho da partida. Não foi feito agora porque a lista de dependências
  da função é fechada na implantação: tirar o `import` estático pode tirar o
  pacote do alcance do caminho da FOTO, que custou caro para consertar. Só com
  `runtime+npm` alto é que vale arriscar, e com teste de foto no mesmo passo.
- **O pacote dentro da própria função**, em vez do Storage. Mata uma das duas
  idas e voltas que sobraram, e em troca toda mudança da API vira uma
  reimplantação da função — hoje basta trocar o objeto no balde.

## 31. Remover um registro é remoção lógica com prazo, e deixa recibo

A rota de remover refeição fazia `DELETE` na hora: o registro sumia sem
rastro, e não havia volta. Quem decidiu é o paciente, mas o dado é clínico, e
as duas pontas do problema doem — some o que a pessoa não queria apagar, e
some também a prova de que existiu.

**O que foi escolhido.** `deleted_at` em `meal_logs` e `weight_logs`
(migração 11). O registro desaparece de TODA leitura no mesmo instante; durante
`JANELA_DE_DESFAZER_HORAS` (72 h) quem removeu pode desfazer; vencido o prazo,
o expurgo apaga a linha e a foto de verdade.

**O que foi descartado, e por quê.** "Apagar na hora e guardar uma cópia em
outra tabela" parece mais limpo e é pior: a refeição tem comentário do
profissional pendurado com `ON DELETE CASCADE`. Apagar levaria a conversa
clínica junto, e desfazer não a traria de volta — um toque errado apagaria o
retorno da nutricionista para sempre.

**Quem pode o quê** (esta é a parte que importa):

- **Remover:** só o paciente, e só o que ele registrou. O nutricionista **não**
  remove registro de paciente. Não há no PRD nenhuma regra que lhe dê esse
  poder; o que ele tem é corrigir itens e gramas (que fica guardado em
  `analysis_feedback`) e comentar. Dar-lhe o apagador transformaria o diário
  num documento que o paciente não controla.
- **Desfazer:** quem removeu, e ninguém mais. O recibo guarda o
  `actor_user_id` e a rota confere; o recibo de um paciente responde 404 para
  o outro, não 403 — quem não é dono não descobre nem que existe.
- **Prazo:** 72 h. O aviso na tela dura segundos, mas o erro aparece quando a
  pessoa volta ao diário, tipicamente no dia seguinte. Três dias cobrem
  remover numa sexta à noite e perceber na segunda de manhã, que é o buraco de
  um prazo de 24 h. O prazo é conferido pelo RELÓGIO na leitura, não por um
  campo gravado: assim um agendador atrasado não reabre janela nenhuma.

**O que o recibo diz, e o que não diz.** Diz o quê (uma linha: "Almoço"), de
que dia, quando saiu e até quando dá para voltar. **Não** diz caloria nem
peso: é lido por quem pode ter os números desligados pelo profissional, e um
"removido: 820 kcal" furaria a chave `show_calories`.

**O nutricionista não é avisado.** Um aviso de "a paciente apagou um registro"
vira vigilância, que é o oposto do que este app faz (PRD §4). O que ele vê é o
diário sem aquele registro — igual a um dia em que a pessoa não registrou.

**A foto.** Fica guardada durante o prazo (sem os bytes não há desfazer), mas
**ninguém a lê**, nem a dona: `GET /photos/:file` responde 404 enquanto a
refeição estiver removida, e volta a 200 quando ela desfaz. Removido é
removido; a única coisa que a remoção deixa para trás é o recibo.

**O caso do peso regravado.** `weight_logs` é único por dia. Registrar o peso
de novo num dia cujo peso foi removido ressuscita a linha (`deleted_at =
NULL`) — sem isso o número novo nasceria invisível — e fecha o recibo como
`substituido`: um "desfazer" que escrevesse o valor velho por cima do novo
seria pior do que não ter desfazer.

**O que ficou de fora.** "Fiz ✓" e rotina (água) não geram recibo: desmarcar
já é reversível por natureza, é um toque no mesmo botão. E o expurgo depende
de alguém bater em `POST /automations/run`; sem isso o registro fica
removido-e-invisível para sempre em vez de apagado, o que é o lado seguro do
erro, mas não cumpre a promessa de remover. O recorte do expurgo é por
consultório, para o agendador de um nunca apagar o dado dos pacientes do
outro.

## 32. A lista de compras é derivada, e não inventa quantidade

O plano alimentar deste app é TEXTO escrito pelo nutricionista; o "plano
calculado" (escolher alimentos da base) é um [S] do PRD que não existe. Então
a lista de compras nasce de ler esse texto.

**Derivada, nunca guardada.** É montada a cada leitura. Uma cópia gravada
deixaria a lista velha no aparelho quando o plano mudasse na quarta — e lista
de compras errada é pior do que lista nenhuma, porque ela manda comprar.

**O que é guardado é só a marcação da pessoa**, por semana (`shopping_checks`,
migração 12) e presa à chave normalizada do item (nome sem acento, minúsculo,
singular). Assim o nutricionista reescrever "Arroz integral" como "arroz
integral" não desmarca nada, e a semana que vem não nasce toda marcada.

**Nada inventado.** Quantidade só aparece quando está escrita no plano; item
sem quantidade entra com o nome e `semQuantidade: true`. Unidades diferentes
("2 fatias", "100 g") ficam lado a lado em vez de virar um número só, porque
somá-las exigiria uma conversão que ninguém escreveu.

**Os dois casos reais de plano que muda no meio da semana:**

1. Refeição acrescentada na quarta vale a partir da quarta (`effective_from`,
   migração 8), então conta 5 dias, não 7. A lista é montada **dia a dia**, e é
   isso que acerta a conta sozinho.
2. Item marcado que SAI do plano some da lista — mas a marcação fica e volta
   em `foraDoPlano`. Sumir calado faria a pessoa achar que esqueceu de marcar;
   apagar a marca faria pior, porque ela já comprou.

**Substituições ficam de fora.** São alternativas ("troque o arroz por
quinoa"); comprar as duas é o erro que a substituição existe para evitar.

**O setor** vem do grupo da TACO (15 grupos, mapa fechado em
`lib/lista-de-compras.ts`), quando o nome casa com a base acima do mesmo
limiar da análise de foto. Não casou: setor "Conferir", que é honesto — ali a
pessoa precisa olhar o plano.

## 33. Texto livre vira itens pela base, sem passar por IA

O PRD descreve o registro por texto como "a IA estima". Para a FOTO isso é
inevitável: só um modelo de visão sabe o que há no prato. Para o texto, não —
a pessoa já escreveu os nomes. O que falta é casar nome com tabela, e isso a
busca da base faz sem rede, sem custo, sem espera e **sem inventar número**.

Chamar um modelo aqui acrescentaria uma estimativa de gramas que a pessoa vai
revisar de qualquer jeito, mais um caminho que só funciona com chave de IA
configurada — e o texto existe justamente como alternativa para quando a foto
(e a IA) não dá.

**De onde saem os gramas**, em ordem: (1) do que a pessoa escreveu ("200 g de
arroz"), marcado `quantidadeInformada: true`; (2) de uma porção padrão por
grupo de alimento (`PORCOES_PADRAO`), marcada como NÃO informada, com a
resposta contando quantos itens precisam de conferência. Medida caseira
(colher, concha, xícara) **não** é convertida em grama: não existe conversão
honesta que sirva para arroz e para azeite ao mesmo tempo.

**O que não é reconhecido não vira item.** Sai em `naoReconhecidos`, só com o
texto que a pessoa escreveu, e fica de fora da conta. A alternativa — chutar
uma caloria para o desconhecido — é o silêncio que o PRD §2.4 proíbe: um
número que soa certo, soma no total do dia, e ninguém sabe de onde veio.

A refeição ("Almoço", "Jantar") é sugerida pelo verbo da frase, e só por ele;
"comi" não sugere nada, porque quem decide é a pessoa.

### 33.1 Errar o alimento é esperado; errar CALADO não é (achado P7)

O fiscal tentou fazer esta rota inventar caloria e não conseguiu. O que ele
achou foi pior de outro jeito: ela **errava o alimento em silêncio**.

| O que a pessoa escrevia | O que acontecia |
| --- | --- |
| `pão com manteiga e café com leite` | UM item; a manteiga e o café sumiam **sem aparecer em `naoReconhecidos`** |
| `sanduíche de presunto` | virava um item de outro alimento, e "sanduíche" evaporava |
| `arroz 250g` | não casava com nada — mas `250 g de arroz` casava |
| `arroz 10000g` | item chamado "arroz 10000g", com 100 g |

**O que mudou** (nada disso tenta acertar MAIS o alimento; tenta dizer a
verdade sobre o quanto acertou):

1. **"com" também separa alimentos.** "pão com manteiga" são dois alimentos.
   Fica em `subdividirPorCom()`, no texto livre, e **não** em
   `pedacosDoTexto()`: aquela função serve também à lista de compras, e lista
   de compras errada é problema pior.
2. **A quantidade é lida no começo OU no fim** do pedaço, e sai do nome nos
   dois casos (`lerQuantidadeNoFim()`). A unidade é obrigatória no fim:
   "arroz 2" seria adivinhação.
3. **O que sobrou do pedaço sem casar aparece.** `naoReconhecidos` ganhou
   `motivo`: `sem_correspondencia` ou `sobrou_do_pedaco`.
4. **Casamento fraco vem marcado.** Entre `minFoodMatchScore` (0,55) e
   `ESCORE_SEGURO` (0,8) o item vem `incerto: true`, com
   `motivoDaIncerteza` pronto para a tela e `confidence: 'low'` — antes um
   alimento duvidoso podia viajar como `high` só porque a pessoa escreveu
   "250 g".
5. **Quantidade acima do teto por item não é cortada em silêncio**: o item vem
   `incerto`, dizendo o que foi escrito e o que foi usado.
6. **Pedaço nenhum é descartado calado.** "café" é ao mesmo tempo um dos
   verbos que indicam a refeição e um alimento da base: tirar o verbo
   esvaziava o pedaço, que sumia. Agora a última palavra nunca é tirada.

**O formato mudou, e podia mudar**: nenhuma tela consome a rota ainda. O que a
tela terá de fazer está escrito no comentário de `POST /me/analyze-text` e em
`docs/API.md` — em resumo: mostrar `naoReconhecidos` (os dois motivos) e
**perguntar** antes de somar todo item `incerto`.

## 34. `CORS_ORIGIN` é reduzido à origem, e o erro é gritado — não é fatal

O site do dono é GitHub Pages em subpasta
(`https://…github.io/NewAppForNutri/`), e o nosso próprio `.env.example` e
`README.md` mandavam configurar `CORS_ORIGIN` com a subpasta junto. **Origem
não tem caminho:** o navegador manda só `https://…github.io`, a comparação de
texto nunca batia, e o site ficaria mudo — sem erro, sem log, sem pista,
porque quem recusa é o navegador. É o mesmo apagão que esse módulo nasceu para
acabar, pela outra porta.

**O conserto tem duas metades:**

1. `normalizar()` reduz cada item à origem com `new URL(...).origin` — caminho,
   barra no fim, caixa e porta padrão somem. O que não é endereço de navegador
   (`localhost:8081` sem esquema, `file://`) é **descartado**, nunca aceito
   pela metade: uma entrada quebrada que casa com algo é pior que uma entrada a
   menos.
2. `problemasNasOrigens()` denuncia o que foi consertado e o que não deu para
   entender, no log da subida e em `GET /health` (campo `corsAvisos`).
3. **A lista VAZIA também é denunciada** (achado P8). `CORS_ORIGIN` ausente ou
   vazia dava `corsOrigens: 0` e `corsAvisos: []` — zero aviso para o estado em
   que nenhum site consegue falar com a API, e essa é a forma mais provável do
   apagão: a variável esquecida numa troca de hospedagem. Não é erro em si
   (quem só usa o aplicativo do celular não precisa de CORS), e o texto do
   aviso diz isso — mas o silêncio não podia continuar.

**Por que não recusar a subida**, que era a preferência do fiscal: a mesma
configuração serve a API inteira, inclusive a do paciente que está registrando
o almoço. Recusar subir por causa do endereço do SITE trocaria "o site fica
mudo" por "o app inteiro para", que é estritamente pior — e na função de borda
isso significaria 500 em toda requisição a cada partida a frio. Então
consertamos o valor e gritamos onde o dono olha: `/health` é a primeira coisa
que se abre depois de publicar. `/health` devolve a QUANTIDADE de origens, não
a lista, porque é aberto sem sessão.

De quebra, o `Vary` do CORS passou a **somar** `Origin` em vez de sobrescrever
o cabeçalho: hoje ninguém mais escreve `Vary`, mas no dia em que entrar
compressão (`Vary: Accept-Encoding`) apagá-la seria um defeito caríssimo de
diagnosticar.

## 35. `/health` confere o ESQUEMA, não só se o banco responde

Em produção `RUN_MIGRATIONS=false` (função de borda; migrar a cada partida a
frio é trabalho inútil na frente de quem espera a tela). Com as migrações não
aplicadas, a API subia normal e `/health` respondia
`{"ok":true,"database":"ok"}` — num banco onde `listMealLogs`, `dayTotals` e
`adherenceForRange` quebram com `column "deleted_at" does not exist`. Ou seja:
**nenhuma tela do aplicativo funcionava, e o único endereço que existe para
diagnosticar a implantação jurava que estava tudo bem.** Já tinha custado caro
uma vez (o banco na migração 6 com o código pedindo a 8, em 30/12/2026).

`conferirEsquema()` compara `schema_migrations` com as migrações do código —
a mesma fonte que `runMigrations()` usa para decidir o que aplicar. `/health`
ganhou um terceiro estado, `esquema-desatualizado`, com `ok: false`, a lista
do que falta e a frase pronta; o mesmo aviso sai como **erro** no log da
subida. É consultado a cada chamada, e não guardado da subida, porque as
migrações são aplicadas com a API no ar: o verde tem de voltar sozinho.

Na mesma linha, `RUN_MIGRATIONS` deixou de ser ignorada quando não há
`DATABASE_URL` (era `config.runMigrations || !url`). Inofensivo em produção,
mas uma variável que não faz o que o nome diz é uma armadilha para quem for
depurar o dia em que ela importar.

## 36. O expurgo das remoções vencidas roda sozinho (achado P6, LGPD)

`expurgarRemocoesVencidas()` tinha **um** chamador: `POST /automations/run`, a
nutricionista tocando "rodar agora" na tela. Não havia cron em lugar nenhum do
repositório. Em produção, portanto, "removido é removido" era mentira: a linha
e a foto ficariam guardadas, invisíveis, indefinidamente — e a paciente da
profissional que nunca abre aquela tela nunca teria nada apagado. Isso é o
art. 18 da LGPD, não uma conveniência.

**Por que não um cron de verdade.** A API é uma função: só existe enquanto
responde. Não há processo vivo onde pendurar um `setInterval`, e onde houvesse
(contêiner com réplicas) cada réplica rodaria o seu. Então o batimento vem do
único evento garantido: **uma requisição qualquer**. No máximo uma consulta por
minuto e por processo (memória), com o banco guardando a hora da última corrida
(`maintenance_jobs`, migração 13). A tomada do serviço é um `UPDATE`
condicionado com `RETURNING`: dois processos tentando, um ganha; corrida que
morreu no meio é retomada depois de 15 min.

**A fila de fotos** (`photo_deletions`, migração 13). Apagar a linha (Postgres)
e apagar o arquivo (Storage) são dois sistemas, e entre um e outro o processo
pode ser congelado. Antes, uma falha do armazenamento deixava a foto **órfã**
no balde para sempre: sem nenhuma linha apontando para ela, ninguém saberia
que ela existe — e é uma foto de comida de uma pessoa identificada. Agora a
fila é escrita na mesma passagem que apaga a linha, e a entrada só sai quando
o armazenamento confirma. O que falha conta a tentativa, vai para o fim da
fila e é retentado.

**Reforço opcional, se o dono quiser que o relógio não dependa de tráfego
nenhum:** um ping externo horário em `GET /health` (UptimeRobot, cron-job.org)
ou `pg_cron` + `pg_net` no Supabase chamando o mesmo endereço. Nada disso é
necessário para a regra valer — é só para o caso de uma API sem nenhum acesso
por semanas.

## 37. Teto no que o paciente grava sem revisão

`POST /me/shopping-list/check` aceitava chave de item de qualquer tamanho e
semana qualquer: um paciente podia gravar linhas sem teto em `shopping_checks`
— cada uma pequena, mas sem fim. Agora a chave tem limite de tamanho, a semana
tem de ser uma segunda-feira dentro de uma janela em volta de hoje, e há um
teto de marcações por semana. Nenhuma lista de compras de verdade chega perto
desses números; o que chega é quem está enchendo a tabela de propósito.
## 38. A família inteira do vazamento de caloria, e o teste que morde

Em três rodadas, quatro vazamentos do mesmo tipo: a chave `show_calories`
escondia o CAMPO e devolvia o TEXTO inteiro, com o número escrito dentro. O
quarto foi `GET /me/shopping-list`, que monta a lista a partir do texto cru do
plano e devolvia "Café de 400 kcal com 30 g de proteína" como nome — e como
chave — de item, na mesma semana em que `/me/plan` filtrava certo.

**A regra agora é uma só, e vale para todo campo:** se o texto veio do plano
ou da nutricionista, ele passa por `esconderNumerosSeNecessario` antes de sair.
Isso inclui o que não parecia texto do plano: o NOME da refeição e o da
variante (os PDFs batizam a refeição de "ALMOÇO 820 KCAL"), a seção do item, a
medida caseira e as variações do equivalente (que são recortes da descrição), o
rótulo da rotina, o objetivo no perfil, e a mensagem escrita pela profissional.

**A lista de compras filtra na ENTRADA**, antes de separar os itens, e não na
saída: o número contamina o nome, a chave normalizada e `foraDoPlano`. O preço
é que a chave muda quando a chave da conta muda, e uma marcação feita antes
reaparece em `foraDoPlano` em vez de continuar marcada. Vale a troca: a chave
raramente é mexida, e uma marcação perdida custa um toque.

**A mensagem que o paciente escreveu NÃO é filtrada** — só a que chega até ele.
Devolver as palavras dele com travessão no meio seria defeito, e ele não
precisa ser protegido do que ele mesmo digitou.

**E o aviso que vale mais que os consertos:** os testes antigos de "não vaza
número" não mordiam. Dava para forçar `mostrarCalorias = true` e a suíte
inteira passava. Um teste de ausência é fácil de ser inútil: corpo vazio não
contém número nenhum. `test/nenhum-numero-em-rota-nenhuma.test.ts` exercita
cada rota do paciente NOS DOIS ESTADOS com o mesmo dado — ligada, o número tem
de aparecer; desligada, não pode. Apagar qualquer filtro deixa uma metade
vermelha; esconder o campo sempre deixa a outra. Foi provado apagando cinco
guardas, uma a uma. **Quem acrescentar rota do paciente acrescenta uma linha
em `ROTAS`.**

## 39. Descartar uma importação apaga o conteúdo, não só o arquivo

"Peguei o arquivo errado, descarta" é o caso mais provável do mundo real: os
arquivos se chamam todos "plano.pdf". Zerar só `file_bytes` deixava
`header_json` (nome completo, idade, profissional, e-mail, telefone) e
`draft_json` (o plano inteiro) guardados para sempre — de alguém que **não é
paciente daquele consultório**. Sem vínculo não há finalidade, e sem finalidade
não há base legal (LGPD art. 15, III e art. 16).

O expurgo de 180 dias leva o mesmo, **aprovado ou não**. A tentação era poupar
`draft_json` da importação aprovada ("o plano já vive no banco"), e ela está
errada: dentro do rascunho vai `linhasDeCabecalho`, o topo do documento copiado
cru, com nome, idade, e-mail e telefone. O dado voltava por outra coluna. O
plano em vigor não depende disso — a aprovação já copiou tudo para
`plan_variants`/`diet_meals`.

`limparRestosDeImportacoes()` roda na manutenção e limpa o que o caminho antigo
deixou gravado: consertar o caminho novo não limpa o passado.

## 40. Os avisos de conferência são recalculados, não congelados

Eles comparam dois lados ("o PDF diz 34 anos e o cadastro diz 41"), e um dos
lados muda: a profissional corrige a data de nascimento depois de importar. O
aviso congelado no envio segue acusando uma divergência que já não existe —
parece defeito do produto, e quem aprende que o aviso mente para de ler o aviso
que importa. `warnings_json` continua gravado só como lastro para a linha cujo
cabeçalho já foi expurgado.

## 41. O banco local tem trava: dois processos nele não dão erro, e é pior

O PGlite é Postgres dentro do processo. Dois processos no mesmo diretório não
reclamam: cada um lê as páginas para a sua memória e escreve por cima do outro.
Com a API no ar, `npm run seed` semeava, imprimia a lista de senhas e saía
dizendo que deu certo — e o processo da API passava por cima no flush seguinte.
Quem rodou vai para o celular, entra com a senha que acabou de ler, não existe
conta nenhuma, e procura o defeito no aplicativo.

Agora `createPgliteDb(dataDir)` toma uma trava com o pid. O segundo processo é
recusado com a frase que diz o que fazer; trava de processo morto é tomada sem
perguntar (senão o conserto viraria "apague este arquivo escondido"). Vale para
`seed`, `migrate`, `import:foods` e `eval` de uma vez: todos passam por
`openDatabase`. Com `DATABASE_URL` apontando para um banco de verdade, nada
disso existe — lá os dois processos são bem-vindos.

## 42. O que ficou PENDENTE no aplicativo (não é do servidor)

Duas coisas foram apuradas aqui e **o conserto é do lado do app**, que esta
cópia não toca:

1. **A quantidade impressa duas vezes.** `separarMedida()` (em
   `app/src/funcionalidades/plano/do-servidor.ts`) cai no campo `gramas`
   quando a descrição não termina em "(N g)" — e cola a quantidade no fim
   mesmo quando ela já está escrita no começo: "100 gramas de peito de frango
   **(100 g)**". Nos PDFs de exemplo são 11 opções em 75 (7 no consultório A,
   2 no B, 2 no C). O conserto é não colar o que o texto já diz: só usar
   `gramas` quando o número não aparecer na descrição.
2. **A premissa falsa no comentário do mesmo arquivo**: "o leitor do servidor
   guarda mililitro em `gramas`, que é um atalho dele". Não guarda. `gramasDe()`
   devolve `null` para mililitro de propósito (volume não é massa, e a conversão
   depende do alimento), e o volume continua visível no texto com a unidade que
   o plano escreveu. As duas metades do contrato estão presas por teste em
   `test/importar-plano-pdf.test.ts` → "o contrato de quantidade que o app lê",
   para o próximo conserto não nascer de uma justificativa inventada.

E dois acabamentos de tela, também do app: o painel de conferência escreve
"1 páginas", e a importação **descartada** aparece sob o título "Já publicados"
(o estado `descartado` vem separado de `aprovado` na API desde sempre).
