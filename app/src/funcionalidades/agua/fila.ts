import { chamarApi } from '@/api/cliente';
import { apagarGuardado, gravarGuardado, lerGuardado } from '@/estado/guardado';

/**
 * Fila de envios pendentes da rotina (spec 03).
 *
 * O caso real: a pessoa bebe água no metrô, sem sinal. O acréscimo tem de
 * aparecer na tela na hora e sair do aparelho quando a internet voltar — e
 * não sumir porque o `POST` falhou enquanto ninguém olhava.
 *
 * Um item por `(tarefa, data)`: `routine_checks` é único por esse par e os
 * botões mandam o TOTAL acumulado, não o incremento. Guardar vários
 * incrementos pendentes só produziria envios que se sobrescrevem.
 */

const CHAVE = 'rotina.pendentes';

export interface EnvioPendente {
  taskId: number;
  date: string;
  value: number;
  done: boolean;
}

export async function lerPendentes(): Promise<EnvioPendente[]> {
  return (await lerGuardado<EnvioPendente[]>(CHAVE)) ?? [];
}

export async function enfileirar(envio: EnvioPendente): Promise<void> {
  const atuais = await lerPendentes();
  const outros = atuais.filter(
    (item) => !(item.taskId === envio.taskId && item.date === envio.date),
  );
  await gravarGuardado(CHAVE, [...outros, envio]);
}

export async function removerDaFila(taskId: number, date: string): Promise<void> {
  const restantes = (await lerPendentes()).filter(
    (item) => !(item.taskId === taskId && item.date === date),
  );
  if (restantes.length === 0) await apagarGuardado(CHAVE);
  else await gravarGuardado(CHAVE, restantes);
}

/**
 * Tenta enviar tudo que está pendente. Devolve quantos saíram.
 *
 * O que falha continua na fila; o que a API recusa por regra (tarefa apagada,
 * por exemplo) sai, porque reenviar para sempre um pedido que nunca será
 * aceito é como o aplicativo trava sozinho.
 */
export async function enviarPendentes(token: string): Promise<number> {
  const pendentes = await lerPendentes();
  let enviados = 0;
  for (const envio of pendentes) {
    try {
      await chamarApi('/me/routine-check', {
        metodo: 'POST',
        token,
        corpo: { taskId: envio.taskId, date: envio.date, value: envio.value, done: envio.done },
      });
      await removerDaFila(envio.taskId, envio.date);
      enviados += 1;
    } catch (erro) {
      const status = (erro as { status?: number }).status;
      if (status !== undefined && status >= 400 && status < 500 && status !== 401) {
        await removerDaFila(envio.taskId, envio.date);
      }
      // 401, 5xx e falha de rede: fica na fila para a próxima tentativa.
    }
  }
  return enviados;
}
