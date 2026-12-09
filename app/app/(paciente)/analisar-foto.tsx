import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { ItemDaRefeicao, RefeicaoDoPlano, ResultadoDaAnalise } from '@/api/tipos';
import { Aviso, Botao, Campo, Carregando, Cartao, Etiqueta, Linha, Separador, Tela, Txt } from '@/componentes/base';
import { Nutrientes } from '@/componentes/nutrientes';
import { useToken } from '@/estado/sessao';
import { gramas, hoje, inteiro } from '@/formato';
import { espaco, raio, useCores } from '@/tema';

/**
 * Registro por foto, em três passos: tirar, REVISAR, confirmar.
 *
 * O passo do meio é o que define o produto. A IA diz o que está no prato e
 * quantos gramas; o servidor calcula os nutrientes pela tabela oficial. Mas
 * nada entra no histórico antes do paciente conferir: uma estimativa de
 * gramas errada que passa sem ninguém olhar contamina tudo o que o
 * nutricionista vai ler depois.
 *
 * Cada item mostra DE ONDE vem o seu número. O que não casou com a tabela
 * leva a etiqueta "estimativa", porque apresentar um chute com a mesma
 * autoridade de uma publicação seria desonesto.
 */
export default function AnalisarFoto() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();

  const [imagem, setImagem] = useState<{ base64: string; uri: string; tipo: string } | null>(null);
  const [resultado, setResultado] = useState<ResultadoDaAnalise | null>(null);
  const [estimados, setEstimados] = useState<ItemDaRefeicao[]>([]);
  const [itens, setItens] = useState<ItemDaRefeicao[]>([]);
  const [titulo, setTitulo] = useState('');
  const [refeicaoDoPlano, setRefeicaoDoPlano] = useState<number | null>(null);
  const [plano, setPlano] = useState<RefeicaoDoPlano[]>([]);
  const [respostas, setRespostas] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [analisando, setAnalisando] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    chamarApi<{ meals: RefeicaoDoPlano[] }>('/me/plan', { token })
      .then((r) => setPlano(r.meals))
      .catch(() => undefined);
  }, [token]);

  async function escolher(origem: 'camera' | 'galeria') {
    setErro(null);
    const permissao =
      origem === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissao.granted) {
      setErro(
        origem === 'camera'
          ? 'Para fotografar a refeição, autorize a câmera nos ajustes do aparelho.'
          : 'Para escolher uma foto, autorize o acesso às fotos nos ajustes do aparelho.',
      );
      return;
    }

    const opcoes: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images'],
      base64: true,
      // 0.6 e 1600 px de largura: o suficiente para o modelo reconhecer a
      // comida, e não um arquivo de 8 MB subindo pela rede do celular.
      quality: 0.6,
      allowsEditing: false,
    };
    const escolha =
      origem === 'camera'
        ? await ImagePicker.launchCameraAsync(opcoes)
        : await ImagePicker.launchImageLibraryAsync(opcoes);

    if (escolha.canceled) return;
    const ativo = escolha.assets[0];
    if (!ativo?.base64) {
      setErro('Não conseguimos ler esta foto. Tente outra.');
      return;
    }
    setImagem({
      base64: ativo.base64,
      uri: ativo.uri,
      tipo: ativo.mimeType ?? 'image/jpeg',
    });
    setResultado(null);
    void analisar(ativo.base64, ativo.mimeType ?? 'image/jpeg');
  }

  async function analisar(base64: string, tipo: string, arquivo?: string, texto?: string) {
    setErro(null);
    setAnalisando(true);
    try {
      const resposta = await chamarApi<ResultadoDaAnalise>('/me/analyze-photo', {
        metodo: 'POST',
        token,
        // A análise passa por um modelo de visão: 20 s não bastam.
        tempoLimite: 90,
        corpo: {
          imageBase64: base64,
          mediaType: tipo,
          ...(arquivo ? { photoFile: arquivo } : {}),
          ...(texto ? { answers: texto } : {}),
        },
      });
      setResultado(resposta);
      setEstimados(resposta.items);
      setItens(resposta.items);
      if (titulo.trim().length === 0) setTitulo('Refeição');
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setAnalisando(false);
    }
  }

  function mudarGramas(indice: number, texto: string) {
    const g = Number(texto.replace(',', '.'));
    setItens((atuais) =>
      atuais.map((item, i) => {
        if (i !== indice) return item;
        if (!Number.isFinite(g) || g <= 0) return { ...item, grams: 0 };
        // A regra de três mantém o nutriente coerente com a nova quantidade.
        // O número continua vindo da tabela: muda só quantos gramas são.
        const fator = item.grams > 0 ? g / item.grams : 0;
        return {
          ...item,
          grams: g,
          kcal: item.kcal === undefined ? undefined : Math.round(item.kcal * fator),
          protein_g: arredonda(item.protein_g, fator),
          carb_g: arredonda(item.carb_g, fator),
          fat_g: arredonda(item.fat_g, fator),
        };
      }),
    );
  }

  async function confirmar() {
    if (!resultado) return;
    const validos = itens.filter((item) => item.grams > 0);
    if (validos.length === 0) {
      setErro('Deixe pelo menos um alimento com quantidade.');
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      await chamarApi('/me/meals/from-analysis', {
        metodo: 'POST',
        token,
        corpo: {
          date: hoje(),
          title: titulo.trim() || 'Refeição',
          dietMealId: refeicaoDoPlano,
          photoFile: resultado.photoFile,
          // As duas versões: é o par estimado/corrigido que permite medir
          // onde a IA erra.
          estimatedItems: estimados,
          items: validos,
        },
      });
      router.back();
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setSalvando(false);
    }
  }

  // Passo 1: escolher a foto
  if (!imagem) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
        <Tela>
          <Linha style={{ justifyContent: 'space-between' }}>
            <Txt tipo="titulo">Foto da refeição</Txt>
            <Botao titulo="Cancelar" variante="texto" onPress={() => router.back()} />
          </Linha>

          {erro ? <Aviso texto={erro} /> : null}

          <Cartao style={{ gap: espaco.md }}>
            <Txt cor="fraco">
              Fotografe o prato de cima, com o prato inteiro visível. A estimativa é melhor
              quando dá para ver o tamanho da porção.
            </Txt>
            <Botao titulo="Tirar foto" icone="camera" onPress={() => void escolher('camera')} />
            <Botao
              titulo="Escolher das minhas fotos"
              icone="images"
              variante="secundario"
              onPress={() => void escolher('galeria')}
            />
          </Cartao>

          <Aviso
            tipo="atencao"
            texto="A foto vai para o servidor do seu nutricionista para ser analisada, e fica guardada junto do registro. Só você e ele a veem."
          />
        </Tela>
      </SafeAreaView>
    );
  }

  if (analisando) {
    return <Carregando texto="Olhando a sua foto…" />;
  }

  // Passo 2 e 3: revisar e confirmar
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela>
        <Linha style={{ justifyContent: 'space-between' }}>
          <Txt tipo="titulo">Confira</Txt>
          <Botao titulo="Cancelar" variante="texto" onPress={() => router.back()} />
        </Linha>

        <Image
          source={{ uri: imagem.uri }}
          style={{ width: '100%', height: 200, borderRadius: raio.md }}
          resizeMode="cover"
        />

        {erro ? <Aviso texto={erro} /> : null}

        {resultado?.simulated ? (
          <Aviso
            tipo="atencao"
            texto="Este servidor está sem a chave de IA, então esta análise é um exemplo, não a leitura da sua foto. Corrija os itens ou registre pelo texto."
          />
        ) : null}

        {resultado && resultado.unmatchedCount > 0 ? (
          <Aviso
            tipo="atencao"
            texto={`${resultado.unmatchedCount} ${resultado.unmatchedCount === 1 ? 'item não foi encontrado' : 'itens não foram encontrados'} na tabela oficial. O valor deles é estimativa — confira a quantidade com atenção.`}
          />
        ) : null}

        {/* Revisão item por item */}
        <Cartao style={{ gap: espaco.lg }}>
          <Txt tipo="corpoForte">O que encontramos no prato</Txt>
          {itens.map((item, indice) => (
            <View key={`${item.name}-${indice}`} style={{ gap: espaco.sm }}>
              <Linha style={{ justifyContent: 'space-between' }}>
                <Linha gap={espaco.sm} style={{ flex: 1 }}>
                  <Txt tipo="corpo" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {item.name}
                  </Txt>
                  {item.source === 'ia' ? (
                    <Etiqueta texto="estimativa" cor={cores.aviso} fundo={cores.avisoFraco} />
                  ) : (
                    <Etiqueta texto="tabela" cor={cores.principal} fundo={cores.principalFraco} />
                  )}
                </Linha>
                <Pressable
                  onPress={() => {
                    setItens((atuais) => atuais.filter((_, i) => i !== indice));
                  }}
                  accessibilityLabel={`Remover ${item.name}`}
                  hitSlop={12}
                >
                  <Ionicons name="close-circle" size={22} color={cores.textoApagado} />
                </Pressable>
              </Linha>
              <Campo
                rotulo="Quantidade em gramas"
                valor={String(item.grams)}
                onChange={(v) => mudarGramas(indice, v)}
                keyboardType="decimal-pad"
                ajuda={
                  item.kcal === undefined
                    ? undefined
                    : `${gramas(item.grams)} · ${inteiro(item.kcal)} kcal`
                }
              />
            </View>
          ))}
          {itens.length === 0 ? (
            <Txt cor="fraco">Você removeu todos os itens. Tire outra foto ou registre pelo texto.</Txt>
          ) : null}
          <Separador />
          <Nutrientes totais={somar(itens)} />
        </Cartao>

        {/* As perguntas da IA: refinar em vez de afirmar */}
        {resultado && resultado.questions.length > 0 ? (
          <Cartao style={{ gap: espaco.md }}>
            <Txt tipo="corpoForte">Para melhorar a estimativa</Txt>
            {resultado.questions.map((pergunta) => (
              <Linha key={pergunta} gap={espaco.sm} style={{ alignItems: 'flex-start' }}>
                <Ionicons
                  name="help-circle-outline"
                  size={16}
                  color={cores.textoApagado}
                  style={{ marginTop: 2 }}
                />
                <Txt tipo="legenda" cor="fraco" style={{ flex: 1 }}>{pergunta}</Txt>
              </Linha>
            ))}
            <Campo
              rotulo="Sua resposta (opcional)"
              valor={respostas}
              onChange={setRespostas}
              dica="o arroz levou um fio de azeite…"
              multiline
            />
            <Botao
              titulo="Analisar de novo com esta informação"
              variante="secundario"
              onPress={() =>
                void analisar(imagem.base64, imagem.tipo, resultado.photoFile, respostas)
              }
              desabilitado={respostas.trim().length === 0}
            />
          </Cartao>
        ) : null}

        <Campo rotulo="Nome da refeição" valor={titulo} onChange={setTitulo} dica="Almoço" />

        {plano.length > 0 ? (
          <View style={{ gap: espaco.sm }}>
            <Txt tipo="corpoForte">É qual refeição do plano?</Txt>
            <Linha gap={espaco.sm} style={{ flexWrap: 'wrap' }}>
              {plano.map((refeicao) => {
                const ativa = refeicaoDoPlano === refeicao.id;
                return (
                  <Pressable
                    key={refeicao.id}
                    onPress={() => setRefeicaoDoPlano(ativa ? null : refeicao.id)}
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
          </View>
        ) : null}

        <Botao
          titulo="Confirmar e salvar"
          onPress={confirmar}
          carregando={salvando}
          desabilitado={itens.length === 0}
        />
        <Botao
          titulo="Tirar outra foto"
          variante="texto"
          onPress={() => {
            setImagem(null);
            setResultado(null);
            setItens([]);
          }}
        />
      </Tela>
    </SafeAreaView>
  );
}

function arredonda(valor: number | undefined, fator: number): number | undefined {
  if (valor === undefined) return undefined;
  return Math.round(valor * fator * 10) / 10;
}

function somar(itens: ItemDaRefeicao[]) {
  if (itens.length === 0 || itens[0]?.kcal === undefined) return undefined;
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
