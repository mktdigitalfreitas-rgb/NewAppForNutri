import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { chamarApi } from '@/api/cliente';
import { useRecurso } from '@/estado/recurso';
import { useSessao } from '@/estado/sessao';
import { t, tn } from '@/i18n';
import { IconButton } from '@/ui';

/** O que `GET /me/unread` devolve. */
interface Resposta {
  unread: number;
}

/**
 * O botão de Conversa do cabeçalho.
 *
 * POR QUE existe: no corte da Rodada 7 a barra de abas caiu de seis destinos
 * para quatro, e a Conversa foi o destino que saiu. Ela não podia sair sem
 * compensação — quem usa o app sobretudo para falar com a nutricionista é
 * exatamente quem pagaria a conta. A compensação é este botão: fica no
 * cabeçalho de TODAS as telas de destino, não só de uma, e acende um ponto
 * quando há mensagem nova.
 *
 * Ele some quando a chave de mensagens daquele paciente está desligada, pelo
 * mesmo motivo de sempre: é melhor a função não existir do que existir e
 * recusar ao toque.
 *
 * Mora em `funcionalidades/` e não em `ui/` porque CHAMA A API. O desenho —
 * superfície, alvo de 48 px, ponto de aviso — é do `IconButton`, que não sabe
 * de API nenhuma.
 */
export function BotaoDeConversa() {
  const router = useRouter();
  const { token, chaves } = useSessao();

  const buscar = useCallback(() => chamarApi<Resposta>('/me/unread', { token }), [token]);
  // `useRecurso` recarrega ao voltar o foco: a pessoa responde a mensagem,
  // volta para Hoje, e o ponto some sozinho. Erro aqui não vira aviso na tela
  // — um ponto que não apareceu é melhor do que um alarme vermelho por causa
  // de rede ruim.
  const { dados } = useRecurso(buscar);

  if (chaves?.messagesEnabled === false) return null;

  const novas = dados?.unread ?? 0;

  return (
    <IconButton
      icone="chatbubbles-outline"
      variante="moldura"
      aviso={novas > 0}
      // O rótulo diz o que o ponto diz, e diz melhor: quantas.
      rotulo={novas > 0 ? tn('conversa.abrirComNovas', novas) : t('conversa.abrir')}
      onPress={() => router.push('/(paciente)/conversa')}
    />
  );
}
