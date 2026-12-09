import * as Clipboard from 'expo-clipboard';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import { Aviso, Botao, Campo, Cartao, Linha, Tela, Txt } from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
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
    setRecado(`${oQue} copiado.`);
  }

  async function trocarCodigo() {
    setTrocando(true);
    setErroDaAcao(null);
    try {
      await chamarApi<Codigo>('/invite-code/rotate', { metodo: 'POST', token });
      await codigo.recarregar();
      setConfirmandoTroca(false);
      setRecado('Código novo gerado. O antigo não funciona mais.');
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
      setRecado('Respostas prontas salvas.');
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
        <Txt tipo="titulo">Ferramentas</Txt>
        {codigo.erro ? <Aviso texto={codigo.erro} /> : null}
        {erroDaAcao ? <Aviso texto={erroDaAcao} /> : null}
        {recado ? <Aviso texto={recado} tipo="ok" /> : null}

        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="secao">Código do Profissional</Txt>
          <Txt tipo="legenda" cor="fraco">
            Com este par, o paciente se cadastra sozinho e já cai na sua lista. Divulgue o código
            à vontade; mande o PIN só para quem você quer atender.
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
              <Txt tipo="legenda" cor="apagado">código</Txt>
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
              <Txt tipo="legenda" cor="apagado">PIN</Txt>
              <Txt tipo="numero">{codigo.dados?.pin ?? '—'}</Txt>
            </View>
          </View>

          <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
            <Botao
              titulo="Copiar código"
              variante="secundario"
              icone="copy-outline"
              onPress={() => void copiar(codigo.dados?.code ?? '', 'Código')}
              desabilitado={!codigo.dados}
            />
            <Botao
              titulo="Copiar PIN"
              variante="secundario"
              icone="copy-outline"
              onPress={() => void copiar(codigo.dados?.pin ?? '', 'PIN')}
              desabilitado={!codigo.dados}
            />
          </Linha>

          {confirmandoTroca ? (
            <View style={{ gap: espaco.sm }}>
              <Txt tipo="legenda" cor="alerta">
                O código e o PIN atuais param de funcionar na hora. Quem já é seu paciente
                continua igual — o código só vale na entrada.
              </Txt>
              <Linha style={{ gap: espaco.sm }}>
                <Botao
                  titulo="Gerar novo"
                  variante="perigo"
                  onPress={trocarCodigo}
                  carregando={trocando}
                />
                <Botao
                  titulo="Cancelar"
                  variante="texto"
                  onPress={() => setConfirmandoTroca(false)}
                />
              </Linha>
            </View>
          ) : (
            <Botao
              titulo="Gerar um código novo"
              variante="texto"
              onPress={() => setConfirmandoTroca(true)}
            />
          )}
        </Cartao>

        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="secao">Respostas prontas</Txt>
          <Txt tipo="legenda" cor="fraco">
            Aparecem como atalho quando você comenta uma refeição ou responde uma mensagem.
          </Txt>

          {editando ? (
            <>
              {textos.map((texto, indice) => (
                <Linha key={indice} style={{ gap: espaco.sm, alignItems: 'flex-end' }}>
                  <View style={{ flex: 1 }}>
                    <Campo
                      rotulo={`Resposta ${indice + 1}`}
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
                    titulo="Tirar"
                    variante="texto"
                    onPress={() => setTextos((atual) => atual.filter((_, i) => i !== indice))}
                  />
                </Linha>
              ))}
              <Botao
                titulo="Adicionar resposta"
                variante="secundario"
                icone="add"
                onPress={() => setTextos((atual) => [...atual, ''])}
                desabilitado={textos.length >= 20}
              />
              <Linha style={{ gap: espaco.sm }}>
                <Botao titulo="Salvar" onPress={salvarRespostas} carregando={salvando} />
                <Botao titulo="Cancelar" variante="texto" onPress={() => setEditando(false)} />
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
                titulo="Editar respostas"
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
