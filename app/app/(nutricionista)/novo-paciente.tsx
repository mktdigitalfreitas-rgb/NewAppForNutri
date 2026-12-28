import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, ErroDaApi, mensagemDoErro } from '@/api/cliente';
import type { FichaCompleta } from '@/api/tipos';
import { Aviso, Botao, Campo, Cartao, Linha, Tela, Txt } from '@/componentes/base';
import { useToken } from '@/estado/sessao';
import { t } from '@/i18n';
import { espaco, raio, useCores } from '@/tema';

interface RespostaDaCriacao {
  patient: FichaCompleta;
  temporaryPassword: string;
}

/**
 * Cadastro de paciente pelo profissional.
 *
 * A senha temporária aparece UMA vez, nesta tela, e some ao sair: o que foi
 * para o banco é o hash, e nem a API sabe mais qual era. Por isso a tela não
 * deixa fechar sem mostrar — e avisa que não aparece de novo.
 *
 * Só nome e e-mail são obrigatórios. O resto da ficha se preenche depois, com
 * a pessoa na frente; exigir altura e data de nascimento aqui faria o
 * cadastro parar no meio.
 */
export default function NovoPaciente() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [objetivo, setObjetivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [campoComErro, setCampoComErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [criado, setCriado] = useState<RespostaDaCriacao | null>(null);
  const [copiado, setCopiado] = useState(false);

  async function criar() {
    setSalvando(true);
    setErro(null);
    setCampoComErro(null);
    try {
      const resposta = await chamarApi<RespostaDaCriacao>('/patients', {
        metodo: 'POST',
        token,
        corpo: {
          name: nome.trim(),
          email: email.trim().toLowerCase(),
          goal: objetivo.trim() || null,
        },
      });
      setCriado(resposta);
    } catch (e) {
      setErro(mensagemDoErro(e));
      if (e instanceof ErroDaApi) setCampoComErro(e.campo ?? null);
    } finally {
      setSalvando(false);
    }
  }

  if (criado) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
        <Tela>
          <Txt tipo="titulo">{t('novoPaciente.cadastrado', { nome: criado.patient.name })}</Txt>

          <Cartao style={{ gap: espaco.md, borderColor: cores.aviso }}>
            <Txt tipo="secao">{t('novoPaciente.senhaTemporaria')}</Txt>
            <Txt tipo="legenda" cor="fraco">
              {t('novoPaciente.avisoDaSenha')}
            </Txt>
            <View
              style={{
                backgroundColor: cores.neutroFraco,
                borderRadius: raio.md,
                padding: espaco.lg,
                alignItems: 'center',
              }}
            >
              <Txt tipo="numero">{criado.temporaryPassword}</Txt>
            </View>
            <Botao
              titulo={copiado ? t('novoPaciente.copiado') : t('novoPaciente.copiar')}
              variante="secundario"
              icone="copy-outline"
              onPress={async () => {
                await Clipboard.setStringAsync(criado.temporaryPassword);
                setCopiado(true);
              }}
            />
            <Txt tipo="legenda" cor="apagado">
              {t('novoPaciente.comoEleEntra', { email: criado.patient.email })}
            </Txt>
          </Cartao>

          <Botao
            titulo={t('novoPaciente.abrirFicha')}
            onPress={() => router.replace(`/paciente/${criado.patient.id}`)}
          />
          <Botao
            titulo={t('novoPaciente.voltarParaLista')}
            variante="texto"
            onPress={() => router.replace('/(nutricionista)')}
          />
        </Tela>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela>
        <Linha style={{ justifyContent: 'space-between' }}>
          <Txt tipo="titulo">{t('novoPaciente.titulo')}</Txt>
          <Botao titulo={t('novoPaciente.cancelar')} variante="texto" onPress={() => router.back()} />
        </Linha>

        {erro ? <Aviso texto={erro} /> : null}

        <Cartao style={{ gap: espaco.lg }}>
          <Campo
            rotulo={t('novoPaciente.nome')}
            valor={nome}
            onChange={setNome}
            dica={t('novoPaciente.dicaNome')}
            autoComplete="name"
            erro={campoComErro === 'name' ? erro : null}
          />
          <Campo
            rotulo={t('novoPaciente.email')}
            valor={email}
            onChange={setEmail}
            dica={t('novoPaciente.dicaEmail')}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            ajuda={t('novoPaciente.ajudaEmail')}
            erro={campoComErro === 'email' ? erro : null}
          />
          <Campo
            rotulo={t('novoPaciente.objetivo')}
            valor={objetivo}
            onChange={setObjetivo}
            dica={t('novoPaciente.dicaObjetivo')}
            ajuda={t('novoPaciente.ajudaObjetivo')}
            multiline
          />
        </Cartao>

        <Botao
          titulo={t('novoPaciente.cadastrar')}
          onPress={criar}
          carregando={salvando}
          desabilitado={nome.trim().length < 2 || email.trim().length === 0}
        />
        <Txt tipo="legenda" cor="apagado" style={{ textAlign: 'center' }}>
          O resto da ficha — altura, metas, plano — você preenche depois, na ficha dele.
        </Txt>
      </Tela>
    </SafeAreaView>
  );
}
