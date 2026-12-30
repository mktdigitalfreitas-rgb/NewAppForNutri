import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Aviso, Botao, Campo, Tela, Txt } from '@/componentes/base';
import { mensagemDoErro } from '@/api/cliente';
import { useSessao } from '@/estado/sessao';
import { useMarcoDeConteudo } from '@/estado/abertura';
import { t } from '@/i18n';
import { MolduraDeEntrada } from '@/ui';
import { espaco, useCores } from '@/tema';

export default function Entrar() {
  const cores = useCores();
  const router = useRouter();
  const { entrar } = useSessao();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [entrando, setEntrando] = useState(false);

  // Para quem nunca entrou, o formulário É o conteúdo: é o fim da abertura.
  useMarcoDeConteudo(true, 'tela de entrada');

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
            <Txt tipo="titulo">{t('entrar.titulo')}</Txt>
            <Txt cor="fraco">{t('entrar.subtitulo')}</Txt>
          </View>

          {erro ? <Aviso texto={erro} /> : null}

          <View style={{ gap: espaco.lg }}>
            <Campo
              rotulo={t('comum.email')}
              valor={email}
              onChange={setEmail}
              dica={t('comum.dicaEmailGenerico')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
            />
            <Campo
              rotulo={t('comum.senha')}
              valor={senha}
              onChange={setSenha}
              dica={t('entrar.dicaSenha')}
              secureTextEntry
              autoComplete="current-password"
              onSubmitEditing={podeEntrar ? aoEntrar : undefined}
              returnKeyType="go"
            />
            <Botao
              titulo={t('entrar.titulo')}
              onPress={aoEntrar}
              carregando={entrando}
              desabilitado={!podeEntrar}
            />
          </View>

          <View style={{ gap: espaco.md, alignItems: 'center' }}>
            <Txt tipo="legenda" cor="apagado">{t('entrar.primeiraVez')}</Txt>
            <Link href="/entrada/entrar-com-codigo" asChild>
              <Botao
                titulo={t('entrar.tenhoCodigo')}
                onPress={() => router.push('/entrada/entrar-com-codigo')}
                variante="secundario"
                icone="key-outline"
                style={{ alignSelf: 'stretch' }}
              />
            </Link>
            <Botao
              titulo={t('entrar.souNutricionista')}
              onPress={() => router.push('/entrada/cadastrar-nutricionista')}
              variante="texto"
            />
          </View>
        </Tela>
      </KeyboardAvoidingView>
      </MolduraDeEntrada>
    </SafeAreaView>
  );
}
