import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { Chaves, FichaCompleta, NivelDeAtividade, Sexo } from '@/api/tipos';
import {
  Aviso,
  Botao,
  Campo,
  Cartao,
  Carregando,
  Etiqueta,
  Linha,
  Separador,
  Tela,
  Txt,
} from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { BlocoDaTriagem } from '@/funcionalidades/triagem/bloco-da-ficha';
import { useToken } from '@/estado/sessao';
import { dataCurta, dataRelativa, numero } from '@/formato';
import { espaco, useCores } from '@/tema';

interface RespostaDaFicha {
  patient: FichaCompleta;
  settings: Chaves;
  lastWeightKg: number | null;
  lastActivityDate: string | null;
  ageYears: number | null;
  analysisCorrections: number;
}

/**
 * As chaves, com o que cada uma faz dito em português.
 *
 * O texto de `showCalories` não é enfeite: ele conta que a API para de mandar
 * o número, e essa é a diferença entre esconder na tela (que um print
 * revela) e não enviar (que não tem como revelar).
 */
const CHAVES: { campo: keyof Chaves; rotulo: string; ajuda: string }[] = [
  {
    campo: 'showCalories',
    rotulo: 'Mostrar calorias e macros',
    ajuda:
      'Desligado, nenhum número de caloria sai do servidor para este paciente — não é só escondido na tela. Para quem tem histórico de transtorno alimentar.',
  },
  {
    campo: 'showWeight',
    rotulo: 'Mostrar o peso',
    ajuda: 'Desligado, ele registra o peso mas não vê o valor nem o gráfico. Você continua vendo.',
  },
  { campo: 'diaryEnabled', rotulo: 'Diário de refeições', ajuda: 'A aba do diário no app dele.' },
  { campo: 'messagesEnabled', rotulo: 'Mensagens', ajuda: 'A conversa com você.' },
  { campo: 'measurementsEnabled', rotulo: 'Medidas', ajuda: 'Cintura, quadril, braço.' },
  {
    campo: 'hungerMoodEnabled',
    rotulo: 'Fome e humor',
    ajuda: 'Pergunta como ele estava antes e depois de comer.',
  },
  {
    campo: 'shoppingListEnabled',
    rotulo: 'Lista de compras',
    ajuda: 'Gera a lista a partir do plano da semana.',
  },
];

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

/** Texto do campo -> número ou nulo, sem transformar vazio em zero. */
function paraNumero(texto: string): number | null {
  const limpo = texto.trim().replace(',', '.');
  if (limpo === '') return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) ? valor : null;
}

export default function Ficha() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const { id } = useLocalSearchParams<{ id: string }>();

  const buscar = useCallback(
    () => chamarApi<RespostaDaFicha>(`/patients/${id}`, { token }),
    [token, id],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  const [erroDaAcao, setErroDaAcao] = useState<string | null>(null);
  const [recado, setRecado] = useState<string | null>(null);
  const [salvandoChave, setSalvandoChave] = useState<keyof Chaves | null>(null);

  const [editando, setEditando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [rascunho, setRascunho] = useState<Record<string, string>>({});
  const [sexo, setSexo] = useState<Sexo | null>(null);
  const [atividade, setAtividade] = useState<NivelDeAtividade | null>(null);

  async function trocarChave(campo: keyof Chaves, valor: boolean) {
    setSalvandoChave(campo);
    setErroDaAcao(null);
    try {
      await chamarApi(`/patients/${id}/settings`, {
        metodo: 'PATCH',
        token,
        corpo: { [campo]: valor },
      });
      await recarregar();
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
    } finally {
      setSalvandoChave(null);
    }
  }

  function abrirEdicao() {
    if (!dados) return;
    const ficha = dados.patient;
    setRascunho({
      name: ficha.name,
      email: ficha.email,
      birthDate: ficha.birthDate ?? '',
      heightCm: ficha.heightCm === null ? '' : String(ficha.heightCm),
      startWeightKg: ficha.startWeightKg === null ? '' : String(ficha.startWeightKg),
      targetWeightKg: ficha.targetWeightKg === null ? '' : String(ficha.targetWeightKg),
      goal: ficha.goal ?? '',
      kcalGoal: ficha.kcalGoal === null ? '' : String(ficha.kcalGoal),
      proteinGoalG: ficha.proteinGoalG === null ? '' : String(ficha.proteinGoalG),
      carbGoalG: ficha.carbGoalG === null ? '' : String(ficha.carbGoalG),
      fatGoalG: ficha.fatGoalG === null ? '' : String(ficha.fatGoalG),
      privateNotes: ficha.privateNotes ?? '',
    });
    setSexo(ficha.sex);
    setAtividade(ficha.activityLevel);
    setRecado(null);
    setErroDaAcao(null);
    setEditando(true);
  }

  async function salvarFicha() {
    setSalvando(true);
    setErroDaAcao(null);
    try {
      await chamarApi(`/patients/${id}`, {
        metodo: 'PATCH',
        token,
        corpo: {
          name: (rascunho.name ?? '').trim(),
          email: (rascunho.email ?? '').trim().toLowerCase(),
          // Vazio vira NULO, e não zero: "não sei a altura" não é "altura 0".
          // A API trata nulo como apagar o valor e ausente como não mexer.
          birthDate: (rascunho.birthDate ?? '').trim() || null,
          heightCm: paraNumero(rascunho.heightCm ?? ''),
          startWeightKg: paraNumero(rascunho.startWeightKg ?? ''),
          targetWeightKg: paraNumero(rascunho.targetWeightKg ?? ''),
          goal: (rascunho.goal ?? '').trim() || null,
          kcalGoal: paraNumero(rascunho.kcalGoal ?? ''),
          proteinGoalG: paraNumero(rascunho.proteinGoalG ?? ''),
          carbGoalG: paraNumero(rascunho.carbGoalG ?? ''),
          fatGoalG: paraNumero(rascunho.fatGoalG ?? ''),
          privateNotes: (rascunho.privateNotes ?? '').trim() || null,
          sex: sexo,
          activityLevel: atividade,
        },
      });
      await recarregar();
      setEditando(false);
      setRecado('Ficha salva.');
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) return <Carregando texto="Abrindo a ficha…" />;

  if (!dados) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
        <Tela>
          <Botao titulo="Voltar" variante="texto"
          icone="chevron-back"
          onPress={() => router.back()}
          style={{ alignSelf: 'flex-start' }}
        />
          <Aviso texto={erro ?? 'Paciente não encontrado.'} />
        </Tela>
      </SafeAreaView>
    );
  }

  const ficha = dados.patient;
  const campo = (chave: string, valor: string) =>
    setRascunho((atual) => ({ ...atual, [chave]: valor }));

  const atalhos: { rotulo: string; icone: keyof typeof Ionicons.glyphMap; destino: string }[] = [
    { rotulo: 'Plano e rotina', icone: 'restaurant', destino: 'plano' },
    { rotulo: 'Diário', icone: 'book', destino: 'diario' },
    { rotulo: 'Progresso', icone: 'trending-up', destino: 'progresso' },
    { rotulo: 'Resumo de consulta', icone: 'document-text', destino: 'relatorio' },
    { rotulo: 'Conversa', icone: 'chatbubbles', destino: 'conversa' },
    { rotulo: 'Gasto energético', icone: 'flame', destino: 'energia' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        <Linha style={{ justifyContent: 'space-between' }}>
          <Botao titulo="Pacientes" variante="texto"
          icone="chevron-back"
          onPress={() => router.back()}
          style={{ alignSelf: 'flex-start' }}
        />
          {ficha.status === 'pending' ? (
            <Etiqueta texto="pediu para entrar" cor={cores.aviso} fundo={cores.avisoFraco} />
          ) : ficha.status === 'archived' ? (
            <Etiqueta texto="arquivado" cor={cores.textoFraco} fundo={cores.neutroFraco} />
          ) : null}
        </Linha>

        <View style={{ gap: 2 }}>
          <Txt tipo="titulo">{ficha.name}</Txt>
          <Txt tipo="legenda" cor="apagado">
            {ficha.email}
            {dados.ageYears !== null ? ` · ${dados.ageYears} anos` : ''}
          </Txt>
        </View>

        {erroDaAcao ? <Aviso texto={erroDaAcao} /> : null}
        {recado ? <Aviso texto={recado} tipo="ok" /> : null}
        {ficha.mustChangePassword ? (
          <Aviso
            texto="Este paciente ainda não trocou a senha temporária — ele não entrou no app nenhuma vez."
            tipo="atencao"
          />
        ) : null}

        <Cartao style={{ gap: espaco.sm }}>
          <Linha style={{ gap: espaco.xl, flexWrap: 'wrap' }}>
            <View style={{ gap: 2 }}>
              <Txt tipo="legenda" cor="apagado">peso atual</Txt>
              <Txt tipo="secao">
                {dados.lastWeightKg === null ? '—' : `${numero(dados.lastWeightKg, 1)} kg`}
              </Txt>
            </View>
            <View style={{ gap: 2 }}>
              <Txt tipo="legenda" cor="apagado">meta de peso</Txt>
              <Txt tipo="secao">
                {ficha.targetWeightKg === null ? '—' : `${numero(ficha.targetWeightKg, 1)} kg`}
              </Txt>
            </View>
            <View style={{ gap: 2 }}>
              <Txt tipo="legenda" cor="apagado">meta de kcal</Txt>
              <Txt tipo="secao">{ficha.kcalGoal === null ? '—' : ficha.kcalGoal}</Txt>
            </View>
          </Linha>
          <Txt tipo="legenda" cor="apagado">
            {dados.lastActivityDate === null
              ? 'nunca registrou nada'
              : `último registro ${dataRelativa(dados.lastActivityDate)}`}
          </Txt>
        </Cartao>

        <View style={{ gap: espaco.sm }}>
          {atalhos.map((atalho) => (
            <Pressable
              key={atalho.destino}
              onPress={() => router.push(`/paciente/${id}/${atalho.destino}`)}
              accessibilityRole="button"
            >
              <Cartao>
                <Linha style={{ gap: espaco.md }}>
                  <Ionicons name={atalho.icone} size={20} color={cores.principal} />
                  <Txt tipo="corpoForte" style={{ flex: 1 }}>{atalho.rotulo}</Txt>
                  <Ionicons name="chevron-forward" size={18} color={cores.textoApagado} />
                </Linha>
              </Cartao>
            </Pressable>
          ))}
        </View>

        <Separador />

        {/*
          Não renderiza nada enquanto o arquivo de perguntas do servidor
          estiver vazio: a função some de ponta a ponta (decisão §23).
        */}
        <BlocoDaTriagem pacienteId={id} aoMudarChaves={recarregar} />

        <Cartao style={{ gap: espaco.lg }}>
          <Txt tipo="secao">O que este paciente vê</Txt>
          <Txt tipo="legenda" cor="fraco">
            Cada chave vale só para ele. Mudar aqui muda o app dele na próxima abertura.
          </Txt>
          {CHAVES.map((chave) => (
            <View key={chave.campo} style={{ gap: 4 }}>
              <Linha style={{ justifyContent: 'space-between', gap: espaco.md }}>
                <Txt tipo="corpoForte" style={{ flex: 1 }}>{chave.rotulo}</Txt>
                <Switch
                  value={dados.settings[chave.campo]}
                  onValueChange={(valor) => void trocarChave(chave.campo, valor)}
                  disabled={salvandoChave !== null}
                  trackColor={{ true: cores.principal, false: cores.borda }}
                  accessibilityLabel={chave.rotulo}
                />
              </Linha>
              <Txt tipo="legenda" cor="apagado">{chave.ajuda}</Txt>
            </View>
          ))}
        </Cartao>

        <Cartao style={{ gap: espaco.lg }}>
          <Linha style={{ justifyContent: 'space-between' }}>
            <Txt tipo="secao">Dados e metas</Txt>
            {editando ? null : (
              <Botao titulo="Editar" variante="texto" icone="create-outline" onPress={abrirEdicao} />
            )}
          </Linha>

          {editando ? (
            <>
              <Campo rotulo="Nome" valor={rascunho.name ?? ''} onChange={(v) => campo('name', v)} />
              <Campo
                rotulo="E-mail"
                valor={rascunho.email ?? ''}
                onChange={(v) => campo('email', v)}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <Campo
                rotulo="Nascimento"
                valor={rascunho.birthDate ?? ''}
                onChange={(v) => campo('birthDate', v)}
                dica="1990-04-23"
                ajuda="No formato AAAA-MM-DD."
              />
              <Campo
                rotulo="Altura (cm)"
                valor={rascunho.heightCm ?? ''}
                onChange={(v) => campo('heightCm', v)}
                keyboardType="decimal-pad"
              />

              <View style={{ gap: espaco.sm }}>
                <Txt tipo="corpoForte">Sexo</Txt>
                <Txt tipo="legenda" cor="apagado">
                  Usado só nas fórmulas de gasto energético, que foram publicadas assim.
                </Txt>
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

              <Campo
                rotulo="Peso inicial (kg)"
                valor={rascunho.startWeightKg ?? ''}
                onChange={(v) => campo('startWeightKg', v)}
                keyboardType="decimal-pad"
              />
              <Campo
                rotulo="Meta de peso (kg)"
                valor={rascunho.targetWeightKg ?? ''}
                onChange={(v) => campo('targetWeightKg', v)}
                keyboardType="decimal-pad"
              />
              <Campo
                rotulo="Objetivo"
                valor={rascunho.goal ?? ''}
                onChange={(v) => campo('goal', v)}
                multiline
              />
              <Campo
                rotulo="Meta de kcal"
                valor={rascunho.kcalGoal ?? ''}
                onChange={(v) => campo('kcalGoal', v)}
                keyboardType="number-pad"
              />
              <Linha style={{ gap: espaco.sm }}>
                <View style={{ flex: 1 }}>
                  <Campo
                    rotulo="Proteína (g)"
                    valor={rascunho.proteinGoalG ?? ''}
                    onChange={(v) => campo('proteinGoalG', v)}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Campo
                    rotulo="Carbo (g)"
                    valor={rascunho.carbGoalG ?? ''}
                    onChange={(v) => campo('carbGoalG', v)}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Campo
                    rotulo="Gordura (g)"
                    valor={rascunho.fatGoalG ?? ''}
                    onChange={(v) => campo('fatGoalG', v)}
                    keyboardType="decimal-pad"
                  />
                </View>
              </Linha>
              <Campo
                rotulo="Anotações privadas"
                valor={rascunho.privateNotes ?? ''}
                onChange={(v) => campo('privateNotes', v)}
                ajuda="Só você vê. Não sai em nenhuma tela do paciente."
                multiline
              />

              <Linha style={{ gap: espaco.sm }}>
                <Botao titulo="Salvar ficha" onPress={salvarFicha} carregando={salvando} />
                <Botao titulo="Cancelar" variante="texto" onPress={() => setEditando(false)} />
              </Linha>
            </>
          ) : (
            <>
              <Linha style={{ gap: espaco.xl, flexWrap: 'wrap' }}>
                <View style={{ gap: 2 }}>
                  <Txt tipo="legenda" cor="apagado">nascimento</Txt>
                  <Txt>{ficha.birthDate ? dataCurta(ficha.birthDate) : '—'}</Txt>
                </View>
                <View style={{ gap: 2 }}>
                  <Txt tipo="legenda" cor="apagado">altura</Txt>
                  <Txt>{ficha.heightCm === null ? '—' : `${ficha.heightCm} cm`}</Txt>
                </View>
                <View style={{ gap: 2 }}>
                  <Txt tipo="legenda" cor="apagado">sexo</Txt>
                  <Txt>{SEXOS.find((s) => s.valor === ficha.sex)?.rotulo ?? '—'}</Txt>
                </View>
                <View style={{ gap: 2 }}>
                  <Txt tipo="legenda" cor="apagado">atividade</Txt>
                  <Txt>
                    {ATIVIDADES.find((a) => a.valor === ficha.activityLevel)?.rotulo ?? '—'}
                  </Txt>
                </View>
              </Linha>
              <View style={{ gap: 2 }}>
                <Txt tipo="legenda" cor="apagado">objetivo</Txt>
                <Txt>{ficha.goal ?? 'nada anotado'}</Txt>
              </View>
              <View style={{ gap: 2 }}>
                <Txt tipo="legenda" cor="apagado">macros da meta</Txt>
                <Txt>
                  {[
                    ficha.proteinGoalG === null ? null : `${numero(ficha.proteinGoalG, 0)} g de proteína`,
                    ficha.carbGoalG === null ? null : `${numero(ficha.carbGoalG, 0)} g de carbo`,
                    ficha.fatGoalG === null ? null : `${numero(ficha.fatGoalG, 0)} g de gordura`,
                  ]
                    .filter((parte) => parte !== null)
                    .join(' · ') || 'nada definido'}
                </Txt>
              </View>
              <View style={{ gap: 2 }}>
                <Txt tipo="legenda" cor="apagado">anotações privadas (só você vê)</Txt>
                <Txt>{ficha.privateNotes ?? 'nada anotado'}</Txt>
              </View>
            </>
          )}
        </Cartao>

        {dados.analysisCorrections > 0 ? (
          <Txt tipo="legenda" cor="apagado" style={{ textAlign: 'center' }}>
            {dados.analysisCorrections} correção(ões) feitas em cima da análise de foto deste
            paciente. Elas alimentam a avaliação da IA.
          </Txt>
        ) : null}
      </Tela>
    </SafeAreaView>
  );
}
