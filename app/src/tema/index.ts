/**
 * Tema do NutriApp — ponto único de entrada.
 *
 * `@/tema` resolve para este arquivo. As 31 telas que já importavam
 * `espaco`, `raio`, `fonte`, `sombra`, `useCores`, `aparenciaDaAderencia`,
 * `corDeIcone` e o tipo `Cores` do antigo `src/tema.ts` seguem funcionando sem
 * uma linha alterada — é por isso que tudo abaixo é reexportado com o mesmo
 * nome.
 *
 * O arquivo `src/tema.ts` foi substituído por esta pasta em vez de virar um
 * reexportador: manter `tema.ts` e `tema/` lado a lado torna a resolução do
 * módulo ambígua (`@/tema` passaria a ter dois alvos válidos).
 *
 * As regras que estes valores obedecem, com os contrastes medidos, estão em
 * `docs/DESIGN.md`.
 */

// Cor
export { useCores, useNomeDoTema, coresDoTema, temas, type Cores } from './cores';

// Aparência: provedores de tema e de movimento (escolha manual + galeria)
export {
  ProvedorDeTema,
  ProvedorDeMovimento,
  ProvedorDeAparencia,
  usePreferenciaDeTema,
  usePreferenciaDeMovimento,
} from './provedor';
export type {
  NomeDeTema,
  PreferenciaDeTema,
  PreferenciaDeMovimento,
} from './contexto';

// Vidro: a decisão de desfocar (preferência + sistema + fps medido) num ponto
// só. Quem desenha é `src/ui/superficie-de-vidro.tsx`.
export {
  ProvedorDeVidro,
  useVidro,
  usePreferenciaDeTransparencia,
  useMotivoDoVidro,
  superficieOpaca,
  vidro,
  PISO_DE_FPS,
  type PreferenciaDeTransparencia,
  type CamadaDeVidro,
  type MotivoSemVidro,
  type MotivoGlobal,
  type EstadoDeSuperficie,
} from './vidro';

// Marca (white-label: nome, cor, logo num arquivo só)
export { marca, type Marca } from './marca';

// Medida
export {
  espaco,
  raio,
  toque,
  larguraMaxima,
  sombra,
  sombraMedia,
  sombraEscura,
  sombraMediaEscura,
  sombraDoTema,
  brilho,
  respiroDaTela,
  useTextoAmpliado,
  ALTURA_DA_BARRA_DE_ABAS,
  FOLGA_ACIMA_DA_BARRA,
  ALTURA_DA_PILULA,
  ALTURA_DA_PILULA_ENCOLHIDA,
  LARGURA_DA_PILULA_ENCOLHIDA,
  MARGEM_LATERAL_DA_PILULA,
  RESPIRO_DA_PILULA,
  FOLGA_ABAIXO_DA_PILULA,
  larguraDaPilula,
  type Respiro,
  type TextoAmpliado,
} from './medidas';

// Tipografia
export {
  fonte,
  tetoDeAmpliacao,
  tetoDeMoldura,
  tetoDeFonte,
  deveEmpilhar,
  ESCALA_QUE_EMPILHA,
  type NomeDeFonte,
} from './tipografia';

// Movimento
export {
  duracao,
  curva,
  mola,
  molaSuave,
  molaViva,
  molaPressao,
  molaDaBarra,
  useMovimento,
  type Movimento,
} from './movimento';

// Leitor de tela: a preferência que, como o movimento reduzido, desliga o
// que se mexe sozinho.
export { useLeitorDeTela } from './leitor-de-tela';

// Aderência
export { aparenciaDaAderencia } from './aderencia';
