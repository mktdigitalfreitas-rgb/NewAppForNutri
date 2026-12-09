import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { RespostaDeEntrada } from '@/api/tipos';
import { Aviso, Botao, Campo, Tela, Txt } from '@/componentes/base';
import { useSessao } from '@/estado/sessao';
import { espaco, useCores } from '@/tema';

/**
 * Cadastro do paciente com o Código do Profissional.
 *
 * O código é ditado por telefone ou mandado por mensagem, então o campo
 * aceita minúscula e espaços e normaliza aqui. Fazer a pessoa acertar
 * maiúscula de um código ditado é criar um erro que não precisa existir.
 *
 * A conta entra como PENDENTE: aparece na lista do nutricionista esperando
 * aceite. A tela diz isso antes, para o paciente não achar que travou.
 */
export default function EntrarComCodigo() {
  const cores = useCores();
  const router = useRouter();
  const { aceitarResposta } = useSessao();

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [codigo, setCodigo] = useState('');
  const [pin, setPin] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function cadastrar() {
    setErro(null);
    setEnviando(true);
    try {
      const resposta = await chamarApi<RespostaDeEntrada>('/auth/register-patient', {
        metodo: 'POST',
        corpo: {
          name: nome.trim(),
          email: email.trim(),
          password: senha,
          code: codigo.trim().toUpperCase(),
          pin: pin.trim(),
        },
      });
      await aceitarResposta(resposta);
      router.replace('/(paciente)');
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setEnviando(false);
    }
  }

  const completo =
    nome.trim().length > 1 &&
    email.trim().length > 4 &&
    senha.length >= 6 &&
    codigo.trim().length >= 4 &&
    pin.trim().length >= 3;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Tela style={{ gap: espaco.xl }}>
          <View style={{ gap: espaco.xs }}>
            <Txt tipo="titulo">Entrar com código</Txt>
            <Txt cor="fraco">
              O seu nutricionista passa um código e um PIN. Depois do cadastro, ele confirma a
              sua entrada — isso pode levar um tempo.
            </Txt>
          </View>

          {erro ? <Aviso texto={erro} /> : null}

          <View style={{ gap: espaco.lg }}>
            <Campo
              rotulo="Código do Profissional"
              valor={codigo}
              onChange={(v) => setCodigo(v.toUpperCase())}
              dica="ABC123"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={16}
            />
            <Campo
              rotulo="PIN"
              valor={pin}
              onChange={setPin}
              dica="0000"
              keyboardType="number-pad"
              maxLength={8}
            />
            <Campo rotulo="Seu nome" valor={nome} onChange={setNome} dica="Nome e sobrenome" />
            <Campo
              rotulo="E-mail"
              valor={email}
              onChange={setEmail}
              dica="voce@exemplo.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Campo
              rotulo="Senha"
              valor={senha}
              onChange={setSenha}
              dica="pelo menos 6 caracteres"
              ajuda="Escolha uma senha que você não use em outro lugar."
              secureTextEntry
              autoComplete="new-password"
            />
          </View>

          <Txt tipo="legenda" cor="apagado">
            Ao criar a conta você aceita o termo de uso e de privacidade. Você pode excluir a
            sua conta e todo o histórico a qualquer momento, pelo próprio app.
          </Txt>

          <View style={{ gap: espaco.sm }}>
            <Botao
              titulo="Criar minha conta"
              onPress={cadastrar}
              carregando={enviando}
              desabilitado={!completo}
            />
            <Botao titulo="Voltar" onPress={() => router.back()} variante="texto" />
          </View>
        </Tela>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
