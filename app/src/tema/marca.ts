/**
 * Marca — arquivo único de white-label.
 *
 * Trocar a marca do nutricionista é editar SÓ este arquivo. Nome, cor e logo
 * não aparecem literais em nenhum outro lugar do app.
 *
 * Exigido pelo PRD §5 e pelo prompt de orquestração §6.
 *
 * Fora daqui ainda existem dois lugares com os mesmos valores, porque são do
 * agente funcional e um arquivo de configuração nativa não importa TypeScript:
 * `app.json` (`expo.name`, `web.themeColor`, `android.adaptiveIcon`) e os PNGs
 * de `assets/`. Pedido aberto no BOARD §5 para mantê-los em sincronia.
 */
export const marca = {
  /** Nome exibido. Provisório, conforme o PRD. */
  nome: 'NutriApp',
  /** Versão curta, para onde não cabe o nome inteiro (aba, crachá). */
  nomeCurto: 'NutriApp',
  /** Uma linha, usada na entrada e na loja. */
  descricao: 'Acompanhamento nutricional entre nutricionista e paciente.',

  /**
   * Matiz da marca no tema claro. É a origem de `principal` em `cores.ts`.
   * Trocar aqui muda a cor do app inteiro.
   */
  corPrincipal: '#1F7A4D',
  /** O mesmo verde, clareado para o tema escuro (precisa de 4.5:1 sobre #0C1210). */
  corPrincipalEscuro: '#55BE86',

  /** Acento quente, usado com parcimônia. */
  corAcento: '#9A5616',
  corAcentoEscuro: '#E8A165',

  /**
   * O logo é DESENHADO (`<LogoMarca/>` em `ui/logo-marca.tsx`), não é imagem:
   * acompanha o tema, escala sem perda e não precisa de um PNG por tamanho.
   * Este campo escolhe o desenho; hoje há um.
   */
  logo: 'folha' as const,

  /** Ícone da loja/launcher. Aqui sim é imagem, porque o sistema exige bitmap. */
  iconeApp: require('../../assets/icon.png') as number,
  // Sem `as const` no objeto: travar `corPrincipal` no tipo literal '#1F7A4D'
  // impediria o tema escuro de reusar a mesma chave. `logo` é o único campo
  // que ganha algo com o tipo literal, e já o declara sozinho.
};

export type Marca = typeof marca;
