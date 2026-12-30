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
export {
  IconButton,
  FileiraDeIcones,
  type VarianteDeIconButton,
  type TamanhoDeIconButton,
} from './botao-de-icone';
export { GlassSurface } from './superficie-de-vidro';
export { BarraDeAbasEmPilula } from './barra-de-abas';
export { Navegacao } from './navegacao';
export { TrilhoLateral, type AcaoDoTrilho, type Identidade } from './trilho';
export { MolduraDeAparelho } from './moldura-de-aparelho';
export { FaixaDoTopo, BotaoDeVisao, type TextosDoBotao } from './faixa-do-topo';
export { BotaoDeAjustes } from './botao-de-ajustes';
export { PontoDeAviso } from './ponto-de-aviso';
export { DuasColunas, TextoCorrido } from './duas-colunas';
export { MolduraDeEntrada } from './entrada-no-computador';
export { useTituloDaPagina } from './titulo-da-pagina';
export { destinoAtivo, type DestinoDeAba } from './destinos';
export { ProvedorDeRecolhimento, useRecolhimentoDaBarra } from './recolhimento';
export { Segmento, type OpcaoDeSegmento } from './segmento';
export { Gaveta } from './gaveta';
export { useAnelDeFoco, ESPESSURA_DO_FOCO, AFASTAMENTO_DO_FOCO, type AnelDeFoco } from './foco';
export { Sheet, ItemDeFolha } from './folha';
export { AdherenceStrip, type DiaDaFaixa } from './faixa-de-aderencia';
export { Chip } from './chip';
export { ProgressRing } from './anel';
export { MacroBars, type Macro } from './barras-macro';
export { ProgressBar } from './barra-progresso';
export { MacroChips, type ChipDeMacro } from './chips-de-macro';
export { PlanMealRow } from './linha-de-refeicao';
export { AnimatedNumber } from './numero-animado';
export { Skeleton, SkeletonCartao } from './esqueleto';
export { EmptyState, type Figura } from './vazio';
export { Toast, AncoraDeToast, type TomDeToast } from './toast';
export { Badge, type TomDeBadge } from './badge';
export { Avatar } from './avatar';
export { iniciaisDoNome, tintaDoNome, TINTAS, type Tinta } from './iniciais';
export { LogoMarca } from './logo-marca';
export {
  MealCard,
  kcalComOrigem,
  origemDoItem,
  alturaDoMealCard,
  type ItemDeRefeicao,
  type OrigemDoItem,
} from './cartao-refeicao';
export { PhotoReview, type ItemAnalisado, type Confianca } from './revisao-foto';
export { Celebracao } from './celebracao';

/**
 * Rodada 11 — o plano de verdade: variantes do dia, equivalentes ligados por
 * "ou", a conclusão atrás de um botão, a revisão do que foi importado, o
 * retrato e o aniversário. A régua de quando NÃO comemorar é código, não
 * recomendação: `comemoracao.ts`.
 */
export {
  equivalenteEmVigor,
  foiDecidida,
  quantasAlternativas,
  quantasEscondidas,
  temEscolha,
  textoDoEquivalente,
  varianteEmVigor,
  type EscolhasDoPaciente,
  type Equivalente,
  type ItemDoPlano,
  type VarianteDoDia,
} from './equivalentes';
export { EscolhaDeEquivalentes } from './escolha-de-equivalentes';
export { VariantesDoDia } from './variantes-do-dia';
export { BotaoDeConclusao, type MacroDaConclusao } from './conclusao-do-plano';
export {
  BlocoDeRevisao,
  ConferenciaDeDestinatario,
  TarjaDeRascunho,
  TrechoOriginal,
  type BlocoImportado,
  type ConfiancaDaLeitura,
} from './revisao-de-importacao';
export { compararNomes, pedacosDoNome, type RelacaoDeNomes } from './destinatario';
export { Retrato } from './retrato';
export { FaixaDeAniversario } from './faixa-de-aniversario';
export {
  JANELA_DE_SILENCIO,
  PALAVRAS_PROIBIDAS_NA_COMEMORACAO,
  TETO_DE_NOTIFICACOES_POR_DIA,
  decidirComemoracao,
  foraDaJanela,
  type ContextoDaComemoracao,
  type DecisaoDeComemoracao,
  type MotivoDeSilencio,
  type TipoDeComemoracao,
} from './comemoracao';
export { DemoDeMovimento } from './demo-movimento';
export { tato } from './tato';

/**
 * Reexportados de `@/tema` por conveniência: a galeria e a raiz do app
 * precisam dos provedores junto com os componentes, e um import só evita
 * esquecer o `<ProvedorDeMovimento/>`.
 */
export {
  ProvedorDeTema,
  ProvedorDeMovimento,
  ProvedorDeAparencia,
  ProvedorDeVidro,
  usePreferenciaDeTema,
  usePreferenciaDeMovimento,
  usePreferenciaDeTransparencia,
  ProvedorDeVisao,
  useForma,
  usePreferenciaDeVisao,
} from '@/tema';
