import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { EstimativaDeEnergia, NivelDeAtividade, Sexo } from '@/api/tipos';
import {
  Aviso,
  Botao,
  Campo,
  Cartao,
  Etiqueta,
  Linha,
  Tela,
  Txt,
} from '@/componentes/base';
import { useToken } from '@/estado/sessao';
import { inteiro, numero } from '@/formato';
import { espaco, raio, useCores } from '@/tema';

const SEXOS: { valor: Sexo; rotulo: string }[] = [
  { valor: 'female', rotulo: 'Feminino' },
  { valor: 'male', rotulo: 'Masculino' },
];

const ATIVIDADES: { valor: NivelDeAtividade; rotulo: string }[] = [
  { valor: 'sedentary', rotulo: 'Sedentário' },
  { valor: 'light', rotulo: 'Leve' },
  { valor: 'moderate', rotulo: 'Moderado' },
  { valor: 'active', rotulo: 'Ativo' },
  { valor: 'very_active', rotulo: 'Muito ativo' },
];

function paraNumero(texto: string): number | undefined {
  const limpo = texto.trim().replace(',', '.');
  if (limpo === '') return undefined;
  const valor = Number(limpo);
  return Number.isFinite(valor) ? valor : undefined;
}

/**
 * Calculadora de gasto energético.
 *
 * Três decisões que a tela respeita porque a API as impõe:
 *
 *  1. Ela devolve TODAS as fórmulas que os dados permitem, com a publicação
 *     de cada uma. Não existe "o número": existem estimativas que discordam,
 *     e o profissional escolhe sabendo de onde cada uma vem.
 *  2. Ela não grava nada. A meta do paciente só muda quando ele a digita na
 *     ficha — uma estimativa não vira prescrição por acidente.
 *  3. Os campos em branco caem para o que está na ficha, então a tela serve
 *     para simular ("e se ela pesasse 70 kg?") sem alterar a ficha.
 */
export default function Energia() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [peso, setPeso] = useState('');
  const [altura, setAltura] = useState('');
  const [idade, setIdade] = useState('');
  const [gordura, setGordura] = useState('');
  const [sexo, setSexo] = useState<Sexo | null>(null);
  const [atividade, setAtividade] = useState<NivelDeAtividade | null>(null);

  const [resultado, setResultado] = useState<EstimativaDeEnergia | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [calculando, setCalculando] = useState(false);

  async function calcular() {
    setCalculando(true);
    setErro(null);
    try {
      const estimativa = await chamarApi<EstimativaDeEnergia>(`/patients/${id}/energy`, {
        metodo: 'POST',
        token,
        corpo: {
          // Só vai o que foi digitado: campo em branco deixa a API usar a
          // ficha, que é o comportamento documentado da rota.
          ...(paraNumero(peso) === undefined ? {} : { weightKg: paraNumero(peso) }),
          ...(paraNumero(altura) === undefined ? {} : { heightCm: paraNumero(altura) }),
          ...(paraNumero(idade) === undefined ? {} : { ageYears: paraNumero(idade) }),
          ...(paraNumero(gordura) === undefined ? {} : { bodyFatPct: paraNumero(gordura) }),
          ...(sexo === null ? {} : { sex: sexo }),
          ...(atividade === null ? {} : { activityLevel: atividade }),
        },
      });
      setResultado(estimativa);
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setCalculando(false);
    }
  }

  const disponiveis = (resultado?.results ?? []).filter(
    (formula) => formula.missing.length === 0 && formula.unavailable === undefined,
  );
  const indisponiveis = (resultado?.results ?? []).filter(
    (formula) => formula.missing.length > 0 || formula.unavailable !== undefined,
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela>
        <Botao titulo="Ficha" variante="texto"
          icone="chevron-back"
          onPress={() => router.back()}
          style={{ alignSelf: 'flex-start' }}
        />
        <Txt tipo="titulo">Gasto energético</Txt>
        <Txt tipo="legenda" cor="fraco">
          Deixe em branco o que já está na ficha. O que você digitar aqui vale só para este
          cálculo — nada é salvo.
        </Txt>

        {erro ? <Aviso texto={erro} /> : null}

        <Cartao style={{ gap: espaco.lg }}>
          <Linha style={{ gap: espaco.sm, alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Campo rotulo="Peso (kg)" valor={peso} onChange={setPeso} keyboardType="decimal-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <Campo
                rotulo="Altura (cm)"
                valor={altura}
                onChange={setAltura}
                keyboardType="decimal-pad"
              />
            </View>
          </Linha>
          <Linha style={{ gap: espaco.sm, alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Campo rotulo="Idade" valor={idade} onChange={setIdade} keyboardType="number-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <Campo
                rotulo="Gordura (%)"
                valor={gordura}
                onChange={setGordura}
                keyboardType="decimal-pad"
                ajuda="Habilita a Cunningham."
              />
            </View>
          </Linha>

          <View style={{ gap: espaco.sm }}>
            <Txt tipo="corpoForte">Sexo</Txt>
            <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
              {SEXOS.map((opcao) => (
                <Botao
                  key={opcao.valor}
                  titulo={opcao.rotulo}
                  variante={sexo === opcao.valor ? 'principal' : 'secundario'}
                  onPress={() => setSexo(sexo === opcao.valor ? null : opcao.valor)}
                />
              ))}
            </Linha>
          </View>

          <View style={{ gap: espaco.sm }}>
            <Txt tipo="corpoForte">Nível de atividade</Txt>
            <Txt tipo="legenda" cor="apagado">
              Sem ele sai só a taxa basal, sem o gasto total.
            </Txt>
            <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
              {ATIVIDADES.map((opcao) => (
                <Botao
                  key={opcao.valor}
                  titulo={opcao.rotulo}
                  variante={atividade === opcao.valor ? 'principal' : 'secundario'}
                  onPress={() => setAtividade(atividade === opcao.valor ? null : opcao.valor)}
                />
              ))}
            </Linha>
          </View>

          <Botao titulo="Calcular" icone="flame" onPress={calcular} carregando={calculando} />
        </Cartao>

        {resultado ? (
          <>
            <Cartao style={{ gap: espaco.sm }}>
              <Txt tipo="secao">Dados usados</Txt>
              <Txt tipo="legenda" cor="fraco">
                {numero(resultado.usedInputs.weightKg, 1)} kg
                {resultado.usedInputs.heightCm !== null
                  ? ` · ${numero(resultado.usedInputs.heightCm, 0)} cm`
                  : ''}
                {resultado.usedInputs.ageYears !== null
                  ? ` · ${resultado.usedInputs.ageYears} anos`
                  : ''}
                {resultado.usedInputs.sex !== null
                  ? ` · ${SEXOS.find((s) => s.valor === resultado.usedInputs.sex)?.rotulo}`
                  : ''}
                {resultado.usedInputs.activityLabel !== null
                  ? ` · ${resultado.usedInputs.activityLabel}`
                  : ''}
                {resultado.usedInputs.fatFreeMassKg !== null
                  ? ` · ${numero(resultado.usedInputs.fatFreeMassKg, 1)} kg de massa magra`
                  : ''}
              </Txt>
              {resultado.activityFactor !== null ? (
                <Txt tipo="legenda" cor="apagado">
                  fator de atividade {numero(resultado.activityFactor, 2)}
                </Txt>
              ) : null}
              {resultado.invalid.length > 0 ? (
                <Aviso texto={resultado.invalid.join(' ')} tipo="atencao" />
              ) : null}
            </Cartao>

            {disponiveis.map((formula) => {
              const recomendada = resultado.recommended === formula.formula;
              return (
                <Cartao
                  key={formula.formula}
                  style={{
                    gap: espaco.sm,
                    borderColor: recomendada ? cores.principal : cores.borda,
                  }}
                >
                  <Linha style={{ justifyContent: 'space-between', gap: espaco.sm }}>
                    <Txt tipo="corpoForte" style={{ flex: 1 }}>{formula.label}</Txt>
                    {recomendada ? (
                      <Etiqueta
                        texto="mais indicada aqui"
                        cor={cores.principal}
                        fundo={cores.principalFraco}
                      />
                    ) : null}
                  </Linha>
                  <Linha style={{ gap: espaco.xl, flexWrap: 'wrap' }}>
                    <View style={{ gap: 2 }}>
                      <Txt tipo="legenda" cor="apagado">taxa basal</Txt>
                      <Txt tipo="secao">{inteiro(formula.bmr)} kcal</Txt>
                    </View>
                    <View style={{ gap: 2 }}>
                      <Txt tipo="legenda" cor="apagado">gasto total</Txt>
                      <Txt tipo="numero">
                        {formula.tdee === null ? '—' : `${inteiro(formula.tdee)}`}
                      </Txt>
                    </View>
                  </Linha>
                  <View
                    style={{
                      backgroundColor: cores.neutroFraco,
                      borderRadius: raio.sm,
                      padding: espaco.sm,
                    }}
                  >
                    <Txt tipo="legenda" cor="apagado">{formula.reference}</Txt>
                  </View>
                </Cartao>
              );
            })}

            {indisponiveis.length > 0 ? (
              <Cartao style={{ gap: espaco.sm }}>
                <Txt tipo="secao">Não deu para calcular</Txt>
                {indisponiveis.map((formula) => (
                  <View key={formula.formula} style={{ gap: 2 }}>
                    <Txt tipo="corpoForte">{formula.label}</Txt>
                    <Txt tipo="legenda" cor="apagado">
                      {formula.unavailable ??
                        `falta: ${formula.missing.join(', ')}`}
                    </Txt>
                  </View>
                ))}
              </Cartao>
            ) : null}

            <Cartao style={{ gap: espaco.sm, borderColor: cores.aviso }}>
              <Txt tipo="legenda" cor="fraco">{resultado.note}</Txt>
              <Botao
                titulo="Definir a meta na ficha"
                variante="secundario"
                onPress={() => router.back()}
              />
            </Cartao>
          </>
        ) : null}
      </Tela>
    </SafeAreaView>
  );
}
