import { t } from '@/i18n';
import type { DestinoDeAba } from '@/ui';

/**
 * Os destinos do profissional — num lugar só, porque agora são dois lugares.
 *
 * Eles nasceram dentro de `(nutricionista)/_layout.tsx`, onde bastavam. Na
 * Rodada 8 a ficha de um paciente passou a ser desenhada DENTRO do painel do
 * computador (quadro `nutri`), e a ficha é uma pilha fora das abas: ela
 * precisa desenhar o mesmo trilho, com os mesmos destinos. Duas listas
 * copiadas divergiriam no primeiro item novo, e a navegação piscaria ao abrir
 * um paciente.
 *
 * **Três, desde a Rodada 8:** o Perfil saiu da barra e foi para dentro de
 * Configurações, atrás da engrenagem. O argumento está em `docs/DESIGN.md`.
 */
export function destinosDoNutricionista(): DestinoDeAba[] {
  return [
    { rota: 'index', rotulo: t('abas.pacientes'), icone: 'people-outline', iconeAtivo: 'people' },
    { rota: 'feed', rotulo: t('abas.atividade'), icone: 'pulse-outline', iconeAtivo: 'pulse' },
    {
      rota: 'ferramentas',
      rotulo: t('abas.ferramentas'),
      icone: 'construct-outline',
      iconeAtivo: 'construct',
    },
  ];
}
