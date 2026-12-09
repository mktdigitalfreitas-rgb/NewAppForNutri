import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { Mensagem } from '@/api/tipos';
import { Aviso, Botao, Campo, Carregando, Linha, Tela, Txt, Vazio } from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { horaDe, quandoFoi } from '@/formato';
import { espaco, raio, useCores } from '@/tema';

interface RespostaPronta {
  id: number;
  body: string;
}

/**
 * A conversa com um paciente.
 *
 * Abrir esta tela já marca como lidas as mensagens dele — é o que a API faz,
 * e é o que tira o paciente da lista de "esperando resposta". Por isso o
 * profissional não deve abrir sem a intenção de ler.
 */
export default function ConversaComPaciente() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const { id } = useLocalSearchParams<{ id: string }>();

  const buscar = useCallback(
    () => chamarApi<{ messages: Mensagem[] }>(`/patients/${id}/messages`, { token }),
    [token, id],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  const buscarRespostas = useCallback(
    () => chamarApi<{ quickReplies: RespostaPronta[] }>('/quick-replies', { token }),
    [token],
  );
  const respostas = useRecurso(buscarRespostas);

  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erroDoEnvio, setErroDoEnvio] = useState<string | null>(null);

  async function enviar() {
    const corpo = texto.trim();
    if (corpo.length === 0) return;
    setEnviando(true);
    setErroDoEnvio(null);
    try {
      await chamarApi(`/patients/${id}/messages`, {
        metodo: 'POST',
        token,
        corpo: { body: corpo },
      });
      setTexto('');
      await recarregar();
    } catch (e) {
      setErroDoEnvio(mensagemDoErro(e));
    } finally {
      setEnviando(false);
    }
  }

  if (carregando) return <Carregando texto="Carregando a conversa…" />;

  const mensagens = [...(dados?.messages ?? [])].reverse();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Tela atualizando={atualizando} onAtualizar={recarregar}>
          <Botao titulo="Ficha" variante="texto"
          icone="chevron-back"
          onPress={() => router.back()}
          style={{ alignSelf: 'flex-start' }}
        />
          <Txt tipo="titulo">Conversa</Txt>
          {erro ? <Aviso texto={erro} /> : null}

          {mensagens.length === 0 ? (
            <Vazio
              icone="chatbubbles-outline"
              titulo="Nenhuma mensagem"
              texto="Escreva abaixo. Mensagens não são atendimento de urgência — isso vale dizer na primeira."
            />
          ) : (
            <View style={{ gap: espaco.md }}>
              {mensagens.map((mensagem) => {
                const minha = mensagem.senderRole === 'nutritionist';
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
                    {doSistema ? <Txt tipo="legenda" cor="aviso">aviso automático</Txt> : null}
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

          {(respostas.dados?.quickReplies ?? []).length > 0 ? (
            <View style={{ gap: espaco.xs }}>
              <Txt tipo="legenda" cor="apagado">respostas prontas</Txt>
              <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
                {(respostas.dados?.quickReplies ?? []).map((resposta) => (
                  <Pressable
                    key={resposta.id}
                    onPress={() => setTexto(resposta.body)}
                    accessibilityRole="button"
                    style={{
                      paddingHorizontal: espaco.md,
                      paddingVertical: espaco.sm,
                      borderRadius: raio.cheio,
                      backgroundColor: cores.neutroFraco,
                      maxWidth: '100%',
                    }}
                  >
                    <Txt tipo="legenda" numberOfLines={1}>{resposta.body}</Txt>
                  </Pressable>
                ))}
              </Linha>
            </View>
          ) : null}

          <View style={{ gap: espaco.sm }}>
            <Campo
              rotulo="Escrever"
              valor={texto}
              onChange={setTexto}
              dica="Pode trocar o arroz por batata-doce, mesma quantidade."
              multiline
              maxLength={2000}
            />
            <Linha style={{ justifyContent: 'space-between' }}>
              <Txt tipo="legenda" cor="apagado">{texto.length} de 2000</Txt>
              <Botao
                titulo="Enviar"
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
