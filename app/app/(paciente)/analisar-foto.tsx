import Ionicons from '@expo/vector-icons/Ionicons';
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
import {
  ajustarGramas,
  emRevisao,
  itensSemQuantidade,
  somarRevisao,
  type ItemEmRevisao,
} from '@/funcionalidades/fotos/revisao';
import { ListaEmRevisao } from '@/funcionalidades/revisao/lista-em-revisao';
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
  // Cada item em revisão carrega a sua BASE (o item como a análise devolveu) e
  // o TEXTO do campo de gramas. Sem isso, apagar o campo zerava as calorias
  // para sempre — ver `funcionalidades/fotos/revisao.ts` e o achado B4.
  const [linhas, setLinhas] = useState<ItemEmRevisao[]>([]);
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
      setLinhas(emRevisao(resposta.items));
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setAnalisando(false);
    }
  }

  function mudarGramas(indice: number, texto: string) {
    setLinhas((atuais) =>
      atuais.map((linha, i) => (i === indice ? ajustarGramas(linha, texto) : linha)),
    );
  }

  /**
   * A chave "mostrar calorias" é a AUSÊNCIA do campo, e não um booleano: a
   * API omite `kcal` para quem não o vê. Enquanto não há análise, vale
   * `true` — senão a tela trocaria de desenho no meio do carregamento.
   */
  const mostrarNumeros = linhas.length === 0 || linhas.some((l) => l.item.kcal !== undefined);

  async function confirmar() {
    if (!resultado) return;
    if (linhas.length === 0) {
      setErro(t('foto.deixePeloMenosUm'));
      return;
    }
    // Item sem quantidade NÃO é salvo escondido nem descartado em silêncio: a
    // pessoa é avisada e corrige. Dado clínico com 0 kcal é pior que nenhum.
    const faltando = itensSemQuantidade(linhas);
    if (faltando.length > 0) {
      setErro(t('foto.informeGramasDe', { nomes: faltando.join(', ') }));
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
          // Sem título digitado, o servidor usa o nome da refeição do plano
          // escolhida ("Jantar") em vez do genérico (achado N6).
          ...(titulo.trim() ? { title: titulo.trim() } : {}),
          dietMealId: refeicaoDoPlano,
          photoFile: resultado.photoFile,
          // As duas versões: é o par estimado/corrigido que permite medir
          // onde a IA erra.
          estimatedItems: estimados,
          items: linhas.map((linha) => linha.item),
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

        {/*
          DOIS caminhos de revisão, e a diferença não é de estilo.

          `PhotoReview` imprime o total sem conferir se há total:

              {Math.round(total)} kcal

          Com "mostrar calorias" desligada a API OMITE o `kcal` de cada item,
          o total cai para `0` e a tela diz "Total 0 kcal" — o número que a
          nutricionista decidiu não mostrar, zerado, no lugar de maior
          destaque da tela. O critério do PRD §8 é que não apareça nenhum.

          `src/ui` é do designer, então o conserto não é mexer no componente:
          é não chamá-lo nesse caso. O pedido do prop `mostrarNumeros` está no
          BOARD; enquanto ele não vem, quem não vê caloria revisa pela lista
          de `ListaEmRevisao`, que não diz a palavra em lugar nenhum.
        */}
        {!mostrarNumeros && resultado ? (
          <ListaEmRevisao
            linhas={linhas}
            mostrarNumeros={false}
            onMudarGramas={mudarGramas}
            onRemover={(indice) => {
              setEmEdicao(null);
              setLinhas((atuais) => atuais.filter((_, i) => i !== indice));
            }}
          />
        ) : (
        <PhotoReview
          fotoUri={imagem.uri}
          estado={analisando ? 'analisando' : erro && !resultado ? 'erro' : 'pronto'}
          mensagemDeErro={erro ?? undefined}
          itens={itensDaAnalise(linhas.map((linha) => linha.item))}
          kcalTotal={somarRevisao(linhas)?.kcal}
          macros={macrosEmChips(somarRevisao(linhas))}
          onEditarItem={(id) => setEmEdicao(Number(id))}
          onRemoverItem={(id) => {
            const indice = Number(id);
            setEmEdicao(null);
            setLinhas((atuais) => atuais.filter((_, i) => i !== indice));
          }}
          onAdicionarItem={() => router.push('/(paciente)/registrar')}
          onTentarDeNovo={() => {
            setImagem(null);
            setResultado(null);
            setLinhas([]);
            setErro(null);
          }}
        />
        )}

        {erro && resultado ? <Aviso texto={erro} /> : null}

        {/* O ajuste de gramas: o número que a IA quase sempre erra um pouco. */}
        {emEdicao !== null && linhas[emEdicao] ? (
          <Cartao style={{ gap: espaco.md }}>
            <Linha style={{ justifyContent: 'space-between' }}>
              <Txt tipo="corpoForte" style={{ flexShrink: 1 }} numberOfLines={2}>
                {linhas[emEdicao].item.name}
              </Txt>
              {linhas[emEdicao].item.source === 'ia' ? (
                <Etiqueta texto="estimativa" cor={cores.aviso} fundo={cores.avisoFraco} />
              ) : (
                <Etiqueta texto="TACO" cor={cores.principal} fundo={cores.principalFraco} />
              )}
            </Linha>
            <Campo
              rotulo={t('foto.quantidadeEmGramas')}
              valor={linhas[emEdicao].texto}
              onChange={(v) => mudarGramas(emEdicao, v)}
              keyboardType="decimal-pad"
              erro={
                itensSemQuantidade([linhas[emEdicao]]).length > 0
                  ? t('foto.informeGramas')
                  : undefined
              }
              ajuda={
                linhas[emEdicao].item.kcal === undefined
                  ? undefined
                  : `${gramas(linhas[emEdicao].item.grams)} · ${inteiro(linhas[emEdicao].item.kcal)} kcal`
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
        {linhas.length > 0 ? (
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
            desabilitado={linhas.length === 0}
          />
          <Botao
            titulo={t('foto.tirarOutra')}
            variante="texto"
            onPress={() => {
              setImagem(null);
              setResultado(null);
              setLinhas([]);
            }}
          />
          </>
        ) : null}

      </Tela>
    </SafeAreaView>
  );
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
