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
/**
 * Por que o barril `@expo/vector-icons` é proibido aqui.
 *
 * O pacote traz 19 famílias de ícones. Importar do barril faz o Metro incluir
 * os 19 `.ttf` no app (4,1 MB de fonte), mesmo que o arquivo use uma só.
 * O app usa **apenas Ionicons**. Medido pelo fiscal e refeito na rodada 9:
 *
 *   com o barril em 7 arquivos: bundle 5.140.625 B + assets 4,1 MB
 *   importando direto:          bundle 4.797.435 B + assets  548 kB
 *
 * São ~3,9 MB de download a mais para a paciente, por um `import`. O pedido
 * já tinha sido feito duas vezes no BOARD e voltou as duas; por isso virou
 * regra de lint, que roda no `npm run check`.
 *
 * Use sempre `import Ionicons from '@expo/vector-icons/Ionicons'`. Se um dia
 * for preciso outra família, importe o subcaminho dela (um `.ttf` a mais) e
 * meça o `npx expo export` antes e depois.
 */
const IMPORTS_PROIBIDOS = [
  {
    name: '@expo/vector-icons',
    message:
      "Proibido: o barril empacota as 19 familias de icones (4,1 MB de .ttf) e o app usa so a Ionicons. Importe direto: import Ionicons from '@expo/vector-icons/Ionicons'.",
  },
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
