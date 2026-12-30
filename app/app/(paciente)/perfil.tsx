import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { Chaves, FichaDoPaciente, Usuario } from '@/api/tipos';
import { Aviso, Botao, Campo, Cartao, Etiqueta, Linha, Separador, Tela, Txt } from '@/componentes/base';
import { BotaoDeConversa } from '@/funcionalidades/conversa/botao-de-conversa';
import { useRecurso } from '@/estado/recurso';
import { AjusteDeAparencia } from '@/funcionalidades/aparencia/seletor';
import { RodapeDeVersao } from '@/funcionalidades/conta/rodape-de-versao';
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
      setRecado(t('perfil.dadosAtualizados'));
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
      setRecado(t('perfil.termoAceitoRecado'));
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
    Alert.alert(t('perfil.sair'), t('perfil.confirmarSaida'), [
      { text: t('perfil.ficar'), style: 'cancel' },
      { text: t('perfil.sairCurto'), style: 'destructive', onPress: () => void sair() },
    ]);
  }

  const aceitouAtual = (dados?.consents ?? []).some(
    (consentimento) => consentimento.version === dados?.consentVersion,
  );
  const ultimoAceite = dados?.consents?.[0];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        {/* A Conversa saiu da barra de abas (Rodada 7) e está no cabeçalho. */}
        <Linha style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Txt tipo="titulo" style={{ flexShrink: 1 }} numberOfLines={1}>
            {t('perfil.titulo')}
          </Txt>
          <BotaoDeConversa />
        </Linha>
        {erro ? <Aviso texto={erro} /> : null}
        {erroDaAcao ? <Aviso texto={erroDaAcao} /> : null}
        {recado ? <Aviso texto={recado} tipo="ok" /> : null}

        <Cartao style={{ gap: espaco.md }}>
          {editando ? (
            <>
              <Campo rotulo={t('perfil.nome')} valor={nome} onChange={setNome} autoComplete="name" />
              <Campo
                rotulo={t('perfil.email')}
                valor={email}
                onChange={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
              />
              <Linha style={{ gap: espaco.sm }}>
                <Botao titulo={t('perfil.salvar')} onPress={salvarPerfil} carregando={salvando} />
                <Botao titulo={t('perfil.cancelar')} variante="texto" onPress={() => setEditando(false)} />
              </Linha>
            </>
          ) : (
            <>
              <View style={{ gap: 2 }}>
                <Txt tipo="legenda" cor="apagado">{t('perfil.nome')}</Txt>
                <Txt tipo="secao">{dados?.user.name ?? usuario?.name ?? '—'}</Txt>
              </View>
              <View style={{ gap: 2 }}>
                <Txt tipo="legenda" cor="apagado">{t('perfil.email')}</Txt>
                <Txt>{dados?.user.email ?? usuario?.email ?? '—'}</Txt>
              </View>
              <Botao titulo={t('perfil.editar')} variante="secundario" icone="create-outline" onPress={abrirEdicao} />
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

        <AjusteDeAparencia />

        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="secao">{t('perfil.senha')}</Txt>
          <Txt tipo="legenda" cor="fraco">
            {t('perfil.ajudaSenha')}
          </Txt>
          <Botao
            titulo={t('perfil.trocarSenha')}
            variante="secundario"
            icone="key-outline"
            onPress={() => router.push('/entrada/trocar-senha')}
          />
        </Cartao>

        <Cartao style={{ gap: espaco.md }}>
          <Linha style={{ justifyContent: 'space-between' }}>
            <Txt tipo="secao">{t('perfil.privacidade')}</Txt>
            <Etiqueta
              texto={aceitouAtual ? t('perfil.termoAceito') : t('perfil.aceitePendente')}
              cor={aceitouAtual ? cores.sucesso : cores.aviso}
              fundo={aceitouAtual ? cores.sucessoFraco : cores.avisoFraco}
            />
          </Linha>
          <Txt tipo="legenda" cor="fraco">
            {t('perfil.textoPrivacidade')}
          </Txt>
          {ultimoAceite ? (
            <Txt tipo="legenda" cor="apagado">
              {t('perfil.ultimoAceite', {
                versao: ultimoAceite.version,
                data: dataCurta(ultimoAceite.acceptedAt),
              })}
            </Txt>
          ) : null}
          {aceitouAtual ? null : (
            <Botao titulo={t('perfil.aceitarTermo')} variante="secundario" onPress={aceitarTermo} />
          )}
        </Cartao>

        <Separador />

        <Cartao style={{ gap: espaco.md }}>
          <Botao titulo={t('perfil.sair')} variante="secundario" icone="log-out-outline" onPress={confirmarSaida} />

          {excluindo ? (
            <View style={{ gap: espaco.md }}>
              <Txt tipo="secao" cor="alerta">{t('perfil.excluirConta')}</Txt>
              <Txt tipo="legenda" cor="fraco">
                {t('perfil.textoExcluir')}
              </Txt>
              <Campo
                rotulo={t('perfil.suaSenha')}
                valor={senhaDaExclusao}
                onChange={setSenhaDaExclusao}
                secureTextEntry
                autoComplete="current-password"
              />
              <Linha style={{ gap: espaco.sm }}>
                <Botao
                  titulo={t('perfil.excluirParaSempre')}
                  variante="perigo"
                  onPress={excluirConta}
                  carregando={apagando}
                  desabilitado={senhaDaExclusao.length === 0}
                />
                <Botao
                  titulo={t('perfil.cancelar')}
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
              titulo={t('perfil.abrirExclusao')}
              variante="texto"
              onPress={() => {
                setErroDaAcao(null);
                setExcluindo(true);
              }}
            />
          )}
        </Cartao>

        <View style={{ gap: espaco.xs }}>
          <Txt tipo="legenda" cor="apagado" style={{ textAlign: 'center' }}>
            {t('perfil.rodape')}
          </Txt>
          <RodapeDeVersao />
        </View>
      </Tela>
    </SafeAreaView>
  );
}
