import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { chamarApi, ErroDaApi } from '@/api/cliente';
import { Aviso, Botao, Cartao, Separador, Txt } from '@/componentes/base';
import { useToken } from '@/estado/sessao';
import { dataCurta } from '@/formato';
import { espaco } from '@/tema';

interface RespostaDaTriagem {
  answered: boolean;
  answers: {
    questionCode: string;
    question: string;
    answerCode: string;
    /** `null` quando o paciente escolheu "Prefiro não responder". */
    answer: string | null;
    createdAt: string;
  }[];
  suggestHideNumbers: boolean;
}

/**
 * "Respostas do primeiro acesso" na ficha do paciente (spec 10).
 *
 * **Não renderiza nada** quando `GET /patients/:id/intake` devolve 404 — que é
 * o que acontece enquanto o arquivo de perguntas do servidor estiver vazio.
 * É a outra metade da regra inegociável da decisão §23: o bloco não aparece
 * na ficha, em vez de aparecer vazio dizendo "nada aqui".
 *
 * O que ele mostra são as respostas LITERAIS. Não há escore, faixa, cor nem
 * semáforo: a sugestão é uma frase e dois botões, e quem decide é sempre o
 * profissional — o app nunca muda uma chave sozinho.
 */
export function BlocoDaTriagem({
  pacienteId,
  aoMudarChaves,
}: {
  pacienteId: string | number;
  /** Chamada depois de aceitar a sugestão, para a ficha recarregar. */
  aoMudarChaves: () => void;
}) {
  const token = useToken();
  const [dados, setDados] = useState<RespostaDaTriagem | null>(null);
  const [desligada, setDesligada] = useState(false);
  const [aplicando, setAplicando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    chamarApi<RespostaDaTriagem>(`/patients/${pacienteId}/intake`, { token })
      .then((r) => {
        if (vivo) setDados(r);
      })
      .catch((e: unknown) => {
        // 404 = função desligada no servidor, ou ficha que não é deste
        // profissional. Nos dois casos: nada na tela.
        if (vivo && e instanceof ErroDaApi && e.status === 404) setDesligada(true);
      });
    return () => {
      vivo = false;
    };
  }, [pacienteId, token]);

  if (desligada || !dados) return null;

  async function aceitarSugestao() {
    setAplicando(true);
    setErro(null);
    try {
      await chamarApi(`/patients/${pacienteId}/settings`, {
        metodo: 'PATCH',
        token,
        corpo: { showCalories: false, showWeight: false },
      });
      aoMudarChaves();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para mudar as chaves agora.');
    } finally {
      setAplicando(false);
    }
  }

  return (
    <Cartao style={{ gap: espaco.md }}>
      <Txt tipo="secao">Respostas do primeiro acesso</Txt>

      {!dados.answered ? (
        <Txt cor="fraco">
          Este paciente não respondeu. Você pode perguntar na conversa, quando fizer sentido.
        </Txt>
      ) : (
        <View style={{ gap: espaco.md }}>
          {dados.answers.map((resposta) => (
            <View key={resposta.questionCode} style={{ gap: espaco.hair }}>
              <Txt tipo="legenda" cor="apagado">
                {resposta.question}
              </Txt>
              <Txt tipo="corpoForte">{resposta.answer ?? 'Preferiu não responder'}</Txt>
            </View>
          ))}
          {dados.answers[0] ? (
            <Txt tipo="legenda" cor="apagado">
              Respondido em {dataCurta(dados.answers[0].createdAt)}
            </Txt>
          ) : null}
        </View>
      )}

      {dados.suggestHideNumbers ? (
        <View style={{ gap: espaco.sm }}>
          <Separador />
          <Txt cor="fraco">
            Considere desligar “mostrar calorias” e “mostrar peso” para este paciente. A decisão é
            sua; o app não muda nada sozinho.
          </Txt>
          {erro ? <Aviso texto={erro} /> : null}
          <Botao
            titulo="Desligar calorias e peso"
            variante="secundario"
            carregando={aplicando}
            onPress={() => void aceitarSugestao()}
          />
        </View>
      ) : null}
    </Cartao>
  );
}
