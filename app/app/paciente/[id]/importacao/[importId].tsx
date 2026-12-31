import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { FichaCompleta, ImportacaoDePlano } from '@/api/tipos';
import { Aviso, Botao, Carregando, Cartao, Linha, Tela, Txt } from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { abrirPdfDaImportacao } from '@/funcionalidades/plano/abrir-pdf';
import {
  blocosDoRascunho,
  pendenciasDoRascunho,
  podePublicar,
  somentePendentes,
  type BlocoDoRascunho,
} from '@/funcionalidades/plano/importacao';
import { t } from '@/i18n';
import {
  BlocoDeRevisao,
  ConferenciaDeDestinatario,
  Segmento,
  TarjaDeRascunho,
  TrechoOriginal,
  textoDoEquivalente,
} from '@/ui';
import { espaco, useCores } from '@/tema';

interface Resposta {
  importacao: ImportacaoDePlano;
  paciente: FichaCompleta;
}

/**
 * A revisão do rascunho — o passo que impede um plano chutado de virar comida.
 *
 * ===========================================================================
 * Por que a revisão é a experiência, e não a confirmação dela
 * ===========================================================================
 *
 * O importador é uma heurística de texto sobre o PDF de UM consultório. O
 * próximo PDF será diferente. Um importador que aplicasse direto estaria
 * apostando a comida de um paciente numa expressão regular — e, num dia
 * corrido, alguém aprovaria um plano vazio sem olhar.
 *
 * Daí o desenho desta tela:
 *
 *  - a **tarja** diz, antes de tudo, que nada disto vale ainda, e quantas
 *    coisas pedem conferência;
 *  - a **conferência de destinatário** compara o nome do PDF com o da ficha,
 *    porque importar o plano de outra pessoa é o erro mais caro aqui — e o
 *    mais fácil de cometer com dois PDFs abertos;
 *  - cada refeição vem com **o trecho original do arquivo colado embaixo**,
 *    para a conferência ser contra a fonte e não contra a memória;
 *  - o que o leitor **não entendeu aparece**, separado e dito por extenso,
 *    em vez de sumir.
 *
 * O filtro "só o que preciso conferir" existe para o plano grande: quatro
 * variantes de quatro refeições são dezesseis cartões, e rolar dezesseis para
 * achar os dois com problema é como a pessoa deixa de revisar.
 */
export default function RevisarImportacao() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const { id, importId } = useLocalSearchParams<{ id: string; importId: string }>();

  const buscar = useCallback(async (): Promise<Resposta> => {
    const [importacao, paciente] = await Promise.all([
      chamarApi<{ importacao: ImportacaoDePlano }>(
        `/patients/${id}/plan-imports/${importId}`,
        { token },
      ),
      chamarApi<{ patient: FichaCompleta }>(`/patients/${id}`, { token }),
    ]);
    return { importacao: importacao.importacao, paciente: paciente.patient };
  }, [token, id, importId]);

  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  const [soPendentes, setSoPendentes] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erroDaAcao, setErroDaAcao] = useState<string | null>(null);
  const [recado, setRecado] = useState<string | null>(null);
  const [confirmandoDescarte, setConfirmandoDescarte] = useState(false);

  async function publicar() {
    if (!dados) return;
    setOcupado(true);
    setErroDaAcao(null);
    try {
      /*
        Corpo vazio de propósito: o servidor aprova o rascunho que ESTÁ
        gravado. Esta tela confere e não edita, então mandar de volta o que
        ela recebeu só criaria a chance de mandar diferente.
      */
      await chamarApi(`/patients/${id}/plan-imports/${importId}/aprovar`, {
        metodo: 'POST',
        token,
        corpo: {},
        tempoLimite: 60,
      });
      await recarregar();
      setRecado(
        t(
          dados.importacao.tipo === 'explicacao'
            ? 'importacao.conclusaoPublicada'
            : 'importacao.publicado',
        ),
      );
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
    } finally {
      setOcupado(false);
    }
  }

  async function descartar() {
    setOcupado(true);
    setErroDaAcao(null);
    try {
      await chamarApi(`/patients/${id}/plan-imports/${importId}`, { metodo: 'DELETE', token });
      router.back();
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
      setOcupado(false);
    }
  }

  async function verArquivo() {
    setErroDaAcao(null);
    try {
      await abrirPdfDaImportacao(id, Number(importId), token);
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
    }
  }

  if (carregando && !dados) return <Carregando />;

  const importacao = dados?.importacao;
  const todos = blocosDoRascunho(importacao?.rascunho ?? null);
  const blocos = soPendentes ? somentePendentes(todos) : todos;
  const pendencias = pendenciasDoRascunho(importacao?.rascunho ?? null);
  const ehRascunho = importacao?.status === 'rascunho';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela comBarraDeAbas={false} atualizando={atualizando} onAtualizar={recarregar}>
        <Botao
          titulo={t('comum.voltar')}
          variante="texto"
          icone="chevron-back"
          onPress={() => router.back()}
          style={{ alignSelf: 'flex-start' }}
        />
        <Txt tipo="titulo" numberOfLines={2}>
          {importacao?.arquivo.nome ?? t('importacao.titulo')}
        </Txt>

        {erro ? <Aviso texto={erro} /> : null}
        {erroDaAcao ? <Aviso texto={erroDaAcao} /> : null}
        {recado ? <Aviso texto={recado} tipo="ok" /> : null}

        {/* Antes de qualquer conteúdo: isto ainda não vale. */}
        {ehRascunho ? <TarjaDeRascunho quantosPendentes={pendencias} /> : null}

        {/*
          O nome do PDF contra o nome da ficha. O componente decide sozinho o
          tom — igual, parecido ou diferente — e só oferece o botão de trocar
          de ficha quando há do que desconfiar.
        */}
        {importacao?.documento?.pacienteNoDocumento && dados ? (
          <ConferenciaDeDestinatario
            nomeNoArquivo={importacao.documento.pacienteNoDocumento}
            nomeDoPaciente={dados.paciente.name}
            idadeNoArquivo={
              importacao.documento.idadeNoDocumento != null
                ? t('importacao.anosNoArquivo', { n: importacao.documento.idadeNoDocumento })
                : null
            }
            emitidoPor={
              [importacao.documento.consultorio, importacao.documento.profissionalQueAssina]
                .filter(Boolean)
                .join(' · ') || null
            }
            onTrocarDePaciente={
              ehRascunho ? () => router.push('/(nutricionista)/index') : undefined
            }
          />
        ) : null}

        <Botao
          titulo={t('importacao.verArquivo')}
          variante="secundario"
          icone="open-outline"
          onPress={() => void verArquivo()}
        />

        {/* A conclusão importada: o que vai virar o botão do paciente. */}
        {importacao?.conclusao ? (
          <Cartao style={{ gap: espaco.sm }}>
            <Txt tipo="secao">{t('plano.conclusao')}</Txt>
            {importacao.conclusao.paragrafos.map((paragrafo, indice) => (
              <Txt key={indice} cor="fraco">
                {paragrafo}
              </Txt>
            ))}
            {importacao.conclusao.faltando.length > 0 ? (
              <Txt tipo="legenda" cor="apagado">
                {importacao.conclusao.faltando.join(' · ')}
              </Txt>
            ) : null}
          </Cartao>
        ) : null}

        {todos.length > 0 ? (
          <>
            <Segmento
              opcoes={[
                { chave: 'tudo', rotulo: t('importacao.comoFicou') },
                { chave: 'pendentes', rotulo: t('importacao.soPendentes') },
              ]}
              escolhida={soPendentes ? 'pendentes' : 'tudo'}
              onEscolher={(chave) => setSoPendentes(chave === 'pendentes')}
            />
            {blocos.length === 0 ? (
              <Aviso texto={t('importacao.tudoConferido')} tipo="ok" />
            ) : null}
            {blocos.map((bloco) => (
              <BlocoDeRevisao
                key={bloco.id}
                bloco={{
                  id: bloco.id,
                  titulo: bloco.titulo,
                  original: bloco.original,
                  confianca: bloco.confianca,
                  observacao: bloco.observacao,
                  entendido: <LinhasDoBloco bloco={bloco} />,
                }}
              />
            ))}
          </>
        ) : null}

        {/*
          Os trechos que ficaram de fora. Eles NÃO viram item nenhum e não vão
          para o paciente — e é justamente por isso que precisam aparecer: a
          nutricionista é quem decide se algum deles era comida.
        */}
        {importacao && importacao.naoEntendido.length > 0 ? (
          <Cartao style={{ gap: espaco.md }}>
            <Txt tipo="secao">{t('importacao.trechosDeFora')}</Txt>
            <Txt tipo="legenda" cor="fraco">
              {t('importacao.textoTrechosDeFora')}
            </Txt>
            {importacao.naoEntendido.map((trecho, indice) => (
              <View key={indice} style={{ gap: espaco.hair }}>
                <TrechoOriginal texto={trecho.trecho} />
                <Txt tipo="legenda" cor="apagado">
                  {t('importacao.pagina', { n: trecho.pagina })} · {trecho.motivo}
                </Txt>
              </View>
            ))}
          </Cartao>
        ) : null}

        {ehRascunho && importacao ? (
          <View style={{ gap: espaco.md }}>
            {podePublicar(importacao) ? (
              <Botao
                titulo={ocupado ? t('importacao.publicando') : t('importacao.publicar')}
                icone="checkmark"
                carregando={ocupado}
                onPress={() => void publicar()}
              />
            ) : (
              <Aviso texto={t('importacao.nadaParaPublicar')} tipo="atencao" />
            )}

            {confirmandoDescarte ? (
              <Cartao style={{ gap: espaco.md }}>
                <Txt tipo="corpoForte">{t('importacao.confirmarDescarte')}</Txt>
                <Txt tipo="legenda" cor="fraco">
                  {t('importacao.textoConfirmarDescarte')}
                </Txt>
                <Linha gap={espaco.sm}>
                  <Botao
                    titulo={t('importacao.manter')}
                    variante="secundario"
                    onPress={() => setConfirmandoDescarte(false)}
                  />
                  <Botao
                    titulo={t('importacao.descartar2')}
                    variante="perigo"
                    carregando={ocupado}
                    onPress={() => void descartar()}
                  />
                </Linha>
              </Cartao>
            ) : (
              <Botao
                titulo={t('importacao.descartar')}
                variante="texto"
                icone="trash-outline"
                onPress={() => setConfirmandoDescarte(true)}
              />
            )}
          </View>
        ) : null}
      </Tela>
    </SafeAreaView>
  );
}

/**
 * As linhas de uma refeição, com TODOS os equivalentes à vista.
 *
 * Aqui, e só aqui, o "paredão" é o certo: quem revisa precisa conferir cada
 * alternativa contra o PDF, e esconder cinco delas atrás de um toque
 * transformaria a revisão numa amostragem. No app do paciente vale o
 * contrário, e é o que `EscolhaDeEquivalentes` faz.
 */
function LinhasDoBloco({ bloco }: { bloco: BlocoDoRascunho }) {
  const cores = useCores();
  return (
    <View style={{ gap: espaco.sm }}>
      {bloco.linhas.map((linha) => (
        <View key={linha.item.id} style={{ gap: espaco.hair }}>
          {linha.secao ? (
            <Txt tipo="micro" cor="apagado">
              {linha.secao.toUpperCase()}
            </Txt>
          ) : null}
          {linha.item.equivalentes.length === 0 ? (
            <Linha gap={espaco.sm} style={{ alignItems: 'flex-start' }}>
              <Ionicons
                name="help-circle-outline"
                size={16}
                color={cores.aviso}
                style={{ marginTop: 2 }}
              />
              <Txt tipo="legenda" style={{ color: cores.aviso, flex: 1 }}>
                {linha.original}
              </Txt>
            </Linha>
          ) : (
            linha.item.equivalentes.map((equivalente, indice) => (
              <Txt key={equivalente.id} tipo="legenda" cor={indice === 0 ? undefined : 'fraco'}>
                {indice === 0 ? '• ' : '   ou '}
                {textoDoEquivalente(equivalente)}
              </Txt>
            ))
          )}
        </View>
      ))}
      {bloco.notas.map((nota, indice) => (
        <Txt key={indice} tipo="legenda" cor="apagado">
          {nota}
        </Txt>
      ))}
    </View>
  );
}
