import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { Alimento, ItemDaRefeicao, RefeicaoDoPlano } from '@/api/tipos';
import { Aviso, Botao, Campo, Cartao, Linha, Separador, Tela, Txt } from '@/componentes/base';
import { Nutrientes } from '@/componentes/nutrientes';
import { useSessao, useToken } from '@/estado/sessao';
import { gramas, hoje, inteiro } from '@/formato';
import { t } from '@/i18n';
import { Chip } from '@/ui';
import { espaco, useCores } from '@/tema';

/**
 * Registro manual de refeição.
 *
 * A busca na base de alimentos acontece enquanto a pessoa digita, com uma
 * pausa de 350 ms: sem ela, "frango" dispara seis chamadas, uma por letra. Os
 * nutrientes vêm SEMPRE da base (`valor × gramas`), calculados pela API —
 * o app nunca inventa número.
 *
 * O que não está na base pode ser adicionado à mão, e aí o item fica marcado
 * como `manual`. É preferível registrar sem valor a não registrar.
 */
/** O que `/foods/:id?grams=` devolve. Os nutrientes já vêm calculados. */
interface RespostaDeAlimento {
  id: number;
  name: string;
  groupName: string | null;
  source: 'taco' | 'tbca';
  grams: number;
  nutrients: {
    grams: number;
    kcal: number;
    protein_g: number;
    carb_g: number;
    fat_g: number;
    fiber_g: number | null;
    food_id: number | null;
  };
}

export default function Registrar() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  /**
   * A chave "mostrar calorias" (PRD §8, critério 10).
   *
   * Aqui ela NÃO chega como ausência de campo: os alimentos vêm de `/foods`,
   * que é a tabela TACO e responde a qualquer sessão com os valores por 100 g.
   * Ou seja, esta tela tinha o número na mão e o imprimia — por item, nos
   * resultados da busca, na ajuda do campo de gramas e no total. Era a porta
   * dos fundos para o número que a nutricionista decidiu não mostrar.
   *
   * O padrão é ESCONDER enquanto as chaves não chegaram. É o contrário da
   * regra de `useExigeChave` (onde a dúvida deixa a tela abrir), e de
   * propósito: abrir uma tela a mais é um incômodo, mostrar um número a mais
   * é o defeito clínico que a chave existe para evitar.
   */
  const mostrarCalorias = useSessao().chaves?.showCalories ?? false;

  const [titulo, setTitulo] = useState('');
  const [data] = useState(hoje());
  const [itens, setItens] = useState<ItemDaRefeicao[]>([]);
  const [plano, setPlano] = useState<RefeicaoDoPlano[]>([]);
  const [refeicaoDoPlano, setRefeicaoDoPlano] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  // Busca de alimento
  const [consulta, setConsulta] = useState('');
  const [resultados, setResultados] = useState<Alimento[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [escolhido, setEscolhido] = useState<Alimento | null>(null);
  const [quantidade, setQuantidade] = useState('100');
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    chamarApi<{ meals: RefeicaoDoPlano[] }>('/me/plan', { token })
      .then((r) => setPlano(r.meals))
      .catch(() => undefined);
  }, [token]);

  useEffect(() => {
    if (relogio.current) clearTimeout(relogio.current);
    const termo = consulta.trim();
    if (termo.length < 2) {
      setResultados([]);
      return;
    }
    setBuscando(true);
    relogio.current = setTimeout(() => {
      chamarApi<{ foods: Alimento[] }>(`/foods?q=${encodeURIComponent(termo)}&limit=8`, { token })
        .then((r) => setResultados(r.foods))
        .catch(() => setResultados([]))
        .finally(() => setBuscando(false));
    }, 350);
    return () => {
      if (relogio.current) clearTimeout(relogio.current);
    };
  }, [consulta, token]);

  async function adicionarDaBase() {
    if (!escolhido) return;
    const g = Number(quantidade.replace(',', '.'));
    if (!Number.isFinite(g) || g <= 0) {
      setErro(t('registrar.informeGramas'));
      return;
    }
    try {
      // A conta é da API, com o valor da base: o app não multiplica nada.
      const resposta = await chamarApi<RespostaDeAlimento>(
        `/foods/${escolhido.id}?grams=${g}`,
        { token },
      );
      setItens((atuais) => [
        ...atuais,
        { name: resposta.name, source: resposta.source, ...resposta.nutrients },
      ]);
      setEscolhido(null);
      setConsulta('');
      setResultados([]);
      setQuantidade('100');
      setErro(null);
    } catch (e) {
      setErro(mensagemDoErro(e));
    }
  }

  function adicionarManual() {
    const nome = consulta.trim();
    const g = Number(quantidade.replace(',', '.'));
    if (nome.length < 2 || !Number.isFinite(g) || g <= 0) {
      setErro(t('registrar.informeNomeEGramas'));
      return;
    }
    setItens((atuais) => [
      ...atuais,
      {
        name: nome,
        grams: g,
        source: 'manual',
        kcal: 0,
        protein_g: 0,
        carb_g: 0,
        fat_g: 0,
        fiber_g: null,
        food_id: null,
        confidence: null,
      },
    ]);
    setConsulta('');
    setResultados([]);
    setQuantidade('100');
    setErro(null);
  }

  async function salvar() {
    setErro(null);
    if (itens.length === 0) {
      setErro(t('registrar.peloMenosUmAlimento'));
      return;
    }
    setSalvando(true);
    try {
      await chamarApi('/me/meals', {
        metodo: 'POST',
        token,
        corpo: {
          date: data,
          title: titulo.trim() || nomeDaRefeicaoDoPlano(plano, refeicaoDoPlano) || t('registrar.refeicaoSemNome'),
          dietMealId: refeicaoDoPlano,
          items: itens,
        },
      });
      router.back();
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setSalvando(false);
    }
  }

  const totais = mostrarCalorias ? somar(itens) : undefined;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela>
        <Linha style={{ justifyContent: 'space-between' }}>
          <Txt tipo="titulo">{t('registrar.titulo')}</Txt>
          <Botao titulo={t('registrar.cancelar')} variante="texto" onPress={() => router.back()} />
        </Linha>

        {erro ? <Aviso texto={erro} /> : null}

        {/*
          Os dois caminhos curtos, antes do formulário item a item: a foto e o
          texto livre. O texto é o que serve a quem já comeu, está no trabalho
          ou não quer fotografar o prato — e `POST /me/analyze-text` existia
          sem nenhuma tela que o chamasse.
        */}
        <Linha gap={espaco.sm} style={{ flexWrap: 'wrap' }}>
          <Botao
            titulo={t('foto.tirarFoto')}
            variante="secundario"
            icone="camera-outline"
            onPress={() => router.push('/(paciente)/analisar-foto')}
          />
          <Botao
            titulo={t('textoLivre.abrir')}
            variante="secundario"
            icone="create-outline"
            onPress={() => router.push('/(paciente)/registrar-texto')}
          />
        </Linha>

        {/* Qual refeição do plano */}
        {plano.length > 0 ? (
          <View style={{ gap: espaco.sm }}>
            <Txt tipo="corpoForte">{t('registrar.qualRefeicao')}</Txt>
            <Linha gap={espaco.sm} style={{ flexWrap: 'wrap' }}>
              {plano.map((refeicao) => {
                const ativa = refeicaoDoPlano === refeicao.id;
                return (
                  // <Chip/> em vez do Pressable de 40 px que havia aqui: o
                  // mínimo do WCAG 2.5.8 e do PRD §4 é 44 (pedido do designer
                  // no BOARD §5).
                  <Chip
                    key={refeicao.id}
                    texto={refeicao.name}
                    selecionado={ativa}
                    onPress={() => {
                      setRefeicaoDoPlano(ativa ? null : refeicao.id);
                      if (!ativa && titulo.trim().length === 0) setTitulo(refeicao.name);
                    }}
                  />
                );
              })}
            </Linha>
            <Txt tipo="legenda" cor="apagado">
              {t('registrar.jaContaComoCumprida')}
            </Txt>
          </View>
        ) : null}

        <Campo
          rotulo={t('registrar.nomeDaRefeicao')}
          valor={titulo}
          onChange={setTitulo}
          dica={t('registrar.dicaNomeDaRefeicao')}
        />

        {/* Busca de alimento */}
        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="corpoForte">{t('registrar.adicionarAlimento')}</Txt>
          <Campo
            rotulo={t('registrar.qualAlimento')}
            valor={consulta}
            onChange={(v) => {
              setConsulta(v);
              setEscolhido(null);
            }}
            dica={t('registrar.dicaAlimento')}
            autoCorrect={false}
          />

          {buscando ? <ActivityIndicator color={cores.principal} /> : null}

          {!escolhido && resultados.length > 0 ? (
            <View style={{ gap: espaco.sm }}>
              {resultados.map((alimento) => (
                <Pressable
                  key={alimento.id}
                  onPress={() => setEscolhido(alimento)}
                  style={({ pressed }) => ({
                    paddingVertical: espaco.sm,
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <Txt tipo="corpo" numberOfLines={1}>{alimento.name}</Txt>
                  <Txt tipo="legenda" cor="apagado">
                    {mostrarCalorias
                      ? t('registrar.kcalPor100g', { kcal: inteiro(alimento.per100g.kcal) })
                      : (alimento.groupName ?? '')}
                    {alimento.groupName?.trim() ? ` · ${alimento.groupName.trim()}` : ''}
                  </Txt>
                </Pressable>
              ))}
            </View>
          ) : null}

          {!escolhido && consulta.trim().length >= 2 && !buscando && resultados.length === 0 ? (
            <Aviso
              tipo="atencao"
              texto={t('registrar.naoEncontrado')}
            />
          ) : null}

          {escolhido ? (
            <View style={{ gap: espaco.md }}>
              <Separador />
              <Txt tipo="corpoForte">{escolhido.name}</Txt>
              <Campo
                rotulo={t('registrar.quantidadeEmGramas')}
                valor={quantidade}
                onChange={setQuantidade}
                keyboardType="decimal-pad"
                ajuda={
                  mostrarCalorias
                    ? t('registrar.ajudaTaco', { kcal: inteiro(escolhido.per100g.kcal) })
                    : undefined
                }
              />
              {/* A fonte dos números, exigida pela licença da TACO e pelo PRD §2.4. */}
              <Txt tipo="legenda" cor="apagado">{t('comum.fonteTaco')}</Txt>
              <Linha gap={espaco.sm}>
                <Botao titulo={t('registrar.adicionar')} onPress={adicionarDaBase} style={{ flex: 1 }} />
                <Botao
                  titulo={t('registrar.trocar')}
                  variante="secundario"
                  onPress={() => setEscolhido(null)}
                />
              </Linha>
            </View>
          ) : consulta.trim().length >= 2 ? (
            <View style={{ gap: espaco.md }}>
              <Campo
                rotulo={t('registrar.quantidadeEmGramas')}
                valor={quantidade}
                onChange={setQuantidade}
                keyboardType="decimal-pad"
              />
              <Botao
                titulo={t('registrar.adicionarAMao', { nome: consulta.trim() })}
                variante="secundario"
                onPress={adicionarManual}
              />
            </View>
          ) : null}
        </Cartao>

        {/* O que já foi adicionado */}
        {itens.length > 0 ? (
          <Cartao style={{ gap: espaco.md }}>
            <Txt tipo="corpoForte">{t('registrar.nestaRefeicao')}</Txt>
            {itens.map((item, indice) => (
              <Linha key={`${item.name}-${indice}`} style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Txt numberOfLines={1}>{item.name}</Txt>
                  <Txt tipo="legenda" cor="apagado">
                    {gramas(item.grams)}
                    {!mostrarCalorias
                      ? ''
                      : item.kcal
                        ? ` · ${inteiro(item.kcal)} kcal`
                        : ` · ${t('registrar.semValores')}`}
                  </Txt>
                </View>
                <Pressable
                  onPress={() => setItens((atuais) => atuais.filter((_, i) => i !== indice))}
                  accessibilityLabel={t('registrar.remover', { nome: item.name })}
                  hitSlop={12}
                >
                  <Ionicons name="close-circle" size={24} color={cores.textoApagado} />
                </Pressable>
              </Linha>
            ))}
            <Separador />
            <Nutrientes totais={totais} />
          </Cartao>
        ) : null}

        <Botao
          titulo={t('registrar.salvar')}
          onPress={salvar}
          carregando={salvando}
          desabilitado={itens.length === 0}
        />
      </Tela>
    </SafeAreaView>
  );
}

/**
 * O total da refeição — `undefined` quando não há número nenhum para somar.
 *
 * O `?? 0` de cada parcela é legítimo DEPOIS do filtro: só entram aqui itens
 * que têm caloria, e o zero completa o macro que a tabela não traz (fibra de
 * um alimento sem fibra), não um campo escondido pela chave. Sem o filtro, a
 * soma de uma lista sem caloria nenhuma dava `0` e a tela imprimia "0 kcal".
 */
function somar(itens: ItemDaRefeicao[]) {
  const comNumero = itens.filter((item) => item.kcal !== undefined);
  if (comNumero.length === 0) return undefined;
  return comNumero.reduce(
    (total, item) => ({
      kcal: total.kcal + (item.kcal ?? 0),
      protein_g: total.protein_g + (item.protein_g ?? 0),
      carb_g: total.carb_g + (item.carb_g ?? 0),
      fat_g: total.fat_g + (item.fat_g ?? 0),
    }),
    { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0 },
  );
}

function nomeDaRefeicaoDoPlano(plano: RefeicaoDoPlano[], id: number | null): string | null {
  if (id === null) return null;
  return plano.find((refeicao) => refeicao.id === id)?.name ?? null;
}
