import { Stack } from 'expo-router';
import { useCores } from '@/tema';

/**
 * A ficha de um paciente é uma PILHA, não abas: abrir um paciente é entrar
 * nele, e cada tela de dentro tem um "voltar" que leva para a ficha, e da
 * ficha para a lista. Com abas, o profissional perderia de vista em quem
 * está mexendo.
 */
export default function LayoutDaFicha() {
  const cores = useCores();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: cores.fundo },
      }}
    />
  );
}
