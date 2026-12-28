/**
 * Componentes visuais do NutriApp.
 *
 * REGRA: nada aqui chama API nem conhece regra de negócio. Tudo entra por
 * props. É o que permite ao agente funcional ligar estes componentes nas telas
 * sem risco, e ao designer mexer neles sem tocar em `app/app/**`.
 *
 * Nome exportado em inglês (`Button`, `Card`) porque o PRD §5 e o prompt §6 os
 * citam assim; arquivo em português, como o resto do projeto. Inconsistência
 * consciente, registrada em `docs/DESIGN.md`.
 */
export { Screen } from './tela';
export { Aurora } from './aurora';
export { Card } from './cartao';
export { GlassCard } from './cartao-vidro';
export { Button, type VarianteDeBotao } from './botao';
export { Chip } from './chip';
export { ProgressRing } from './anel';
export { MacroBars, type Macro } from './barras-macro';
export { AnimatedNumber } from './numero-animado';
export { Skeleton, SkeletonCartao } from './esqueleto';
export { EmptyState, type Figura } from './vazio';
export { Toast, AncoraDeToast, type TomDeToast } from './toast';
export { Badge, type TomDeBadge } from './badge';
export { LogoMarca } from './logo-marca';
export { tato } from './tato';
