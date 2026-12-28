/**
 * Catálogo de textos em português do Brasil.
 *
 * É a LÍNGUA DE REFERÊNCIA: o tipo `Chave` do `index.ts` é derivado deste
 * objeto, então toda chave usada no app tem de existir aqui, e o TypeScript
 * reprova um `t('tela.inexistente')` antes de o app rodar. Um idioma novo
 * copia este arquivo e traduz os valores, sem mexer em nenhuma tela.
 *
 * Como escrever:
 * - agrupado por tela ou por assunto, nunca uma lista plana de 400 chaves;
 * - `{variavel}` marca o que é interpolado em tempo de execução;
 * - a chave descreve o PAPEL do texto (`entrar.subtitulo`), não o texto em si,
 *   para a tradução poder mudar a frase sem renomear a chave.
 */
export const ptBR = {
  comum: {
    entrar: 'Entrar',
    sair: 'Sair',
    salvar: 'Salvar',
    cancelar: 'Cancelar',
    voltar: 'Voltar',
    carregando: 'Carregando…',
    tentarDeNovo: 'Tentar de novo',
    email: 'E-mail',
    senha: 'Senha',
    nome: 'Nome',
  },

  entrada: {
    entrar: {
      titulo: 'Entrar',
      subtitulo: 'Acompanhamento nutricional com o seu nutricionista.',
      dicaEmail: 'voce@exemplo.com',
      dicaSenha: 'a sua senha',
      primeiraVez: 'Primeira vez aqui?',
      tenhoCodigo: 'Tenho um Código do Profissional',
      souNutricionista: 'Sou nutricionista e quero criar minha conta',
    },
    codigo: {
      titulo: 'Entrar com código',
      subtitulo:
        'O seu nutricionista te passou um código e um PIN. Com eles o app já abre com o seu plano.',
      rotuloCodigo: 'Código do Profissional',
      rotuloPin: 'PIN',
      rotuloNome: 'Seu nome',
      dicaNome: 'como você quer ser chamado',
      acao: 'Entrar com o código',
      ajuda: 'Não tem código? Peça ao seu nutricionista.',
      voltarParaEntrar: 'Já tenho e-mail e senha',
    },
    cadastro: {
      titulo: 'Criar conta de nutricionista',
      subtitulo: 'A conta é sua: os pacientes entram pelo código que você gera.',
      dicaNome: 'Dra. Ana Souza',
      dicaEmail: 'voce@consultorio.com.br',
      dicaSenha: 'pelo menos 8 caracteres',
      acao: 'Criar conta',
      jaTenhoConta: 'Já tenho conta',
    },
    trocarSenha: {
      titulo: 'Escolha uma senha',
      subtitulo: 'A senha temporária serve só para a primeira entrada.',
      rotuloAtual: 'Senha atual',
      rotuloNova: 'Nova senha',
      rotuloConfirmar: 'Repita a nova senha',
      naoConfere: 'As duas senhas não são iguais.',
      acao: 'Salvar senha',
    },
  },

  paciente: {
    hoje: {
      titulo: 'Hoje',
      planoDoDia: 'Plano do dia',
      rotina: 'Rotina',
      resumo: 'Resumo do dia',
      semPlano: 'O seu nutricionista ainda não montou o seu plano.',
      semRotina: 'Nenhuma tarefa de rotina por enquanto.',
      fiz: 'Fiz ✓',
      desfazer: 'Desfazer',
      registrar: 'Registrar refeição',
    },
  },

  nutricionista: {
    pacientes: {
      titulo: 'Pacientes',
      buscar: 'Buscar paciente',
      novoPaciente: 'Novo paciente',
      vazio: 'Você ainda não tem pacientes. Crie o primeiro.',
      semResultado: 'Nenhum paciente com esse nome.',
      naoLidas: '{n} não lidas',
      semRegistroHa: 'sem registro há {dias} dias',
    },
  },
} as const;
