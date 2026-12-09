import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { corDeIcone, useCores } from '@/tema';

/**
 * As abas do nutricionista.
 *
 * Quatro, fixas: aqui não há chaves por pessoa. A ficha de cada paciente é
 * uma pilha dentro de `paciente/[id]`, fora da barra de abas — abrir um
 * paciente é entrar, e sair de lá é voltar.
 */
export default function LayoutDoNutricionista() {
  const cores = useCores();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: cores.principal,
        tabBarInactiveTintColor: cores.textoApagado,
        tabBarStyle: { backgroundColor: cores.cartao, borderTopColor: cores.borda },
        sceneStyle: { backgroundColor: cores.fundo },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Pacientes',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people" size={size} color={corDeIcone(color, cores.textoApagado)} />
          ),
        }}
      />
      <Tabs.Screen
        name="feed"
        options={{
          title: 'Atividade',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="pulse" size={size} color={corDeIcone(color, cores.textoApagado)} />
          ),
        }}
      />
      <Tabs.Screen
        name="ferramentas"
        options={{
          title: 'Ferramentas',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="construct" size={size} color={corDeIcone(color, cores.textoApagado)} />
          ),
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person" size={size} color={corDeIcone(color, cores.textoApagado)} />
          ),
        }}
      />
      <Tabs.Screen name="novo-paciente" options={{ href: null }} />
      <Tabs.Screen name="paciente" options={{ href: null }} />
    </Tabs>
  );
}
