import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { ItemDoTextoApi, ResultadoDoTexto } from '@/api/tipos';
import { Aviso, Botao, Campo, Cartao, Linha, Tela, Txt, Vazio } from '@/componentes/base';
import { useExigeChave } from '@/funcionalidades/conta/chave-obrigatoria';
import { ajustarGramas, emRevisao, type ItemEmRevisao } from '@/funcionalidades/fotos/revisao';
import {
  ListaEmRevisao,
  faltandoQuantidade,
} from '@/funcionalidades/revisao/lista-em-revisao';
import { useSessao, useToken } from '@/estado/sessao';
import { hoje } from '@/formato';
import { t } from '@/i18n';
import { espaco, useCores } from '@/tema';

/**
 * Registrar pelo TEXTO: "almoço: 2 conchas de feijão, 100 g de arroz".
 *
 * `POST /me/analyze-text` existia desde a Rodada 10 e nenhuma tela o chamava.
 * Ele é o caminho para quem não quer fotografar o prato — no trabalho, no
 * restaurante, com a comida já comida — e para quem fotografou e a foto não
 * deu certo.
 *
 * ===========================================================================
 * As três obrigações desta tela
 * ===========================================================================
 *
 *  1. **O aviso aparece antes de qualquer item.** O servidor manda a frase
 *     pronta (`aviso`), e ela diz o que a leitura é: uma interpretação do que
 *     foi escrito, não uma medição. Mostrar a lista primeiro e o aviso depois
 *     inverteria a ordem em que a pessoa decide confiar.
 *  2. **O que ele marcou como incerto aparece como incerto.** `incerto` e
 *     `motivoDaIncerteza` vêm por item, e valem mesmo com as calorias
 *     desligadas: a dúvida é sobre o ALIMENTO, não sobre o número.
 *  3. **O que ele não reconheceu aparece.** `naoReconhecidos` é a parte do
 *     texto que ficou de fora. Sumir com ela faria a pessoa achar que
 *     registrou o jantar inteiro quando registrou metade.
 *
 * Nada é salvo pela análise. O salvamento é `POST /me/meals/from-analysis`,
 * depois da revisão, com as duas versões (o que o leitor entendeu e o que a
 * pessoa corrigiu) — que é o par que permite medir onde o leitor erra.
 */
export default function RegistrarTexto() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const { chaves } = useSessao();
  useExigeChave(chaves?.diaryEnabled, '/(paciente)/progresso');

  const [texto, setTexto] = useState('');
  const [lendo, setLendo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoDoTexto | null>(null);
  const [estimados, setEstimados] = useState<ItemDoTextoApi[]>([]);
  const [linhas, setLinhas] = useState<ItemEmRevisao[]>([]);
  const [titulo, setTitulo] = useState('');

  async function analisar() {
    if (texto.trim().length < 2) {
      setErro(t('textoLivre.escrevaAlgo'));
      return;
    }
    setLendo(true);
    setErro(null);
    try {
      const resposta = await chamarApi<ResultadoDoTexto>('/me/analyze-text', {
        metodo: 'POST',
        token,
        corpo: { text: texto.trim() },
      });
      setResultado(resposta);
      setEstimados(resposta.items);
      setLinhas(emRevisao(resposta.items));
      setTitulo(resposta.refeicaoSugerida ?? '');
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setLendo(false);
    }
  }

  async function confirmar() {
    if (!resultado) return;
    if (linhas.length === 0) {
      setErro(t('foto.deixePeloMenosUm'));
      return;
    }
    const faltando = faltandoQuantidade(linhas);
    if (faltando.length > 0) {
      setErro(t('foto.informeGramasDe', { nomes: faltando.join(', ') }));
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      await chamarApi('/me/meals/from-analysis', {
        metodo: 'POST',
        token,
        corpo: {
          date: hoje(),
          ...(titulo.trim() ? { title: titulo.trim() } : {}),
          estimatedItems: estimados,
          items: linhas.map((linha) => linha.item),
        },
      });
      router.back();
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setSalvando(false);
    }
  }

  /**
   * A chave "mostrar calorias" é a AUSÊNCIA do campo na resposta. Com ela
   * desligada, a API devolve os itens só com nome, gramas e incerteza — e aí
   * nenhum número de energia pode aparecer nesta tela, nem como total.
   */
  const mostrarNumeros = linhas.some((linha) => linha.item.kcal !== undefined);

  /** Índice → motivo, para a lista marcar a linha incerta. */
  const incertos: Record<number, string | null> = {};
  resultado?.items.forEach((item, indice) => {
    if (item.incerto) incertos[indice] = item.motivoDaIncerteza;
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela>
        <Linha style={{ justifyContent: 'space-between' }}>
          <Txt tipo="titulo">{t('textoLivre.titulo')}</Txt>
          <Botao titulo={t('comum.cancelar')} variante="texto" onPress={() => router.back()} />
        </Linha>

        {erro ? <Aviso texto={erro} /> : null}

        {!resultado ? (
          <Cartao style={{ gap: espaco.md }}>
            <Campo
              rotulo={t('textoLivre.oQueVoceComeu')}
              valor={texto}
              onChange={setTexto}
              dica={t('textoLivre.dica')}
              multiline
            />
            <Botao
              titulo={lendo ? t('textoLivre.lendo') : t('textoLivre.analisar')}
              icone="sparkles-outline"
              carregando={lendo}
              desabilitado={texto.trim().length < 2}
              onPress={() => void analisar()}
            />
          </Cartao>
        ) : (
          <>
            {/*
              OBRIGATÓRIO e primeiro: o aviso do servidor, antes de qualquer
              item. Ele diz que isto é leitura de texto, não medição.
            */}
            <Aviso texto={resultado.aviso} tipo="atencao" />

            <Txt tipo="secao">{t('textoLivre.revisar')}</Txt>

            {linhas.length === 0 ? (
              <Vazio
                icone="help-circle-outline"
                titulo={t('textoLivre.nadaReconhecido')}
                texto={t('textoLivre.textoNadaReconhecido')}
                acao={{
                  titulo: t('textoLivre.escreverDeNovo'),
                  onPress: () => {
                    setResultado(null);
                    setLinhas([]);
                    setErro(null);
                  },
                }}
              />
            ) : (
              <ListaEmRevisao
                linhas={linhas}
                mostrarNumeros={mostrarNumeros}
                incertos={incertos}
                onMudarGramas={(indice, valor) =>
                  setLinhas((atuais) =>
                    atuais.map((linha, i) => (i === indice ? ajustarGramas(linha, valor) : linha)),
                  )
                }
                onRemover={(indice) =>
                  setLinhas((atuais) => atuais.filter((_, i) => i !== indice))
                }
              />
            )}

            {/*
              O que o leitor NÃO reconheceu. Fica depois da lista e antes do
              botão de salvar, que é onde a pessoa ainda pode decidir voltar e
              escrever de outro jeito.
            */}
            {resultado.naoReconhecidos.length > 0 ? (
              <Cartao style={{ gap: espaco.sm }}>
                <Txt tipo="corpoForte">{t('textoLivre.naoReconhecidos')}</Txt>
                <Txt tipo="legenda" cor="fraco">
                  {t('textoLivre.textoNaoReconhecidos')}
                </Txt>
                {resultado.naoReconhecidos.map((pedaco, indice) => (
                  <Linha
                    key={`${pedaco.texto}-${indice}`}
                    gap={espaco.sm}
                    style={{ alignItems: 'flex-start' }}
                  >
                    <Ionicons
                      name="remove-circle-outline"
                      size={16}
                      color={cores.textoApagado}
                      style={{ marginTop: 2 }}
                    />
                    <Txt tipo="legenda" cor="apagado" style={{ flex: 1 }}>
                      {pedaco.texto}
                    </Txt>
                  </Linha>
                ))}
              </Cartao>
            ) : null}

            {mostrarNumeros ? (
              <Cartao>
                <Txt tipo="legenda" cor="apagado">
                  {t('comum.fonteTaco')}
                </Txt>
              </Cartao>
            ) : null}

            {linhas.length > 0 ? (
              <View style={{ gap: espaco.md }}>
                <Campo
                  rotulo={t('foto.nomeDaRefeicao')}
                  valor={titulo}
                  onChange={setTitulo}
                  dica={t('foto.dicaNomeDaRefeicao')}
                />
                <Botao
                  titulo={t('textoLivre.confirmar')}
                  carregando={salvando}
                  onPress={() => void confirmar()}
                />
                <Botao
                  titulo={t('textoLivre.escreverDeNovo')}
                  variante="texto"
                  onPress={() => {
                    setResultado(null);
                    setLinhas([]);
                    setErro(null);
                  }}
                />
              </View>
            ) : null}
          </>
        )}
      </Tela>
    </SafeAreaView>
  );
}
