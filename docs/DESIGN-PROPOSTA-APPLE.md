# Proposta: o que o padrão de projeto da Apple tem a nos ensinar

**Rodada de pesquisa e proposta — sem código.** Nada em `app/` foi tocado e
`docs/DESIGN.md` continua intacto. Este documento é para o dono do projeto
decidir o que entra; só depois da decisão alguém escreve uma linha.

Data: 30/12/2026. Autor: agente de design.

---

## 0. De onde vem o que está escrito aqui

Fui à documentação primária, não à memória. As páginas das *Human Interface
Guidelines* são servidas em JSON pelo próprio site da Apple
(`developer.apple.com/tutorials/data/design/human-interface-guidelines/<página>.json`),
e foi de lá que saiu cada citação abaixo. As datas são o registro de alteração
da própria página:

| página | última alteração registrada |
| --- | --- |
| Design principles | **8 de junho de 2026** — "Reintroduced design principles" |
| Materials (Liquid Glass) | 9 de setembro de 2025 |
| Tab bars | 8 de junho de 2026 |
| Accessibility | 9 de junho de 2025 (Assistive Access, Switch Control, Accessibility Nutrition Labels) |
| Motion | 9 de setembro de 2025 |
| Typography, Sheets, Feedback, Charting data, Playing haptics, Loading | consultadas na íntegra |

Duas notas de honestidade:

1. **Os dois plugins não estão instalados.** Procurei: não há skill de
   conformidade com as HIG nem de *Liquid Glass* neste ambiente
   (`/root/.claude/plugins` só tem um plugin, não relacionado). Escrevi sem
   eles. Se forem instalados, o auditor de HIG serve para conferir o build web;
   o de *Liquid Glass* é SwiftUI e **não vira código nosso** em hipótese
   nenhuma — leitura de princípio, só.
2. **Blogs de terceiros divergem** sobre o que mudou em 2026 (um deles fala em
   "controle deslizante de transparência"; não achei isso na fonte primária, e
   por isso não está na proposta). O que afirmo aqui está nas páginas da Apple.

---

## 1. A linha que não se cruza

Escrevo isto antes de tudo, porque é o que separa uma proposta aproveitável de
um problema na loja.

**Legítimo: o método.** Hierarquia, tipografia legível, deferência ao conteúdo,
movimento com propósito, feedback proporcional, acessibilidade como ponto de
partida. São princípios de engenharia de interface, discutidos em público há
quarenta anos, e não pertencem a ninguém.

**Ilegítimo: a marca.** Identidade visual, fontes do sistema (SF Pro, New York),
SF Symbols e qualquer redesenho deles, nomes de recursos da Apple, e a aparência
de qualquer app de terceiro.

**O que descartei por cruzar essa linha** — prefiro que o dono leia o descarte:

| ideia que tive | por que descartei |
| --- | --- |
| Imitar *Liquid Glass*: vidro muito translúcido, reflexo de borda que acompanha o movimento, botão que "derrete" | É a assinatura visual da plataforma deles em 2025–2026. Reproduzi-la é o caso-escola de imitar marca. Vou pegar o **princípio** por trás (§2.1) e deixar a aparência de fora: o nosso vidro continua sendo o nosso, fosco e discreto |
| Usar SF Pro / New York como fonte do app | Licenciadas para uso em apps das plataformas da Apple; num app Android/web é problema de licença, não de estética. Se o dono quiser caráter geométrico, a saída é uma fonte livre (§4) |
| SF Symbols, ou ícones "no estilo SF Symbols" | Licença restrita e identidade reconhecível. Continuamos com `@expo/vector-icons` e desenho próprio |
| Anéis concêntricos coloridos para proteína/carbo/gordura | Vira o gráfico de atividade deles na hora, e nós já temos `MacroBars`, que é melhor para três valores com metas diferentes |
| Nomes como "Resumo de Atividade", "Prêmios", "Modo Descanso" | São nomes de recursos deles. O mecanismo pode vir; o nome é nosso ("resumo da semana", "marcos", "pausa combinada") |
| Copiar o leiaute da tela de tendências do app de saúde deles | O **padrão** (resumo em texto antes do gráfico) é reaproveitável e está escrito na HIG pública; o leiaute específico, não |

Nada neste documento propõe copiar asset, ícone, fonte ou tela de ninguém. O
que está em `app/src/ui/**` hoje é original e continua sendo.

---

## 2. O que esse padrão tem que o NutriApp hoje não tem

Li o `DESIGN.md` inteiro antes de escrever. Vários princípios da Apple **já
estão lá** com outro nome, e não vou propor de novo: `The No-Blame Red Rule`
(cor de orientação, não de punição), contraste medido em vez de estimado,
movimento reduzido resolvido num ponto único, números tabulares, esqueleto que
entra imediatamente, vocabulário de três sinais táteis, "cor nunca sozinha",
alvo de 48 px. Isso é padrão de primeira linha e eu manteria sem tocar.

O que **falta** são seis coisas, e nenhuma delas é estética.

### 2.1. A camada do vidro está invertida

A HIG (*Materials*, 09/09/2025) é literal: o material de vidro "forma uma camada
funcional distinta para controles e navegação — como barras de abas e barras
laterais — que flutua acima da camada de conteúdo" e **"não use vidro na camada
de conteúdo"**, porque ali ele "resulta em complexidade desnecessária e
hierarquia visual confusa". A regra existe por um motivo prático: translucidez é
informação ("há conteúdo passando por baixo"). Quando tudo é translúcido, essa
informação some.

Nós fizemos o contrário: `GlassCard` é um **cartão de conteúdo** de vidro, e a
moldura (barra de abas, cabeçalho) é opaca. Nosso limite de "no máximo duas
camadas de vidro" é um teto de desempenho, não uma regra de hierarquia.

**Proposta — "o vidro é da moldura, não do conteúdo":** o vidro migra para a
barra de abas, o cabeçalho e a folha; os cartões de conteúdo voltam a ser
sólidos (`Card`), com uma exceção declarada — o cartão herói de "Hoje", que é
onde a aurora aparece e onde o efeito se justifica. Ganho: a barra de abas
flutuando sobre o conteúdo que passa por baixo é, sozinha, a mudança de
percepção mais barata que existe neste app. Custo: um dia de trabalho e a
dependência `expo-blur` (§4).

### 2.2. Não dá para desfazer nada

Dos oito princípios reintroduzidos em 08/06/2026, o que mais nos acusa é
**Agency**: "ajude as pessoas a se recuperarem de erros. Quando alguém sabe que
pode reverter uma ação, sente-se livre para explorar". Num diário alimentar isso
não é conforto, é clínica: quem registrou a refeição errada e não consegue
apagar ou registra errado de novo, ou para de registrar. E dado errado chega na
nutricionista como se fosse verdade.

Hoje o nosso `Toast` confirma e some. Não oferece caminho de volta.

**Proposta:** toda ação que grava tem **Desfazer** por alguns segundos, no
próprio aviso de confirmação, e o aviso **não desaparece sozinho enquanto
carregar o único Desfazer disponível** (ver 2.5). Isso depende do agente
funcional (precisa existir remoção no servidor); o lado visual é pequeno.

### 2.3. A tipografia não cresce com o aparelho

A HIG (*Typography*) pede que o leiaute suporte ampliação de **pelo menos 200%**,
que a hierarquia relativa se mantenha em qualquer tamanho, que ícones de
significado cresçam junto, e que em texto muito grande o leiaute mude de
"lado a lado" para **empilhado**, em vez de truncar.

Nossos tokens são valores fixos (56/40/30/28/19/16/13/11). As telas sobrevivem
porque nada tem altura fixa — o que é mérito nosso —, mas a hierarquia não é
preservada de propósito: ampliando bastante, o número herói de 56 e o título de
28 se aproximam, e a grade de duas colunas (≥ 480 px) continua de duas colunas.

**Proposta:** cada token de tipografia passa a declarar um **teto de
ampliação** por papel (número herói amplia menos, corpo amplia até o fim), e o
ponto de quebra responsivo passa a considerar a escala de fonte, não só a
largura: com texto grande, duas colunas viram uma. Custo: médio, mexe em
`tipografia.ts` e `medidas.ts`, sem tocar nas telas.

### 2.4. O feedback é todo do mesmo tamanho

A HIG (*Feedback*): "o feedback mais eficaz combina a importância da informação
com a forma de entrega" — estado passivo **perto do item que ele descreve**,
alerta só para o que interrompe de verdade, confirmação explícita só para o que
é importante o bastante.

Nós temos um nível só: `Toast` flutuante para tudo.

**Proposta — três níveis:**
1. **Recibo no item.** Depois de salvar, a própria linha da refeição mostra
   "Salvo · 12:40" e esmaece a etiqueta em alguns segundos. A pessoa vê o
   registro **onde o registro está**, não num balão no topo.
2. **Toast** só para o que não tem onde pousar na tela (sincronização, erro de
   rede), e sempre com ação quando houver uma.
3. **Confirmação que interrompe** exclusivamente para perda de dado
   irreversível. Nunca para "você não bateu a meta" — isso não é um alerta, é
   uma informação, e a nossa doutrina já proíbe tratá-la como falha.

### 2.5. Coisas importantes somem por temporizador

A HIG (*Accessibility*, seção Cognitive) é direta: "minimize elementos de
interface limitados por tempo. Visualizações que se descartam sozinhas são
problemáticas para quem precisa de mais tempo para processar a informação e
para quem usa tecnologia assistiva, que exige mais tempo para percorrer a
interface. **Prefira descartar com uma ação explícita.**"

Nosso `Toast` e a `Celebracao` somem em 3,6 s. Para uma celebração, tudo bem —
não carrega informação necessária. Para um aviso que carrega o Desfazer (2.2) ou
o motivo de um erro, não.

**Proposta:** temporizador só em aviso puramente confirmatório; qualquer aviso
com ação ou com motivo de erro fica até a pessoa fechar. É uma linha de regra e
meia linha de código, e é a correção mais barata deste documento.

### 2.6. O gráfico não diz o que ele quer dizer

A HIG (*Charting data*) pede texto descritivo que "destaque a conclusão
acionável" e sirva de manchete do gráfico, e **continuidade entre o gráfico
pequeno e o expandido** (mesmo tipo, mesmas cores, mesmas anotações), para que a
pessoa reaproveite o que aprendeu. Exige ainda rótulo acessível descrevendo os
valores — gráfico sem isso é invisível para leitor de tela.

Isto chega na hora certa: o agente funcional está entregando **peso em
tendência** agora. Um gráfico de peso sem manchete é exatamente a tela que faz o
paciente reagir à flutuação de água do dia — o problema que a tendência deveria
resolver.

**Proposta:** nenhum gráfico do app aparece sem uma linha de texto acima dele
dizendo a conclusão em palavras ("Peso estável nas últimas três semanas",
"Você registrou 5 dos últimos 7 dias"). A frase é regra de negócio e é do agente
funcional; o espaço para ela, o estilo e o rótulo acessível são meus. Ideia
detalhada em §5.2.

---

## 3. As cinco peças pendentes, sob esse padrão

Veredito honesto item a item, inclusive onde o veredito é "não vale".

### 3.1. `IconButton` — **vale, e é a primeira da fila**

Sem ele, cada tela inventa o seu botão redondo, e é assim que nascem os alvos de
40 px que a auditoria já encontrou em três lugares. Sob esse padrão: 48 px de
alvo com no mínimo 44 de piso, rótulo acessível **obrigatório** na API (sem
rótulo, não compila — a HIG insiste nisso para Voice Control e VoiceOver), e
espaçamento mínimo entre dois deles (a HIG recomenda ~12 pt de respiro em torno
de elementos com moldura). Custo: baixo, meio dia. Desbloqueia a folha, o
cabeçalho e o `PhotoReview`.

### 3.2. Calendário de aderência — **vale, mas não como mês cheio**

Risco real: uma grade de 30 dias com muitos quadrados "fora do plano" é um mural
de culpa, e isso contraria a nossa doutrina inteira. Proposta diferente: a peça
padrão é uma **faixa de 14 dias**, não um mês; o mês fica atrás de um toque, para
quem quiser. Quatro estados com **cor e forma** (em dia: disco cheio; em parte:
disco pela metade; fora do plano: contorno; sem registro: traço fino cinza) —
exigência direta da HIG sobre não depender de cor, e já é a nossa regra "cor
nunca sozinha". Sem contagem de sequência e sem nada que "quebre". Custo: baixo
(≈ 14 a 42 nós de SVG, dentro do teto de 60).

### 3.3. `Sheet` com gesto — **vale muito, e não precisa de dependência nova**

`react-native-gesture-handler@3.3` **já está instalado**. Esta é a peça de maior
retorno por esforço do app, porque é ela que resolve o registro rápido sem
inventar nada (§3.4). Sob o padrão: duas alturas de repouso (metade e cheia), a
alça no topo — que, segundo a HIG, não é enfeite: é o que permite redimensionar
pelo VoiceOver —, arrastar para baixo fecha **e** existe um botão de fechar
visível (nossa regra 2.5.7), e, se houver alteração não salva, o fechamento pede
confirmação em vez de jogar fora o que a pessoa digitou. Custo: um a dois dias.

### 3.4. `TabBar` com botão "+" central — **não vale como está especificado**

Este é o item em que mudo de ideia, e a fonte primária está do meu lado. A HIG
(*Tab bars*, 08/06/2026) abre com: "use a barra de abas para **navegação**, não
para fornecer ações"; e "não desabilite nem esconda botões da barra de abas". O
menu radial ou em leque agrava: é gesto personalizado, justamente o que a HIG
manda evitar ("prefira gestos do sistema, familiares, a gestos personalizados
que as pessoas têm de aprender"), é ruim para Switch Control e VoiceOver, e o
elemento fica girando no centro da tela de um app de saúde — mais moda do que
utilidade, como o orquestrador suspeitou.

**O que proponho no lugar**, mantendo o ganho e jogando fora o risco:

- **A barra de abas ganha vidro e flutua** sobre o conteúdo (§2.1). É daí que
  vem quase toda a sensação de "app novo" que o leque prometia.
- **"Registrar" vira um botão primário de verdade**, largo e rotulado, fixo no
  rodapé da tela "Hoje" (que é onde o paciente já está), e não um item da barra
  de navegação.
- **Ele abre a `Sheet`** com quatro alvos grandes empilhados — foto, refeição,
  água, peso —, cada um com ícone, rótulo e 56 px de altura. Acessível por
  construção, ordenável por uso, e sem gesto para aprender.
- **Água sai da folha e ganha um toque direto** no cartão de hoje: é o registro
  mais barato que existe e o pesquisador o pôs em terceiro lugar da fila.

O que se perde: o floreio do botão que abre em leque. Eu abro mão dele. Se o
dono quiser o centro ocupado mesmo assim, a versão defensável é um botão
**estático**, rotulado "Registrar", que abre a mesma folha — sem leque, sem
giro. Aí eu faço sem reclamar; o que não quero assinar é o gesto radial.

### 3.5. `Avatar` — **vale pouco para o paciente, vale para a nutricionista**

Na tela do paciente, avatar é enfeite. Na lista de pacientes, é reconhecimento:
a profissional varre vinte nomes e as iniciais aceleram a leitura. Proposta:
iniciais sobre `principalFraco`, cor derivada do nome de forma determinística
(mas **sempre** dentro dos pares de contraste já medidos — cor gerada por
algoritmo é a forma clássica de furar o AA sem perceber), sem upload de foto.
Foto de pessoa é dado sensível e o PRD já trata foto de corpo como o dado mais
delicado do app; não vou abrir essa porta por um enfeite. Custo: baixo.

### 3.6. Bônus: `LineChart` / `BarChart` — **mudou de prioridade**

Estavam em sexto na minha lista. Com o peso em tendência entrando agora, viraram
terceiro, e com um requisito novo: nascem com a manchete em texto e o rótulo
acessível por valor (§2.6).

---

## 4. As quatro dependências que faltam

Resumo primeiro, para quem decide: **quero duas com convicção** (`expo-haptics`,
`expo-blur`), uma com recorte estreito (`@expo-google-fonts`) e uma só por
higiene (`expo-linear-gradient`).

Um fato que muda o cálculo: **`expo-font` já está instalado** (SDK 58). O pacote
do Google Fonts é só o arquivo da fonte.

| dependência | o que devolve visualmente | custo no Android intermediário | quero? |
| --- | --- | --- | --- |
| **`expo-haptics`** | Nada visual — devolve o **tato**. É metade da sensação de "responde a mim" que o dono está pedindo. A fachada `tato.ts` já existe e os componentes já a chamam nos pontos certos: instalar é trocar o corpo de **um arquivo** | Praticamente zero. O motor tátil não compete por quadro. Risco único: usar demais e cansar (a HIG avisa: "o melhor uso de tato é o que a pessoa não percebe, mas sente falta quando desligam"). Nosso vocabulário de três sinais já previne isso | **Sim — primeira da fila.** Maior efeito por menor esforço de todo este documento |
| **`expo-blur`** | O vidro de verdade: hoje, no nativo, `GlassCard` é só uma camada translúcida — o fosco só existe na web, via `backdropFilter`. Com a inversão de camada (§2.1), é o que faz a barra de abas flutuar | **Real, e é a única aqui que me preocupa.** Desfoque sobre conteúdo que rola é caro em GPU no Android médio. Mitigação que proponho por escrito: **uma** superfície desfocada visível por vez, intensidade baixa (fosco discreto, não cristal), nunca atrás de lista longa, e um interruptor global que a devolve para camada opaca | **Sim, com cinto de segurança:** entra, eu meço, e se o fps cair abaixo de 55 ela sai da barra e fica só na folha. O interruptor (§5.3) é parte do pedido, não um extra |
| **`@expo-google-fonts/*`** | O caráter geométrico e moderno que falta. Hoje usamos a pilha do sistema (Roboto no Android), que é correta e anônima | Peso de arquivo por peso de fonte (dezenas a ~100 kB cada) e risco de texto piscando na primeira pintura, contra um orçamento web de 2,5 s. A HIG também avisa: fonte personalizada precisa suportar texto ampliado e negrito do sistema, e pesos finos são proibidos | **Sim, mas só para número e título.** O corpo do texto continua na fonte do sistema: 80% do efeito visual, uma fração do peso, e zero risco de legibilidade no texto que a pessoa lê de verdade. Duas espessuras, no máximo |
| **`expo-linear-gradient`** | Nada — a `Aurora` em SVG já resolve, inclusive na web | Trocaria nós de SVG por uma camada nativa, o que **economiza** um pouco | **Baixa prioridade.** Só se vier de carona |

**Ordem de instalação que peço:** `expo-haptics` → `expo-blur` →
`@expo-google-fonts/<família a definir>` → (opcional) `expo-linear-gradient`.
Todas por `npx expo install`, que resolve a versão compatível com o SDK 58 —
não por `npm install`, que foi como erramos versão antes.

---

## 5. Cinco ideias minhas (nenhuma está no backlog do pesquisador)

Conferi as 42 ideias dele antes de escrever. Estas são de interface e de
confiança, não de função nova, e é por isso que não colidem.

### 5.1. Desfazer, e recibo no lugar de balão

**O que é:** toda gravação (refeição, água, peso, "fiz ✓") passa a oferecer
Desfazer por alguns segundos, e a confirmação acontece **na própria linha** do
item ("Salvo · 12:40"), não num balão flutuante.
**O paciente ganha:** permissão para errar. Hoje registrar é irreversível, e
irreversível com culpa embutida é o começo do abandono.
**A nutricionista ganha:** menos registro-lixo que ela precisa interpretar — e
um registro corrigido pelo paciente vale mais que um registro errado mantido por
vergonha.
**Custo:** o visual é pequeno (meio dia). O que pesa é o servidor precisar
aceitar remoção — agente funcional.

### 5.2. A manchete antes do gráfico

**O que é:** uma linha em texto acima de todo gráfico, dizendo a conclusão:
"Peso estável nas últimas três semanas". O gráfico vira a prova, não a charada.
**O paciente ganha:** entende em um segundo e para de reagir ao número do dia —
que é precisamente o objetivo do peso em tendência que está entrando agora.
**A nutricionista ganha:** a mesma linha serve de resumo no cartão do paciente e
encurta a triagem de segunda-feira.
**Custo:** baixo do meu lado (um espaço no componente, um estilo, o rótulo
acessível). A frase é regra de negócio: depende do agente funcional, e tem de
ser escrita com cuidado — **nunca** comparar com outro paciente, nunca prever o
futuro ("nesse ritmo você...").

### 5.3. Um controle de conforto visual dentro do app

**O que é:** em Ajustes, três chaves: **menos transparência** (desliga o vidro e
volta para superfícies opacas), **menos movimento** (já existe o provedor; falta
a chave) e **texto maior** com pré-visualização ali mesmo.
**O paciente ganha:** quem tem aparelho fraco ou sensibilidade vestibular
conserta o app sem ir aos ajustes do sistema — e é a mesma lógica de "o sistema
pode reduzir transparência" que a HIG exige que o vidro respeite.
**A nutricionista ganha:** um app que não trava no celular do paciente é um app
que o paciente não desinstala.
**Custo:** baixo-médio. O provedor de movimento já existe e serve de molde; a
transparência é um token a mais. **É também o seguro da `expo-blur`:** com essa
chave, aceitar o desfoque deixa de ser uma aposta.

### 5.4. A foto que não se perde entre as telas

**O que é:** ao fotografar o prato, a imagem **cresce** do lugar onde estava
para a tela de revisão, em vez de a tela trocar e a foto reaparecer do nada.
**O paciente ganha:** certeza de que *aquela* foto é a que está sendo analisada
— a dúvida "será que pegou?" é o que faz a pessoa fotografar duas vezes. A HIG
chama isso de preservar o contexto, e é o exemplo clássico de movimento com
propósito em vez de enfeite.
**A nutricionista ganha:** menos registro duplicado.
**Custo:** médio, e é o único item aqui com risco de desempenho — animar imagem
grande custa. Versão barata se travar: a foto surge no lugar certo com um
aparecimento suave, sem a animação de crescimento. Respeita movimento reduzido
por construção.

### 5.5. Acessibilidade declarada, não prometida

**O que é:** auditar o app contra a lista da HIG (texto ampliado a 200%, cor
nunca sozinha, alvos, leitor de tela, movimento reduzido) e **publicar o
resultado** — nas lojas, via os rótulos de acessibilidade que a Apple passou a
aceitar em 2025, e numa página do site do nutricionista.
**O paciente ganha:** quem precisa de leitor de tela descobre **antes** de
instalar se o app serve.
**A nutricionista ganha:** um argumento de venda que nenhum concorrente
brasileiro tem, e que custa zero em mensalidade.
**Custo:** nenhum de código novo — é varredura e preenchimento. A parte difícil
é honestidade: só se declara o que foi medido. Metade do trabalho já está feita
(contraste medido, movimento reduzido provado na galeria); falta a varredura de
rótulo acessível, que a própria auditoria já marcou como pendente em 27 de 35
arquivos.

---

## 6. Prioridade: mais percepção por menos trabalho

Ordenado por quanto muda a sensação de usar o app dividido pelo esforço.

| # | o quê | esforço | quem depende | por que está aqui |
| --- | --- | --- | --- | --- |
| 1 | Instalar `expo-haptics` e ligar a fachada | **mínimo** | só dependência | Um arquivo. Metade da sensação de "responde a mim" |
| 2 | Aviso com ação não some sozinho (§2.5) | **mínimo** | designer | Meia regra, corrige acessibilidade cognitiva |
| 3 | `IconButton` | baixo | designer | Desbloqueia tudo que vem depois e mata os alvos de 40 px |
| 4 | `Sheet` com gesto + "Registrar" como botão primário (§3.4) | médio | designer + 1 tela | Resolve o registro rápido **sem** o leque no centro. Sem dependência nova |
| 5 | Manchete antes do gráfico (§5.2) + `LineChart` | médio | **funcional** (a frase) | Chega junto com o peso em tendência, que está sendo feito agora |
| 6 | Inverter a camada do vidro + `expo-blur` na moldura (§2.1) | médio | dependência + medição | A maior mudança de percepção do documento, e a única que pode custar fps |
| 7 | Chave de conforto visual (§5.3) | médio | designer + 1 tela | Seguro do item 6; entra junto ou logo depois |
| 8 | Faixa de 14 dias de aderência (§3.2) | baixo | designer | Barato, e sem o mural de culpa do mês cheio |
| 9 | Desfazer de verdade (§5.1) | médio | **funcional** (remoção no servidor) | Maior ganho de confiança; não é meu para entregar sozinho |
| 10 | Fonte própria só em número e título (§4) | baixo | dependência | Muito caráter por pouco peso, depois que o resto estiver no lugar |
| 11 | Tetos de ampliação de fonte e grade que empilha (§2.3) | médio | designer | Invisível até alguém precisar; aí é tudo |
| 12 | `Avatar` na lista da nutricionista (§3.5) | baixo | designer | Pequeno ganho, custo pequeno |
| 13 | Transição da foto (§5.4) | médio | designer + 2 telas | Encanta, mas é o item com mais risco de fps |
| 14 | Selo de acessibilidade na loja (§5.5) | baixo, sem código | designer + dono | Depende de a varredura estar feita; rende na publicação |

---

## 7. As duas restrições de sempre

**60 fps em Android intermediário, com movimento reduzido respeitado.** Nada
nesta proposta anima leiaute; tudo é `transform`, `opacity` ou atributo de SVG,
como já manda o `DESIGN.md`. O único risco novo é o desfoque (item 6) e a
transição da foto (item 13), e ambos vêm com versão simplificada declarada de
antemão. **Os números de fps continuam sem existir** — não houve aparelho
Android em nenhuma rodada. Antes de eu marcar o item 6 como pronto, o roteiro
de medição do `DESIGN.md` §Orçamento precisa rodar em aparelho real; se o dono
não tiver como, o item 6 fica atrás de um interruptor desligado por padrão, e eu
registro isso em vez de prometer.

**Contraste AA medido, não estimado.** Toda cor nova desta proposta — estados do
calendário, iniciais do avatar, texto sobre a barra de abas de vidro — entra com
o número calculado sobre a superfície real, na tabela do `DESIGN.md`, como os
pares das rodadas 1 e 2. Vidro na moldura cria pares novos (texto da aba sobre
conteúdo que passa por baixo), e esse é o par mais traiçoeiro do app: muda com o
que está rolando atrás. Por isso o vidro da barra será **fosco e opaco o
bastante** para que o pior caso passe, e não translúcido-bonito.

**Retenção saudável.** Nada aqui cria urgência, culpa ou comparação. Dois itens
foram desenhados contra isso de propósito: a faixa de 14 dias no lugar do mês
cheio (§3.2) e a manchete do gráfico que não compara pacientes nem projeta
futuro (§5.2). O calendário não conta sequência, nada se perde, e o Desfazer
existe justamente para que errar não custe vergonha.

---

## 8. O que depende de quem

- **Só do dono:** aprovar as dependências (§4) e decidir o veredito do botão "+"
  central (§3.4) — é a única divergência real entre o pedido original e esta
  proposta.
- **Do agente funcional:** a remoção no servidor (§5.1), a frase da manchete
  (§5.2), e a tela de Ajustes receber as três chaves (§5.3). Mais o que já está
  pendente no BOARD: a galeria alcançar os componentes novos e `app/dev/**` sair
  do build de produção.
- **Meu, sem depender de ninguém:** itens 2, 3, 8, 11 e 12 da tabela, mais a
  medição de contraste de tudo que for aprovado.

Nada começa antes de o dono dizer o que entra.
