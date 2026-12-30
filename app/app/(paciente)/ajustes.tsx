import { useRouter } from 'expo-router';
import { TelaDeAjustes } from '@/funcionalidades/ajustes/tela-de-ajustes';

/**
 * Configurações — a tela da engrenagem.
 *
 * **O corte entre "sua conta" e "ajustes do app"**, que é o que deixou o Perfil
 * sair da barra de navegação sem a Conversa ficar sem lugar:
 *
 *  - **"Sua conta"** (nome, e-mail, senha, privacidade, sair, excluir) é dado
 *    da pessoa, mora no Perfil, e é coisa que se abre três ou quatro vezes por
 *    ano. Não merece um quarto da barra; merece ser a primeira gaveta daqui.
 *  - **Aparência e Acessibilidade** são como o app se comporta NESTE aparelho.
 *    Vivem aqui, que é onde todo mundo procura quando vê uma engrenagem.
 *  - **"Sobre nós"** é o que o app é, que versão está instalada e de onde vêm
 *    os números — a gaveta que o dono pediu nesta rodada.
 *
 * As quatro gavetas e o resto do raciocínio estão em
 * `src/funcionalidades/ajustes/tela-de-ajustes.tsx`, compartilhado com o
 * nutricionista.
 */
export default function Ajustes() {
  const router = useRouter();
  return <TelaDeAjustes aoAbrirConta={() => router.push('/(paciente)/perfil')} />;
}
