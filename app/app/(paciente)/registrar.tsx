import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { Alimento, ItemDaRefeicao, RefeicaoDoPlano } from '@/api/tipos';
import { Aviso, Botao, Campo, Cartao, Linha, Separador, Tela, Txt } from '@/componentes/base';
import { Nutrientes } from '@/componentes/nutrientes';
import { useToken } from '@/estado/sessao';
import { gramas, hoje, inteiro } from '@/formato';
import { espaco, raio, useCores } from '@/tema';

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
      setErro('Informe a quantidade em gramas.');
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
      setErro('Escreva o nome do alimento e a quantidade em gramas.');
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
      setErro('Adicione pelo menos um alimento.');
      return;
    }
    setSalvando(true);
    try {
      await chamarApi('/me/meals', {
        metodo: 'POST',
        token,
        corpo: {
          date: data,
          title: titulo.trim() || nomeDaRefeicaoDoPlano(plano, refeicaoDoPlano) || 'Refeição',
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

  const totais = somar(itens);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela>
        <Linha style={{ justifyContent: 'space-between' }}>
          <Txt tipo="titulo">Registrar</Txt>
          <Botao titulo="Cancelar" variante="texto" onPress={() => router.back()} />
        </Linha>

        {erro ? <Aviso texto={erro} /> : null}

        {/* Qual refeição do plano */}
        {plano.length > 0 ? (
          <View style={{ gap: espaco.sm }}>
            <Txt tipo="corpoForte">É qual refeição do plano?</Txt>
            <Linha gap={espaco.sm} style={{ flexWrap: 'wrap' }}>
              {plano.map((refeicao) => {
                const ativa = refeicaoDoPlano === refeicao.id;
                return (
                  <Pressable
                    key={refeicao.id}
                    onPress={() => {
                      setRefeicaoDoPlano(ativa ? null : refeicao.id);
                      if (!ativa && titulo.trim().length === 0) setTitulo(refeicao.name);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: ativa }}
                    style={{
                      paddingHorizontal: espaco.md,
                      minHeight: 40,
                      justifyContent: 'center',
                      borderRadius: raio.cheio,
                      backgroundColor: ativa ? cores.principal : cores.cartao,
                      borderWidth: 1,
                      borderColor: ativa ? cores.principal : cores.borda,
                    }}
                  >
                    <Txt
                      tipo="legenda"
                      style={{ color: ativa ? cores.principalTexto : cores.texto }}
                    >
                      {refeicao.name}
                    </Txt>
                  </Pressable>
                );
              })}
            </Linha>
            <Txt tipo="legenda" cor="apagado">
              Marcar a refeição do plano já conta como cumprida — não precisa tocar em “Fiz ✓”
              depois.
            </Txt>
          </View>
        ) : null}

        <Campo
          rotulo="Nome da refeição"
          valor={titulo}
          onChange={setTitulo}
          dica="Almoço, café da tarde…"
        />

        {/* Busca de alimento */}
        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="corpoForte">Adicionar alimento</Txt>
          <Campo
            rotulo="Qual alimento?"
            valor={consulta}
            onChange={(v) => {
              setConsulta(v);
              setEscolhido(null);
            }}
            dica="arroz, feijão, frango…"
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
                    {inteiro(alimento.per100g.kcal)} kcal por 100 g
                    {alimento.groupName ? ` · ${alimento.groupName}` : ''}
                  </Txt>
                </Pressable>
              ))}
            </View>
          ) : null}

          {!escolhido && consulta.trim().length >= 2 && !buscando && resultados.length === 0 ? (
            <Aviso
              tipo="atencao"
              texto="Não encontramos este alimento na tabela. Você pode adicioná-lo à mão: ele fica registrado sem valores, e o seu nutricionista vê o nome e a quantidade."
            />
          ) : null}

          {escolhido ? (
            <View style={{ gap: espaco.md }}>
              <Separador />
              <Txt tipo="corpoForte">{escolhido.name}</Txt>
              <Campo
                rotulo="Quantidade em gramas"
                valor={quantidade}
                onChange={setQuantidade}
                keyboardType="decimal-pad"
                ajuda={`${inteiro(escolhido.per100g.kcal)} kcal por 100 g, segundo a tabela TACO`}
              />
              <Linha gap={espaco.sm}>
                <Botao titulo="Adicionar" onPress={adicionarDaBase} style={{ flex: 1 }} />
                <Botao
                  titulo="Trocar"
                  variante="secundario"
                  onPress={() => setEscolhido(null)}
                />
              </Linha>
            </View>
          ) : consulta.trim().length >= 2 ? (
            <View style={{ gap: espaco.md }}>
              <Campo
                rotulo="Quantidade em gramas"
                valor={quantidade}
                onChange={setQuantidade}
                keyboardType="decimal-pad"
              />
              <Botao
                titulo={`Adicionar "${consulta.trim()}" à mão`}
                variante="secundario"
                onPress={adicionarManual}
              />
            </View>
          ) : null}
        </Cartao>

        {/* O que já foi adicionado */}
        {itens.length > 0 ? (
          <Cartao style={{ gap: espaco.md }}>
            <Txt tipo="corpoForte">Nesta refeição</Txt>
            {itens.map((item, indice) => (
              <Linha key={`${item.name}-${indice}`} style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Txt numberOfLines={1}>{item.name}</Txt>
                  <Txt tipo="legenda" cor="apagado">
                    {gramas(item.grams)}
                    {item.kcal ? ` · ${inteiro(item.kcal)} kcal` : ' · sem valores'}
                  </Txt>
                </View>
                <Pressable
                  onPress={() => setItens((atuais) => atuais.filter((_, i) => i !== indice))}
                  accessibilityLabel={`Remover ${item.name}`}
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
          titulo="Salvar refeição"
          onPress={salvar}
          carregando={salvando}
          desabilitado={itens.length === 0}
        />
      </Tela>
    </SafeAreaView>
  );
}

function somar(itens: ItemDaRefeicao[]) {
  return itens.reduce(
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
