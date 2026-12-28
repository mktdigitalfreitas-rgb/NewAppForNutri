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
