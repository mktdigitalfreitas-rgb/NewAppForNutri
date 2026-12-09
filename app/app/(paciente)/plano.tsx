import { Ionicons } from '@expo/vector-icons';
import { useCallback } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi } from '@/api/cliente';
import type { RefeicaoDoPlano, TarefaDaRotina } from '@/api/tipos';
import { Aviso, Botao, Carregando, Cartao, Etiqueta, Linha, Tela, Txt, Vazio } from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { inteiro } from '@/formato';
import { espaco, useCores } from '@/tema';

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

interface Resposta {
  meals: RefeicaoDoPlano[];
  routine: TarefaDaRotina[];
}

/**
 * "Meu plano": o plano completo, não só o de hoje.
 *
 * As refeições sem dia da semana valem todos os dias, e as que têm um dia
 * aparecem com a etiqueta dele. Mostrar "segunda" num item que vale só na
 * segunda evita a dúvida mais comum do paciente: "isso é para hoje?".
 */
export default function Plano() {
  const cores = useCores();
  const token = useToken();
  const buscar = useCallback(() => chamarApi<Resposta>('/me/plan', { token }), [token]);
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  if (carregando) return <Carregando />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        <Txt tipo="titulo">Meu plano</Txt>
        {erro ? <Aviso texto={erro} /> : null}

        {!dados || dados.meals.length === 0 ? (
          <Vazio
            icone="restaurant-outline"
            titulo="Plano ainda não montado"
            texto="Assim que o seu nutricionista montar o plano, ele aparece aqui com horários e substituições."
          />
        ) : (
          <View style={{ gap: espaco.md }}>
            {dados.meals.map((refeicao) => (
              <Cartao key={refeicao.id} style={{ gap: espaco.sm }}>
                <Linha style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Linha gap={espaco.sm}>
                      <Txt tipo="corpoForte">{refeicao.name}</Txt>
                      {refeicao.time ? (
                        <Txt tipo="legenda" cor="apagado">{refeicao.time}</Txt>
                      ) : null}
                    </Linha>
                    {refeicao.kcal != null ? (
                      <Txt tipo="legenda" cor="apagado">
                        {inteiro(refeicao.kcal)} kcal previstas
                      </Txt>
                    ) : null}
                  </View>
                  {refeicao.weekday != null ? (
                    <Etiqueta
                      texto={DIAS[refeicao.weekday] ?? ''}
                      cor={cores.principal}
                      fundo={cores.principalFraco}
                    />
                  ) : null}
                </Linha>

                {refeicao.description ? <Txt cor="fraco">{refeicao.description}</Txt> : null}

                {refeicao.substitutions ? (
                  <Linha gap={espaco.sm} style={{ alignItems: 'flex-start' }}>
                    <Ionicons
                      name="swap-horizontal"
                      size={16}
                      color={cores.textoApagado}
                      style={{ marginTop: 2 }}
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Txt tipo="legenda" cor="apagado">Pode trocar por</Txt>
                      <Txt tipo="legenda" cor="fraco">{refeicao.substitutions}</Txt>
                    </View>
                  </Linha>
                ) : null}
              </Cartao>
            ))}
          </View>
        )}

        {dados && dados.routine.length > 0 ? (
          <View style={{ gap: espaco.md }}>
            <Txt tipo="secao">Rotina combinada</Txt>
            {dados.routine.map((tarefa) => (
              <Cartao key={tarefa.id}>
                <Linha style={{ justifyContent: 'space-between' }}>
                  <Txt tipo="corpo">{tarefa.label}</Txt>
                  {tarefa.target != null ? (
                    <Txt tipo="legenda" cor="apagado">
                      {inteiro(tarefa.target)} {tarefa.unit ?? ''}
                    </Txt>
                  ) : null}
                </Linha>
              </Cartao>
            ))}
          </View>
        ) : null}

        <Botao titulo="Atualizar" onPress={recarregar} variante="texto" />
      </Tela>
    </SafeAreaView>
  );
}
