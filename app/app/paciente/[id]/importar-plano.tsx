import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { ImportacaoDePlano } from '@/api/tipos';
import { Aviso, Botao, Carregando, Cartao, Etiqueta, Linha, Tela, Txt, Vazio } from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { escolherPdf, TETO_DO_ARQUIVO } from '@/funcionalidades/plano/escolher-pdf';
import { resumoDaImportacao } from '@/funcionalidades/plano/importacao';
import { dataHoraCurta } from '@/formato';
import { t } from '@/i18n';
import { espaco, useCores } from '@/tema';

interface Resposta {
  importacoes: ImportacaoDePlano[];
}

/**
 * Importar o plano de um PDF — a porta de entrada.
 *
 * ===========================================================================
 * O caminho inteiro, e onde esta tela fica nele
 * ===========================================================================
 *
 *   escolher o arquivo  →  **esta tela**
 *   ver o rascunho      →  `importacao/[importId].tsx`
 *   revisar             →  a mesma, com o filtro de pendências
 *   publicar/descartar  →  a mesma
 *
 * As sete rotas de `plan-imports` existiam desde a Rodada 11 e nenhuma tela
 * as chamava: para o dono, a função não existia. É este par de telas que a
 * faz existir.
 *
 * **Dois tipos de arquivo, e eles são documentos diferentes.** O PLANO é a
 * lista de refeições; a EXPLICAÇÃO é o documento à parte, com a justificativa
 * e os totais do dia — e vira o botão "Conclusão" no app do paciente. O
 * servidor os lê com leitores diferentes, então quem escolhe é a pessoa,
 * antes de enviar. Adivinhar pelo conteúdo seria transcrever a explicação
 * como se fosse plano, que é exatamente o erro que o 422
 * `plano_nao_reconhecido` existe para evitar.
 *
 * **Nada do que sai daqui vale.** O resultado é sempre rascunho; só a
 * aprovação, na outra tela, põe o plano em vigor.
 */
export default function ImportarPlano() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const { id } = useLocalSearchParams<{ id: string }>();

  const buscar = useCallback(
    () => chamarApi<Resposta>(`/patients/${id}/plan-imports`, { token }),
    [token, id],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  const [enviando, setEnviando] = useState<'plano' | 'explicacao' | null>(null);
  const [erroDoEnvio, setErroDoEnvio] = useState<string | null>(null);
  const [recado, setRecado] = useState<string | null>(null);

  async function enviar(kind: 'plano' | 'explicacao') {
    setErroDoEnvio(null);
    setRecado(null);
    let escolhido;
    try {
      escolhido = await escolherPdf();
    } catch {
      setErroDoEnvio(t('importacao.naoDeuParaLer'));
      return;
    }
    if (escolhido.tipo === 'cancelado') return;
    if (escolhido.tipo === 'nao_e_pdf') {
      setErroDoEnvio(t('importacao.naoEUmPdf'));
      return;
    }
    if (escolhido.tipo === 'ilegivel') {
      setErroDoEnvio(t('importacao.naoDeuParaLer'));
      return;
    }
    if (escolhido.tipo === 'grande') {
      setErroDoEnvio(
        t('importacao.arquivoGrande', {
          mb: Math.round(escolhido.bytes / 1024 / 1024),
          limite: TETO_DO_ARQUIVO / 1024 / 1024,
        }),
      );
      return;
    }

    setEnviando(kind);
    try {
      const resposta = await chamarApi<{ importacao: ImportacaoDePlano }>(
        `/patients/${id}/plan-imports`,
        {
          metodo: 'POST',
          token,
          // Ler um PDF de várias páginas passa dos 12 s padrão com folga.
          tempoLimite: 90,
          corpo: { fileName: escolhido.nome, fileBase64: escolhido.base64, kind },
        },
      );
      await recarregar();
      setRecado(t('importacao.enviado'));
      // Direto para a revisão: o rascunho não serve para nada parado numa
      // lista, e quem acabou de enviar quer ver o que saiu.
      router.push(`/paciente/${id}/importacao/${resposta.importacao.id}`);
    } catch (e) {
      // Inclui os 422 honestos do servidor: PDF protegido, miolo em imagem,
      // plano não reconhecido. A mensagem dele diz o que fazer, então ela
      // aparece como está.
      setErroDoEnvio(mensagemDoErro(e));
    } finally {
      setEnviando(null);
    }
  }

  if (carregando && !dados) return <Carregando />;

  const importacoes = dados?.importacoes ?? [];
  const rascunhos = importacoes.filter((i) => i.status === 'rascunho');
  const resto = importacoes.filter((i) => i.status !== 'rascunho');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela comBarraDeAbas={false} atualizando={atualizando} onAtualizar={recarregar}>
        <Botao
          titulo={t('ficha.voltarParaFicha')}
          variante="texto"
          icone="chevron-back"
          onPress={() => router.back()}
          style={{ alignSelf: 'flex-start' }}
        />
        <Txt tipo="titulo">{t('importacao.titulo')}</Txt>

        {erro ? <Aviso texto={erro} /> : null}
        {erroDoEnvio ? <Aviso texto={erroDoEnvio} /> : null}
        {recado ? <Aviso texto={recado} tipo="ok" /> : null}

        <Cartao style={{ gap: espaco.md }}>
          <Botao
            titulo={enviando === 'plano' ? t('importacao.enviando') : t('importacao.escolherPlano')}
            icone="document-attach-outline"
            carregando={enviando === 'plano'}
            desabilitado={enviando !== null}
            onPress={() => void enviar('plano')}
          />
          <Botao
            titulo={
              enviando === 'explicacao'
                ? t('importacao.enviando')
                : t('importacao.escolherExplicacao')
            }
            variante="secundario"
            icone="reader-outline"
            carregando={enviando === 'explicacao'}
            desabilitado={enviando !== null}
            onPress={() => void enviar('explicacao')}
          />
          <Txt tipo="legenda" cor="apagado">
            {t('importacao.oQueEAExplicacao')}
          </Txt>
        </Cartao>

        {importacoes.length === 0 ? (
          <Vazio
            icone="document-text-outline"
            titulo={t('importacao.semArquivo')}
            texto={t('importacao.textoSemArquivo')}
          />
        ) : null}

        {rascunhos.length > 0 ? (
          <View style={{ gap: espaco.md }}>
            <Txt tipo="secao">{t('importacao.rascunhos')}</Txt>
            {rascunhos.map((importacao) => (
              <CartaoDaImportacao
                key={importacao.id}
                importacao={importacao}
                onAbrir={() => router.push(`/paciente/${id}/importacao/${importacao.id}`)}
              />
            ))}
          </View>
        ) : null}

        {resto.length > 0 ? (
          <View style={{ gap: espaco.md }}>
            <Txt tipo="secao">{t('importacao.jaPublicados')}</Txt>
            {resto.map((importacao) => (
              <CartaoDaImportacao
                key={importacao.id}
                importacao={importacao}
                onAbrir={() => router.push(`/paciente/${id}/importacao/${importacao.id}`)}
              />
            ))}
          </View>
        ) : null}
      </Tela>
    </SafeAreaView>
  );
}

function CartaoDaImportacao({
  importacao,
  onAbrir,
}: {
  importacao: ImportacaoDePlano;
  onAbrir: () => void;
}) {
  const cores = useCores();
  const rascunho = importacao.status === 'rascunho';

  return (
    <Cartao onPress={onAbrir} style={{ gap: espaco.sm }}>
      <Linha style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: espaco.hair }}>
          <Txt tipo="corpoForte" numberOfLines={2}>
            {importacao.arquivo.nome}
          </Txt>
          <Txt tipo="legenda" cor="fraco">
            {resumoDaImportacao(importacao)}
          </Txt>
          <Txt tipo="legenda" cor="apagado">
            {t('importacao.paginas', { n: importacao.arquivo.paginas })} ·{' '}
            {dataHoraCurta(importacao.criadoEm)}
          </Txt>
        </View>
        {/*
          O estado em PALAVRA. "Rascunho" em âmbar e "publicado" em neutro, e
          nunca só a cor: a diferença entre um plano que vale e um que não
          vale é a informação mais importante desta lista.
        */}
        <Etiqueta
          texto={t(
            rascunho
              ? 'importacao.statusRascunho'
              : importacao.status === 'aprovado'
                ? 'importacao.statusAprovado'
                : 'importacao.statusDescartado',
          )}
          cor={rascunho ? cores.aviso : cores.textoApagado}
          fundo={rascunho ? cores.avisoFraco : cores.neutroFraco}
        />
      </Linha>

      {importacao.avisos.length > 0 ? (
        <Linha gap={espaco.sm} style={{ alignItems: 'flex-start' }}>
          <Ionicons
            name="alert-circle-outline"
            size={16}
            color={cores.alerta}
            style={{ marginTop: 2 }}
          />
          <Txt tipo="legenda" style={{ color: cores.alerta, flex: 1 }}>
            {importacao.avisos[0]!.mensagem}
          </Txt>
        </Linha>
      ) : null}

      <Botao
        titulo={rascunho ? t('importacao.revisar') : t('importacao.comoFicou')}
        variante="texto"
        icone="chevron-forward"
        onPress={onAbrir}
      />
    </Cartao>
  );
}
