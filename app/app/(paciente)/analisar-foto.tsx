import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { ItemDaRefeicao, RefeicaoDoPlano, ResultadoDaAnalise } from '@/api/tipos';
import { Aviso, Botao, Campo, Cartao, Etiqueta, Linha, Tela, Txt } from '@/componentes/base';
import { useToken } from '@/estado/sessao';
import { gramas, hoje, inteiro } from '@/formato';
import { t, tn } from '@/i18n';
import { Chip, PhotoReview, type ChipDeMacro } from '@/ui';
import { itensDaAnalise } from '@/funcionalidades/fotos/itens-do-cartao';
import { espaco, useCores } from '@/tema';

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
  // Qual item está com o campo de gramas aberto. `PhotoReview` edita por
  // chamada de volta (`onEditarItem`), não por campo embutido: o campo abre
  // aqui, logo abaixo da lista. Pedido de um campo embutido no componente
  // está no BOARD §5 — quando ele existir, este estado some.
  const [emEdicao, setEmEdicao] = useState<number | null>(null);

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
          ? t('foto.permissaoCamera')
          : t('foto.permissaoGaleria'),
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
      setErro(t('foto.naoLeuAFoto'));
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
      if (titulo.trim().length === 0) setTitulo(t('foto.refeicaoSemNome'));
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
      setErro(t('foto.deixePeloMenosUm'));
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
          title: titulo.trim() || t('foto.refeicaoSemNome'),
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
            <Txt tipo="titulo">{t('foto.titulo')}</Txt>
            <Botao titulo={t('foto.cancelar')} variante="texto" onPress={() => router.back()} />
          </Linha>

          {erro ? <Aviso texto={erro} /> : null}

          <Cartao style={{ gap: espaco.md }}>
            <Txt cor="fraco">
              Fotografe o prato de cima, com o prato inteiro visível. A estimativa é melhor
              quando dá para ver o tamanho da porção.
            </Txt>
            <Botao titulo={t('foto.tirarFoto')} icone="camera" onPress={() => void escolher('camera')} />
            <Botao
              titulo={t('foto.escolherDasFotos')}
              icone="images"
              variante="secundario"
              onPress={() => void escolher('galeria')}
            />
          </Cartao>

          <Aviso
            tipo="atencao"
            texto={t('foto.avisoDePrivacidade')}
          />
        </Tela>
      </SafeAreaView>
    );
  }

  // Passo 2 e 3: revisar e confirmar
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela>
        <Linha style={{ justifyContent: 'space-between' }}>
          <Txt tipo="titulo">{t('foto.confira')}</Txt>
          <Botao titulo={t('foto.cancelar')} variante="texto" onPress={() => router.back()} />
        </Linha>

        <PhotoReview
          fotoUri={imagem.uri}
          estado={analisando ? 'analisando' : erro && !resultado ? 'erro' : 'pronto'}
          mensagemDeErro={erro ?? undefined}
          itens={itensDaAnalise(itens)}
          kcalTotal={somar(itens)?.kcal}
          macros={macrosEmChips(somar(itens))}
          onEditarItem={(id) => setEmEdicao(Number(id))}
          onRemoverItem={(id) => {
            const indice = Number(id);
            setEmEdicao(null);
            setItens((atuais) => atuais.filter((_, i) => i !== indice));
          }}
          onAdicionarItem={() => router.push('/(paciente)/registrar')}
          onTentarDeNovo={() => {
            setImagem(null);
            setResultado(null);
            setItens([]);
            setErro(null);
          }}
        />

        {erro && resultado ? <Aviso texto={erro} /> : null}

        {/* O ajuste de gramas: o número que a IA quase sempre erra um pouco. */}
        {emEdicao !== null && itens[emEdicao] ? (
          <Cartao style={{ gap: espaco.md }}>
            <Linha style={{ justifyContent: 'space-between' }}>
              <Txt tipo="corpoForte" style={{ flexShrink: 1 }} numberOfLines={2}>
                {itens[emEdicao].name}
              </Txt>
              {itens[emEdicao].source === 'ia' ? (
                <Etiqueta texto="estimativa" cor={cores.aviso} fundo={cores.avisoFraco} />
              ) : (
                <Etiqueta texto="TACO" cor={cores.principal} fundo={cores.principalFraco} />
              )}
            </Linha>
            <Campo
              rotulo={t('foto.quantidadeEmGramas')}
              valor={String(itens[emEdicao].grams)}
              onChange={(v) => mudarGramas(emEdicao, v)}
              keyboardType="decimal-pad"
              ajuda={
                itens[emEdicao].kcal === undefined
                  ? undefined
                  : `${gramas(itens[emEdicao].grams)} · ${inteiro(itens[emEdicao].kcal)} kcal`
              }
            />
            <Botao titulo={t('foto.fechar')} variante="secundario" onPress={() => setEmEdicao(null)} />
          </Cartao>
        ) : null}

        {resultado?.simulated ? (
          <Aviso tipo="atencao" texto={t('foto.modoSimulado')} />
        ) : null}

        {resultado && resultado.unmatchedCount > 0 ? (
          <Aviso tipo="atencao" texto={tn('foto.naoEncontrados', resultado.unmatchedCount)} />
        ) : null}

        {/*
          O total e os macros agora vivem DENTRO do PhotoReview, junto da lista
          que os gerou (o "≈ 520 kcal" com as pílulas P / C / G logo abaixo).
          Aqui fica só a fonte dos números, exigida pela licença da TACO e pelo
          PRD §2.4 — e que não sai da tela por nenhum motivo de desenho.
        */}
        {itens.length > 0 ? (
          <Cartao>
            <Txt tipo="legenda" cor="apagado">{t('comum.fonteTaco')}</Txt>
          </Cartao>
        ) : null}

        {/* As perguntas da IA: refinar em vez de afirmar */}
        {resultado && resultado.questions.length > 0 ? (
          <Cartao style={{ gap: espaco.md }}>
            <Txt tipo="corpoForte">{t('foto.paraMelhorar')}</Txt>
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
              rotulo={t('foto.suaResposta')}
              valor={respostas}
              onChange={setRespostas}
              dica="o arroz levou um fio de azeite…"
              multiline
            />
            <Botao
              titulo={t('foto.analisarDeNovo')}
              variante="secundario"
              onPress={() =>
                void analisar(imagem.base64, imagem.tipo, resultado.photoFile, respostas)
              }
              desabilitado={respostas.trim().length === 0}
            />
          </Cartao>
        ) : null}

        {!analisando ? (
          <>
          <Campo
            rotulo={t('foto.nomeDaRefeicao')}
            valor={titulo}
            onChange={setTitulo}
            dica={t('foto.dicaNomeDaRefeicao')}
          />

          {plano.length > 0 ? (
            <View style={{ gap: espaco.sm }}>
              <Txt tipo="corpoForte">{t('foto.qualRefeicao')}</Txt>
              <Linha gap={espaco.sm} style={{ flexWrap: 'wrap' }}>
                {plano.map((refeicao) => {
                  const ativa = refeicaoDoPlano === refeicao.id;
                  return (
                    // <Chip/> em vez do Pressable de 40 px: o mínimo do
                    // WCAG 2.5.8 e do PRD §4 é 44 (pedido do designer, BOARD §5).
                    <Chip
                      key={refeicao.id}
                      texto={refeicao.name}
                      selecionado={ativa}
                      onPress={() => setRefeicaoDoPlano(ativa ? null : refeicao.id)}
                    />
                  );
                })}
              </Linha>
            </View>
          ) : null}

          <Botao
            titulo={t('foto.confirmar')}
            onPress={confirmar}
            carregando={salvando}
            desabilitado={itens.length === 0}
          />
          <Botao
            titulo={t('foto.tirarOutra')}
            variante="texto"
            onPress={() => {
              setImagem(null);
              setResultado(null);
              setItens([]);
            }}
          />
          </>
        ) : null}

      </Tela>
    </SafeAreaView>
  );
}

function arredonda(valor: number | undefined, fator: number): number | undefined {
  if (valor === undefined) return undefined;
  return Math.round(valor * fator * 10) / 10;
}

/**
 * Os macros do prato em pílulas: "P 38 g", "C 54 g", "G 14 g".
 *
 * Devolve `undefined` quando não há caloria — é a mesma regra do resto do app:
 * com a exibição de calorias desligada a API OMITE os campos e nada é
 * desenhado, em vez de aparecer uma pílula vazia ou um traço.
 */
function macrosEmChips(
  totais: { protein_g: number; carb_g: number; fat_g: number } | undefined,
): ChipDeMacro[] | undefined {
  if (!totais) return undefined;
  return [
    {
      sigla: t('comum.siglaProteina'),
      nome: t('comum.proteina'),
      valor: gramas(totais.protein_g),
    },
    {
      sigla: t('comum.siglaCarboidrato'),
      nome: t('comum.carboidrato'),
      valor: gramas(totais.carb_g),
    },
    { sigla: t('comum.siglaGordura'), nome: t('comum.gordura'), valor: gramas(totais.fat_g) },
  ];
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
