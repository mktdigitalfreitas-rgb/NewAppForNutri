import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { chamarApi } from '@/api/cliente';
import type { TarefaDaRotina } from '@/api/tipos';
import { Cartao, Linha, Txt } from '@/componentes/base';
import { useToken } from '@/estado/sessao';
import { inteiro } from '@/formato';
import { t } from '@/i18n';
import { espaco, raio, toque, useCores } from '@/tema';
import { tato } from '@/ui';
import { enfileirar, enviarPendentes, removerDaFila } from './fila';

/** Os três copos mais comuns. Fixos nesta versão (regra da spec 03). */
const COPOS = [200, 300, 500] as const;

/**
 * Água em um toque (spec 03, PRD §2.3-1).
 *
 * Três regras que explicam o código:
 *
 *  1. **O número muda na tela antes de ir ao servidor.** Quem está com o copo
 *     na mão não espera resposta de rede para ver o registro.
 *  2. **O `POST` manda o TOTAL do dia**, não o incremento, porque
 *     `routine_checks` é único por `(task_id, date)`.
 *  3. **Passar da meta não é erro.** Sem alerta, sem cor de erro, sem
 *     mensagem. Não existe "você bebeu demais" neste app, e os botões
 *     continuam funcionando depois da meta.
 *
 * Se o paciente não tem tarefa de água prescrita, este cartão não existe: o
 * app não inventa meta de hidratação.
 */
export function CartaoDeAgua({
  tarefa,
  data,
  aoRegistrar,
}: {
  tarefa: TarefaDaRotina;
  /** Data de hoje no fuso do APARELHO, decidida pela tela. */
  data: string;
  /** Chamada depois de um envio aceito, para a tela recarregar os totais. */
  aoRegistrar?: () => void;
}) {
  const cores = useCores();
  const token = useToken();

  const doServidor = tarefa.value ?? 0;
  const [total, setTotal] = useState(doServidor);
  const [pendente, setPendente] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const historico = useRef<number[]>([]);

  // Enquanto não há acréscimo local em voo, o servidor manda no número: é ele
  // que sabe o que foi registrado no outro aparelho ou ontem à noite.
  useEffect(() => {
    if (!pendente && !enviando) setTotal(doServidor);
  }, [doServidor, pendente, enviando]);

  // Na montagem, tenta esvaziar o que ficou de uma sessão sem rede.
  useEffect(() => {
    void enviarPendentes(token).then((quantos) => {
      if (quantos > 0) {
        setPendente(false);
        aoRegistrar?.();
      }
    });
  }, [token, aoRegistrar]);

  const enviar = useCallback(
    async (novoTotal: number) => {
      const feito = tarefa.target != null && tarefa.target > 0 ? novoTotal >= tarefa.target : novoTotal > 0;
      setEnviando(true);
      try {
        await chamarApi('/me/routine-check', {
          metodo: 'POST',
          token,
          corpo: { taskId: tarefa.id, date: data, value: novoTotal, done: feito },
        });
        await removerDaFila(tarefa.id, data);
        setPendente(false);
        aoRegistrar?.();
      } catch {
        // Sem rede: o número continua na tela e o envio fica guardado.
        await enfileirar({ taskId: tarefa.id, date: data, value: novoTotal, done: feito });
        setPendente(true);
      } finally {
        setEnviando(false);
      }
    },
    [aoRegistrar, data, tarefa.id, tarefa.target, token],
  );

  function somar(ml: number) {
    const novo = Math.min(total + ml, 100_000);
    historico.current.push(total);
    setTotal(novo);
    tato.leve();
    void enviar(novo);
  }

  function desfazer() {
    const anterior = historico.current.pop();
    if (anterior === undefined) return;
    setTotal(anterior);
    tato.leve();
    void enviar(anterior);
  }

  const meta = tarefa.target ?? 0;
  const alcancada = meta > 0 && total >= meta;
  const fracao = meta > 0 ? Math.min(1, total / meta) : 0;
  const unidade = tarefa.unit ?? 'ml';

  return (
    <Cartao
      style={{
        gap: espaco.md,
        borderColor: alcancada ? cores.principal : cores.borda,
        borderWidth: alcancada ? 1 : undefined,
      }}
    >
      <Linha style={{ justifyContent: 'space-between' }}>
        <Linha gap={espaco.sm}>
          <Ionicons name="water" size={20} color={cores.principal} />
          <Txt tipo="secao">{tarefa.label}</Txt>
        </Linha>
        {enviando ? (
          <Ionicons name="sync-outline" size={16} color={cores.textoApagado} />
        ) : pendente ? (
          <Ionicons name="cloud-offline-outline" size={16} color={cores.aviso} />
        ) : null}
      </Linha>

      <Txt tipo="numero" cor={alcancada ? 'principal' : 'texto'}>
        {meta > 0
          ? t('agua.doDia', { valor: `${inteiro(total)} ${unidade}`, meta: `${inteiro(meta)} ${unidade}` })
          : t('agua.semMeta', { valor: `${inteiro(total)} ${unidade}` })}
      </Txt>

      {meta > 0 ? (
        <View
          accessible={false}
          style={{
            height: 10,
            borderRadius: raio.cheio,
            backgroundColor: cores.neutroFraco,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              width: `${fracao * 100}%`,
              height: '100%',
              backgroundColor: cores.principal,
            }}
          />
        </View>
      ) : null}

      {alcancada ? (
        <Txt tipo="legenda" cor="principal">
          {t('agua.metaAlcancada')}
        </Txt>
      ) : null}

      <Linha gap={espaco.sm}>
        {COPOS.map((ml) => (
          <Pressable
            key={ml}
            onPress={() => somar(ml)}
            accessibilityRole="button"
            accessibilityLabel={t('agua.adicionar', { ml })}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: toque.confortavel,
              borderRadius: raio.md,
              backgroundColor: cores.principalFraco,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Txt tipo="corpoForte" cor="principal">{`+${ml}`}</Txt>
          </Pressable>
        ))}
        <Pressable
          onPress={desfazer}
          disabled={historico.current.length === 0}
          accessibilityRole="button"
          accessibilityLabel={t('agua.desfazer')}
          accessibilityState={{ disabled: historico.current.length === 0 }}
          style={({ pressed }) => ({
            width: toque.confortavel,
            minHeight: toque.confortavel,
            borderRadius: raio.md,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: historico.current.length === 0 ? 0.35 : pressed ? 0.7 : 1,
          })}
        >
          <Ionicons name="arrow-undo-outline" size={20} color={cores.textoFraco} />
        </Pressable>
      </Linha>

      {pendente ? (
        <Txt tipo="legenda" cor="aviso">
          {t('agua.pendente')}
        </Txt>
      ) : null}
    </Cartao>
  );
}
