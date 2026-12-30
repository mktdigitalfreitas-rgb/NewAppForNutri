import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import { Aviso, Botao, Campo, Cartao, Linha, Tela, Txt } from '@/componentes/base';
import { CartaoDeAutomacoes } from '@/funcionalidades/automacoes/cartao-automacoes';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { t } from '@/i18n';
import { BotaoDeAjustes } from '@/ui';
import { espaco, raio, useCores } from '@/tema';

interface Codigo {
  code: string;
  pin: string;
}

interface RespostaPronta {
  id: number;
  body: string;
}

/**
 * Ferramentas do profissional: o Código do Profissional e as respostas
 * prontas.
 *
 * O código vem com um PIN, e os dois são ditos em separado de propósito: o
 * código pode ir num post do Instagram, o PIN vai no privado. Só o par serve
 * para alguém se cadastrar na sua carteira.
 */
export default function Ferramentas() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();

  const buscarCodigo = useCallback(
    () => chamarApi<Codigo>('/invite-code', { token }),
    [token],
  );
  const codigo = useRecurso(buscarCodigo);

  const buscarRespostas = useCallback(
    () => chamarApi<{ quickReplies: RespostaPronta[] }>('/quick-replies', { token }),
    [token],
  );
  const respostas = useRecurso(buscarRespostas);

  const [recado, setRecado] = useState<string | null>(null);
  const [erroDaAcao, setErroDaAcao] = useState<string | null>(null);
  const [trocando, setTrocando] = useState(false);
  const [confirmandoTroca, setConfirmandoTroca] = useState(false);

  const [editando, setEditando] = useState(false);
  const [textos, setTextos] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);

  async function copiar(texto: string, oQue: string) {
    await Clipboard.setStringAsync(texto);
    setRecado(t('ferramentas.copiado', { oQue }));
  }

  async function trocarCodigo() {
    setTrocando(true);
    setErroDaAcao(null);
    try {
      await chamarApi<Codigo>('/invite-code/rotate', { metodo: 'POST', token });
      await codigo.recarregar();
      setConfirmandoTroca(false);
      setRecado(t('ferramentas.codigoNovoGerado'));
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
    } finally {
      setTrocando(false);
    }
  }

  function abrirEdicaoDasRespostas() {
    setTextos((respostas.dados?.quickReplies ?? []).map((resposta) => resposta.body));
    setEditando(true);
    setRecado(null);
    setErroDaAcao(null);
  }

  async function salvarRespostas() {
    setSalvando(true);
    setErroDaAcao(null);
    try {
      const bodies = textos.map((texto) => texto.trim()).filter((texto) => texto.length > 0);
      await chamarApi('/quick-replies', { metodo: 'PUT', token, corpo: { bodies } });
      await respostas.recarregar();
      setEditando(false);
      setRecado(t('ferramentas.respostasSalvas'));
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela
        atualizando={codigo.atualizando || respostas.atualizando}
        onAtualizar={() => {
          void codigo.recarregar();
          void respostas.recarregar();
        }}
      >
        <Linha style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Txt tipo="titulo" style={{ flexShrink: 1 }} numberOfLines={1}>
            {t('ferramentas.titulo')}
          </Txt>
          <BotaoDeAjustes
            rotulo={t('ajustes.abrir')}
            onPress={() => router.push('/(nutricionista)/ajustes')}
          />
        </Linha>
        {codigo.erro ? <Aviso texto={codigo.erro} /> : null}
        {erroDaAcao ? <Aviso texto={erroDaAcao} /> : null}
        {recado ? <Aviso texto={recado} tipo="ok" /> : null}

        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="secao">{t('ferramentas.codigoDoProfissional')}</Txt>
          <Txt tipo="legenda" cor="fraco">
            {t('ferramentas.explicacaoDoCodigo')}
          </Txt>

          <View style={{ gap: espaco.sm }}>
            <View
              style={{
                backgroundColor: cores.principalFraco,
                borderRadius: raio.md,
                padding: espaco.lg,
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Txt tipo="legenda" cor="apagado">{t('ferramentas.rotuloCodigo')}</Txt>
              <Txt tipo="numero" cor="principal">{codigo.dados?.code ?? '—'}</Txt>
            </View>
            <View
              style={{
                backgroundColor: cores.neutroFraco,
                borderRadius: raio.md,
                padding: espaco.lg,
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Txt tipo="legenda" cor="apagado">{t('ferramentas.rotuloPin')}</Txt>
              <Txt tipo="numero">{codigo.dados?.pin ?? '—'}</Txt>
            </View>
          </View>

          <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
            <Botao
              titulo={t('ferramentas.copiarCodigo')}
              variante="secundario"
              icone="copy-outline"
              onPress={() => void copiar(codigo.dados?.code ?? '', t('ferramentas.codigoDoProfissional'))}
              desabilitado={!codigo.dados}
            />
            <Botao
              titulo={t('ferramentas.copiarPin')}
              variante="secundario"
              icone="copy-outline"
              onPress={() => void copiar(codigo.dados?.pin ?? '', t('ferramentas.rotuloPin'))}
              desabilitado={!codigo.dados}
            />
          </Linha>

          {confirmandoTroca ? (
            <View style={{ gap: espaco.sm }}>
              <Txt tipo="legenda" cor="alerta">
                {t('ferramentas.avisoDaTroca')}
              </Txt>
              <Linha style={{ gap: espaco.sm }}>
                <Botao
                  titulo={t('ferramentas.gerarNovo')}
                  variante="perigo"
                  onPress={trocarCodigo}
                  carregando={trocando}
                />
                <Botao
                  titulo={t('ferramentas.cancelar')}
                  variante="texto"
                  onPress={() => setConfirmandoTroca(false)}
                />
              </Linha>
            </View>
          ) : (
            <Botao
              titulo={t('ferramentas.gerarUmCodigoNovo')}
              variante="texto"
              onPress={() => setConfirmandoTroca(true)}
            />
          )}
        </Cartao>

        {/* O resumo da semana da carteira (spec 08). */}
        <Cartao style={{ gap: espaco.sm }}>
          <Txt tipo="secao">{t('resumoDaCarteira.verResumo')}</Txt>
          <Txt tipo="legenda" cor="fraco">{t('resumoDaCarteira.verResumoAjuda')}</Txt>
          <Botao
            titulo={t('resumoDaCarteira.verResumo')}
            icone="newspaper-outline"
            onPress={() => router.push('/(nutricionista)/resumo-da-semana')}
          />
        </Cartao>

        <CartaoDeAutomacoes />

        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="secao">{t('ferramentas.respostasProntas')}</Txt>
          <Txt tipo="legenda" cor="fraco">
            {t('ferramentas.explicacaoDasRespostas')}
          </Txt>

          {editando ? (
            <>
              {textos.map((texto, indice) => (
                <Linha key={indice} style={{ gap: espaco.sm, alignItems: 'flex-end' }}>
                  <View style={{ flex: 1 }}>
                    <Campo
                      rotulo={t('ferramentas.respostaN', { n: indice + 1 })}
                      valor={texto}
                      onChange={(valor) =>
                        setTextos((atual) =>
                          atual.map((item, i) => (i === indice ? valor : item)),
                        )
                      }
                      maxLength={300}
                      multiline
                    />
                  </View>
                  <Botao
                    titulo={t('ferramentas.tirar')}
                    variante="texto"
                    onPress={() => setTextos((atual) => atual.filter((_, i) => i !== indice))}
                  />
                </Linha>
              ))}
              <Botao
                titulo={t('ferramentas.adicionarResposta')}
                variante="secundario"
                icone="add"
                onPress={() => setTextos((atual) => [...atual, ''])}
                desabilitado={textos.length >= 20}
              />
              <Linha style={{ gap: espaco.sm }}>
                <Botao titulo={t('ferramentas.salvar')} onPress={salvarRespostas} carregando={salvando} />
                <Botao titulo={t('ferramentas.cancelar')} variante="texto" onPress={() => setEditando(false)} />
              </Linha>
            </>
          ) : (
            <>
              {(respostas.dados?.quickReplies ?? []).map((resposta) => (
                <View
                  key={resposta.id}
                  style={{
                    backgroundColor: cores.neutroFraco,
                    borderRadius: raio.sm,
                    padding: espaco.md,
                  }}
                >
                  <Txt tipo="legenda">{resposta.body}</Txt>
                </View>
              ))}
              <Botao
                titulo={t('ferramentas.editarRespostas')}
                variante="secundario"
                icone="create-outline"
                onPress={abrirEdicaoDasRespostas}
              />
            </>
          )}
        </Cartao>
      </Tela>
    </SafeAreaView>
  );
}
