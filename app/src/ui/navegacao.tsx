import { useForma } from '@/tema';
import { BarraDeAbasEmPilula } from './barra-de-abas';
import type { DestinoDeAba } from './destinos';
import { TrilhoLateral, type AcaoDoTrilho, type Identidade } from './trilho';

/**
 * A navegação do app, na forma que a janela pede.
 *
 * Um componente só, dois desenhos: a pílula flutuante de baixo até 1023 px, o
 * trilho lateral a partir de 1024. É deliberado que a ESCOLHA more aqui, e não
 * nos dois leiautes de abas: eles passam os mesmos destinos e recebem de volta
 * "tocou neste", sem saber qual forma está na tela. Se um dia houver uma
 * terceira forma (um tablet em pé, por exemplo), ela nasce neste arquivo.
 *
 * `identidade` e `acao` só são desenhadas pelo trilho — no celular não há onde
 * pô-las, e inventar lugar seria poluir a tela pequena, que é a que importa.
 */
export function Navegacao({
  destinos,
  rotaAtiva,
  onEscolher,
  identidade,
  acao,
}: {
  destinos: readonly DestinoDeAba[];
  rotaAtiva: string | null;
  onEscolher: (rota: string) => void;
  identidade?: Identidade | null;
  acao?: AcaoDoTrilho | null;
}) {
  const { trilho } = useForma();

  if (trilho === 'nenhum') {
    return (
      <BarraDeAbasEmPilula destinos={destinos} rotaAtiva={rotaAtiva} onEscolher={onEscolher} />
    );
  }

  return (
    <TrilhoLateral
      destinos={destinos}
      rotaAtiva={rotaAtiva}
      onEscolher={onEscolher}
      comRotulo={trilho === 'rotulo'}
      identidade={identidade}
      acao={acao}
    />
  );
}
