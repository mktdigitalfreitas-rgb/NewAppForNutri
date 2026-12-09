import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { DiaDeAderencia, Medida, Peso } from '@/api/tipos';
import {
  Aviso,
  Botao,
  Campo,
  Carregando,
  Cartao,
  Linha,
  Separador,
  Tela,
  Txt,
  Vazio,
} from '@/componentes/base';
import { CalendarioDeAderencia, GraficoDePeso } from '@/componentes/grafico';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { dataRelativa, hoje, numero, plural, variacao } from '@/formato';
import { espaco, useCores } from '@/tema';

interface Resposta {
  from: string;
  to: string;
  adherence: DiaDeAderencia[];
  /** Ausentes quando a chave de peso está desligada. */
  weights?: Peso[];
  targetWeightKg?: number | null;
  measurements?: Medida[];
}

/**
 * Progresso: aderência do mês, peso e medidas.
 *
 * As seções de peso e de medidas só existem quando a API as manda, o que
 * depende das chaves daquele paciente. Para quem o nutricionista decidiu
 * poupar da balança, não há gráfico de peso nem campo para registrar — e não
 * há aviso dizendo que foi desativado, porque isso também é falar de peso.
 */
export default function Progresso() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();

  const ate = hoje();
  const buscar = useCallback(
    () => chamarApi<Resposta>(`/me/progress?days=30&to=${ate}`, { token }),
    [token, ate],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  const [peso, setPeso] = useState('');
  const [salvandoPeso, setSalvandoPeso] = useState(false);
  const [erroDoPeso, setErroDoPeso] = useState<string | null>(null);

  async function registrarPeso() {
    const valor = Number(peso.replace(',', '.'));
    if (!Number.isFinite(valor) || valor < 20 || valor > 400) {
      setErroDoPeso('Informe o peso em quilos, por exemplo 72,4.');
      return;
    }
    setSalvandoPeso(true);
    setErroDoPeso(null);
    try {
      await chamarApi('/me/weight', {
        metodo: 'POST',
        token,
        // A data é a do APARELHO: o dia é o do paciente.
        corpo: { date: hoje(), weightKg: valor },
      });
      setPeso('');
      await recarregar();
    } catch (e) {
      setErroDoPeso(mensagemDoErro(e));
    } finally {
      setSalvandoPeso(false);
    }
  }

  if (carregando) return <Carregando />;

  const pesos = dados?.weights ?? [];
  const primeiro = pesos[0];
  const ultimo = pesos[pesos.length - 1];
  const comRegistro = (dados?.adherence ?? []).filter((d) => d.hasAnyRecord).length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        <Txt tipo="titulo">Progresso</Txt>
        {erro ? <Aviso texto={erro} /> : null}

        {/* Aderência do mês */}
        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="secao">Últimos 30 dias</Txt>
          <Txt tipo="legenda" cor="fraco">
            Você registrou algo em {plural(comRegistro, 'dia')} dos últimos 30.
          </Txt>
          <CalendarioDeAderencia dias={dados?.adherence ?? []} />
        </Cartao>

        {/* Peso — a seção inteira depende da chave */}
        {dados?.weights !== undefined ? (
          <Cartao style={{ gap: espaco.lg }}>
            <Txt tipo="secao">Peso</Txt>

            {pesos.length === 0 ? (
              <Txt cor="fraco">
                Você ainda não registrou nenhum peso. Registre abaixo para ver a sua linha do
                tempo.
              </Txt>
            ) : (
              <>
                <GraficoDePeso pesos={pesos} meta={dados.targetWeightKg ?? null} />
                {primeiro && ultimo && pesos.length > 1 ? (
                  <Linha gap={espaco.xl}>
                    <View style={{ gap: 2 }}>
                      <Txt tipo="corpoForte">{numero(ultimo.weightKg, 1)} kg</Txt>
                      <Txt tipo="legenda" cor="apagado">agora</Txt>
                    </View>
                    <View style={{ gap: 2 }}>
                      <Txt tipo="corpoForte">
                        {variacao(ultimo.weightKg - primeiro.weightKg)}
                      </Txt>
                      <Txt tipo="legenda" cor="apagado">no período</Txt>
                    </View>
                  </Linha>
                ) : null}
              </>
            )}

            <Separador />
            {erroDoPeso ? <Aviso texto={erroDoPeso} /> : null}
            <Campo
              rotulo="Registrar o peso de hoje"
              valor={peso}
              onChange={setPeso}
              dica="72,4"
              keyboardType="decimal-pad"
              ajuda="Se você já registrou hoje, o novo valor substitui o anterior."
            />
            <Botao
              titulo="Salvar peso"
              onPress={registrarPeso}
              carregando={salvandoPeso}
              desabilitado={peso.trim().length === 0}
            />
          </Cartao>
        ) : null}

        {/* Medidas — idem */}
        {dados?.measurements !== undefined ? (
          <Cartao style={{ gap: espaco.md }}>
            <Linha style={{ justifyContent: 'space-between' }}>
              <Txt tipo="secao">Medidas</Txt>
              <Botao
                titulo="Registrar"
                variante="texto"
                onPress={() => router.push('/(paciente)/medidas')}
              />
            </Linha>
            {dados.measurements.length === 0 ? (
              <Txt cor="fraco">Nenhuma medida registrada ainda.</Txt>
            ) : (
              [...dados.measurements]
                .reverse()
                .slice(0, 5)
                .map((medida) => (
                  <View key={medida.id} style={{ gap: 2 }}>
                    <Txt tipo="corpoForte">{dataRelativa(medida.date)}</Txt>
                    <Txt tipo="legenda" cor="fraco">
                      {[
                        medida.waist_cm != null ? `cintura ${numero(medida.waist_cm, 1)} cm` : null,
                        medida.hip_cm != null ? `quadril ${numero(medida.hip_cm, 1)} cm` : null,
                        medida.arm_cm != null ? `braço ${numero(medida.arm_cm, 1)} cm` : null,
                        medida.chest_cm != null ? `peito ${numero(medida.chest_cm, 1)} cm` : null,
                        medida.thigh_cm != null ? `coxa ${numero(medida.thigh_cm, 1)} cm` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Txt>
                    {medida.notes ? (
                      <Txt tipo="legenda" cor="apagado">{medida.notes}</Txt>
                    ) : null}
                  </View>
                ))
            )}
          </Cartao>
        ) : null}

        {dados?.weights === undefined && dados?.measurements === undefined ? (
          <Vazio
            icone="trending-up-outline"
            titulo="Acompanhamento pelo registro"
            texto="O seu acompanhamento aqui é pelos dias registrados. Continue registrando as refeições — é o que o seu nutricionista vê."
          />
        ) : null}
      </Tela>
    </SafeAreaView>
  );
}
