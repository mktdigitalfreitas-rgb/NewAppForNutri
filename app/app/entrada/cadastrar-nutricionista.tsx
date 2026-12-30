import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import { TAMANHO_MINIMO_DE_SENHA } from '@/funcionalidades/conta/senha';
import type { RespostaDeEntrada } from '@/api/tipos';
import { Aviso, Botao, Campo, Cartao, Linha, Tela, Txt } from '@/componentes/base';
import { useSessao } from '@/estado/sessao';
import { t } from '@/i18n';
import { MolduraDeEntrada } from '@/ui';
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
        <Tela comBarraDeAbas={false} style={{ justifyContent: 'center', flexGrow: 1, gap: espaco.xl }}>
          <View style={{ gap: espaco.xs }}>
            <Txt tipo="titulo">{t('cadastrarNutricionista.contaCriada')}</Txt>
            <Txt cor="fraco">{t('cadastrarNutricionista.contaCriadaSubtitulo')}</Txt>
          </View>

          <Cartao style={{ gap: espaco.lg, alignItems: 'center' }}>
            <View style={{ alignItems: 'center', gap: espaco.xs }}>
              <Txt tipo="legenda" cor="apagado">{t('cadastrarNutricionista.rotuloCodigo')}</Txt>
              <Txt style={{ ...fonte.titulo, fontSize: 40, letterSpacing: 4 }}>
                {convite.code}
              </Txt>
            </View>
            <Linha gap={espaco.md} style={{ alignItems: 'baseline' }}>
              <Txt tipo="legenda" cor="apagado">{t('cadastrarNutricionista.rotuloPin')}</Txt>
              <Txt style={{ ...fonte.secao, letterSpacing: 3 }}>{convite.pin}</Txt>
            </Linha>
          </Cartao>

          <Aviso
            tipo="atencao"
            texto={t('cadastrarNutricionista.avisoDoCodigo')}
          />

          <Botao titulo={t('cadastrarNutricionista.comecar')} onPress={continuar} />
        </Tela>
      </SafeAreaView>
    );
  }

  const completo =
    nome.trim().length > 1 && email.trim().length > 4 && senha.length >= TAMANHO_MINIMO_DE_SENHA;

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
        <Tela comBarraDeAbas={false} style={{ gap: espaco.xl }}>
          <View style={{ gap: espaco.xs }}>
            <Txt tipo="titulo">{t('cadastrarNutricionista.titulo')}</Txt>
            <Txt cor="fraco">{t('cadastrarNutricionista.subtitulo')}</Txt>
          </View>

          {erro ? <Aviso texto={erro} /> : null}

          <View style={{ gap: espaco.lg }}>
            <Campo
              rotulo={t('comum.seuNome')}
              valor={nome}
              onChange={setNome}
              dica={t('comum.dicaNomeCompleto')}
            />
            <Campo
              rotulo={t('comum.email')}
              valor={email}
              onChange={setEmail}
              dica={t('comum.dicaEmailGenerico')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Campo
              rotulo={t('comum.senha')}
              valor={senha}
              onChange={setSenha}
              dica={t('comum.dicaSenhaMinima')}
              secureTextEntry
              autoComplete="new-password"
            />
          </View>

          <View style={{ gap: espaco.sm }}>
            <Botao
              titulo={t('cadastrarNutricionista.criar')}
              onPress={cadastrar}
              carregando={enviando}
              desabilitado={!completo}
            />
            <Botao titulo={t('comum.voltar')} onPress={() => router.back()} variante="texto" />
          </View>
        </Tela>
      </KeyboardAvoidingView>
      </MolduraDeEntrada>
    </SafeAreaView>
  );
}
