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
  comum: {
    voltar: 'Voltar',
    tentarDeNovo: 'Tentar de novo',
    email: 'E-mail',
    senha: 'Senha',
    dicaEmailGenerico: 'voce@exemplo.com',
    dicaNomeCompleto: 'Nome e sobrenome',
    dicaSenhaMinima: 'pelo menos 6 caracteres',
    ajudaSenhaUnica: 'Escolha uma senha que você não use em outro lugar.',
    seuNome: 'Seu nome',
    ola: 'Olá',
    olaNome: 'Olá, {nome}',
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
    dicaPin: '0000',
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
    rotuloAtual: 'Senha atual',
    dicaAtual: 'a que você acabou de usar',
    rotuloNova: 'Nova senha',
    rotuloRepetida: 'Repita a nova senha',
    naoConferem: 'As duas senhas novas não são iguais. Confira e tente de novo.',
    salvar: 'Salvar e continuar',
    sairDaConta: 'Sair desta conta',
  },

  hoje: {
    naoCarregou: 'Não conseguimos carregar o seu dia.',
    diasSeguidos: { um: '{n} dia seguido', outros: '{n} dias seguidos' },
    seuDia: 'Seu dia',
    refeicoesDoPlano: 'refeições do plano',
    kcalRegistradas: 'kcal registradas',
    metaDoDia: 'Meta do dia',
    planoDeHoje: 'Plano de hoje',
    semPlano:
      'O seu nutricionista ainda não montou o plano. Assim que ele montar, ele aparece aqui.',
    kcalPrevistas: '{kcal} kcal previstas',
    marcarComoFeita: 'Marcar {refeicao} como feita',
    desmarcar: 'Desmarcar {refeicao}',
    tirarFoto: 'Tirar foto',
    registrar: 'Registrar',
    registradoHoje: 'Registrado hoje',
    doSeuNutricionista: 'do seu nutricionista',
    rotina: 'Rotina',
    metaDaTarefa: 'meta: {valor}',
    peso: 'Peso',
    pesoEm: 'em {data}',
    semPeso: 'Você ainda não registrou nenhum peso.',
    diaAnterior: 'Dia anterior',
    voltarParaHoje: 'Voltar para hoje',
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
    cadastrarPaciente: 'Cadastrar paciente',
    verTodos: 'Ver todos',
    abrirFicha: 'Abrir a ficha de {nome}',
    semObjetivo: 'sem objetivo anotado',
    pediuParaEntrar: 'pediu para entrar',
    naSemana: '{taxa}% na semana',
    semRespostaEtiqueta: '{n} sem resposta',
    nuncaRegistrou: 'nunca registrou nada',
    ultimoRegistro: 'último registro {data}',
  },
} as const;
