import { useRouter } from 'expo-router';
import { TelaDeAjustes } from '@/funcionalidades/ajustes/tela-de-ajustes';

/**
 * Configurações do nutricionista — a mesma tela do paciente, outro papel.
 *
 * A tela inteira (as quatro gavetas, e o porquê de cada decisão) mora em
 * `src/funcionalidades/ajustes/tela-de-ajustes.tsx`. Aqui fica só a única
 * diferença real entre os dois papéis: para onde "Sua conta" leva. Duas cópias
 * da tela divergiriam no primeiro ajuste novo, e aí a nutricionista e o
 * paciente deixariam de estar olhando para o mesmo app — que é a promessa que
 * esta engrenagem existe para cumprir.
 */
export default function AjustesDoNutricionista() {
  const router = useRouter();
  return <TelaDeAjustes aoAbrirConta={() => router.push('/(nutricionista)/perfil')} />;
}
