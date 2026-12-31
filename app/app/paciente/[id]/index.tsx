import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { Chaves, FichaCompleta, Marco, NivelDeAtividade, Sexo } from '@/api/tipos';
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
import { t, type Chave } from '@/i18n';
import { fecharFicha } from '@/funcionalidades/pacientes/fechar-ficha';
import { BlocoDaTriagem } from '@/funcionalidades/triagem/bloco-da-ficha';
import { textoDoMarco } from '@/funcionalidades/marcos/catalogo';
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
  /** A triagem do primeiro acesso está ligada no servidor? */
  intakeEnabled?: boolean;
  /** Marcos já conquistados pelo paciente (spec 04). */
  milestones?: Marco[];
}

/**
 * As chaves, com o que cada uma faz dito em português.
 *
 * O texto de `showCalories` não é enfeite: ele conta que a API para de mandar
 * o número, e essa é a diferença entre esconder na tela (que um print
 * revela) e não enviar (que não tem como revelar).
 */
const CHAVES: { campo: keyof Chaves; rotulo: Chave; ajuda: Chave }[] = [
  {
    campo: 'showCalories',
    rotulo: 'fichaIndex.chaveCalorias',
    ajuda: 'fichaIndex.ajudaCalorias',
  },
  {
    campo: 'showWeight',
    rotulo: 'fichaIndex.chavePeso',
    ajuda: 'fichaIndex.ajudaPeso',
  },
  { campo: 'diaryEnabled', rotulo: 'fichaIndex.chaveDiario', ajuda: 'fichaIndex.ajudaDiario' },
  { campo: 'messagesEnabled', rotulo: 'fichaIndex.chaveMensagens', ajuda: 'fichaIndex.ajudaMensagens' },
  { campo: 'measurementsEnabled', rotulo: 'fichaIndex.chaveMedidas', ajuda: 'fichaIndex.ajudaMedidas' },
  {
    campo: 'hungerMoodEnabled',
    rotulo: 'fichaIndex.chaveFomeHumor',
    ajuda: 'fichaIndex.ajudaFomeHumor',
  },
  {
    campo: 'shoppingListEnabled',
    rotulo: 'fichaIndex.chaveListaDeCompras',
    ajuda: 'fichaIndex.ajudaListaDeCompras',
  },
  /**
   * Marcos (spec 04). Desligada, o app não fala de marco em tela nenhuma —
   * e nem todo paciente quer marco: para quem já chega com uma relação difícil
   * com o próprio desempenho, reconhecimento automático pode pesar.
   */
  { campo: 'milestonesEnabled', rotulo: 'fichaIndex.chaveMarcos', ajuda: 'fichaIndex.ajudaMarcos' },
];

const SEXOS: { valor: Sexo; rotulo: Chave }[] = [
  { valor: 'female', rotulo: 'fichaIndex.feminino' },
  { valor: 'male', rotulo: 'fichaIndex.masculino' },
];

const ATIVIDADES: { valor: NivelDeAtividade; rotulo: Chave }[] = [
  { valor: 'sedentary', rotulo: 'fichaIndex.sedentario' },
  { valor: 'light', rotulo: 'fichaIndex.leve' },
  { valor: 'moderate', rotulo: 'fichaIndex.moderado' },
  { valor: 'active', rotulo: 'fichaIndex.ativo' },
  { valor: 'very_active', rotulo: 'fichaIndex.muitoAtivo' },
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
      setRecado(t('fichaIndex.fichaSalva'));
    } catch (e) {
      setErroDaAcao(mensagemDoErro(e));
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) return <Carregando texto={t('fichaIndex.carregando')} />;

  if (!dados) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
        <Tela comBarraDeAbas={false}>
          <Botao titulo={t('fichaIndex.voltar')} variante="texto"
          icone="chevron-back"
          onPress={() => fecharFicha(router)}
          style={{ alignSelf: 'flex-start' }}
        />
          <Aviso texto={erro ?? t('fichaIndex.naoEncontrado')} />
        </Tela>
      </SafeAreaView>
    );
  }

  const ficha = dados.patient;
  const campo = (chave: string, valor: string) =>
    setRascunho((atual) => ({ ...atual, [chave]: valor }));

  const atalhos: { rotulo: string; icone: keyof typeof Ionicons.glyphMap; destino: string }[] = [
    { rotulo: t('fichaIndex.atalhoPlano'), icone: 'restaurant', destino: 'plano' },
    /*
      A importação por PDF entra como atalho da ficha, ao lado do editor do
      plano, porque é a outra forma de montar o mesmo plano — e porque era
      daqui que ela estava faltando: as sete rotas de `plan-imports` existiam
      sem nenhuma tela que as chamasse.
    */
    {
      rotulo: t('fichaIndex.atalhoImportar'),
      icone: 'document-attach',
      destino: 'importar-plano',
    },
    { rotulo: t('fichaIndex.atalhoDiario'), icone: 'book', destino: 'diario' },
    { rotulo: t('fichaIndex.atalhoProgresso'), icone: 'trending-up', destino: 'progresso' },
    { rotulo: t('fichaIndex.atalhoRelatorio'), icone: 'document-text', destino: 'relatorio' },
    { rotulo: t('fichaIndex.atalhoConversa'), icone: 'chatbubbles', destino: 'conversa' },
    { rotulo: t('fichaIndex.atalhoEnergia'), icone: 'flame', destino: 'energia' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela comBarraDeAbas={false} atualizando={atualizando} onAtualizar={recarregar}>
        <Linha style={{ justifyContent: 'space-between' }}>
          <Botao titulo={t('fichaIndex.voltarParaPacientes')} variante="texto"
          icone="chevron-back"
          onPress={() => fecharFicha(router)}
          style={{ alignSelf: 'flex-start' }}
        />
          {ficha.status === 'pending' ? (
            <Etiqueta texto={t('fichaIndex.pediuParaEntrar')} cor={cores.aviso} fundo={cores.avisoFraco} />
          ) : ficha.status === 'archived' ? (
            <Etiqueta texto={t('fichaIndex.arquivado')} cor={cores.textoFraco} fundo={cores.neutroFraco} />
          ) : null}
        </Linha>

        <View style={{ gap: 2 }}>
          <Txt tipo="titulo">{ficha.name}</Txt>
          <Txt tipo="legenda" cor="apagado">
            {ficha.email}
            {dados.ageYears !== null ? t('fichaIndex.anos', { n: dados.ageYears }) : ''}
          </Txt>
        </View>

        {erroDaAcao ? <Aviso texto={erroDaAcao} /> : null}
        {recado ? <Aviso texto={recado} tipo="ok" /> : null}
        {ficha.mustChangePassword ? (
          <Aviso
            texto={t('fichaIndex.senhaNaoTrocada')}
            tipo="atencao"
          />
        ) : null}

        <Cartao style={{ gap: espaco.sm }}>
          <Linha style={{ gap: espaco.xl, flexWrap: 'wrap' }}>
            <View style={{ gap: 2 }}>
              <Txt tipo="legenda" cor="apagado">{t('fichaIndex.pesoAtual')}</Txt>
              <Txt tipo="secao">
                {dados.lastWeightKg === null ? '—' : `${numero(dados.lastWeightKg, 1)} kg`}
              </Txt>
            </View>
            <View style={{ gap: 2 }}>
              <Txt tipo="legenda" cor="apagado">{t('fichaIndex.metaDePeso')}</Txt>
              <Txt tipo="secao">
                {ficha.targetWeightKg === null ? '—' : `${numero(ficha.targetWeightKg, 1)} kg`}
              </Txt>
            </View>
            <View style={{ gap: 2 }}>
              <Txt tipo="legenda" cor="apagado">{t('fichaIndex.metaDeKcal')}</Txt>
              <Txt tipo="secao">{ficha.kcalGoal === null ? '—' : ficha.kcalGoal}</Txt>
            </View>
          </Linha>
          <Txt tipo="legenda" cor="apagado">
            {dados.lastActivityDate === null
              ? t('fichaIndex.nuncaRegistrou')
              : t('fichaIndex.ultimoRegistro', {
                  data: dataRelativa(dados.lastActivityDate),
                })}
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
        {dados.intakeEnabled ? (
          <BlocoDaTriagem pacienteId={id} aoMudarChaves={recarregar} />
        ) : null}

        <Cartao style={{ gap: espaco.lg }}>
          <Txt tipo="secao">{t('fichaIndex.oQueEleVe')}</Txt>
          <Txt tipo="legenda" cor="fraco">
            {t('fichaIndex.explicacaoDasChaves')}
          </Txt>
          {CHAVES.map((chave) => (
            <View key={chave.campo} style={{ gap: 4 }}>
              <Linha style={{ justifyContent: 'space-between', gap: espaco.md }}>
                <Txt tipo="corpoForte" style={{ flex: 1 }}>{t(chave.rotulo)}</Txt>
                <Switch
                  value={dados.settings[chave.campo]}
                  onValueChange={(valor) => void trocarChave(chave.campo, valor)}
                  disabled={salvandoChave !== null}
                  trackColor={{ true: cores.principal, false: cores.borda }}
                  accessibilityLabel={t(chave.rotulo)}
                />
              </Linha>
              <Txt tipo="legenda" cor="apagado">{t(chave.ajuda)}</Txt>
            </View>
          ))}

          {/*
            O que o app já reconheceu do comportamento dele. Histórico, não
            placar: sem ordem de mérito e sem comparação com outro paciente.
          */}
          <Separador />
          <Txt tipo="corpoForte">{t('fichaIndex.marcosDoPaciente')}</Txt>
          {(dados.milestones ?? []).length === 0 ? (
            <Txt tipo="legenda" cor="apagado">{t('fichaIndex.semMarcos')}</Txt>
          ) : (
            (dados.milestones ?? []).map((marco) => {
              const texto = textoDoMarco(marco.code);
              if (texto === null) return null;
              return (
                <Linha key={marco.code} style={{ justifyContent: 'space-between', gap: espaco.md }}>
                  <Txt tipo="legenda" style={{ flex: 1 }}>{t(texto.titulo)}</Txt>
                  <Txt tipo="legenda" cor="apagado">{dataCurta(marco.achievedOn)}</Txt>
                </Linha>
              );
            })
          )}
        </Cartao>

        <Cartao style={{ gap: espaco.lg }}>
          <Linha style={{ justifyContent: 'space-between' }}>
            <Txt tipo="secao">{t('fichaIndex.dadosEMetas')}</Txt>
            {editando ? null : (
              <Botao titulo={t('fichaIndex.editar')} variante="texto" icone="create-outline" onPress={abrirEdicao} />
            )}
          </Linha>

          {editando ? (
            <>
              <Campo rotulo={t('fichaIndex.nome')} valor={rascunho.name ?? ''} onChange={(v) => campo('name', v)} />
              <Campo
                rotulo={t('fichaIndex.email')}
                valor={rascunho.email ?? ''}
                onChange={(v) => campo('email', v)}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <Campo
                rotulo={t('fichaIndex.nascimento')}
                valor={rascunho.birthDate ?? ''}
                onChange={(v) => campo('birthDate', v)}
                dica="1990-04-23"
                ajuda={t('fichaIndex.ajudaNascimento')}
              />
              <Campo
                rotulo={t('fichaIndex.altura')}
                valor={rascunho.heightCm ?? ''}
                onChange={(v) => campo('heightCm', v)}
                keyboardType="decimal-pad"
              />

              <View style={{ gap: espaco.sm }}>
                <Txt tipo="corpoForte">{t('fichaIndex.sexo')}</Txt>
                <Txt tipo="legenda" cor="apagado">
                  {t('fichaIndex.notaDoSexo')}
                </Txt>
                <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
                  {SEXOS.map((opcao) => (
                    <Botao
                      key={opcao.valor}
                      titulo={t(opcao.rotulo)}
                      variante={sexo === opcao.valor ? 'principal' : 'secundario'}
                      onPress={() => setSexo(sexo === opcao.valor ? null : opcao.valor)}
                    />
                  ))}
                </Linha>
              </View>

              <View style={{ gap: espaco.sm }}>
                <Txt tipo="corpoForte">{t('fichaIndex.nivelDeAtividade')}</Txt>
                <Linha style={{ gap: espaco.sm, flexWrap: 'wrap' }}>
                  {ATIVIDADES.map((opcao) => (
                    <Botao
                      key={opcao.valor}
                      titulo={t(opcao.rotulo)}
                      variante={atividade === opcao.valor ? 'principal' : 'secundario'}
                      onPress={() => setAtividade(atividade === opcao.valor ? null : opcao.valor)}
                    />
                  ))}
                </Linha>
              </View>

              <Campo
                rotulo={t('fichaIndex.pesoInicial')}
                valor={rascunho.startWeightKg ?? ''}
                onChange={(v) => campo('startWeightKg', v)}
                keyboardType="decimal-pad"
              />
              <Campo
                rotulo={t('fichaIndex.metaDePesoCampo')}
                valor={rascunho.targetWeightKg ?? ''}
                onChange={(v) => campo('targetWeightKg', v)}
                keyboardType="decimal-pad"
              />
              <Campo
                rotulo={t('fichaIndex.objetivo')}
                valor={rascunho.goal ?? ''}
                onChange={(v) => campo('goal', v)}
                multiline
              />
              <Campo
                rotulo={t('fichaIndex.metaDeKcalCampo')}
                valor={rascunho.kcalGoal ?? ''}
                onChange={(v) => campo('kcalGoal', v)}
                keyboardType="number-pad"
              />
              <Linha style={{ gap: espaco.sm }}>
                <View style={{ flex: 1 }}>
                  <Campo
                    rotulo={t('fichaIndex.proteina')}
                    valor={rascunho.proteinGoalG ?? ''}
                    onChange={(v) => campo('proteinGoalG', v)}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Campo
                    rotulo={t('fichaIndex.carbo')}
                    valor={rascunho.carbGoalG ?? ''}
                    onChange={(v) => campo('carbGoalG', v)}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Campo
                    rotulo={t('fichaIndex.gordura')}
                    valor={rascunho.fatGoalG ?? ''}
                    onChange={(v) => campo('fatGoalG', v)}
                    keyboardType="decimal-pad"
                  />
                </View>
              </Linha>
              <Campo
                rotulo={t('fichaIndex.anotacoesPrivadas')}
                valor={rascunho.privateNotes ?? ''}
                onChange={(v) => campo('privateNotes', v)}
                ajuda={t('fichaIndex.ajudaAnotacoes')}
                multiline
              />

              <Linha style={{ gap: espaco.sm }}>
                <Botao titulo={t('fichaIndex.salvarFicha')} onPress={salvarFicha} carregando={salvando} />
                <Botao titulo={t('fichaIndex.cancelar')} variante="texto" onPress={() => setEditando(false)} />
              </Linha>
            </>
          ) : (
            <>
              <Linha style={{ gap: espaco.xl, flexWrap: 'wrap' }}>
                <View style={{ gap: 2 }}>
                  <Txt tipo="legenda" cor="apagado">{t('fichaIndex.rotuloNascimento')}</Txt>
                  <Txt>{ficha.birthDate ? dataCurta(ficha.birthDate) : '—'}</Txt>
                </View>
                <View style={{ gap: 2 }}>
                  <Txt tipo="legenda" cor="apagado">{t('fichaIndex.rotuloAltura')}</Txt>
                  <Txt>{ficha.heightCm === null ? '—' : `${ficha.heightCm} cm`}</Txt>
                </View>
                <View style={{ gap: 2 }}>
                  <Txt tipo="legenda" cor="apagado">{t('fichaIndex.rotuloSexo')}</Txt>
                  <Txt>{ficha.sex === null ? '—' : t(SEXOS.find((s) => s.valor === ficha.sex)?.rotulo ?? 'fichaIndex.rotuloSexo')}</Txt>
                </View>
                <View style={{ gap: 2 }}>
                  <Txt tipo="legenda" cor="apagado">{t('fichaIndex.rotuloAtividade')}</Txt>
                  <Txt>
                    {ficha.activityLevel === null
                      ? '—'
                      : t(
                          ATIVIDADES.find((a) => a.valor === ficha.activityLevel)?.rotulo ??
                            'fichaIndex.rotuloAtividade',
                        )}
                  </Txt>
                </View>
              </Linha>
              <View style={{ gap: 2 }}>
                <Txt tipo="legenda" cor="apagado">{t('fichaIndex.rotuloObjetivo')}</Txt>
                <Txt>{ficha.goal ?? t('fichaIndex.nadaAnotado')}</Txt>
              </View>
              <View style={{ gap: 2 }}>
                <Txt tipo="legenda" cor="apagado">{t('fichaIndex.macrosDaMeta')}</Txt>
                <Txt>
                  {[
                    ficha.proteinGoalG === null
                      ? null
                      : t('fichaIndex.gProteina', { n: numero(ficha.proteinGoalG, 0) }),
                    ficha.carbGoalG === null
                      ? null
                      : t('fichaIndex.gCarbo', { n: numero(ficha.carbGoalG, 0) }),
                    ficha.fatGoalG === null
                      ? null
                      : t('fichaIndex.gGordura', { n: numero(ficha.fatGoalG, 0) }),
                  ]
                    .filter((parte) => parte !== null)
                    .join(' · ') || t('fichaIndex.nadaDefinido')}
                </Txt>
              </View>
              <View style={{ gap: 2 }}>
                <Txt tipo="legenda" cor="apagado">{t('fichaIndex.rotuloAnotacoes')}</Txt>
                <Txt>{ficha.privateNotes ?? t('fichaIndex.nadaAnotado')}</Txt>
              </View>
            </>
          )}
        </Cartao>

        {dados.analysisCorrections > 0 ? (
          <Txt tipo="legenda" cor="apagado" style={{ textAlign: 'center' }}>
            {t('fichaIndex.correcoesDaIa', { n: dados.analysisCorrections })}
          </Txt>
        ) : null}
      </Tela>
    </SafeAreaView>
  );
}
