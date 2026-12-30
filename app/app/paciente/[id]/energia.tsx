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
import { t, type Chave } from '@/i18n';
import { inteiro, numero } from '@/formato';
import { espaco, raio, useCores } from '@/tema';

const SEXOS: { valor: Sexo; chave: Chave }[] = [
  { valor: 'female', chave: 'energia.feminino' },
  { valor: 'male', chave: 'energia.masculino' },
];

const ATIVIDADES: { valor: NivelDeAtividade; chave: Chave }[] = [
  { valor: 'sedentary', chave: 'energia.sedentario' },
  { valor: 'light', chave: 'energia.leve' },
  { valor: 'moderate', chave: 'energia.moderado' },
  { valor: 'active', chave: 'energia.ativo' },
  { valor: 'very_active', chave: 'energia.muitoAtivo' },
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
      <Tela comBarraDeAbas={false}>
        <Botao titulo={t('ficha.voltarParaFicha')} variante="texto"
          icone="chevron-back"
          onPress={() => router.back()}
          style={{ alignSelf: 'flex-start' }}
        />
        <Txt tipo="titulo">{t('energia.titulo')}</Txt>
        <Txt tipo="legenda" cor="fraco">
          {t('energia.aviso')}
        </Txt>

        {erro ? <Aviso texto={erro} /> : null}

        <Cartao style={{ gap: espaco.lg }}>
          <Linha style={{ gap: espaco.sm, alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Campo rotulo={t('energia.peso')} valor={peso} onChange={setPeso} keyboardType="decimal-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <Campo
                rotulo={t('energia.altura')}
                valor={altura}
                onChange={setAltura}
                keyboardType="decimal-pad"
              />
            </View>
          </Linha>
          <Linha style={{ gap: espaco.sm, alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Campo rotulo={t('energia.idade')} valor={idade} onChange={setIdade} keyboardType="number-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <Campo
                rotulo={t('energia.gordura')}
                valor={gordura}
                onChange={setGordura}
                keyboardType="decimal-pad"
                ajuda={t('energia.ajudaGordura')}
              />
            </View>
          </Linha>

          <View style={{ gap: espaco.sm }}>
            <Txt tipo="corpoForte">{t('energia.sexo')}</Txt>
            <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
              {SEXOS.map((opcao) => (
                <Botao
                  key={opcao.valor}
                  titulo={t(opcao.chave)}
                  variante={sexo === opcao.valor ? 'principal' : 'secundario'}
                  onPress={() => setSexo(sexo === opcao.valor ? null : opcao.valor)}
                />
              ))}
            </Linha>
          </View>

          <View style={{ gap: espaco.sm }}>
            <Txt tipo="corpoForte">{t('energia.nivelDeAtividade')}</Txt>
            <Txt tipo="legenda" cor="apagado">
              {t('energia.semNivel')}
            </Txt>
            <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
              {ATIVIDADES.map((opcao) => (
                <Botao
                  key={opcao.valor}
                  titulo={t(opcao.chave)}
                  variante={atividade === opcao.valor ? 'principal' : 'secundario'}
                  onPress={() => setAtividade(atividade === opcao.valor ? null : opcao.valor)}
                />
              ))}
            </Linha>
          </View>

          <Botao titulo={t('energia.calcular')} icone="flame" onPress={calcular} carregando={calculando} />
        </Cartao>

        {resultado ? (
          <>
            <Cartao style={{ gap: espaco.sm }}>
              <Txt tipo="secao">{t('energia.dadosUsados')}</Txt>
              <Txt tipo="legenda" cor="fraco">
                {numero(resultado.usedInputs.weightKg, 1)} kg
                {resultado.usedInputs.heightCm !== null
                  ? ` · ${numero(resultado.usedInputs.heightCm, 0)} cm`
                  : ''}
                {resultado.usedInputs.ageYears !== null
                  ? t('energia.anos', { n: resultado.usedInputs.ageYears })
                  : ''}
                {resultado.usedInputs.sex !== null
                  ? ` · ${t(SEXOS.find((s) => s.valor === resultado.usedInputs.sex)?.chave ?? 'energia.sexo')}`
                  : ''}
                {resultado.usedInputs.activityLabel !== null
                  ? ` · ${resultado.usedInputs.activityLabel}`
                  : ''}
                {resultado.usedInputs.fatFreeMassKg !== null
                  ? t('energia.massaMagra', {
                      valor: numero(resultado.usedInputs.fatFreeMassKg, 1),
                    })
                  : ''}
              </Txt>
              {resultado.activityFactor !== null ? (
                <Txt tipo="legenda" cor="apagado">
                  {t('energia.fatorDeAtividade', {
                    valor: numero(resultado.activityFactor, 2),
                  })}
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
                        texto={t('energia.maisIndicada')}
                        cor={cores.principal}
                        fundo={cores.principalFraco}
                      />
                    ) : null}
                  </Linha>
                  <Linha style={{ gap: espaco.xl, flexWrap: 'wrap' }}>
                    <View style={{ gap: 2 }}>
                      <Txt tipo="legenda" cor="apagado">{t('energia.taxaBasal')}</Txt>
                      <Txt tipo="secao">{inteiro(formula.bmr)} kcal</Txt>
                    </View>
                    <View style={{ gap: 2 }}>
                      <Txt tipo="legenda" cor="apagado">{t('energia.gastoTotal')}</Txt>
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
                <Txt tipo="secao">{t('energia.naoDeuParaCalcular')}</Txt>
                {indisponiveis.map((formula) => (
                  <View key={formula.formula} style={{ gap: 2 }}>
                    <Txt tipo="corpoForte">{formula.label}</Txt>
                    <Txt tipo="legenda" cor="apagado">
                      {formula.unavailable ??
                        t('energia.falta', { lista: formula.missing.join(', ') })}
                    </Txt>
                  </View>
                ))}
              </Cartao>
            ) : null}

            <Cartao style={{ gap: espaco.sm, borderColor: cores.aviso }}>
              <Txt tipo="legenda" cor="fraco">{resultado.note}</Txt>
              <Botao
                titulo={t('energia.definirMeta')}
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
