// Configuração do ESLint.
//
// O `npx expo lint` tenta baixar a configuração da internet na primeira
// execução, e a rede deste ambiente não permite esse host. A configuração do
// Expo já vem instalada como pacote, então ela é carregada daqui, do disco.
const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expo,
  { ignores: ['dist/*', '.expo/*', 'node_modules/*'] },
]);
