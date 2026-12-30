import { useRouter } from 'expo-router';
import { useSessao } from '@/estado/sessao';
import { t } from '@/i18n';
import { Segmento } from '@/ui';

/** Qual das duas faces da casa está aberta. */
export type FaceDaCasa = 'diario' | 'evolucao';

/**
 * O segmento que troca entre Diário e Evolução.
 *
 * POR QUE existe: no corte da Rodada 7, Diário e Progresso viraram a MESMA
 * casa na barra de navegação — são a mesma pergunta vista de dois lados ("o
 * que eu comi" e "no que deu"). Um destino só na barra exige uma porta entre
 * as duas telas, e a porta é este segmento, no topo das duas.
 *
 * Ele não aparece quando o diário daquele paciente está desligado: aí não há
 * duas faces, há uma, e um segmento de uma opção só é um enfeite que mente
 * sobre existir outro lugar para ir.
 *
 * Navega com `navigate`, e não com `push`: as duas telas são do mesmo
 * navegador de abas, e empilhar uma sobre a outra encheria o botão "voltar"
 * do Android de idas e vindas entre faces da mesma casa.
 */
export function SegmentoDaCasa({ face }: { face: FaceDaCasa }) {
  const router = useRouter();
  const { chaves } = useSessao();

  if (!chaves?.diaryEnabled) return null;

  return (
    <Segmento
      opcoes={[
        { chave: 'diario', rotulo: t('abas.diario') },
        { chave: 'evolucao', rotulo: t('progresso.evolucao') },
      ]}
      escolhida={face}
      onEscolher={(escolha) => {
        if (escolha === face) return;
        router.navigate(escolha === 'diario' ? '/(paciente)/diario' : '/(paciente)/progresso');
      }}
    />
  );
}
