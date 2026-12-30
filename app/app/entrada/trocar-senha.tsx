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
import { areaDe } from '@/estado/rota-inicial';
import { useSessao } from '@/estado/sessao';
import { t } from '@/i18n';
import { MolduraDeEntrada } from '@/ui';
import { espaco, useCores } from '@/tema';

/**
 * Trocar a senha. A MESMA tela serve a dois momentos, e eles são diferentes:
 *
 * 1. **Primeiro acesso** (`mustChangePassword`): não há como sair sem trocar —
 *    nem botão de voltar, nem "depois". A senha atual foi ditada pelo
 *    nutricionista: passou por voz, papel ou mensagem, e portanto não é mais
 *    secreta. Sair da conta continua possível, porque trancar alguém numa tela
 *    sem saída é pior do que a senha fraca.
 *
 *    Aqui o campo "Senha atual" NÃO é pedido. O servidor não o confere neste
 *    caso (`api/src/routes/auth.ts`), e pedir um campo que ninguém olha é a
 *    interface mentindo para quem a usa (achado N3): quem digitasse errado
 *    passaria do mesmo jeito. Ou se confere, ou não se pede — e a sessão já
 *    prova que a provisória foi usada há instantes.
 *
 * 2. **Por vontade própria**, pelo Perfil: aí a senha atual é pedida E
 *    conferida pelo servidor, e dá para desistir e voltar (achado N1).
 */
export default function TrocarSenha() {
  const cores = useCores();
  const router = useRouter();
  const { token, usuario, trocarToken, sair } = useSessao();
  // Primeiro acesso ou troca voluntária: é a única diferença entre os dois
  // modos desta tela.
  const primeiroAcesso = usuario?.mustChangePassword === true;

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
      router.replace(areaDe(usuario?.role) as never);
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setEnviando(false);
    }
  }

  const completo =
    (primeiroAcesso || atual.length > 0) &&
    nova.length >= TAMANHO_MINIMO_DE_SENHA &&
    repetida.length >= TAMANHO_MINIMO_DE_SENHA;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }}>
      {/*
        A tela dividida do computador (≥ 1024 px). No celular `MolduraDeEntrada`
        não desenha nada: a tela continua exatamente o que era.
      */}
      <MolduraDeEntrada
        titulo={t('entradaNoComputador.titulo')}
        frase={t('entradaNoComputador.frase')}
        rodape={t('entradaNoComputador.rodape')}
      >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Tela comBarraDeAbas={false} style={{ justifyContent: 'center', flexGrow: 1, gap: espaco.xl }}>
          <View style={{ gap: espaco.xs }}>
            <Txt tipo="titulo">
              {primeiroAcesso ? t('trocarSenha.titulo') : t('trocarSenha.tituloVoluntaria')}
            </Txt>
            <Txt cor="fraco">
              {primeiroAcesso
                ? t('trocarSenha.subtitulo')
                : t('trocarSenha.subtituloVoluntaria')}
            </Txt>
          </View>

          {erro ? <Aviso texto={erro} /> : null}

          <View style={{ gap: espaco.lg }}>
            {primeiroAcesso ? null : (
              <Campo
                rotulo={t('trocarSenha.rotuloAtual')}
                valor={atual}
                onChange={setAtual}
                dica={t('trocarSenha.dicaAtual')}
                secureTextEntry
                autoComplete="current-password"
              />
            )}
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
              titulo={primeiroAcesso ? t('trocarSenha.salvar') : t('trocarSenha.salvarVoluntaria')}
              onPress={trocar}
              carregando={enviando}
              desabilitado={!completo}
            />
          </View>

          {primeiroAcesso ? (
            <Botao
              titulo={t('trocarSenha.sairDaConta')}
              onPress={() => {
                void sair().then(() => router.replace('/entrada/entrar'));
              }}
              variante="texto"
            />
          ) : (
            <Botao
              titulo={t('comum.cancelar')}
              onPress={() => router.replace(areaDe(usuario?.role) as never)}
              variante="texto"
            />
          )}
        </Tela>
      </KeyboardAvoidingView>
      </MolduraDeEntrada>
    </SafeAreaView>
  );
}
