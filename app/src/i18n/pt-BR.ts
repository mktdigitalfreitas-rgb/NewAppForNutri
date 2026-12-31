/**
 * Catálogo de textos em português do Brasil.
 *
 * É a LÍNGUA DE REFERÊNCIA: o tipo `Chave` de `./index.ts` é derivado deste
 * objeto, então toda chave usada numa tela tem de existir aqui, e o
 * TypeScript reprova `t('tela.inexistente')` antes de o app rodar. Um idioma
 * novo copia este arquivo, traduz os valores e não mexe em nenhuma tela.
 *
 * Convenções:
 * - agrupado por tela, na ordem em que o texto aparece nela;
 * - `{variavel}` é trocada em tempo de execução por `t(chave, { variavel })`;
 * - um par `{ um, outros }` é um texto que varia com a quantidade: use `tn`;
 * - a chave nomeia o PAPEL do texto (`entrar.subtitulo`), não o texto, para a
 *   tradução poder mudar a frase sem renomear a chave em toda tela.
 */
export const ptBR = {
  /**
   * Nomes de mês e de dia da semana. Último pedaço de texto de interface que
   * ainda morava em constante dentro do código (`src/formato.ts`).
   *
   * Chaves numeradas, e não uma lista: o tipo `Chave` é derivado deste objeto
   * e só enxerga texto: uma lista viraria `datas.meses.0`, que o compilador
   * não consegue checar quando o índice é calculado. Com `mes1`…`mes12` o
   * `formato.ts` monta a lista numa chamada só, e um idioma novo que esqueça
   * um mês não compila.
   */
  datas: {
    mes1: 'janeiro',
    mes2: 'fevereiro',
    mes3: 'março',
    mes4: 'abril',
    mes5: 'maio',
    mes6: 'junho',
    mes7: 'julho',
    mes8: 'agosto',
    mes9: 'setembro',
    mes10: 'outubro',
    mes11: 'novembro',
    mes12: 'dezembro',
    mesCurto1: 'jan',
    mesCurto2: 'fev',
    mesCurto3: 'mar',
    mesCurto4: 'abr',
    mesCurto5: 'mai',
    mesCurto6: 'jun',
    mesCurto7: 'jul',
    mesCurto8: 'ago',
    mesCurto9: 'set',
    mesCurto10: 'out',
    mesCurto11: 'nov',
    mesCurto12: 'dez',
    dia0: 'domingo',
    dia1: 'segunda',
    dia2: 'terça',
    dia3: 'quarta',
    dia4: 'quinta',
    dia5: 'sexta',
    dia6: 'sábado',
    diaCurto0: 'dom',
    diaCurto1: 'seg',
    diaCurto2: 'ter',
    diaCurto3: 'qua',
    diaCurto4: 'qui',
    diaCurto5: 'sex',
    diaCurto6: 'sáb',
  },

  abas: {
    hoje: 'Hoje',
    /*
     * "Plano" e não "Meu plano". O aperto de largura que criou este apelido
     * acabou na Rodada 7 — só o destino ativo mostra rótulo, e a cápsula dele
     * tem a largura do próprio texto —, mas o apelido fica: na barra, uma
     * palavra é mais calma do que duas, e o título da tela continua sendo
     * "Meu plano" (chave `plano.titulo`), que é onde o "meu" importa.
     */
    meuPlano: 'Plano',
    /*
     * `diario` não é mais destino da barra desde o corte da Rodada 7: ele
     * nomeia a face do segmento, no topo da casa que ele divide com
     * Progresso. A chave fica porque o texto continua na tela, em outro lugar.
     *
     * `abas.conversa` saiu de vez: a Conversa virou botão de cabeçalho, com
     * rótulo acessível próprio (`conversa.abrir`), e uma chave sem nenhuma
     * tela que a use é um texto que ninguém traduz e ninguém corrige.
     */
    diario: 'Diário',
    progresso: 'Progresso',
    /*
     * `abas.conversa` VOLTOU na Rodada 8, a pedido do dono: "coloque o chat na
     * barra de tarefas junto as outras opções". Ela tinha virado botão de
     * cabeçalho no corte da Rodada 7; agora é destino de novo, e quem saiu da
     * barra para a barra não passar de quatro foi o Perfil, que mora atrás da
     * engrenagem. O raciocínio inteiro está em `docs/DESIGN.md`.
     */
    conversa: 'Conversa',
    perfil: 'Perfil',
    pacientes: 'Pacientes',
    atividade: 'Atividade',
    ferramentas: 'Ferramentas',
  },

  /** Os dois papéis, escritos. Nunca uma cor diferente por papel. */
  papeis: {
    nutricionista: 'Nutricionista',
    paciente: 'Paciente',
    /** Marca curta no título da aba do navegador: "Pacientes · Ana (nutri)". */
    marcaDaAba: 'nutri',
  },

  /** O leiaute no computador: o botão do topo e a moldura de aparelho. */
  visao: {
    verEmCelular: 'Ver em celular',
    verEmComputador: 'Ver em computador',
    dica: 'Muda só a largura do leiaute. Você continua na sua conta.',
  },

  /** A engrenagem do canto superior direito, e a tela que ela abre. */
  ajustes: {
    titulo: 'Configurações',
    abrir: 'Abrir configurações',
    subtitulo: 'Quatro gavetas: abra a que você veio mexer.',
    suaConta: 'Sua conta',
    textoSuaConta: 'Nome, e-mail, senha, privacidade e sair do app.',
    abrirConta: 'Abrir a minha conta',
    /*
     * `ajustes.acessibilidade`, `ajustes.textoAcessibilidade`,
     * `ajustes.tamanhoDoTexto` e `ajustes.sobre` saíram na Rodada 9: a gaveta
     * de Acessibilidade tem o próprio grupo de textos (`acessibilidade.*`),
     * com um controle por chave em vez de um parágrafo explicando que o app
     * acompanha o aparelho, e "Sobre nós" virou `sobre.*`. Chave sem tela que
     * a use é texto que ninguém traduz e ninguém corrige.
     */
  },

  /** Ajuste de aparência (tema e movimento), na tela de Perfil. */
  aparencia: {
    titulo: 'Aparência',
    /** Uma linha do que mora na gaveta, visível com ela fechada (Rodada 9). */
    resumo: 'Tema, movimento e transparência.',
    tema: 'Tema',
    sistema: 'Sistema',
    claro: 'Claro',
    escuro: 'Escuro',
    movimento: 'Movimento',
    movimentoNormal: 'Normal',
    movimentoReduzido: 'Reduzido',
    ajudaMovimento:
      'Com o movimento reduzido, as animações do app acontecem sem deslocamento. “Sistema” segue a configuração de acessibilidade do seu aparelho.',
    transparencia: 'Transparência',
    transparenciaOpaca: 'Sem vidro',
    ajudaTransparencia:
      'Sem vidro, a barra de baixo e as folhas ficam opacas, sem deixar o conteúdo passar por trás. Ajuda em aparelhos mais simples e em quem prefere menos camadas na tela. O app também desliga o vidro sozinho se perceber que o seu aparelho está perdendo quadros.',
    vidroDesligadoPorFps: 'O app desligou o vidro para manter a rolagem fluida neste aparelho.',

    /*
     * O tamanho do texto NÃO mora aqui. Ele tem chave própria desde a Rodada 9
     * e vive em `acessibilidade`, junto do tamanho dos ícones, do contraste e
     * do foco — que é onde a pessoa procura. Havia cinco chaves de ampliação
     * sobrando nesta gaveta, sem nenhum uso, e o texto delas ainda dizia que "o
     * app não tem chave própria de ampliação": o oposto do que foi publicado.
     * Saíram. Um texto de interface que ninguém lê e que mente é pior do que
     * texto nenhum, porque a próxima pessoa a ler o arquivo acredita nele.
     */
  },

  /**
   * ACESSIBILIDADE — as quatro chaves que o dono pediu, por nome.
   *
   * "Na acessibilidade coloque coisas funcionais, tamanho das letras, tamanho
   * dos ícones, assistente por voz, alto contraste, destacar o foco." O
   * assistente por voz é de outro agente e tem as chaves dele; as quatro
   * daqui mexem em cor e tamanho, e cada ajuda abaixo DIZ o que a chave muda —
   * um controle de acessibilidade que não explica o próprio efeito obriga a
   * pessoa a descobrir por tentativa, que é o oposto do objetivo.
   */
  acessibilidade: {
    titulo: 'Acessibilidade',
    resumo: 'Tamanho das letras e dos ícones, contraste e foco.',

    texto: 'Tamanho das letras',
    textoDoAparelho: 'Do aparelho',
    textoMaior: 'Maior',
    textoMuitoMaior: 'Muito maior',
    /*
     * A conta, em uma frase. Ela existe porque este ajuste tinha sido RECUSADO
     * pelo design, com razão: somado ao tamanho do sistema, quem já estava em
     * 200% chegaria a 260% e perderia conteúdo. A solução foi o app usar o
     * MAIOR dos dois em vez do produto — e dizer isso aqui, para a pessoa que
     * já ampliou no aparelho entender por que o controle não muda nada para
     * ela.
     */
    ajudaTexto:
      'O app não soma com o tamanho que você já escolheu no aparelho: ele usa o maior dos dois, com teto no dobro do normal. Se o seu aparelho já está com letra grande, mexer aqui não muda nada — e nunca diminui.',
    escalaEmVigor: 'Tamanho em vigor: {escala}× o normal.',
    escalaDoAparelho: 'No aparelho: {escala}× o normal.',

    icone: 'Tamanho dos ícones',
    iconeNormal: 'Normal',
    iconeGrande: 'Grande',
    iconeMuitoGrande: 'Muito grande',
    ajudaIcone:
      'Os ícones da barra de baixo e dos botões crescem de 24 até 32 pixels. O alvo de toque não muda: ele já é de pelo menos 44 pixels, com ícone pequeno ou grande.',

    altoContraste: 'Alto contraste',
    ajudaAltoContraste:
      'Texto em preto ou branco puro, borda desenhada em cartões, campos e na barra de baixo, e nada translúcido — o vidro e o fundo em degradê saem. Só a cor muda: tamanho, posição e espaçamento continuam iguais.',

    destacarFoco: 'Destacar o foco',
    ajudaDestacarFoco:
      'Desenha um contorno grosso em volta do botão, chip ou aba onde está o foco do teclado ou do Acesso por Switch. O contorno fica por fora, então nada se desloca na tela.',

    ligado: 'Ligado',
    desligado: 'Desligado',
    amostra: 'Esta tela usa os mesmos ajustes: o efeito aparece aqui mesmo.',
  },

  /** "Sobre nós" — a quarta gaveta da engrenagem. Pedido do dono. */
  sobre: {
    titulo: 'Sobre nós',
    resumo: 'O que é o app, versão e de onde vêm os números.',
    oQueE: 'O que é o {nome}',
    textoOQueE:
      'Um espaço de acompanhamento entre você e a sua nutricionista: o plano combinado na consulta, o que foi comido no dia e a evolução ao longo das semanas, no mesmo lugar.',
    /*
     * A ressalva, no lugar em que se procura uma. O app calcula, lembra e
     * mostra; quem orienta é a profissional. Dizer isso é produto, não medo:
     * um app de saúde que não deixa claro quem decide convida a pessoa a
     * decidir sozinha com um número na mão.
     */
    naoSubstitui:
      'O app não faz diagnóstico nem substitui a consulta: as metas e as orientações são da sua nutricionista.',
    versao: 'Versão',
    fontes: 'De onde vêm os números',
    licencas: 'Software de terceiros',
    /*
     * Esta frase afirmava que o app usa a tipografia Inter, com MIT e SIL Open
     * Font License. Era FALSO: o app não embarca fonte de texto nenhuma — a
     * única fonte no pacote é a dos ícones, e todo texto usa a pilha do próprio
     * sistema (`src/tema/tipografia.ts`). Citar a licença de uma fonte que não
     * existe, justamente na tela que existe para não inventar nada, é o pior
     * lugar possível para um erro desses. Agora a frase diz o que o pacote tem,
     * e diz também o que ele não tem.
     */
    textoLicencas:
      'Feito com React Native e Expo, com os ícones Ionicons — todos com licença livre MIT, reproduzidos sem alteração de autoria. O texto não usa fonte própria: é a do seu aparelho (San Francisco no iPhone, Roboto no Android), para o app ler igual ao resto do sistema e obedecer ao tamanho de letra que você escolheu nele.',
    contato: 'Contato e problemas',
    textoContato:
      'Fale com a sua nutricionista pela Conversa. Se for algo que parece defeito do app, diga a ela a versão mostrada acima — é por ela que o problema é encontrado.',
  },

  comum: {
    /**
     * Citação da fonte dos valores nutricionais. A licença da TACO permite a
     * reprodução desde que a fonte seja citada (docs/DECISOES.md §24), e o
     * PRD §2.4 pede a mesma coisa por razão de produto: o paciente tem de
     * saber de onde vem o número. Por isso o texto aparece em toda tela que
     * mostra caloria vinda da tabela.
     */
    fonteTaco:
      'Valores nutricionais: TACO — Tabela Brasileira de Composição de Alimentos, 4ª ed., NEPA/UNICAMP, 2011.',
    /* Rótulos de origem e de total, usados na revisão sem `PhotoReview`. */
    estimativa: 'estimativa',
    taco: 'TACO',
    total: 'Total',
    totalEstimado: 'Total estimado',
    voltar: 'Voltar',
    fechar: 'Fechar',
    fecharAviso: 'Fechar aviso',
    cancelar: 'Cancelar',
    tentarDeNovo: 'Tentar de novo',
    email: 'E-mail',
    senha: 'Senha',
    dicaEmailGenerico: 'voce@exemplo.com',
    dicaNomeCompleto: 'Nome e sobrenome',
    // 10, e não 6: a API exige 10 (`api/src/security/senhas.ts`). Com 6 aqui, o
    // botão habilitava e a pessoa levava um 400 em inglês (achado A5).
    dicaSenhaMinima: 'pelo menos 10 caracteres',
    senhaCurta: 'A senha precisa de pelo menos 10 caracteres. Três palavras que só você junta já servem.',
    ajudaSenhaUnica: 'Escolha uma senha que você não use em outro lugar.',
    seuNome: 'Seu nome',
    ola: 'Olá',
    /*
     * A etiqueta de papel, ao lado da saudação. Em caixa alta porque é
     * sobretítulo, e com as palavras do projeto: aqui ninguém é "cliente".
     */
    papelPaciente: 'PACIENTE',
    /*
     * Macros: nome por extenso E sigla. A sigla é o que cabe na pílula; o nome
     * é o que o leitor de tela anuncia, porque "P" sozinho não é palavra.
     */
    proteina: 'Proteína',
    carboidrato: 'Carboidrato',
    gordura: 'Gordura',
    siglaProteina: 'P',
    siglaCarboidrato: 'C',
    siglaGordura: 'G',
    papelProfissional: 'PROFISSIONAL',
    abrindo: 'Abrindo…',

    /*
     * Rota que não existe. Até a Rodada 10 isto era a tela padrão do
     * expo-router: "Unmatched Route — Page could not be found", em inglês, com
     * a tipografia e o fundo de ninguém. Um endereço velho num print, um link
     * de WhatsApp quebrado ou um `/plano` digitado à mão caíam nela, e a pessoa
     * via um app que não era o dela — e em outro idioma. O texto não acusa:
     * endereço errado é quase sempre um link velho, não um erro de quem tocou.
     */
    rotaInexistenteTitulo: 'Este endereço não existe',
    rotaInexistenteTexto:
      'O link pode ser de uma versão antiga do app, ou ter vindo cortado. O que você procura continua no início.',
    rotaInexistenteAcao: 'Ir para o início',
    carregando: 'Carregando…',
    olaNome: 'Olá, {nome}',
  },

  /** A faixa da esquerda na entrada pelo computador (≥ 1024 px). */
  entradaNoComputador: {
    titulo: 'O seu acompanhamento, dia após dia.',
    frase:
      'Registre o que comeu, acompanhe o seu plano e converse com a sua nutricionista. No celular ou aqui, no computador.',
    rodape: 'Seus dados ficam com você e com a sua nutricionista.',
  },

  entrar: {
    titulo: 'Entrar',
    subtitulo: 'Acompanhamento nutricional com o seu nutricionista.',
    dicaSenha: 'a sua senha',
    primeiraVez: 'Primeira vez aqui?',
    tenhoCodigo: 'Tenho um Código do Profissional',
    souNutricionista: 'Sou nutricionista e quero criar minha conta',
  },

  entrarComCodigo: {
    titulo: 'Entrar com código',
    subtitulo:
      'O seu nutricionista passa um código e um PIN. Depois do cadastro, ele confirma a sua entrada — isso pode levar um tempo.',
    rotuloCodigo: 'Código do Profissional',
    dicaCodigo: 'ABC123',
    rotuloPin: 'PIN',
    dicaPin: '000000',
    termo:
      'Ao criar a conta você aceita o termo de uso e de privacidade. Você pode excluir a sua conta e todo o histórico a qualquer momento, pelo próprio app.',
    criar: 'Criar minha conta',
  },

  cadastrarNutricionista: {
    titulo: 'Criar conta de nutricionista',
    subtitulo:
      'Você vai acompanhar os seus pacientes por aqui: plano, registros, conversa e evolução.',
    criar: 'Criar conta',
    contaCriada: 'Conta criada',
    contaCriadaSubtitulo:
      'Este é o seu Código do Profissional. Passe-o aos seus pacientes para eles entrarem no app.',
    rotuloCodigo: 'CÓDIGO',
    rotuloPin: 'PIN',
    avisoDoCodigo:
      'Você encontra este código sempre que precisar, na aba Perfil. Se ele vazar, pode gerar outro — quem já entrou não é afetado.',
    comecar: 'Começar',
  },

  trocarSenha: {
    titulo: 'Escolha a sua senha',
    subtitulo:
      'A senha que você usou para entrar foi criada pelo seu nutricionista. Defina uma só sua para continuar.',
    // Só aparece na troca por vontade própria: no primeiro acesso o servidor
    // não confere a senha atual, e pedir um campo que ninguém olha é mentir
    // para quem usa (achado N3).
    tituloVoluntaria: 'Trocar a senha',
    subtituloVoluntaria:
      'Depois de salvar, as outras sessões abertas nesta conta serão desconectadas.',
    salvarVoluntaria: 'Salvar a nova senha',
    rotuloAtual: 'Senha atual',
    dicaAtual: 'a senha que você usa hoje',
    rotuloNova: 'Nova senha',
    rotuloRepetida: 'Repita a nova senha',
    naoConferem: 'As duas senhas novas não são iguais. Confira e tente de novo.',
    salvar: 'Salvar e continuar',
    sairDaConta: 'Sair desta conta',
  },

  hoje: {
    /* A folha de registro (Rodada 5): substitui o botão "+" central. */
    abrirRegistro: 'Registrar',
    folhaTitulo: 'O que você quer registrar?',
    folhaFoto: 'Foto do prato',
    folhaFotoAjuda: 'O app estima o que tem no prato.',
    folhaTexto: 'Escrever o que comi',
    folhaTextoAjuda: 'Em palavras, do seu jeito.',
    folhaMedidas: 'Medidas',
    folhaMedidasAjuda: 'Cintura, quadril, braço.',
    naoCarregou: 'Não conseguimos carregar o seu dia.',
    diasSeguidos: { um: '{n} dia seguido', outros: '{n} dias seguidos' },
    seuDia: 'Seu dia',
    /*
     * A coluna de acompanhamento do computador (quadro `pac`): a semana ao
     * lado do dia, em vez de noutra tela. No celular nada disto aparece.
     */
    suaSemana: 'Sua semana',
    diasDaSemanaComRegistro: 'Você registrou algo em {dias} dos últimos 7 dias.',
    semanaSemRegistro: 'Ainda não há registro nesta semana.',
    semanaNaoCarregou: 'Não consegui carregar a sua semana agora.',
    refeicoesDoPlano: 'refeições do plano',
    kcalRegistradas: 'kcal registradas',
    metaDoDia: 'Meta do dia',
    /** Texto dentro do anel, abaixo do número. */
    deKcal: 'de {meta} kcal',
    deRefeicoes: 'de {meta} refeições',
    /** A unidade que o anel anuncia ao leitor de tela quando conta refeições. */
    unidadeRefeicoes: 'refeições',
    /** Linha de apoio ao anel, quando o anel está contando calorias. */
    refeicoesCumpridas: '{feitas} de {total} refeições do plano',
    semMetaDeKcal: 'O seu nutricionista não definiu uma meta de calorias.',
    planoDeHoje: 'Plano de hoje',
    semPlano:
      'O seu nutricionista ainda não montou o plano. Assim que ele montar, ele aparece aqui.',
    kcalPrevistas: '{kcal} kcal previstas',
    /** A mesma informação na linha compacta, onde só cabe o número. */
    kcalCurto: '{kcal} kcal',
    /** Contorno verde na refeição da vez. */
    proximaRefeicao: 'a seguir',
    marcarComoFeita: 'Marcar {refeicao} como feita',
    desmarcar: 'Desmarcar {refeicao}',
    tirarFoto: 'Tirar foto',
    registrar: 'Registrar',
    registradoHoje: 'Registrado hoje',
    doSeuNutricionista: 'do seu nutricionista',
    orientacao: 'Orientação do seu nutricionista',
    rotina: 'Rotina',
    metaDaTarefa: 'meta: {valor}',
    peso: 'Peso',
    pesoEm: 'em {data}',
    semPeso: 'Você ainda não registrou nenhum peso.',
    diaAnterior: 'Dia anterior',
    voltarParaHoje: 'Voltar para hoje',
    /* Sem internet, com o dia guardado no aparelho (rodada 10). */
    offline: 'Sem internet. Mostrando o seu dia como estava em {data}.',
    semCacheOffline: 'Ainda não baixamos o seu dia',
    textoSemCacheOffline:
      'Conecte-se uma vez e o seu dia fica guardado aqui, para abrir mesmo sem internet.',
  },

  lembretes: {
    canal: 'Lembretes',

    /**
     * Texto que vai para a tela de bloqueio, onde outras pessoas enxergam.
     * REGRA (spec 01): nenhum número de kcal, macro ou peso, para ninguém, e
     * nunca em tom de cobrança. Varrido por
     * `scripts/verifica-textos-de-lembrete.mjs` dentro do `npm run check`.
     */
    notificacao: {
      refeicaoTitulo: 'Hora do {refeicao} 🍽',
      refeicaoCorpo: 'Quando puder, conte como foi.',
      aguaTitulo: 'Que tal um copo d’água?',
      aguaCorpo: 'Um gole agora já conta.',
      pesagemTitulo: 'Dia de se pesar 🙂',
      pesagemCorpo: 'Se fizer sentido para você hoje.',
      testeTitulo: 'Deu certo 🎉',
      testeCorpo: 'É assim que os seus lembretes vão aparecer.',
    },

    conviteTitulo: 'Quer ser lembrado?',
    conviteTexto:
      'Podemos avisar você na hora de cada refeição do seu plano. Você desliga quando quiser, no Perfil.',
    conviteAceitar: 'Quero ser lembrado',
    conviteAgoraNao: 'Agora não',

    titulo: 'Meus lembretes',
    subtitulo: 'Avisos no horário combinado, direto no seu celular. Você desliga quando quiser.',
    abrir: 'Meus lembretes',

    tipoRefeicoes: 'Refeições do plano',
    tipoRefeicoesAjuda: 'Um aviso por refeição com horário marcado pelo seu nutricionista.',
    tipoAgua: 'Água',
    tipoAguaAjuda: 'Quatro lembretes ao longo do dia.',
    tipoPesagem: 'Pesagem',
    tipoPesagemAjuda: 'Uma vez por semana, pela manhã.',
    diaDaPesagem: 'Dia da pesagem',

    agendados: 'O que está agendado',
    todoDia: 'Todo dia',
    nenhumAgendado: 'Nada agendado ainda',
    semHorarioNoPlano:
      'Você ainda não tem refeições com horário no seu plano. Fale com a sua nutricionista.',
    desligarTudo: 'Desligar todos',
    testar: 'Testar notificação agora',
    testeEnviado: 'Enviada. Se não aparecer em alguns segundos, o sistema está bloqueando.',
    testeFalhou: 'Não deu para enviar: o sistema está bloqueando as notificações deste app.',

    diagnostico: 'Diagnóstico',
    permissaoConcedida: 'O sistema está deixando o app avisar você.',
    permissaoNegada: 'O seu celular está bloqueando as notificações deste app.',
    permissaoNaoPerguntada: 'Ligue um lembrete acima e o celular vai perguntar se pode avisar você.',
    permissaoIndisponivel:
      'Lembretes locais não funcionam no navegador. Use o aplicativo no celular.',
    abrirConfiguracoes: 'Abrir as configurações do sistema',
    economiaDeBateria:
      'Alguns celulares desligam avisos de apps em segundo plano para poupar bateria. Procure por “bateria” ou “inicialização automática” nas configurações e libere este app.',
    contagemNoSistema: 'O sistema confirma {n} aviso(s) agendado(s) para este app.',
    reagendadoEm: 'Reagendado em {data}.',
    horariosDe: 'Horários atualizados em {data}.',
    semRedeUsandoCache: 'Sem internet: usando os horários guardados no aparelho.',
    reagendar: 'Reagendar agora',
  },

  plano: {
    titulo: 'Meu plano',
    naoMontado: 'Plano ainda não montado',
    textoNaoMontado:
      'Assim que o seu nutricionista montar o plano, ele aparece aqui com horários e substituições.',
    semCacheOffline: 'Ainda não baixamos o seu plano',
    textoSemCacheOffline:
      'Conecte-se uma vez e ele fica guardado aqui, para abrir mesmo sem internet.',
    kcalPrevistas: '{kcal} kcal previstas',
    podeTrocarPor: 'Pode trocar por',
    rotinaCombinada: 'Rotina combinada',
    atualizar: 'Atualizar',
    offlineRecente: 'Sem internet. Mostrando o plano de {data}.',
    offlineAntigo: 'Sem internet há um tempo. Este plano é de {data}.',

    /*
     * As variantes do dia e o "ou" (Rodada 11).
     *
     * O plano real tem quatro variantes do dia e, em cada linha, até seis
     * alternativas equivalentes. Os textos abaixo são o que impede a tela de
     * virar um paredão — e o que impede a linha de parecer uma ordem quando
     * é uma escolha. Ver `src/ui/equivalentes.ts`.
     */
    comoEOSeuDia: 'COMO É O SEU DIA',
    /*
     * O resumo da variante conta REFEIÇÕES e nada além. Ver
     * `src/funcionalidades/plano/do-servidor.ts`: energia aqui seria vazamento
     * quando a chave de calorias está desligada.
     */
    umaRefeicao: '1 refeição',
    nRefeicoes: '{n} refeições',
    semRefeicoes: 'sem refeições nesta variante',
    ouMaisOpcoes: 'ou mais {n} opções',
    suaEscolha: '· sua escolha',
    semMedida: 'à vontade, sem medida',
    escolherEquivalente: 'Escolher o equivalente',
    linha: '{texto}. {n} opções equivalentes.',
    linhaComContexto: '{contexto}: {texto}. {n} opções equivalentes.',
    dicaTrocar: 'Abre a lista de equivalentes desta linha.',
    explicacaoEquivalentes:
      'Qualquer uma destas substitui as outras. Escolha a que você tem em casa hoje.',
    primeiraDaLista: 'primeira da lista do seu nutricionista',
    opcaoPrimeira: '{texto}. Primeira da lista do seu nutricionista.',
    escolhaNaoMudaOPlano:
      'A sua escolha fica só no seu aparelho e não altera o plano que o seu nutricionista montou.',

    /*
     * A linha que o leitor do PDF não entendeu, mostrada como estava escrita.
     * Sumir com ela seria o app decidir que um pedaço do plano não existe.
     */
    comoEstavaNoArquivo: 'No arquivo: {texto}',
    tambemNoSeuPlano: 'Também no seu plano',

    /* A conclusão, atrás de um botão (pedido do dono). */
    conclusao: 'Conclusão',
    aguaEmLitros: '{litros} litros por dia',
    aguaEmMl: '{ml} ml por dia',
    kcalDoPlano: '{kcal} kcal',
    emGramas: '{valor} g',
    proteinas: 'Proteínas',
    carboidratos: 'Carboidratos',
    gorduras: 'Gorduras',
    fibras: 'Fibras',
    metaDeAgua: 'Água por dia',
    porQueEsteplano: 'POR QUE ESTE PLANO',
    assinadoPor: '— {nome}',
    oQueOPlanoSoma: 'O QUE O PLANO SOMA POR DIA',
    macrosSaoDoPlano:
      'Estes valores descrevem o plano montado para você. Não são uma nota a tirar no fim do dia.',
  },

  /**
   * A importação de plano por arquivo.
   *
   * O resultado é rascunho, e a revisão é a experiência — não a confirmação
   * dela. Nenhum texto aqui pode dar a entender que o plano já vale.
   */
  importacao: {
    titulo: 'Importar plano de arquivo',
    escolherArquivo: 'Escolher arquivo',
    lendo: 'Lendo o arquivo…',
    rascunho: 'Rascunho — ainda não vale para o paciente',
    rascunhoTexto:
      'Confira cada trecho ao lado do que estava no arquivo. O plano só passa a valer quando você publicar.',
    rascunhoComPendencia:
      '{n} trechos pedem a sua conferência. O plano só passa a valer quando você publicar.',
    noArquivo: 'NO ARQUIVO',
    noArquivoDiz: 'O ARQUIVO DIZ SER DE',
    importandoPara: 'IMPORTANDO PARA A FICHA DE',
    outraPessoa: 'Este plano parece ser de outra pessoa',
    nomeParecido: 'Os nomes se parecem, mas não são iguais',
    decidaVoce:
      'Pode ser apelido, nome social ou um plano trazido de outro consultório. Confira o cabeçalho do arquivo antes de publicar.',
    trocarDePaciente: 'Importar em outra ficha',
    rotuloDoOriginal: 'Trecho original do arquivo: {texto}',
    entendido: 'Entendido',
    emDuvida: 'Em dúvida',
    naoEntendido: 'Não entendido',
    soPendentes: 'Só o que preciso conferir',
    publicar: 'Publicar para o paciente',
    descartar: 'Descartar o rascunho',
    semArquivo: 'Nenhum arquivo importado ainda',
    /* Rodada 11: a tela que liga as sete rotas de importação. */
    abrir: 'Importar plano de arquivo',
    escolherPlano: 'Enviar o PDF do plano',
    escolherExplicacao: 'Enviar o PDF da explicação',
    oQueEAExplicacao:
      'A explicação é o documento à parte, com a justificativa do plano e os totais do dia. Ela vira o botão “Conclusão” no app do paciente.',
    enviando: 'Enviando o arquivo…',
    arquivoGrande:
      'Este arquivo tem {mb} MB e o limite é {limite} MB. Se ele foi digitalizado, peça o original a quem o fez — além de menor, costuma vir com o texto selecionável.',
    naoDeuParaLer: 'Não conseguimos ler este arquivo.',
    naoEUmPdf: 'Escolha um arquivo PDF.',
    enviado: 'Arquivo lido. Confira o rascunho antes de publicar.',
    rascunhos: 'Rascunhos',
    jaPublicados: 'Já publicados',
    descartados: 'Descartados',
    statusRascunho: 'rascunho',
    statusAprovado: 'publicado',
    statusDescartado: 'descartado',
    paginas: '{n} páginas',
    resumoPlano: '{variantes} variantes do dia · {refeicoes} refeições',
    resumoConclusao: 'Explicação do plano, com os totais do dia',
    resumoVazio: 'Nada reconhecido neste arquivo',
    revisar: 'Revisar',
    verArquivo: 'Abrir o PDF original',
    refeicaoSemLinhas: 'Não reconhecemos nenhuma linha nesta refeição.',
    umaLinhaPendente: '1 linha pede a sua conferência.',
    nLinhasPendentes: '{n} linhas pedem a sua conferência.',
    trechosDeFora: 'Trechos que ficaram de fora',
    textoTrechosDeFora:
      'O leitor não entendeu estes pedaços e não os transformou em item nenhum. Eles não vão para o paciente. Se algum deles for comida, acrescente à mão depois de publicar.',
    pagina: 'página {n}',
    notas: 'Observações desta refeição',
    publicando: 'Publicando…',
    publicado: 'Publicado. O paciente já vê este plano.',
    conclusaoPublicada: 'Publicado. O botão “Conclusão” já aparece para o paciente.',
    descartar2: 'Descartar',
    descartado: 'Rascunho descartado.',
    confirmarDescarte: 'Descartar este rascunho?',
    textoConfirmarDescarte: 'O arquivo e a transcrição saem daqui. Não dá para desfazer.',
    manter: 'Manter',
    nadaParaPublicar: 'Não há nada reconhecido neste arquivo para publicar.',
    tudoConferido: 'Nada pendente — o leitor entendeu todas as linhas.',
    comoFicou: 'Como ficou',
    anosNoArquivo: '{n} anos',
    textoSemArquivo:
      'Importe o PDF do plano e nós transcrevemos. Você confere e publica — nada vai para o paciente antes disso.',
  },

  /**
   * Aniversário. Curto, caloroso, sem número — nem a idade.
   * Ver `src/ui/faixa-de-aniversario.tsx` e `src/ui/comemoracao.ts`.
   */
  aniversario: {
    titulo: 'Feliz aniversário, {nome}!',
    texto: 'Que o seu dia seja leve e do jeito que você gosta.',
  },

  /**
   * Comemoração de rotina e de metas pequenas.
   *
   * Cada texto aqui passa pelo teste de palavras proibidas em
   * `src/ui/comemoracao.test.ts`: nada de culpa, de corrente, de urgência nem
   * de comparação.
   */
  comemoracao: {
    diaFechado: 'Dia registrado',
    textoDiaFechado: 'Está tudo guardado e com o seu nutricionista.',
    aguaDoDia: 'Água do dia combinada',
    textoAguaDoDia: 'Bom cuidado com você hoje.',
    desligar: 'Receber incentivos',
    ajudaDesligar:
      'Quando ligado, o app comemora o que você registrou — no máximo uma vez por dia, e nunca de madrugada.',
  },

  /**
   * A lista de compras da semana (PRD §2.3). Ela sai do PLANO, e por isso tem
   * um setor "Conferir": onde o leitor não reconheceu o alimento, a lista diz
   * isso em vez de chutar o corredor do mercado.
   */
  compras: {
    titulo: 'Lista de compras',
    abrir: 'Lista de compras da semana',
    daSemana: 'Semana de {de} a {ate}',
    semanaAnterior: 'Semana anterior',
    proximaSemana: 'Próxima semana',
    vazia: 'Nada para comprar ainda',
    textoVazia:
      'A lista sai do seu plano. Quando ele tiver os alimentos escritos, eles aparecem aqui separados por corredor do mercado.',
    semTexto: {
      um: '{n} refeição do plano não tem alimento escrito, então não entrou na lista.',
      outros: '{n} refeições do plano não têm alimento escrito, então não entraram na lista.',
    },
    emVariasRefeicoes: 'em {n} refeições da semana',
    semQuantidade: 'quantidade a conferir no plano',
    marcar: 'Marcar {nome} como comprado',
    desmarcar: 'Desmarcar {nome}',
    marcados: '{n} de {total} no carrinho',
    desativada: 'A lista de compras está desativada na sua conta.',
  },

  /**
   * As remoções com recibo (PRD §2.3). Remover não apaga na hora: fica um
   * recibo com prazo para desfazer, e o prazo é dito em palavras.
   */
  removidos: {
    titulo: 'Removidos recentemente',
    abrir: 'Removidos recentemente',
    vazio: 'Nada foi removido',
    textoVazio:
      'Quando você remover uma refeição ou uma pesagem, ela fica aqui por {horas} horas, com o botão de trazer de volta.',
    janela: 'O que você remove fica aqui por {horas} horas.',
    refeicao: 'Refeição',
    peso: 'Pesagem',
    removidoEm: 'removido {quando}',
    desfazer: 'Trazer de volta',
    desfeito: 'Trazido de volta',
    vencido: 'O prazo para trazer de volta já passou',
    substituido: 'Você registrou outro valor nesse dia depois de remover este',
    voltou: 'Trouxemos de volta.',
    removemos: 'Removido.',
    removerRefeicao: 'Remover esta refeição',
    removerPesagem: 'Remover a pesagem de {data}',
    confirmarRemocao: 'Remover este registro?',
    textoConfirmarRemocao:
      'Ele sai do seu diário agora e fica em “Removidos recentemente” por {horas} horas, caso você queira trazer de volta.',
    manter: 'Manter',
    remover: 'Remover',
  },

  /**
   * Registro por texto livre: "almoço: 2 conchas de feijão, 100 g de frango".
   *
   * A mesma revisão da foto, e as mesmas três obrigações: o aviso aparece
   * antes de qualquer item, o que o servidor marcou como incerto aparece como
   * incerto, e o que ele não reconheceu aparece — nunca some.
   */
  textoLivre: {
    titulo: 'Registrar pelo texto',
    abrir: 'Escrever o que comi',
    oQueVoceComeu: 'O que você comeu?',
    dica: 'almoço: 2 conchas de feijão, 100 g de arroz, 1 filé de frango',
    analisar: 'Ler o que escrevi',
    lendo: 'Lendo…',
    escrevaAlgo: 'Escreva o que você comeu.',
    incerto: 'confira: pode não ser este alimento',
    semQuantidade: 'sem quantidade — informe os gramas',
    naoReconhecidos: 'O que não reconhecemos',
    textoNaoReconhecidos:
      'Estes pedaços ficaram de fora. Você pode escrevê-los de outro jeito ou adicionar o alimento à mão na tela de registro.',
    nadaReconhecido: 'Não reconhecemos nenhum alimento no que você escreveu.',
    textoNadaReconhecido:
      'Tente escrever um alimento por vez, com a quantidade: “100 g de arroz, 1 concha de feijão”.',
    revisar: 'Confira antes de salvar',
    confirmar: 'Confirmar e salvar',
    escreverDeNovo: 'Escrever de novo',
  },

  agua: {
    titulo: 'Água',
    adicionar: 'Adicionar {ml} mililitros',
    doDia: '{valor} de {meta}',
    semMeta: '{valor} hoje',
    metaAlcancada: 'Meta de hoje alcançada',
    desfazer: 'Desfazer o último',
    pendente: 'Guardado aqui. Vamos enviar quando a internet voltar.',
    enviando: 'Enviando…',
  },

  feed: {
    titulo: 'Atividade',
    carregando: 'Carregando a atividade…',
    nadaAinda: 'Nada novo hoje',
    textoNadaAinda:
      'Seus pacientes aparecem aqui assim que registrarem refeição, peso ou mandarem mensagem.',
    semComentario: 'sem comentário',
    abrirDiario: 'Abrir o diário de {nome}',
    reagir: 'Reagir com {rotulo} ao registro de {nome}',
    desfazerReacao: 'Desfazer a reação ao registro de {nome}',
    escrever: 'Escrever',
    dicaDoCampo: 'Comece pelo que o paciente fez bem…',
    enviar: 'Enviar',
    cancelar: 'Cancelar',
    naoEnviou: 'Não enviou. Tentar de novo.',
    respostasProntas: 'Respostas prontas',
  },

  medidas: {
    titulo: 'Medidas',
    cancelar: 'Cancelar',
    ajuda: 'Preencha só o que você mediu. Meça sempre no mesmo horário, de preferência de manhã.',
    pelomenosUma: 'Informe pelo menos uma medida.',
    cintura: 'Cintura (cm)',
    quadril: 'Quadril (cm)',
    braco: 'Braço (cm)',
    peito: 'Peito (cm)',
    coxa: 'Coxa (cm)',
    observacao: 'Observação',
    dicaObservacao: 'medi depois do treino',
    salvar: 'Salvar medidas',
    substituem: 'Se você já registrou medidas hoje, estas substituem as anteriores.',
  },

  conversa: {
    titulo: 'Conversa',
    /*
     * O item "Conversa" da barra, quando o ponto de mensagem nova está aceso.
     * O ponto diz "tem"; o rótulo acessível diz QUANTAS, que é a informação
     * que não cabe em 10 px de cor. Na Rodada 7 isto pertencia ao botão
     * redondo do cabeçalho; na 8 a Conversa voltou a ser destino e o texto
     * voltou a falar de um item de navegação, não de um botão.
     */
    destinoComNovas: {
      um: 'Conversa, 1 mensagem nova',
      outros: 'Conversa, {n} mensagens novas',
    },
    semMensagem: 'Nenhuma mensagem',
    textoSemMensagem:
      'Escreva abaixo para falar com o seu nutricionista. Ele responde quando puder — não é uma conversa ao vivo.',
    avisoDoApp: 'aviso do app',
    escrever: 'Escrever',
    dicaEscrever: 'Posso trocar o arroz por batata-doce?',
    contador: '{n} de 2000',
    enviar: 'Enviar',
  },

  diario: {
    titulo: 'Diário',
    registrar: 'Registrar',
    nadaRegistrado: 'Nada registrado ainda',
    textoNadaRegistrado:
      'Registre uma refeição por foto ou escrevendo o que você comeu. Seu nutricionista vê e pode comentar.',
    registrarAgora: 'Registrar agora',
    porFoto: 'por foto',
    doSeuNutricionista: 'do seu nutricionista',
    orientacao: 'Orientação do seu nutricionista',
    voce: 'você',
  },

  /**
   * Resumo semanal da carteira (spec 08) — a tela do PROFISSIONAL.
   *
   * O cabeçalho diz o que a lista é, em palavras, para ninguém a ler como
   * placar: "quem precisa de você esta semana". Nenhum texto aqui usa
   * "melhor", "pior", "top" ou posição, e o bloco "indo bem" existe para
   * gerar contato positivo, não só gestão de problema. Há teste.
   */
  resumoDaCarteira: {
    titulo: 'Resumo da semana',
    subtitulo: 'Quem precisa de você esta semana, e por quê.',
    periodo: 'De {de} a {ate}',
    semanaAnterior: 'Semana anterior',
    semanaSeguinte: 'Semana seguinte',
    carregando: 'Montando o resumo da semana…',

    precisamDeAtencao: 'Precisam de você',
    ninguemPrecisando: 'Todos com registro e retorno nesta semana.',
    indoBem: 'Indo bem',
    indoBemAjuda: 'Um recado curto de reconhecimento costuma valer mais do que parece.',
    semIndoBem: 'Ninguém registrou nesta semana ainda.',
    numeros: 'Números da semana',
    primeiraSemana: 'Primeira semana da sua carteira: por enquanto, só os números.',

    pacientesAtivos: 'pacientes ativos',
    comRegistro: 'registraram algo',
    registrosRecebidos: 'registros recebidos',
    retornosDados: 'retornos seus',
    analisesDeFoto: 'análises de foto',

    motivoSemRegistro: '{dias} sem registrar',
    motivoSemRegistroSemDias: 'sem registrar nesta semana',
    motivoNuncaRegistrou: 'ainda não registrou nada',
    motivoSemRetornoSeu: 'registrou e ainda não teve retorno seu',
    motivoSoEmoji: 'nas últimas semanas, recebeu só emoji',
    motivoAderenciaCaiu: 'cumpriu menos do plano que na semana passada',

    acaoAbrirConversa: 'Abrir conversa',
    acaoAbrirDiario: 'Abrir diário',
    acaoAbrirFicha: 'Abrir ficha',
    verResumo: 'Resumo da semana',
    verResumoAjuda:
      'Quem precisa de você, com o motivo e o que fazer ao lado de cada nome. Chega às segundas.',
  },

  /**
   * Marcos de hábito (spec 04) — o oposto da corrente do Duolingo.
   *
   * Todo texto aqui é CONSTATAÇÃO + "No seu ritmo.". Nenhum superlativo,
   * nenhuma comparação, nenhum número de caloria ou de peso, e nada que fale
   * em perder, manter ou não deixar acabar. Um dia ruim não apaga nada, e o
   * texto nunca sugere o contrário. Há teste que falha se isso mudar.
   */
  marcos: {
    noSeuRitmo: 'No seu ritmo.',
    obrigado: 'Obrigado',
    tituloDaFaixa: 'O que você já construiu',
    emData: 'em {data}',
    aCaminho: 'A caminho',

    primeiraRefeicao: 'Primeira refeição registrada.',
    proximoPrimeiraRefeicao: 'Registrar a primeira refeição.',
    primeiroPeso: 'Primeiro peso registrado.',
    proximoPrimeiroPeso: 'Registrar o primeiro peso, quando você quiser.',
    primeiraSemana: 'Uma semana de app, com registro.',
    proximoPrimeiraSemana: 'Completar a primeira semana registrando.',
    refeicoes10: '10 refeições registradas.',
    proximoRefeicoes10: 'Chegar a 10 refeições registradas.',
    refeicoes30: '30 refeições registradas.',
    proximoRefeicoes30: 'Chegar a 30 refeições registradas.',
    refeicoes60: '60 refeições registradas.',
    proximoRefeicoes60: 'Chegar a 60 refeições registradas.',
    refeicoes100: '100 refeições registradas.',
    proximoRefeicoes100: 'Chegar a 100 refeições registradas.',
    semanas4: '4 semanas com pelo menos um registro.',
    proximoSemanas4: 'Chegar a 4 semanas com algum registro.',
  },

  /** Textos do gráfico de peso (spec 09: a tendência é a leitura principal). */
  grafico: {
    meta: 'meta {valor} kg',
    legendaTendencia: 'A linha mostra a tendência; os pontinhos são as pesagens.',
    umRegistroSo: 'em {data} — registre de novo para ver a linha do tempo',
  },

  progresso: {
    titulo: 'Progresso',
    /*
     * As duas faces da mesma casa, no segmento do topo. "Evolução" e não
     * "Progresso" dentro do segmento: o nome da casa já está no título, e
     * repeti-lo na face não diria o que ela tem de diferente do Diário.
     */
    evolucao: 'Evolução',
    ultimas2Semanas: 'Últimas duas semanas',
    diasComRegistro14: 'Você registrou algo em {dias} dos últimos 14.',
    verOMes: 'Ver o mês inteiro',
    esconderOMes: 'Esconder o mês',
    ultimos30: 'Últimos 30 dias',
    diasComRegistro: 'Você registrou algo em {dias} dos últimos 30.',
    peso: 'Peso',
    semPeso:
      'Você ainda não registrou nenhum peso. Registre abaixo para ver a sua linha do tempo.',
    pesoInvalido: 'Informe o peso em quilos, por exemplo 72,4.',
    agora: 'agora',
    noPeriodo: 'no período',
    /**
     * Peso em tendência (spec 09). O número grande é a tendência; o peso cru
     * continua logo abaixo, menor, porque esconder o valor real pareceria
     * que o app está maquiando a balança. Nenhuma destas frases julga o
     * resultado: não há seta, cor nem adjetivo.
     */
    tendencia: 'tendência',
    pesoDeHoje: 'última pesagem: {valor} kg',
    pesoEm: 'última pesagem em {data}: {valor} kg',
    tendenciaCalculando:
      'Ainda calculando a tendência. Com algumas pesagens o app mostra para onde o seu peso está indo, sem o sobe e desce do dia a dia.',
    tendencia7: 'nos 7 dias',
    tendencia30: 'nos 30 dias',
    porQueTendencia: 'Por que tendência?',
    porQueTendenciaTexto:
      'O peso de um dia muda com sal, água e horário da balança. A tendência é a média dos seus últimos dias: ela se move devagar e mostra o caminho, não o susto.',
    registrarPesoDeHoje: 'Registrar o peso de hoje',
    ajudaPeso: 'Se você já registrou hoje, o novo valor substitui o anterior.',
    salvarPeso: 'Salvar peso',
    medidas: 'Medidas',
    registrar: 'Registrar',
    semMedidas: 'Nenhuma medida registrada ainda.',
    semNumerosTitulo: 'Acompanhamento pelo registro',
    semNumerosTexto:
      'O seu acompanhamento aqui é pelos dias registrados. Continue registrando as refeições — é o que o seu nutricionista vê.',
  },

  /**
   * O rodapé de versão do Perfil (regra em `src/estado/versao.ts`). Sem
   * jargão: nada de "updateId", "manifesto" ou "build" — quem lê é o paciente
   * lendo em voz alta para o profissional ao telefone.
   */
  versao: {
    app: 'Versão {versao}',
    appDesconhecida: 'Versão do app não identificada',
    instalacao: 'Conteúdo original da instalação',
    instalacaoComData: 'Conteúdo original da instalação, de {data}',
    atualizacao: 'Com uma atualização recebida pelo app',
    atualizacaoComData: 'Atualização de {data}',
    codigo: 'código {codigo}',
  },

  perfil: {
    titulo: 'Perfil',
    nome: 'Nome',
    email: 'E-mail',
    salvar: 'Salvar',
    cancelar: 'Cancelar',
    editar: 'Editar dados',
    dadosAtualizados: 'Dados atualizados.',

    /* Foto, nascimento e responsável (Rodada 11). Ver `src/ui/retrato.tsx`. */
    foto: 'Foto',
    porFoto: 'Pôr uma foto',
    trocarFoto: 'Trocar a foto',
    removerFoto: 'Remover a foto',
    semFoto: 'Toque para pôr uma foto',
    dicaDaFoto: 'Abre a galeria do aparelho para escolher uma imagem.',
    fotoSoSua: 'A sua foto aparece só para você e para o seu nutricionista.',
    nascimento: 'Data de nascimento',
    responsavel: 'Nutricionista responsável',
    semResponsavel: 'ainda não informado',
    semNascimento: 'ainda não informada',
    /*
     * O texto diz a verdade sobre onde a foto está. A API não tem rota de
     * foto de perfil, e prometer que o nutricionista a vê seria mentira.
     */
    fotoNoAparelho:
      'A sua foto fica guardada neste aparelho. Ela não é enviada para o servidor nem aparece para outra pessoa.',
    senha: 'Senha',
    ajudaSenha: 'Troque a senha de vez em quando, e não use a mesma de outros aplicativos.',
    trocarSenha: 'Trocar senha',
    privacidade: 'Privacidade',
    termoAceito: 'termo aceito',
    aceitePendente: 'aceite pendente',
    textoPrivacidade:
      'Os seus registros são vistos por você e pelo seu nutricionista. As fotos ficam em armazenamento privado e só abrem por link temporário.',
    ultimoAceite: 'Último aceite: versão {versao} em {data}',
    aceitarTermo: 'Aceitar o termo atual',
    termoAceitoRecado: 'Termo aceito.',
    sair: 'Sair da conta',
    confirmarSaida: 'Você vai precisar entrar de novo.',
    ficar: 'Ficar',
    sairCurto: 'Sair',
    excluirConta: 'Excluir a conta',
    textoExcluir:
      'Isso apaga a sua ficha, o diário, as medidas, as fotos e as mensagens. Não dá para desfazer. Confirme com a sua senha.',
    suaSenha: 'Sua senha',
    excluirParaSempre: 'Excluir para sempre',
    abrirExclusao: 'Excluir a minha conta',
    rodape: 'NutriApp · dados hospedados no Brasil',
  },

  registrar: {
    titulo: 'Registrar',
    cancelar: 'Cancelar',
    qualRefeicao: 'É qual refeição do plano?',
    jaContaComoCumprida:
      'Marcar a refeição do plano já conta como cumprida — não precisa tocar em “Fiz ✓” depois.',
    nomeDaRefeicao: 'Nome da refeição',
    dicaNomeDaRefeicao: 'Almoço, café da tarde…',
    refeicaoSemNome: 'Refeição',
    adicionarAlimento: 'Adicionar alimento',
    qualAlimento: 'Qual alimento?',
    dicaAlimento: 'arroz, feijão, frango…',
    kcalPor100g: '{kcal} kcal por 100 g',
    naoEncontrado:
      'Não encontramos este alimento na tabela. Você pode adicioná-lo à mão: ele fica registrado sem valores, e o seu nutricionista vê o nome e a quantidade.',
    quantidadeEmGramas: 'Quantidade em gramas',
    ajudaTaco: '{kcal} kcal por 100 g, segundo a tabela TACO',
    adicionar: 'Adicionar',
    trocar: 'Trocar',
    adicionarAMao: 'Adicionar “{nome}” à mão',
    informeGramas: 'Informe a quantidade em gramas.',
    informeNomeEGramas: 'Escreva o nome do alimento e a quantidade em gramas.',
    peloMenosUmAlimento: 'Adicione pelo menos um alimento.',
    nestaRefeicao: 'Nesta refeição',
    semValores: 'sem valores',
    remover: 'Remover {nome}',
    salvar: 'Salvar refeição',
  },

  foto: {
    titulo: 'Foto da refeição',
    cancelar: 'Cancelar',
    permissaoCamera: 'Para fotografar a refeição, autorize a câmera nos ajustes do aparelho.',
    permissaoGaleria: 'Para escolher uma foto, autorize o acesso às fotos nos ajustes do aparelho.',
    naoLeuAFoto: 'Não conseguimos ler esta foto. Tente outra.',
    tirarFoto: 'Tirar foto',
    escolherDasFotos: 'Escolher das minhas fotos',
    avisoDePrivacidade:
      'A foto vai para o servidor do seu nutricionista para ser analisada, e fica guardada junto do registro. Só você e ele a veem.',
    analisando: 'Olhando a sua foto…',
    confira: 'Confira',
    modoSimulado:
      'Este servidor está sem a chave de IA, então esta análise é um exemplo, não a leitura da sua foto. Corrija os itens ou registre pelo texto.',
    naoEncontrados: {
      um: '{n} item não foi encontrado na tabela oficial. O valor dele é estimativa — confira a quantidade com atenção.',
      outros:
        '{n} itens não foram encontrados na tabela oficial. O valor deles é estimativa — confira a quantidade com atenção.',
    },
    remover: 'Remover {nome}',
    quantidadeEmGramas: 'Quantidade em gramas',
    todosRemovidos: 'Você removeu todos os itens. Tire outra foto ou registre pelo texto.',
    paraMelhorar: 'Para melhorar a estimativa',
    suaResposta: 'Sua resposta (opcional)',
    analisarDeNovo: 'Analisar de novo com esta informação',
    nomeDaRefeicao: 'Nome da refeição',
    dicaNomeDaRefeicao: 'Almoço',
    refeicaoSemNome: 'Refeição',
    deixePeloMenosUm: 'Deixe pelo menos um alimento com quantidade.',
    informeGramas: 'Informe a quantidade em gramas.',
    informeGramasDe: 'Informe a quantidade em gramas de: {nomes}.',
    qualRefeicao: 'É qual refeição do plano?',
    nestaRefeicao: 'Nesta refeição',
    confirmar: 'Confirmar e salvar',
    tirarOutra: 'Tirar outra foto',
    fechar: 'Pronto',
  },

  /**
   * Triagem do primeiro acesso (spec 10).
   *
   * As PERGUNTAS não estão aqui: elas são escritas pelo nutricionista, no
   * servidor (`api/src/intake/perguntas.ts`), e chegam pela API. Aqui ficam só
   * as palavras da moldura. Nenhuma delas diz "triagem" ou "risco": o paciente
   * nunca lê um rótulo sobre si mesmo.
   */
  triagem: {
    titulo: 'Como você se sente com números',
    prefiroNaoResponder: 'Prefiro não responder',
    pular: 'Pular',
    continuar: 'Continuar',
    concluir: 'Concluir',
    obrigado: 'Obrigado',
    textoObrigado: 'Sua nutricionista vai ver isto.',
    avisoDeDesconforto:
      'Se em algum momento pensar em comida ou em peso incomodar você, fale com a sua nutricionista.',
    irParaHoje: 'Ir para Hoje',
    naoEnviou: 'Não conseguimos enviar agora. Vamos tentar de novo depois.',
  },

  novoPaciente: {
    titulo: 'Novo paciente',
    cancelar: 'Cancelar',
    cadastrado: '{nome} cadastrado',
    senhaTemporaria: 'Senha temporária',
    avisoDaSenha:
      'Passe esta senha para o paciente agora. Ela NÃO aparece de novo — nem para você, nem no servidor. No primeiro acesso ele é obrigado a trocá-la.',
    copiar: 'Copiar senha',
    copiado: 'Copiado',
    comoEleEntra: 'Ele entra com o e-mail {email} e esta senha.',
    abrirFicha: 'Abrir a ficha',
    voltarParaLista: 'Voltar para a lista',
    nome: 'Nome',
    dicaNome: 'Mariana Alves',
    email: 'E-mail',
    dicaEmail: 'mariana@email.com',
    ajudaEmail: 'É por aqui que ele entra no app.',
    objetivo: 'Objetivo',
    dicaObjetivo: 'emagrecimento com manutenção de massa',
    ajudaObjetivo: 'Opcional. Aparece na lista e na ficha.',
    cadastrar: 'Cadastrar',
  },

  perfilDoProfissional: {
    textoPrivacidade:
      'Você é o controlador dos dados dos seus pacientes. As anotações privadas da ficha nunca saem da sua área — o paciente não as vê em nenhuma tela.',
  },

  /**
   * As automações do consultório. O NOME e a EXPLICAÇÃO de cada automação
   * não estão aqui: vêm da API, porque é o servidor que decide o que existe
   * e é ele que precisa saber o que escreveu quando alguém perguntar. Aqui
   * fica só a moldura.
   */
  automacoes: {
    titulo: 'Automações',
    explicacao:
      'O que o app faz sozinho pelos seus pacientes. Tudo pode ser desligado, e tudo que foi feito fica registrado abaixo.',
    rodarAgora: 'Rodar agora',
    rodando: 'Rodando…',
    nadaAFazer: 'Nada a fazer agora — tudo que era para hoje já foi feito.',
    feito: {
      um: '{n} mensagem enviada.',
      outros: '{n} mensagens enviadas.',
    },
    registro: 'O que já foi feito',
    registroVazio: 'Nada ainda. Quando uma automação agir, ela aparece aqui.',
    erroAoTrocar: 'Não consegui mudar este ajuste. Tente de novo.',
  },

  ferramentas: {
    titulo: 'Ferramentas',
    codigoDoProfissional: 'Código do Profissional',
    explicacaoDoCodigo:
      'Com este par, o paciente se cadastra sozinho e já cai na sua lista. Divulgue o código à vontade; mande o PIN só para quem você quer atender.',
    rotuloCodigo: 'código',
    rotuloPin: 'PIN',
    copiarCodigo: 'Copiar código',
    copiarPin: 'Copiar PIN',
    copiado: '{oQue} copiado.',
    avisoDaTroca:
      'O código e o PIN atuais param de funcionar na hora. Quem já é seu paciente continua igual — o código só vale na entrada.',
    gerarNovo: 'Gerar novo',
    cancelar: 'Cancelar',
    gerarUmCodigoNovo: 'Gerar um código novo',
    codigoNovoGerado: 'Código novo gerado. O antigo não funciona mais.',
    respostasProntas: 'Respostas prontas',
    explicacaoDasRespostas:
      'Aparecem como atalho quando você comenta uma refeição ou responde uma mensagem.',
    respostaN: 'Resposta {n}',
    tirar: 'Tirar',
    adicionarResposta: 'Adicionar resposta',
    salvar: 'Salvar',
    respostasSalvas: 'Respostas prontas salvas.',
    editarRespostas: 'Editar respostas',
  },

  ficha: {
    voltarParaFicha: 'Ficha',
    conversa: 'Conversa',
    carregandoConversa: 'Carregando a conversa…',
    semMensagem: 'Nenhuma mensagem',
    textoSemMensagem:
      'Escreva abaixo. Mensagens não são atendimento de urgência — isso vale dizer na primeira.',
    avisoAutomatico: 'aviso automático',
    respostasProntas: 'respostas prontas',
    escrever: 'Escrever',
    dicaEscrever: 'Pode trocar o arroz por batata-doce, mesma quantidade.',
    contador: '{n} de 2000',
    enviar: 'Enviar',
  },

  fichaDiario: {
    carregando: 'Carregando o diário…',
    titulo: 'Diário',
    nDias: '{n} dias',
    nadaRegistrado: 'Nada registrado',
    textoNadaRegistrado:
      'Este paciente não registrou refeições no período. Talvez valha uma mensagem.',
    abrirConversa: 'Abrir a conversa',
    comentario: 'Comentário',
    dicaComentario: 'Boa combinação. Só aumente a proteína no almoço.',
    enviar: 'Enviar',
    cancelar: 'Cancelar',
    comentarCom: 'Comentar com {rotulo}',
    comentarDeNovo: 'Comentar de novo',
    escrever: 'Escrever',
  },

  relatorio: {
    carregando: 'Montando o resumo…',
    titulo: 'Resumo de consulta',
    periodo: '{nome} · {de} a {ate}',
    nDias: '{n} dias',
    aderencia: 'Aderência',
    noPeriodo: 'no período',
    refeicoesRegistradas: 'refeições registradas',
    energia: 'Energia',
    mediaPorDia: 'média por dia registrado',
    meta: 'meta',
    acimaDaMeta: '{kcal} kcal acima da meta, na média.',
    abaixoDaMeta: '{kcal} kcal abaixo da meta, na média.',
    notaDaMedia: 'A média conta só os dias com registro — dias em branco não entram como zero.',
    peso: 'Peso',
    semPeso: 'Nenhum peso registrado no período.',
    variacaoDoPeso: 'de {primeiro} kg em {dataPrimeiro} para {ultimo} kg em {dataUltimo}',
    ultimaMedida: 'última medida em {data}',
    cintura: ' · cintura {valor} cm',
    maisCome: 'O que ele mais come',
    notaDoMaisCome: 'Contado por quantas refeições trazem o item, no período.',
    paraAConsulta: 'Para a consulta',
    conselhoSemDados:
      'Sem dados de aderência: vale perguntar o que travou o registro antes de mudar o plano.',
    conselhoAlta: 'Aderência alta. Dá para apertar o plano ou trabalhar variedade.',
    conselhoParcial:
      'Aderência parcial. Vale descobrir QUAL refeição falha — em geral é sempre a mesma.',
    conselhoBaixa: 'Aderência baixa. Antes de cobrar, verifique se o plano cabe na rotina dele.',
    anotacoesPrivadas: 'suas anotações privadas',
  },

  fichaProgresso: {
    carregando: 'Carregando o progresso…',
    titulo: 'Progresso',
    nDias: '{n} dias',
    aderencia: 'Aderência',
    semDias: 'Sem dias no período.',
    peso: 'Peso',
    semPeso: 'Nenhum peso registrado no período.',
    noPeriodo: 'no período',
    desdeOInicio: 'desde o início',
    registros: 'registros',
    /** Tendência (spec 09): o mesmo dado do paciente, sem filtro de chave. */
    tendenciaAtual: 'tendência hoje',
    tendencia7: 'tendência nos 7 dias',
    tendencia30: 'tendência nos 30 dias',
    ultimaPesagem: 'última pesagem',
    medidas: 'Medidas',
    semMedidas: 'Nenhuma medida registrada.',
    ultimaEm: 'última em {data}',
    comparadoCom: ' · comparado com {data}',
    cintura: 'Cintura',
    quadril: 'Quadril',
    braco: 'Braço',
    peito: 'Peito',
    coxa: 'Coxa',
    nadaAinda: 'Nada para mostrar ainda',
    textoNadaAinda:
      'Quando o paciente registrar peso, medidas ou refeições, o acompanhamento aparece aqui.',
  },

  energia: {
    titulo: 'Gasto energético',
    aviso: 'Deixe em branco o que já está na ficha. O que você digitar aqui vale só para este cálculo — nada é salvo.',
    peso: 'Peso (kg)',
    altura: 'Altura (cm)',
    idade: 'Idade',
    gordura: 'Gordura (%)',
    ajudaGordura: 'Habilita a Cunningham.',
    sexo: 'Sexo',
    feminino: 'Feminino',
    masculino: 'Masculino',
    nivelDeAtividade: 'Nível de atividade',
    semNivel: 'Sem ele sai só a taxa basal, sem o gasto total.',
    sedentario: 'Sedentário',
    leve: 'Leve',
    moderado: 'Moderado',
    ativo: 'Ativo',
    muitoAtivo: 'Muito ativo',
    calcular: 'Calcular',
    dadosUsados: 'Dados usados',
    anos: ' · {n} anos',
    massaMagra: ' · {valor} kg de massa magra',
    fatorDeAtividade: 'fator de atividade {valor}',
    maisIndicada: 'mais indicada aqui',
    taxaBasal: 'taxa basal',
    gastoTotal: 'gasto total',
    naoDeuParaCalcular: 'Não deu para calcular',
    falta: 'falta: {lista}',
    definirMeta: 'Definir a meta na ficha',
  },

  fichaPlano: {
    carregando: 'Carregando o plano…',
    titulo: 'Plano e rotina',
    planoAlimentar: 'Plano alimentar',
    editar: 'Editar',
    planoVazio:
      'Nenhuma refeição no plano. Enquanto estiver vazio, o paciente registra livre, sem nada marcado para cumprir.',
    semHorario: 'sem horário',
    troca: 'troca: {texto}',
    refeicaoN: 'refeição {n}',
    tirar: 'Tirar',
    campoNome: 'Nome',
    dicaNome: 'Café da manhã',
    campoHorario: 'Horário',
    dicaHorario: '07:30',
    campoDescricao: 'O que comer',
    dicaDescricao: '2 ovos, 1 fatia de pão integral',
    campoKcal: 'kcal (opcional)',
    dicaKcal: '420',
    campoTrocas: 'Trocas possíveis',
    dicaTrocas: 'tapioca no lugar do pão',
    adicionarRefeicao: 'Adicionar refeição',
    salvarPlano: 'Salvar plano',
    cancelar: 'Cancelar',
    avisoDoSalvar:
      'Salvar substitui o plano inteiro. A kcal da refeição só aparece para o paciente se a chave de calorias dele estiver ligada.',
    planoSalvo: 'Plano salvo. O paciente já vê o novo.',
    rotinaDoDia: 'Rotina do dia',
    rotinaVazia: 'Nenhuma tarefa. Água, caminhada e suplemento são as mais usadas.',
    tarefaN: 'tarefa {n}',
    tipoAgua: 'Água',
    tipoExercicio: 'Exercício',
    tipoSono: 'Sono',
    tipoSuplemento: 'Suplemento',
    tipoOutro: 'Outro',
    oQueFazer: 'O que fazer',
    dicaOQueFazer: 'Beber água',
    meta: 'Meta',
    unidade: 'Unidade',
    adicionarTarefa: 'Adicionar tarefa',
    salvarRotina: 'Salvar rotina',
    rotinaSalva: 'Rotina salva.',
  },

  fichaIndex: {
    /** O nome da tela no título da aba do navegador (quadro `papeis`). */
    tituloDaAba: 'Ficha do paciente',
    carregando: 'Abrindo a ficha…',
    voltar: 'Voltar',
    fechar: 'Fechar',
    fecharAviso: 'Fechar aviso',
    voltarParaPacientes: 'Pacientes',
    naoEncontrado: 'Paciente não encontrado.',
    pediuParaEntrar: 'pediu para entrar',
    arquivado: 'arquivado',
    anos: ' · {n} anos',
    senhaNaoTrocada:
      'Este paciente ainda não trocou a senha temporária — ele não entrou no app nenhuma vez.',
    pesoAtual: 'peso atual',
    metaDePeso: 'meta de peso',
    metaDeKcal: 'meta de kcal',
    nuncaRegistrou: 'nunca registrou nada',
    ultimoRegistro: 'último registro {data}',
    atalhoPlano: 'Plano e rotina',
    atalhoImportar: 'Importar de PDF',
    atalhoDiario: 'Diário',
    atalhoProgresso: 'Progresso',
    atalhoRelatorio: 'Resumo de consulta',
    atalhoConversa: 'Conversa',
    atalhoEnergia: 'Gasto energético',
    oQueEleVe: 'O que este paciente vê',
    explicacaoDasChaves:
      'Cada chave vale só para ele. Mudar aqui muda o app dele na próxima abertura.',
    chaveCalorias: 'Mostrar calorias e macros',
    ajudaCalorias:
      'Desligado, nenhum número de caloria sai do servidor para este paciente — não é só escondido na tela. Para quem tem histórico de transtorno alimentar.',
    chavePeso: 'Mostrar o peso',
    ajudaPeso:
      'Desligado, ele registra o peso mas não vê o valor nem o gráfico. Você continua vendo.',
    chaveDiario: 'Diário de refeições',
    ajudaDiario: 'A aba do diário no app dele.',
    chaveMensagens: 'Mensagens',
    ajudaMensagens: 'A conversa com você.',
    chaveMedidas: 'Medidas',
    ajudaMedidas: 'Cintura, quadril, braço.',
    chaveFomeHumor: 'Fome e humor',
    ajudaFomeHumor: 'Pergunta como ele estava antes e depois de comer.',
    chaveMarcos: 'Marcos e conquistas',
    ajudaMarcos:
      'Mostra ao paciente o que ele já construiu no total — "10 refeições registradas", por exemplo. Nada aqui zera, expira ou se perde: um dia sem registrar não apaga nenhum marco. Desligada, o app não fala de marco em tela nenhuma.',
    marcosDoPaciente: 'Marcos conquistados',
    semMarcos: 'Nenhum marco ainda.',
    chaveListaDeCompras: 'Lista de compras',
    ajudaListaDeCompras: 'Gera a lista a partir do plano da semana.',
    dadosEMetas: 'Dados e metas',
    editar: 'Editar',
    fichaSalva: 'Ficha salva.',
    nome: 'Nome',
    email: 'E-mail',
    nascimento: 'Nascimento',
    ajudaNascimento: 'No formato AAAA-MM-DD.',
    altura: 'Altura (cm)',
    sexo: 'Sexo',
    notaDoSexo: 'Usado só nas fórmulas de gasto energético, que foram publicadas assim.',
    feminino: 'Feminino',
    masculino: 'Masculino',
    nivelDeAtividade: 'Nível de atividade',
    sedentario: 'Sedentário',
    leve: 'Leve',
    moderado: 'Moderado',
    ativo: 'Ativo',
    muitoAtivo: 'Muito ativo',
    pesoInicial: 'Peso inicial (kg)',
    metaDePesoCampo: 'Meta de peso (kg)',
    objetivo: 'Objetivo',
    metaDeKcalCampo: 'Meta de kcal',
    proteina: 'Proteína (g)',
    carbo: 'Carbo (g)',
    gordura: 'Gordura (g)',
    anotacoesPrivadas: 'Anotações privadas',
    ajudaAnotacoes: 'Só você vê. Não sai em nenhuma tela do paciente.',
    salvarFicha: 'Salvar ficha',
    cancelar: 'Cancelar',
    rotuloNascimento: 'nascimento',
    rotuloAltura: 'altura',
    rotuloSexo: 'sexo',
    rotuloAtividade: 'atividade',
    rotuloObjetivo: 'objetivo',
    nadaAnotado: 'nada anotado',
    macrosDaMeta: 'macros da meta',
    gProteina: '{n} g de proteína',
    gCarbo: '{n} g de carbo',
    gGordura: '{n} g de gordura',
    nadaDefinido: 'nada definido',
    rotuloAnotacoes: 'anotações privadas (só você vê)',
    correcoesDaIa:
      '{n} correção(ões) feitas em cima da análise de foto deste paciente. Elas alimentam a avaliação da IA.',
  },

  pacientes: {
    titulo: 'Pacientes',
    carregando: 'Carregando os seus pacientes…',
    precisaDeVoce: 'Precisa de você hoje',
    pedidosDeEntrada: {
      um: '{n} pessoa pediu para entrar com o seu código.',
      outros: '{n} pessoas pediram para entrar com o seu código.',
    },
    semResposta: {
      um: '{n} paciente com mensagem sem resposta.',
      outros: '{n} pacientes com mensagem sem resposta.',
    },
    semRegistro: {
      um: '{n} paciente sem registrar nada há dias.',
      outros: '{n} pacientes sem registrar nada há dias.',
    },
    verSoQuemPrecisa: 'Ver só quem precisa',
    procurar: 'Procurar',
    dicaProcurar: 'nome do paciente',
    filtroTodos: 'Todos',
    filtroAtencao: 'Precisam de atenção',
    filtroPendentes: 'Pedidos de entrada',
    nenhumPacienteAinda: 'Nenhum paciente ainda',
    nadaNesteFiltro: 'Nada neste filtro',
    textoSemPacientes:
      'Cadastre o primeiro paciente, ou passe o seu Código do Profissional para ele se cadastrar sozinho.',
    textoFiltroVazio: 'Troque o filtro ou limpe a busca para ver os outros.',
    /*
     * O lado direito do painel do computador antes de a pessoa escolher
     * alguém (quadro `nutri`). No celular isto não existe: lá a lista é a
     * tela inteira, e não há "lado direito" para convidar a nada.
     */
    escolhaUmPaciente: 'Escolha um paciente',
    textoEscolhaUmPaciente:
      'A ficha abre aqui, ao lado da lista. Você troca de paciente sem perder quem está esperando.',
    cadastrarPaciente: 'Cadastrar paciente',
    verTodos: 'Ver todos',
    abrirFicha: 'Abrir a ficha de {nome}',
    semObjetivo: 'sem objetivo anotado',
    pediuParaEntrar: 'pediu para entrar',
    naSemana: '{taxa}% na semana',
    /*
     * A barra de adesão é do paciente com o plano DELE. O texto diz isso de
     * propósito: nada aqui compara um paciente com outro (PRD: sem ranking,
     * sem comparação), e a lista não é ordenada por este número.
     */
    adesaoNaSemana: 'Adesão ao plano nesta semana',
    adesaoDe: 'Adesão de {nome} ao plano dele nesta semana: {taxa} por cento.',
    semAdesao: 'Sem registro nesta semana para calcular a adesão.',
    semRespostaEtiqueta: '{n} sem resposta',
    nuncaRegistrou: 'nunca registrou nada',
    ultimoRegistro: 'último registro {data}',
  },
} as const;
