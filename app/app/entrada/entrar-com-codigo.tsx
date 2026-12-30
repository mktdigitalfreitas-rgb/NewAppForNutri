import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import { TAMANHO_MINIMO_DE_SENHA } from '@/funcionalidades/conta/senha';
import type { RespostaDeEntrada } from '@/api/tipos';
import { Aviso, Botao, Campo, Tela, Txt } from '@/componentes/base';
import { useSessao } from '@/estado/sessao';
import { t } from '@/i18n';
import { MolduraDeEntrada } from '@/ui';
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
    senha.length >= TAMANHO_MINIMO_DE_SENHA &&
    codigo.trim().length >= 4 &&
    // Seis dígitos, igual ao servidor (R17). Validar menos aqui só geraria
    // uma ida à rede para receber 400.
    /^\d{6}$/.test(pin.trim());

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
            <Txt tipo="titulo">{t('entrarComCodigo.titulo')}</Txt>
            <Txt cor="fraco">{t('entrarComCodigo.subtitulo')}</Txt>
          </View>

          {erro ? <Aviso texto={erro} /> : null}

          <View style={{ gap: espaco.lg }}>
            <Campo
              rotulo={t('entrarComCodigo.rotuloCodigo')}
              valor={codigo}
              onChange={(v) => setCodigo(v.toUpperCase())}
              dica={t('entrarComCodigo.dicaCodigo')}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={16}
            />
            <Campo
              rotulo={t('entrarComCodigo.rotuloPin')}
              valor={pin}
              onChange={setPin}
              dica={t('entrarComCodigo.dicaPin')}
              keyboardType="number-pad"
              maxLength={6}
            />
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
              ajuda={t('comum.ajudaSenhaUnica')}
              secureTextEntry
              autoComplete="new-password"
            />
          </View>

          <Txt tipo="legenda" cor="apagado">{t('entrarComCodigo.termo')}</Txt>

          <View style={{ gap: espaco.sm }}>
            <Botao
              titulo={t('entrarComCodigo.criar')}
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
