import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import {
  problemaNaSenha,
  trocarSenha,
  TAMANHO_MINIMO_DE_SENHA,
} from '@/funcionalidades/conta/senha';
import { Aviso, Botao, Campo, Tela, Txt } from '@/componentes/base';
import { useSessao } from '@/estado/sessao';
import { t } from '@/i18n';
import { espaco, useCores } from '@/tema';

/**
 * Troca obrigatória de senha no primeiro acesso.
 *
 * Não há como sair desta tela sem trocar — nem botão de voltar, nem "depois".
 * A senha atual foi ditada pelo nutricionista: passou por voz, papel ou
 * mensagem, e portanto não é mais secreta. Deixar fechar o aviso seria
 * deixá-la valendo.
 *
 * Sair da conta continua possível, porque trancar alguém dentro de uma tela
 * sem nenhuma saída é pior do que a senha fraca.
 */
export default function TrocarSenha() {
  const cores = useCores();
  const router = useRouter();
  const { token, usuario, trocarToken, sair } = useSessao();

  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [repetida, setRepetida] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function trocar() {
    setErro(null);
    const problema = problemaNaSenha({ nova, repetida });
    if (problema === 'curta') {
      setErro(t('comum.senhaCurta'));
      return;
    }
    if (problema === 'naoConferem') {
      setErro(t('trocarSenha.naoConferem'));
      return;
    }
    setEnviando(true);
    try {
      // O token devolvido pela troca É A SESSÃO daqui para a frente: trocar a
      // senha derruba todas as sessões abertas, inclusive esta. Ignorá-lo
      // mandava todo paciente para "Sessão expirada" no primeiro acesso
      // (achado B1).
      const seguiu = await trocarSenha(
        { atual, nova, repetida },
        {
          chamar: (corpo) =>
            chamarApi<{ token?: string }>('/auth/change-password', {
              metodo: 'POST',
              token,
              corpo,
            }),
          aplicarTokenNovo: trocarToken,
        },
      );
      if (!seguiu) {
        // Servidor antigo, que não devolve token: a senha foi trocada e a
        // sessão caiu junto. Dizer isso e levar para a entrada é melhor do
        // que deixar a pessoa numa tela que não responde mais.
        await sair();
        router.replace('/entrada/entrar');
        return;
      }
      router.replace(usuario?.role === 'nutritionist' ? '/(nutricionista)' : '/(paciente)');
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setEnviando(false);
    }
  }

  const completo =
    atual.length > 0 &&
    nova.length >= TAMANHO_MINIMO_DE_SENHA &&
    repetida.length >= TAMANHO_MINIMO_DE_SENHA;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Tela style={{ justifyContent: 'center', flexGrow: 1, gap: espaco.xl }}>
          <View style={{ gap: espaco.xs }}>
            <Txt tipo="titulo">{t('trocarSenha.titulo')}</Txt>
            <Txt cor="fraco">{t('trocarSenha.subtitulo')}</Txt>
          </View>

          {erro ? <Aviso texto={erro} /> : null}

          <View style={{ gap: espaco.lg }}>
            <Campo
              rotulo={t('trocarSenha.rotuloAtual')}
              valor={atual}
              onChange={setAtual}
              dica={t('trocarSenha.dicaAtual')}
              secureTextEntry
            />
            <Campo
              rotulo={t('trocarSenha.rotuloNova')}
              valor={nova}
              onChange={setNova}
              dica={t('comum.dicaSenhaMinima')}
              ajuda={t('comum.ajudaSenhaUnica')}
              secureTextEntry
              autoComplete="new-password"
            />
            <Campo
              rotulo={t('trocarSenha.rotuloRepetida')}
              valor={repetida}
              onChange={setRepetida}
              secureTextEntry
            />
            <Botao
              titulo={t('trocarSenha.salvar')}
              onPress={trocar}
              carregando={enviando}
              desabilitado={!completo}
            />
          </View>

          <Botao
            titulo={t('trocarSenha.sairDaConta')}
            onPress={() => {
              void sair().then(() => router.replace('/entrada/entrar'));
            }}
            variante="texto"
          />
        </Tela>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
