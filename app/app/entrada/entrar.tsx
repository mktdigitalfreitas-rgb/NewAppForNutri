import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Aviso, Botao, Campo, Tela, Txt } from '@/componentes/base';
import { mensagemDoErro } from '@/api/cliente';
import { useSessao } from '@/estado/sessao';
import { espaco, useCores } from '@/tema';

export default function Entrar() {
  const cores = useCores();
  const router = useRouter();
  const { entrar } = useSessao();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [entrando, setEntrando] = useState(false);

  async function aoEntrar() {
    setErro(null);
    setEntrando(true);
    try {
      const usuario = await entrar(email.trim(), senha);
      // O roteador da raiz decide o destino; aqui só saímos da entrada.
      if (usuario.mustChangePassword) router.replace('/entrada/trocar-senha');
      else router.replace(usuario.role === 'nutritionist' ? '/(nutricionista)' : '/(paciente)');
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setEntrando(false);
    }
  }

  const podeEntrar = email.trim().length > 3 && senha.length > 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Tela style={{ justifyContent: 'center', flexGrow: 1, gap: espaco.xl }}>
          <View style={{ gap: espaco.xs }}>
            <Txt tipo="titulo">Entrar</Txt>
            <Txt cor="fraco">Acompanhamento nutricional com o seu nutricionista.</Txt>
          </View>

          {erro ? <Aviso texto={erro} /> : null}

          <View style={{ gap: espaco.lg }}>
            <Campo
              rotulo="E-mail"
              valor={email}
              onChange={setEmail}
              dica="voce@exemplo.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
            />
            <Campo
              rotulo="Senha"
              valor={senha}
              onChange={setSenha}
              dica="a sua senha"
              secureTextEntry
              autoComplete="current-password"
              onSubmitEditing={podeEntrar ? aoEntrar : undefined}
              returnKeyType="go"
            />
            <Botao
              titulo="Entrar"
              onPress={aoEntrar}
              carregando={entrando}
              desabilitado={!podeEntrar}
            />
          </View>

          <View style={{ gap: espaco.md, alignItems: 'center' }}>
            <Txt tipo="legenda" cor="apagado">Primeira vez aqui?</Txt>
            <Link href="/entrada/entrar-com-codigo" asChild>
              <Botao
                titulo="Tenho um Código do Profissional"
                onPress={() => router.push('/entrada/entrar-com-codigo')}
                variante="secundario"
                icone="key-outline"
                style={{ alignSelf: 'stretch' }}
              />
            </Link>
            <Botao
              titulo="Sou nutricionista e quero criar minha conta"
              onPress={() => router.push('/entrada/cadastrar-nutricionista')}
              variante="texto"
            />
          </View>
        </Tela>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
