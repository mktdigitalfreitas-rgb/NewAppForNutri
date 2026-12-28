import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { Chaves, FichaDoPaciente, Usuario } from '@/api/tipos';
import { Aviso, Botao, Campo, Cartao, Etiqueta, Linha, Separador, Tela, Txt } from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { useSessao, useToken } from '@/estado/sessao';
import { dataCurta } from '@/formato';
import { t } from '@/i18n';
import { espaco, useCores } from '@/tema';

interface RespostaDoPerfil {
  user: Usuario;
  consents: { version: string; acceptedAt: string }[];
  consentVersion: string;
  patient?: FichaDoPaciente & { settings?: Chaves };
}

/**
 * Perfil, consentimento e saída.
 *
 * A exclusão da conta fica aqui, e não escondida: é um direito do titular na
 * LGPD. Ela pede a senha de novo — um celular desbloqueado na mão de outra
 * pessoa não deve bastar para apagar o histórico de alguém.
 */
export default function Perfil() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const { usuario, sair, recarregarUsuario } = useSessao();

  const buscar = useCallback(
    () => chamarApi<RespostaDoPerfil>('/auth/me', { token }),
    [token],
  );
  const { dados, erro, atualizando, recarregar } = useRecurso(buscar);

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [editando, setEditando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [recado, setRecado] = useState<string | null>(null);
  const [erroDaAcao, setErroDaAcao] = useState<string | null>(null);

  const [excluindo, setExcluindo] = useState(false);
  const [senhaDaExclusao, setSenhaDaExclusao] = useState('');
  const [apagando, setApagando] = useState(false);

  function abrirEdicao() {
    setNome(dados?.user.name ?? usuario?.name ?? '');
    setEmail(dados?.user.email ?? usuario?.email ?? '');
    setRecado(null);
    setErroDaAcao(null);
    setEditando(true);
  }

  async function salvarPerfil() {
    setSalvando(true);
    setErroDaAcao(null);
    try {
      await chamarApi('/auth/profile', {
        metodo: 'PATCH',
        token,
        corpo: { name: nome.trim(), email: email.trim().toLowerCase() },
      });
      await recarregarUsuario();
      await recarregar();
      setEditando(false);
      setRecado('Dados atualizados.');
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
    } finally {
      setSalvando(false);
    }
  }

  async function aceitarTermo() {
    setErroDaAcao(null);
    try {
      await chamarApi('/auth/consent', { metodo: 'POST', token, corpo: {} });
      await recarregar();
      setRecado('Termo aceito.');
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
    }
  }

  async function excluirConta() {
    setApagando(true);
    setErroDaAcao(null);
    try {
      await chamarApi('/auth/me', {
        metodo: 'DELETE',
        token,
        corpo: { password: senhaDaExclusao },
      });
      await sair();
      router.replace('/entrada/entrar');
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
      setApagando(false);
    }
  }

  function confirmarSaida() {
    // O Alert do React Native não existe na web; lá a confirmação é o próprio
    // botão, que já diz o que faz.
    if (Platform.OS === 'web') {
      void sair();
      return;
    }
    Alert.alert('Sair da conta', 'Você vai precisar entrar de novo.', [
      { text: 'Ficar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => void sair() },
    ]);
  }

  const aceitouAtual = (dados?.consents ?? []).some(
    (consentimento) => consentimento.version === dados?.consentVersion,
  );
  const ultimoAceite = dados?.consents?.[0];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        <Txt tipo="titulo">Perfil</Txt>
        {erro ? <Aviso texto={erro} /> : null}
        {erroDaAcao ? <Aviso texto={erroDaAcao} /> : null}
        {recado ? <Aviso texto={recado} tipo="ok" /> : null}

        <Cartao style={{ gap: espaco.md }}>
          {editando ? (
            <>
              <Campo rotulo="Nome" valor={nome} onChange={setNome} autoComplete="name" />
              <Campo
                rotulo="E-mail"
                valor={email}
                onChange={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
              />
              <Linha style={{ gap: espaco.sm }}>
                <Botao titulo="Salvar" onPress={salvarPerfil} carregando={salvando} />
                <Botao titulo="Cancelar" variante="texto" onPress={() => setEditando(false)} />
              </Linha>
            </>
          ) : (
            <>
              <View style={{ gap: 2 }}>
                <Txt tipo="legenda" cor="apagado">Nome</Txt>
                <Txt tipo="secao">{dados?.user.name ?? usuario?.name ?? '—'}</Txt>
              </View>
              <View style={{ gap: 2 }}>
                <Txt tipo="legenda" cor="apagado">E-mail</Txt>
                <Txt>{dados?.user.email ?? usuario?.email ?? '—'}</Txt>
              </View>
              <Botao titulo="Editar dados" variante="secundario" icone="create-outline" onPress={abrirEdicao} />
            </>
          )}
        </Cartao>

        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="secao">{t('lembretes.titulo')}</Txt>
          <Txt tipo="legenda" cor="fraco">{t('lembretes.subtitulo')}</Txt>
          <Botao
            titulo={t('lembretes.abrir')}
            variante="secundario"
            icone="notifications-outline"
            onPress={() => router.push('/(paciente)/lembretes')}
          />
        </Cartao>

        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="secao">Senha</Txt>
          <Txt tipo="legenda" cor="fraco">
            Troque a senha de vez em quando, e não use a mesma de outros aplicativos.
          </Txt>
          <Botao
            titulo="Trocar senha"
            variante="secundario"
            icone="key-outline"
            onPress={() => router.push('/entrada/trocar-senha')}
          />
        </Cartao>

        <Cartao style={{ gap: espaco.md }}>
          <Linha style={{ justifyContent: 'space-between' }}>
            <Txt tipo="secao">Privacidade</Txt>
            <Etiqueta
              texto={aceitouAtual ? 'termo aceito' : 'aceite pendente'}
              cor={aceitouAtual ? cores.sucesso : cores.aviso}
              fundo={aceitouAtual ? cores.sucessoFraco : cores.avisoFraco}
            />
          </Linha>
          <Txt tipo="legenda" cor="fraco">
            Os seus registros são vistos por você e pelo seu nutricionista. As fotos ficam em
            armazenamento privado e só abrem por link temporário.
          </Txt>
          {ultimoAceite ? (
            <Txt tipo="legenda" cor="apagado">
              Último aceite: versão {ultimoAceite.version} em {dataCurta(ultimoAceite.acceptedAt)}
            </Txt>
          ) : null}
          {aceitouAtual ? null : (
            <Botao titulo="Aceitar o termo atual" variante="secundario" onPress={aceitarTermo} />
          )}
        </Cartao>

        <Separador />

        <Cartao style={{ gap: espaco.md }}>
          <Botao titulo="Sair da conta" variante="secundario" icone="log-out-outline" onPress={confirmarSaida} />

          {excluindo ? (
            <View style={{ gap: espaco.md }}>
              <Txt tipo="secao" cor="alerta">Excluir a conta</Txt>
              <Txt tipo="legenda" cor="fraco">
                Isso apaga a sua ficha, o diário, as medidas, as fotos e as mensagens. Não dá para
                desfazer. Confirme com a sua senha.
              </Txt>
              <Campo
                rotulo="Sua senha"
                valor={senhaDaExclusao}
                onChange={setSenhaDaExclusao}
                secureTextEntry
                autoComplete="current-password"
              />
              <Linha style={{ gap: espaco.sm }}>
                <Botao
                  titulo="Excluir para sempre"
                  variante="perigo"
                  onPress={excluirConta}
                  carregando={apagando}
                  desabilitado={senhaDaExclusao.length === 0}
                />
                <Botao
                  titulo="Cancelar"
                  variante="texto"
                  onPress={() => {
                    setExcluindo(false);
                    setSenhaDaExclusao('');
                  }}
                />
              </Linha>
            </View>
          ) : (
            <Botao
              titulo="Excluir a minha conta"
              variante="texto"
              onPress={() => {
                setErroDaAcao(null);
                setExcluindo(true);
              }}
            />
          )}
        </Cartao>

        <Txt tipo="legenda" cor="apagado" style={{ textAlign: 'center' }}>
          NutriApp · dados hospedados no Brasil
        </Txt>
      </Tela>
    </SafeAreaView>
  );
}
