import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi } from '@/api/cliente';
import type { ItemDoFeed } from '@/api/tipos';
import { Aviso, Cartao, Carregando, Etiqueta, Linha, Tela, Txt, Vazio } from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { inteiro, quandoFoi } from '@/formato';
import { espaco, raio, useCores } from '@/tema';

const ICONES: Record<ItemDoFeed['kind'], keyof typeof Ionicons.glyphMap> = {
  meal: 'restaurant',
  meal_check: 'checkmark-circle',
  weight: 'scale',
  message: 'chatbubble',
  routine: 'water',
};

/**
 * A linha do tempo de todos os pacientes.
 *
 * A refeição que o profissional ainda não comentou fica marcada — é o "quem
 * está esperando" desta tela, e é o que transforma a lista num trabalho com
 * fim, em vez de uma torrente que nunca acaba.
 */
export default function Feed() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();

  const buscar = useCallback(
    () => chamarApi<{ items: ItemDoFeed[] }>('/feed', { token }),
    [token],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  if (carregando) return <Carregando texto="Carregando a atividade…" />;

  const itens = dados?.items ?? [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        <Txt tipo="titulo">Atividade</Txt>
        {erro ? <Aviso texto={erro} /> : null}

        {itens.length === 0 ? (
          <Vazio
            icone="pulse-outline"
            titulo="Nada ainda"
            texto="Quando os seus pacientes registrarem refeições, peso ou mandarem mensagem, aparece aqui."
          />
        ) : (
          <View style={{ gap: espaco.md }}>
            {itens.map((item) => (
              <Pressable
                key={`${item.kind}-${item.refId}`}
                onPress={() => router.push(`/(nutricionista)/paciente/${item.patientId}/diario`)}
                accessibilityRole="button"
                accessibilityLabel={`Abrir o diário de ${item.patientName}`}
              >
                <Cartao style={{ gap: espaco.sm }}>
                  <Linha style={{ gap: espaco.md }}>
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: raio.cheio,
                        backgroundColor: cores.neutroFraco,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons name={ICONES[item.kind]} size={18} color={cores.textoFraco} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Txt tipo="corpoForte" numberOfLines={1}>{item.patientName}</Txt>
                      <Txt tipo="legenda" cor="fraco" numberOfLines={2}>
                        {item.title}
                        {item.detail ? ` — ${item.detail}` : ''}
                      </Txt>
                    </View>
                  </Linha>
                  <Linha style={{ justifyContent: 'space-between' }}>
                    <Txt tipo="legenda" cor="apagado">
                      {quandoFoi(item.createdAt)}
                      {item.kcal !== null ? ` · ${inteiro(item.kcal)} kcal` : ''}
                    </Txt>
                    {item.kind === 'meal' && item.hasComment === 0 ? (
                      <Etiqueta
                        texto="sem comentário"
                        cor={cores.aviso}
                        fundo={cores.avisoFraco}
                      />
                    ) : null}
                  </Linha>
                </Cartao>
              </Pressable>
            ))}
          </View>
        )}
      </Tela>
    </SafeAreaView>
  );
}
