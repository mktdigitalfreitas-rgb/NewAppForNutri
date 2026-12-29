import { useCallback, useState } from 'react';
import { Switch, View } from 'react-native';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import { Aviso, Botao, Cartao, Linha, Txt } from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { quandoFoi } from '@/formato';
import { t, tn } from '@/i18n';
import { espaco, useCores } from '@/tema';

/**
 * As automações do consultório, na aba Ferramentas.
 *
 * Por que aparece, e com interruptor e registro: uma automação que o dono do
 * consultório não vê é uma automação que ele vai descobrir pela boca de um
 * paciente ("por que o app me mandou isso?"). O nome e a explicação vêm do
 * servidor, não daqui — é ele que decide o que existe.
 *
 * O botão "rodar agora" não é um atalho de desenvolvedor: não há processo
 * vivo numa função de borda, então ou um cron bate na rota, ou alguém bate.
 * A execução é idempotente, então apertar duas vezes é inofensivo — e a
 * segunda vez responde "nada a fazer", que é como ele comprova isso.
 */

interface Automacao {
  chave: string;
  nome: string;
  explicacao: string;
  ligada: boolean;
  porEvento: boolean;
}

interface LinhaDoRegistro {
  id: number;
  key: string;
  patient_id: number;
  period: string;
  detail: string | null;
  created_at: string;
}

interface Resposta {
  automations: Automacao[];
  log: LinhaDoRegistro[];
}

export function CartaoDeAutomacoes() {
  const cores = useCores();
  const token = useToken();

  const buscar = useCallback(() => chamarApi<Resposta>('/automations', { token }), [token]);
  const { dados, erro, carregando, recarregar } = useRecurso(buscar);

  const [trocando, setTrocando] = useState<string | null>(null);
  const [rodando, setRodando] = useState(false);
  const [recado, setRecado] = useState<string | null>(null);
  const [erroDaAcao, setErroDaAcao] = useState<string | null>(null);

  async function trocar(chave: string, valor: boolean) {
    setTrocando(chave);
    setErroDaAcao(null);
    try {
      await chamarApi(`/automations/${chave}`, { metodo: 'PATCH', token, corpo: { enabled: valor } });
      await recarregar();
    } catch {
      setErroDaAcao(t('automacoes.erroAoTrocar'));
    } finally {
      setTrocando(null);
    }
  }

  async function rodarAgora() {
    setRodando(true);
    setErroDaAcao(null);
    setRecado(null);
    try {
      const resultado = await chamarApi<{ executadas: number }>('/automations/run', {
        metodo: 'POST',
        token,
        corpo: {},
      });
      setRecado(
        resultado.executadas === 0
          ? t('automacoes.nadaAFazer')
          : tn('automacoes.feito', resultado.executadas),
      );
      await recarregar();
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
    } finally {
      setRodando(false);
    }
  }

  return (
    <Cartao style={{ gap: espaco.md }}>
      <Txt tipo="secao">{t('automacoes.titulo')}</Txt>
      <Txt tipo="legenda" cor="fraco">{t('automacoes.explicacao')}</Txt>

      {erro ? <Aviso texto={erro} /> : null}
      {erroDaAcao ? <Aviso texto={erroDaAcao} /> : null}
      {recado ? <Aviso texto={recado} tipo="ok" /> : null}

      {carregando ? (
        <Txt tipo="legenda" cor="apagado">…</Txt>
      ) : (
        (dados?.automations ?? []).map((automacao) => (
          <View key={automacao.chave} style={{ gap: 4 }}>
            <Linha style={{ justifyContent: 'space-between', gap: espaco.md }}>
              <Txt tipo="corpoForte" style={{ flex: 1 }}>{automacao.nome}</Txt>
              <Switch
                value={automacao.ligada}
                onValueChange={(valor) => void trocar(automacao.chave, valor)}
                disabled={trocando !== null}
                trackColor={{ true: cores.principal, false: cores.borda }}
                accessibilityLabel={automacao.nome}
              />
            </Linha>
            <Txt tipo="legenda" cor="apagado">{automacao.explicacao}</Txt>
          </View>
        ))
      )}

      <Botao
        titulo={rodando ? t('automacoes.rodando') : t('automacoes.rodarAgora')}
        variante="secundario"
        icone="play-outline"
        onPress={() => void rodarAgora()}
        carregando={rodando}
      />

      <View style={{ gap: espaco.sm }}>
        <Txt tipo="corpoForte">{t('automacoes.registro')}</Txt>
        {(dados?.log ?? []).length === 0 ? (
          <Txt tipo="legenda" cor="apagado">{t('automacoes.registroVazio')}</Txt>
        ) : (
          (dados?.log ?? []).slice(0, 10).map((linha) => (
            <Linha key={linha.id} style={{ justifyContent: 'space-between', gap: espaco.sm }}>
              <Txt tipo="legenda" cor="fraco" style={{ flex: 1 }} numberOfLines={1}>
                {nomeDaChave(dados?.automations ?? [], linha.key)}
                {linha.detail ? ` · ${linha.detail}` : ''}
              </Txt>
              <Txt tipo="legenda" cor="apagado">{quandoFoi(linha.created_at)}</Txt>
            </Linha>
          ))
        )}
      </View>
    </Cartao>
  );
}

/** O registro guarda a chave; a tela mostra o nome que o servidor deu a ela. */
function nomeDaChave(automacoes: Automacao[], chave: string): string {
  return automacoes.find((a) => a.chave === chave)?.nome ?? chave;
}
