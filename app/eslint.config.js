// Configuração do ESLint.
//
// O `npx expo lint` tenta baixar a configuração da internet na primeira
// execução, e a rede deste ambiente não permite esse host. A configuração do
// Expo já vem instalada como pacote, então ela é carregada daqui, do disco.
const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

/**
 * Por que `react-native-svg/css` é proibido aqui.
 *
 * `npm audit` acusa 2 vulnerabilidades ALTAS em `domutils`, dependência
 * transitiva do `react-native-svg`. O guardião verificou (docs/SEGURANCA.md
 * §13) e o fiscal conferiu no bundle exportado: o módulo não entra no app,
 * porque o único caminho que puxa `domutils` é o subpacote `/css` — e nenhum
 * dos arquivos que desenham SVG o importa.
 *
 * Ou seja: o veredito "não é risco" vale **porque** este import não existe.
 * Sem uma regra, ele passa a existir no dia em que alguém quiser renderizar
 * um SVG vindo da API, e o parecer vence em silêncio, sem ninguém reabrir a
 * discussão. A regra transforma a condição do veredito em erro de lint.
 *
 * Se um dia for preciso mesmo: sanitize o SVG no servidor, meça o `domutils`
 * no bundle de novo e **mude esta regra junto**, com o motivo no commit.
 */
const IMPORTS_PROIBIDOS = [
  {
    name: 'react-native-svg/css',
    message:
      'Proibido: é o único caminho que puxa `domutils` (2 CVEs altas) para o bundle. Ver docs/SEGURANCA.md §13 e o comentário em eslint.config.js.',
  },
  {
    name: 'react-native-svg',
    importNames: ['SvgCss', 'SvgCssUri', 'SvgXml', 'SvgUri', 'SvgWithCss', 'SvgWithCssUri'],
    message:
      'Proibido: renderizar SVG vindo de texto/URL arrasta `css-select`/`domutils` (2 CVEs altas) e aceita marcação de fora. Ver docs/SEGURANCA.md §13.',
  },
];

module.exports = defineConfig([
  expo,
  // `dist*` com estrela no fim de propósito: toda exportação da web é código
  // gerado e minificado, e conferir uma dessas (`dist-web-conferir/`, feita à
  // mão para olhar o site) jogava 9 839 problemas no `npm run check` — ruído
  // que esconde o erro de verdade. Só `dist/*` não bastava.
  { ignores: ['dist*/**', '.expo/*', 'node_modules/*'] },
  {
    rules: {
      'no-restricted-imports': ['error', { paths: IMPORTS_PROIBIDOS }],
    },
  },
]);
