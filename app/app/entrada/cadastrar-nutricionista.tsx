import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { RespostaDeEntrada } from '@/api/tipos';
import { Aviso, Botao, Campo, Cartao, Linha, Tela, Txt } from '@/componentes/base';
import { useSessao } from '@/estado/sessao';
import { espaco, fonte, useCores } from '@/tema';

/**
 * Cadastro do nutricionista.
 *
 * Ao final, a API devolve o Código do Profissional e o PIN. Eles são
 * mostrados aqui, grandes, porque é com eles que os pacientes entram — e a
 * tela avisa que o código fica sempre disponível depois, para ninguém sentir
 * que precisa anotar correndo.
 */
export default function CadastrarNutricionista() {
  const cores = useCores();
  const router = useRouter();
  const { aceitarResposta } = useSessao();

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [convite, setConvite] = useState<{ code: string; pin: string } | null>(null);
  const [resposta, setResposta] = useState<RespostaDeEntrada | null>(null);

  async function cadastrar() {
    setErro(null);
    setEnviando(true);
    try {
      const criada = await chamarApi<RespostaDeEntrada>('/auth/register', {
        metodo: 'POST',
        corpo: { name: nome.trim(), email: email.trim(), password: senha },
      });
      setResposta(criada);
      setConvite(criada.inviteCode ?? null);
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setEnviando(false);
    }
  }

  async function continuar() {
    if (!resposta) return;
    await aceitarResposta(resposta);
    router.replace('/(nutricionista)');
  }

  if (convite) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }}>
        <Tela style={{ justifyContent: 'center', flexGrow: 1, gap: espaco.xl }}>
          <View style={{ gap: espaco.xs }}>
            <Txt tipo="titulo">Conta criada</Txt>
            <Txt cor="fraco">
              Este é o seu Código do Profissional. Passe-o aos seus pacientes para eles
              entrarem no app.
            </Txt>
          </View>

          <Cartao style={{ gap: espaco.lg, alignItems: 'center' }}>
            <View style={{ alignItems: 'center', gap: espaco.xs }}>
              <Txt tipo="legenda" cor="apagado">CÓDIGO</Txt>
              <Txt style={{ ...fonte.titulo, fontSize: 40, letterSpacing: 4 }}>
                {convite.code}
              </Txt>
            </View>
            <Linha gap={espaco.md} style={{ alignItems: 'baseline' }}>
              <Txt tipo="legenda" cor="apagado">PIN</Txt>
              <Txt style={{ ...fonte.secao, letterSpacing: 3 }}>{convite.pin}</Txt>
            </Linha>
          </Cartao>

          <Aviso
            tipo="atencao"
            texto="Você encontra este código sempre que precisar, na aba Perfil. Se ele vazar, pode gerar outro — quem já entrou não é afetado."
          />

          <Botao titulo="Começar" onPress={continuar} />
        </Tela>
      </SafeAreaView>
    );
  }

  const completo = nome.trim().length > 1 && email.trim().length > 4 && senha.length >= 6;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Tela style={{ gap: espaco.xl }}>
          <View style={{ gap: espaco.xs }}>
            <Txt tipo="titulo">Criar conta de nutricionista</Txt>
            <Txt cor="fraco">
              Você vai acompanhar os seus pacientes por aqui: plano, registros, conversa e
              evolução.
            </Txt>
          </View>

          {erro ? <Aviso texto={erro} /> : null}

          <View style={{ gap: espaco.lg }}>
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
              secureTextEntry
              autoComplete="new-password"
            />
          </View>

          <View style={{ gap: espaco.sm }}>
            <Botao
              titulo="Criar conta"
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
