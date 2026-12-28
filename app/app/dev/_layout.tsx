import { Redirect, Stack } from 'expo-router';

/**
 * Portão único da área de desenvolvimento.
 *
 * `__DEV__` é `false` em build de produção (inclusive em
 * `expo export --platform web`), então a rota existe no bundle mas nunca
 * renderiza: quem chegar em `/dev/gallery` num app publicado cai na raiz.
 *
 * Especificação em `docs/DESIGN.md`, seção "Especificação da galeria".
 */
export default function LayoutDev() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Stack screenOptions={{ title: 'Galeria' }} />;
}
