import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { Mensagem } from '@/api/tipos';
import { Aviso, Botao, Campo, Carregando, Linha, Tela, Txt, Vazio } from '@/componentes/base';
import { useExigeChave } from '@/funcionalidades/conta/chave-obrigatoria';
import { useRecurso } from '@/estado/recurso';
import { useSessao, useToken } from '@/estado/sessao';
import { horaDe, quandoFoi } from '@/formato';
import { t } from '@/i18n';
import { espaco, raio, useCores } from '@/tema';

/**
 * A conversa com o nutricionista.
 *
 * As mensagens vêm da mais nova para a mais velha, e são invertidas aqui para
 * a leitura ficar natural. A tela não é um chat em tempo real: é um recado
 * assíncrono, e a API conta isso ao marcar como lidas só as mensagens do
 * outro lado.
 */
export default function Conversa() {
  const cores = useCores();
  const token = useToken();
  // Sem a chave de mensagens, a conversa não existe para este paciente —
  // nem pelo endereço direto. Antes quem a fechava era o `href: null` da aba.
  useExigeChave(useSessao().chaves?.messagesEnabled, '/(paciente)');

  const buscar = useCallback(
    () => chamarApi<{ messages: Mensagem[] }>('/me/messages', { token }),
    [token],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erroDoEnvio, setErroDoEnvio] = useState<string | null>(null);

  async function enviar() {
    const corpo = texto.trim();
    if (corpo.length === 0) return;
    setEnviando(true);
    setErroDoEnvio(null);
    try {
      await chamarApi('/me/messages', { metodo: 'POST', token, corpo: { body: corpo } });
      setTexto('');
      await recarregar();
    } catch (e) {
      setErroDoEnvio(mensagemDoErro(e));
    } finally {
      setEnviando(false);
    }
  }

  if (carregando) return <Carregando />;

  const mensagens = [...(dados?.messages ?? [])].reverse();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Tela atualizando={atualizando} onAtualizar={recarregar}>
          <Txt tipo="titulo">{t('conversa.titulo')}</Txt>
          {erro ? <Aviso texto={erro} /> : null}

          {mensagens.length === 0 ? (
            <Vazio
              icone="chatbubbles-outline"
              titulo={t('conversa.semMensagem')}
              texto={t('conversa.textoSemMensagem')}
            />
          ) : (
            <View style={{ gap: espaco.md }}>
              {mensagens.map((mensagem) => {
                const minha = mensagem.senderRole === 'patient';
                const doSistema = mensagem.senderRole === 'system';
                return (
                  <View
                    key={mensagem.id}
                    style={{
                      alignSelf: minha ? 'flex-end' : 'flex-start',
                      maxWidth: '85%',
                      backgroundColor: doSistema
                        ? cores.avisoFraco
                        : minha
                          ? cores.principal
                          : cores.cartao,
                      borderRadius: raio.md,
                      borderWidth: minha || doSistema ? 0 : 1,
                      borderColor: cores.borda,
                      padding: espaco.md,
                      gap: 4,
                    }}
                  >
                    {doSistema ? (
                      <Txt tipo="legenda" cor="aviso">{t('conversa.avisoDoApp')}</Txt>
                    ) : null}
                    <Txt
                      style={{
                        color: minha ? cores.principalTexto : cores.texto,
                        fontSize: 16,
                        lineHeight: 22,
                      }}
                    >
                      {mensagem.body}
                    </Txt>
                    <Txt
                      tipo="legenda"
                      style={{
                        color: minha ? cores.principalTexto : cores.textoApagado,
                        opacity: minha ? 0.8 : 1,
                        alignSelf: 'flex-end',
                      }}
                    >
                      {horaDe(mensagem.createdAt)} · {quandoFoi(mensagem.createdAt)}
                    </Txt>
                  </View>
                );
              })}
            </View>
          )}

          {erroDoEnvio ? <Aviso texto={erroDoEnvio} /> : null}

          <View style={{ gap: espaco.sm }}>
            <Campo
              rotulo={t('conversa.escrever')}
              valor={texto}
              onChange={setTexto}
              dica={t('conversa.dicaEscrever')}
              multiline
              maxLength={2000}
            />
            <Linha style={{ justifyContent: 'space-between' }}>
              <Txt tipo="legenda" cor="apagado">{t('conversa.contador', { n: texto.length })}</Txt>
              <Botao
                titulo={t('conversa.enviar')}
                icone="send"
                onPress={enviar}
                carregando={enviando}
                desabilitado={texto.trim().length === 0}
              />
            </Linha>
          </View>
        </Tela>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
