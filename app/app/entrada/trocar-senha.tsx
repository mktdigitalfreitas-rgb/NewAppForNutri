import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import { Aviso, Botao, Campo, Tela, Txt } from '@/componentes/base';
import { useSessao } from '@/estado/sessao';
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
  const { token, usuario, recarregarUsuario, sair } = useSessao();

  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [repetida, setRepetida] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function trocar() {
    setErro(null);
    if (nova !== repetida) {
      setErro('As duas senhas novas não são iguais. Confira e tente de novo.');
      return;
    }
    setEnviando(true);
    try {
      await chamarApi('/auth/change-password', {
        metodo: 'POST',
        token,
        corpo: { currentPassword: atual, newPassword: nova },
      });
      await recarregarUsuario();
      router.replace(usuario?.role === 'nutritionist' ? '/(nutricionista)' : '/(paciente)');
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setEnviando(false);
    }
  }

  const completo = atual.length > 0 && nova.length >= 6 && repetida.length >= 6;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Tela style={{ justifyContent: 'center', flexGrow: 1, gap: espaco.xl }}>
          <View style={{ gap: espaco.xs }}>
            <Txt tipo="titulo">Escolha a sua senha</Txt>
            <Txt cor="fraco">
              A senha que você usou para entrar foi criada pelo seu nutricionista. Defina uma só
              sua para continuar.
            </Txt>
          </View>

          {erro ? <Aviso texto={erro} /> : null}

          <View style={{ gap: espaco.lg }}>
            <Campo
              rotulo="Senha atual"
              valor={atual}
              onChange={setAtual}
              dica="a que você acabou de usar"
              secureTextEntry
            />
            <Campo
              rotulo="Nova senha"
              valor={nova}
              onChange={setNova}
              dica="pelo menos 6 caracteres"
              ajuda="Escolha uma senha que você não use em outro lugar."
              secureTextEntry
              autoComplete="new-password"
            />
            <Campo
              rotulo="Repita a nova senha"
              valor={repetida}
              onChange={setRepetida}
              secureTextEntry
            />
            <Botao
              titulo="Salvar e continuar"
              onPress={trocar}
              carregando={enviando}
              desabilitado={!completo}
            />
          </View>

          <Botao
            titulo="Sair desta conta"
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
