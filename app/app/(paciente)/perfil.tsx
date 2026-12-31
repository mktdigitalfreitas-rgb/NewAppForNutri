import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { Chaves, FichaDoPaciente, Usuario } from '@/api/tipos';
import { Aviso, Botao, Campo, Cartao, Etiqueta, Linha, Separador, Tela, Txt } from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { RodapeDeVersao } from '@/funcionalidades/conta/rodape-de-versao';
import { useSessao, useToken } from '@/estado/sessao';
import { dataCurta } from '@/formato';
import { t } from '@/i18n';
import { gravarRetrato, lerRetrato, removerRetrato } from '@/funcionalidades/perfil/foto';
import { BotaoDeAjustes, Retrato } from '@/ui';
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

  /**
   * O retrato. Fica no aparelho — a API não tem rota de foto de perfil, e a
   * razão de não inventar uma às pressas está em `funcionalidades/perfil/foto.ts`.
   */
  const [retrato, setRetrato] = useState<string | null>(null);
  useEffect(() => {
    if (!usuario) return;
    let vivo = true;
    void lerRetrato(usuario.id).then((uri) => {
      if (vivo) setRetrato(uri);
    });
    return () => {
      vivo = false;
    };
  }, [usuario]);

  async function trocarFoto() {
    if (!usuario) return;
    setErroDaAcao(null);
    const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissao.granted) {
      setErroDaAcao(t('foto.permissaoGaleria'));
      return;
    }
    const escolha = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      // Quadrado porque o Retrato é redondo: recortar depois é o app
      // escolhendo sozinho o que fica de fora do rosto de alguém.
      aspect: [1, 1],
      quality: 0.8,
    });
    if (escolha.canceled || !escolha.assets[0]) return;
    try {
      setRetrato(await gravarRetrato(usuario.id, escolha.assets[0].uri));
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
    }
  }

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
          <BotaoDeAjustes
            rotulo={t('ajustes.abrir')}
            onPress={() => router.push('/(paciente)/ajustes')}
          />
        </Linha>
        {erro ? <Aviso texto={erro} /> : null}
        {erroDaAcao ? <Aviso texto={erroDaAcao} /> : null}
        {recado ? <Aviso texto={recado} tipo="ok" /> : null}

        {/*
          Retrato, nascimento e quem cuida de mim (Rodada 11).

          A data de nascimento e o nome do profissional são de LEITURA: quem
          os altera é o nutricionista, na ficha. Mostrá-los como campo
          editável prometeria uma edição que a API não aceita; mostrá-los
          como texto é a verdade, e é o que o paciente quer saber ("quem está
          cuidando de mim?").
        */}
        <Cartao style={{ gap: espaco.md, alignItems: 'center' }}>
          <Retrato
            nome={dados?.user.name ?? usuario?.name ?? ''}
            fotoUri={retrato}
            onTrocar={() => void trocarFoto()}
          />
          <Txt tipo="legenda" cor="apagado" style={{ textAlign: 'center' }}>
            {t('perfil.fotoNoAparelho')}
          </Txt>
          {retrato ? (
            <Botao
              titulo={t('perfil.removerFoto')}
              variante="texto"
              icone="trash-outline"
              onPress={() => {
                if (!usuario) return;
                void removerRetrato(usuario.id).then(() => setRetrato(null));
              }}
            />
          ) : null}
        </Cartao>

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
              <View style={{ gap: 2 }}>
                <Txt tipo="legenda" cor="apagado">{t('perfil.nascimento')}</Txt>
                <Txt>
                  {dados?.patient?.birthDate
                    ? dataCurta(dados.patient.birthDate)
                    : t('perfil.semNascimento')}
                </Txt>
              </View>
              <View style={{ gap: 2 }}>
                <Txt tipo="legenda" cor="apagado">{t('perfil.responsavel')}</Txt>
                <Txt>{dados?.patient?.registeredBy ?? t('perfil.semResponsavel')}</Txt>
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
