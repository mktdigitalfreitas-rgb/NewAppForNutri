import { useCallback, useEffect, useRef, useState } from 'react';
import { chamarApi } from '@/api/cliente';
import { useDepoisDaAbertura } from '@/estado/abertura';
import { useSessao } from '@/estado/sessao';
import { decidirContagem } from './contagem';

/** O que `GET /me/unread` devolve. */
interface Resposta {
  unread: number;
}

/**
 * Quantas mensagens o paciente ainda não leu — para o ponto da barra.
 *
 * **Por que não é mais um `useRecurso` dentro de um botão.** Até a Rodada 7
 * isto vivia no `BotaoDeConversa`, no cabeçalho de cada tela de destino. A
 * Conversa voltou para a barra, o botão sumiu, e o contador ficou sem dono.
 * Mudá-lo de casa trouxe um risco concreto: o LEIAUTE passa a precisar do
 * número, e leiaute é a primeira coisa que monta. Um `useRecurso` ali poria
 * `/me/unread` na largada da abertura, ao lado de `/me/today` — que é
 * exatamente a rede que acabou de ser tirada de lá.
 *
 * Quando se reconta: ao mudar a rota em foco. Não há relógio de repetição —
 * a pessoa entra na Conversa (o ponto apaga na hora), lê, sai, e a saída é o
 * que dispara a recontagem. É um pedido por navegação, no máximo, e nenhum
 * enquanto a tela está parada.
 *
 * Erro nunca vira aviso: um ponto que não acendeu é melhor do que um alarme
 * vermelho por causa de rede ruim.
 */
export function useMensagensNaoLidas({
  ativo,
  rotaEmFoco,
  rotaDaConversa = 'conversa',
}: {
  /** Há destino de Conversa? (chave de mensagens ligada, sessão de paciente) */
  ativo: boolean;
  /** A rota em foco agora. */
  rotaEmFoco: string | null;
  rotaDaConversa?: string;
}): number {
  const { token } = useSessao();
  const aberturaTerminou = useDepoisDaAbertura();
  const [novas, setNovas] = useState(0);
  const ultimaRotaContada = useRef<string | null>(null);

  const contar = useCallback(async () => {
    if (!token) return;
    try {
      const resposta = await chamarApi<Resposta>('/me/unread', { token });
      setNovas(resposta.unread);
    } catch {
      // Silêncio de propósito: ver o comentário do cabeçalho.
    }
  }, [token]);

  useEffect(() => {
    const decisao = decidirContagem({
      ativo,
      temToken: token != null,
      aberturaTerminou,
      rotaEmFoco,
      rotaDaConversa,
      ultimaRotaContada: ultimaRotaContada.current,
    });
    if (decisao === 'desligado') {
      setNovas(0);
      ultimaRotaContada.current = null;
      return;
    }
    if (decisao === 'lendo') {
      setNovas(0);
      ultimaRotaContada.current = rotaEmFoco;
      return;
    }
    if (decisao !== 'contar') return;
    ultimaRotaContada.current = rotaEmFoco;
    void contar();
  }, [ativo, token, aberturaTerminou, rotaEmFoco, rotaDaConversa, contar]);

  return ativo ? novas : 0;
}
