import { useCallback, useState } from 'react';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { Recibo } from '@/api/tipos';
import { t } from '@/i18n';
import { AncoraDeToast, Toast } from '@/ui';
import { podeDesfazer } from './recibo';

/**
 * Remover com recibo, e o "Desfazer" que vem junto.
 *
 * O `Toast` com ação existia desde a Rodada 6 e nunca tinha sido usado em
 * tela nenhuma: não havia o que ele chamasse. Agora há — `DELETE /me/meals/:id`
 * e `DELETE /me/weights/:date` devolvem um recibo, e
 * `POST /me/removals/:id/undo` traz a linha de volta.
 *
 * **Por que um gancho e não um componente de tela.** Três telas removem coisa
 * (diário, hoje e progresso) e as três precisam do mesmo par: a chamada e o
 * aviso com o botão. Repetir isso em três lugares garantiria que num deles o
 * "Desfazer" ficasse de fora — que é precisamente o defeito que esta função
 * existe para não ter.
 *
 * **O aviso é persistente enquanto houver o que desfazer.** Um "Desfazer" que
 * some em 3 s é um "Desfazer" que não existe para quem lê devagar, para quem
 * usa leitor de tela e para quem foi guardar o celular no bolso. Ele só sai
 * quando a pessoa fecha, desfaz, ou a tela muda.
 */
export function useRemocaoComRecibo(token: string | null) {
  const [recibo, setRecibo] = useState<Recibo | null>(null);
  const [recado, setRecado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const limpar = useCallback(() => {
    setRecibo(null);
    setRecado(null);
    setErro(null);
  }, []);

  /**
   * Remove, e guarda o recibo que o servidor devolveu.
   *
   * `aoConcluir` é a recarga da tela: é quem chama que sabe o que recarregar,
   * e esperar por ela antes de mostrar o aviso evita o instante em que a
   * linha removida ainda está desenhada embaixo do "Desfazer".
   */
  const remover = useCallback(
    async (caminho: string, aoConcluir?: () => void | Promise<void>) => {
      setOcupado(true);
      setErro(null);
      setRecado(null);
      try {
        const resposta = await chamarApi<{ ok: boolean; recibo: Recibo }>(caminho, {
          metodo: 'DELETE',
          token,
        });
        await aoConcluir?.();
        setRecibo(podeDesfazer(resposta.recibo) ? resposta.recibo : null);
        setRecado(t('removidos.removemos'));
      } catch (e) {
        setErro(mensagemDoErro(e));
      } finally {
        setOcupado(false);
      }
    },
    [token],
  );

  const desfazer = useCallback(
    async (alvo: Recibo, aoConcluir?: () => void | Promise<void>) => {
      setOcupado(true);
      setErro(null);
      try {
        await chamarApi(`/me/removals/${alvo.id}/undo`, { metodo: 'POST', token });
        await aoConcluir?.();
        setRecibo(null);
        setRecado(t('removidos.voltou'));
      } catch (e) {
        // O servidor recusa por motivo previsto (prazo vencido, valor
        // substituído) e a mensagem dele é a que diz o que aconteceu. O
        // recibo some: o botão não pode continuar ali convidando de novo.
        setRecibo(null);
        setErro(mensagemDoErro(e));
      } finally {
        setOcupado(false);
      }
    },
    [token],
  );

  return { recibo, recado, erro, ocupado, remover, desfazer, limpar };
}

/**
 * O aviso com o botão "Trazer de volta", ancorado no topo da tela.
 *
 * Fica fora do gancho porque é a tela que decide ONDE ele aparece — e porque
 * um gancho que desenha é um gancho que não dá para usar duas vezes.
 */
export function AvisoDeRemocao({
  estado,
  aoDesfazer,
}: {
  estado: ReturnType<typeof useRemocaoComRecibo>;
  aoDesfazer: (recibo: Recibo) => void;
}) {
  const { recibo, recado, erro, limpar } = estado;
  if (!recibo && !recado && !erro) return null;

  return (
    <AncoraDeToast>
      {erro ? (
        <Toast texto={erro} tom="erro" aoFechar={limpar} />
      ) : recibo ? (
        <Toast
          texto={`${recado ?? t('removidos.removemos')} ${recibo.descricao}`}
          tom="info"
          persistente
          acao={{ titulo: t('removidos.desfazer'), onPress: () => aoDesfazer(recibo) }}
          aoFechar={limpar}
        />
      ) : (
        <Toast texto={recado ?? ''} tom="ok" aoFechar={limpar} />
      )}
    </AncoraDeToast>
  );
}
