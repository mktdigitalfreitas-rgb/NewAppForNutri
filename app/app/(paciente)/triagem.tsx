import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi } from '@/api/cliente';
import { Aviso, Botao, Carregando, Cartao, Separador, Tela, Txt } from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { t } from '@/i18n';
import { espaco, useCores } from '@/tema';
import { Chip } from '@/ui';

const PREFIRO_NAO_RESPONDER = 'prefiro_nao_responder';

interface Pergunta {
  code: string;
  texto: string;
  opcoes: { code: string; texto: string }[];
}

interface Resposta {
  intro: string;
  questions: Pergunta[];
  answers: { questionCode: string; answerCode: string }[];
}

/**
 * As perguntas do primeiro acesso (spec 10).
 *
 * Três coisas que esta tela NÃO faz, e que são o motivo de ela existir:
 *
 *  1. **Não mostra resultado.** Nem pontuação, nem faixa, nem cor, nem a
 *     palavra "triagem" ou "risco". O paciente nunca lê um rótulo sobre si.
 *  2. **Não obriga.** "Prefiro não responder" está em todas as perguntas e
 *     "Pular" fica no rodapé. Pular não bloqueia nada no app.
 *  3. **Não inventa pergunta.** O texto vem do servidor, escrito pelo
 *     nutricionista. Com o arquivo de perguntas vazio, esta tela nunca é
 *     alcançada: `GET /me/intake` responde 404 e o layout do paciente não
 *     manda ninguém para cá.
 *
 * Falha de rede ao enviar não trava o primeiro acesso: a pessoa segue para
 * Hoje do mesmo jeito.
 */
export default function Triagem() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();

  const buscar = useCallback(() => chamarApi<Resposta>('/me/intake', { token }), [token]);
  const { dados, carregando } = useRecurso(buscar);

  const [escolhas, setEscolhas] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const [terminou, setTerminou] = useState(false);

  function paraHoje() {
    router.replace('/(paciente)');
  }

  async function enviar() {
    const answers = Object.entries(escolhas).map(([questionCode, answerCode]) => ({
      questionCode,
      answerCode,
    }));
    if (answers.length === 0) {
      paraHoje();
      return;
    }
    setEnviando(true);
    setFalhou(false);
    try {
      await chamarApi('/me/intake', { metodo: 'POST', token, corpo: { answers } });
      setTerminou(true);
    } catch {
      // Não travar o primeiro acesso por causa da rede.
      setFalhou(true);
      setTerminou(true);
    } finally {
      setEnviando(false);
    }
  }

  if (carregando) return <Carregando />;

  // Sem perguntas não há tela: quem chegar aqui por engano segue para Hoje.
  if (!dados || dados.questions.length === 0) {
    paraHoje();
    return <Carregando />;
  }

  if (terminou) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
        <Tela>
          <Txt tipo="titulo">{t('triagem.obrigado')}</Txt>
          <Txt cor="fraco">{t('triagem.textoObrigado')}</Txt>
          {falhou ? <Aviso texto={t('triagem.naoEnviou')} tipo="atencao" /> : null}
          <Aviso texto={t('triagem.avisoDeDesconforto')} tipo="atencao" />
          <Botao titulo={t('triagem.irParaHoje')} onPress={paraHoje} />
        </Tela>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela>
        <View style={{ gap: espaco.xs }}>
          <Txt tipo="titulo">{t('triagem.titulo')}</Txt>
          {dados.intro ? <Txt cor="fraco">{dados.intro}</Txt> : null}
        </View>

        {dados.questions.map((pergunta, indice) => (
          <Cartao key={pergunta.code} style={{ gap: espaco.md }}>
            {indice > 0 ? <Separador /> : null}
            <Txt tipo="corpoForte">{pergunta.texto}</Txt>
            <View style={{ gap: espaco.sm }}>
              {pergunta.opcoes.map((opcao) => (
                <Chip
                  key={opcao.code}
                  texto={opcao.texto}
                  selecionado={escolhas[pergunta.code] === opcao.code}
                  onPress={() =>
                    setEscolhas((atuais) => ({ ...atuais, [pergunta.code]: opcao.code }))
                  }
                />
              ))}
              {/* Em TODAS as perguntas, e visível — não escondido num canto. */}
              <Chip
                texto={t('triagem.prefiroNaoResponder')}
                selecionado={escolhas[pergunta.code] === PREFIRO_NAO_RESPONDER}
                onPress={() =>
                  setEscolhas((atuais) => ({ ...atuais, [pergunta.code]: PREFIRO_NAO_RESPONDER }))
                }
              />
            </View>
          </Cartao>
        ))}

        <Botao
          titulo={t('triagem.concluir')}
          onPress={() => void enviar()}
          carregando={enviando}
        />
        <Botao titulo={t('triagem.pular')} variante="texto" onPress={paraHoje} />
      </Tela>
    </SafeAreaView>
  );
}
