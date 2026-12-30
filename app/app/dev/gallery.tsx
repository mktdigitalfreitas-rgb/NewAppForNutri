import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { withSpring } from 'react-native-reanimated';
import { Txt } from '@/componentes/base';
import { AjusteDeAcessibilidade } from '@/funcionalidades/acessibilidade/seletor';
import {
  AdherenceStrip,
  AnimatedNumber,
  BlocoDeRevisao,
  BotaoDeConclusao,
  ConferenciaDeDestinatario,
  EscolhaDeEquivalentes,
  FaixaDeAniversario,
  Retrato,
  TarjaDeRascunho,
  VariantesDoDia,
  decidirComemoracao,
  type BlocoImportado,
  type ContextoDaComemoracao,
  type ItemDoPlano,
  type VarianteDoDia,
  Aurora,
  Avatar,
  Badge,
  BarraDeAbasEmPilula,
  BotaoDeVisao,
  Button,
  Card,
  Celebracao,
  Chip,
  DemoDeMovimento,
  DuasColunas,
  EmptyState,
  Gaveta,
  GlassCard,
  GlassSurface,
  IconButton,
  ItemDeFolha,
  LogoMarca,
  MacroBars,
  MacroChips,
  MealCard,
  MolduraDeAparelho,
  PhotoReview,
  PlanMealRow,
  ProgressBar,
  ProgressRing,
  ProvedorDeRecolhimento,
  ProvedorDeVisao,
  Screen,
  Segmento,
  Sheet,
  Skeleton,
  SkeletonCartao,
  Toast,
  TrilhoLateral,
  useRecolhimentoDaBarra,
  type DestinoDeAba,
  type Figura,
  type ItemAnalisado,
  type ItemDeRefeicao,
  type Macro,
  type TomDeToast,
  type VarianteDeBotao,
} from '@/ui';
import {
  PIOR_ROTULO,
  coresDoTema,
  espaco,
  fonte,
  molaDaBarra,
  planoDaPilula,
  raio,
  sombra,
  sombraMedia,
  tetoDeAmpliacao,
  tetoDeMoldura,
  toque,
  useCores,
  useForma,
  useMovimento,
  useTamanhoDeIcone,
  usePreferenciaDeMovimento,
  usePreferenciaDeTema,
  usePreferenciaDeTransparencia,
  useTextoAmpliado,
  type Cores,
  type NomeDeFonte,
} from '@/tema';

/**
 * Galeria de componentes — `/dev/gallery`.
 *
 * Especificação em `docs/DESIGN.md`, seção "Especificação da galeria". Existe
 * por três motivos concretos:
 *
 *  1. Sem ela os 15 componentes de `app/src/ui/` são código morto: nenhuma
 *     rota os importava, então ninguém conseguia vê-los rodando.
 *  2. É onde se mede fps (Perf Monitor durante a rolagem) — o orçamento de
 *     desempenho do PRD não era mensurável sem uma tela que exercite tudo.
 *  3. É onde as duas paletas se comparam lado a lado, com contraste calculado
 *     na hora em vez de copiado de um documento.
 *
 * Regras: não chama a API, não usa sessão, não exige login. Todo dado é
 * literal neste arquivo. O portão de produção está em `_layout.tsx`.
 */

// ---------------------------------------------------------------------------
// Contraste (WCAG 2.x). Calculado aqui e não importado do tema de propósito:
// a galeria tem de medir a cor que está em uso, não repetir o número escrito
// no documento.

function canal(valor: number): number {
  const v = valor / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function luminancia(hex: string): number | null {
  const limpo = hex.replace('#', '');
  if (limpo.length !== 6) return null;
  const r = Number.parseInt(limpo.slice(0, 2), 16);
  const g = Number.parseInt(limpo.slice(2, 4), 16);
  const b = Number.parseInt(limpo.slice(4, 6), 16);
  if (Number.isNaN(r + g + b)) return null;
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

/** `null` quando um dos lados é `rgba(...)`: translúcido não tem contraste fixo. */
function contraste(frente: string, fundo: string): number | null {
  const a = luminancia(frente);
  const b = luminancia(fundo);
  if (a === null || b === null) return null;
  const claro = Math.max(a, b);
  const escuro = Math.min(a, b);
  return (claro + 0.05) / (escuro + 0.05);
}

function textoDeContraste(valor: number | null): string {
  if (valor === null) return '—';
  return `${valor.toFixed(2)}:1`;
}

// ---------------------------------------------------------------------------
// Peças da própria galeria

function Secao({ numero, titulo, children }: { numero: number; titulo: string; children: React.ReactNode }) {
  const cores = useCores();
  return (
    <View style={{ gap: espaco.md }}>
      <View
        style={{
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: cores.borda,
          paddingTop: espaco.md,
        }}
      >
        <Txt tipo="micro" cor="apagado">
          {numero}
        </Txt>
        <Txt tipo="secao">{titulo}</Txt>
      </View>
      {children}
    </View>
  );
}

function Bloco({ nome, children }: { nome: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: espaco.sm }}>
      <Txt tipo="corpoForte" cor="principal">
        {nome}
      </Txt>
      <View style={{ gap: espaco.sm }}>{children}</View>
    </View>
  );
}

function Rotulo({ texto }: { texto: string }) {
  return (
    <Txt tipo="legenda" cor="apagado">
      {texto}
    </Txt>
  );
}

function Fila({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm, alignItems: 'center' }}>
      {children}
    </View>
  );
}

/** Moldura de 320×480 para os estados de tela. */
function Moldura({ titulo, cores, children }: { titulo: string; cores: Cores; children: React.ReactNode }) {
  return (
    <View style={{ gap: espaco.xs }}>
      <Rotulo texto={titulo} />
      <View
        style={{
          width: 320,
          height: 480,
          borderRadius: raio.lg,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: cores.bordaForte,
          backgroundColor: cores.fundo,
          padding: espaco.lg,
          gap: espaco.md,
          overflow: 'hidden',
        }}
      >
        {children}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Seções de conteúdo

const PAPEIS: (keyof Cores)[] = [
  'fundo',
  'fundoAurora',
  'cartao',
  'cartaoVidro',
  'borda',
  'bordaForte',
  'bordaVidro',
  'texto',
  'textoFraco',
  'textoApagado',
  'principal',
  'principalFraco',
  'principalTexto',
  'acento',
  'acentoFraco',
  'alerta',
  'alertaFraco',
  'aviso',
  'avisoFraco',
  'sucesso',
  'sucessoFraco',
  'neutroFraco',
  'foco',
  'auroraA',
  'auroraB',
  'auroraC',
];

function GradeDeCor({ nome, paleta }: { nome: string; paleta: Cores }) {
  return (
    <View style={{ gap: espaco.sm, flex: 1, minWidth: 260 }}>
      <Txt tipo="corpoForte">{nome}</Txt>
      {PAPEIS.map((papel) => {
        const valor = paleta[papel];
        return (
          <View key={papel} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.sm }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: raio.sm,
                backgroundColor: valor,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: paleta.bordaForte,
              }}
            />
            <View style={{ flex: 1, gap: espaco.hair }}>
              <Txt tipo="legenda">{papel}</Txt>
              <Txt tipo="legenda" cor="apagado">
                {valor} · fundo {textoDeContraste(contraste(valor, paleta.fundo))} · cartão{' '}
                {textoDeContraste(contraste(valor, paleta.cartao))}
              </Txt>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Tipografia() {
  const tokens = Object.keys(fonte) as NomeDeFonte[];
  return (
    <View style={{ gap: espaco.md }}>
      {tokens.map((token) => (
        <View key={token} style={{ gap: espaco.hair }}>
          <Rotulo texto={`${token} · ${fonte[token].fontSize} px · peso ${fonte[token].fontWeight}`} />
          <Txt tipo={token}>Prato colorido</Txt>
        </View>
      ))}
    </View>
  );
}

function EspacoERaio() {
  const cores = useCores();
  const espacos = Object.entries(espaco) as [string, number][];
  const raios = Object.entries(raio) as [string, number][];
  return (
    <View style={{ gap: espaco.md }}>
      <Bloco nome="espaco">
        {espacos.map(([nome, valor]) => (
          <View key={nome} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.sm }}>
            <View style={{ width: 90 }}>
              <Rotulo texto={`${nome} ${valor}`} />
            </View>
            <View style={{ height: 10, width: valor, backgroundColor: cores.principal, borderRadius: 2 }} />
          </View>
        ))}
      </Bloco>
      <Bloco nome="raio">
        <Fila>
          {raios.map(([nome, valor]) => (
            <View key={nome} style={{ alignItems: 'center', gap: espaco.hair }}>
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: valor,
                  backgroundColor: cores.principalFraco,
                  borderWidth: 1,
                  borderColor: cores.principal,
                }}
              />
              <Rotulo texto={`${nome} ${valor}`} />
            </View>
          ))}
        </Fila>
      </Bloco>
      <Bloco nome="toque">
        <Fila>
          {(Object.entries(toque) as [string, number][]).map(([nome, valor]) => (
            <View
              key={nome}
              style={{
                minHeight: valor,
                minWidth: valor,
                borderRadius: raio.sm,
                borderWidth: 1,
                borderStyle: 'dashed',
                borderColor: cores.bordaForte,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: espaco.sm,
              }}
            >
              <Rotulo texto={`${nome} ${valor}`} />
            </View>
          ))}
        </Fila>
      </Bloco>
    </View>
  );
}

function Elevacao({ nome, paleta }: { nome: string; paleta: Cores }) {
  const niveis = [
    { rotulo: 'nível 1 · sombra', estilo: sombra },
    { rotulo: 'nível 2 · sombraMedia', estilo: sombraMedia },
    { rotulo: 'nível 3 · brilho', estilo: { shadowColor: paleta.principal, shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 0 } } },
  ];
  return (
    <View style={{ gap: espaco.sm, flex: 1, minWidth: 260 }}>
      <Txt tipo="corpoForte">{nome}</Txt>
      <View style={{ backgroundColor: paleta.fundo, padding: espaco.lg, borderRadius: raio.md, gap: espaco.lg }}>
        {niveis.map((nivel) => (
          <View
            key={nivel.rotulo}
            style={[
              {
                backgroundColor: paleta.cartao,
                borderRadius: raio.md,
                padding: espaco.md,
              },
              nivel.estilo,
            ]}
          >
            <Txt tipo="legenda" style={{ color: paleta.textoFraco }}>
              {nivel.rotulo}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

const VARIANTES: VarianteDeBotao[] = ['principal', 'secundario', 'suave', 'texto'];
const TONS_DE_TOAST: TomDeToast[] = ['ok', 'erro', 'atencao', 'info'];
const FIGURAS: Figura[] = ['prato', 'busca', 'nuvem', 'folha'];

const MACROS: Macro[] = [
  { rotulo: 'Proteína', valor: 78, meta: 120 },
  { rotulo: 'Carboidrato', valor: 210, meta: 190 },
  { rotulo: 'Gordura', valor: 44, meta: 60 },
];

function Componentes() {
  const cores = useCores();
  const [chipSelecionado, setChipSelecionado] = useState('Almoço');
  const [toastVisivel, setToastVisivel] = useState(true);

  return (
    <View style={{ gap: espaco.xl }}>
      <Bloco nome="Button">
        {VARIANTES.map((variante) => (
          <Fila key={variante}>
            <Button titulo={variante} onPress={() => undefined} variante={variante} />
            <Button titulo="com ícone" onPress={() => undefined} variante={variante} icone="camera" />
            <Button titulo="carregando" onPress={() => undefined} variante={variante} carregando />
            <Button titulo="desabilitado" onPress={() => undefined} variante={variante} desabilitado />
          </Fila>
        ))}
        <Button
          titulo="Texto longo que não cabe numa linha só e precisa quebrar sem cortar"
          onPress={() => undefined}
          largura="cheia"
        />
      </Bloco>

      <Bloco nome="Chip">
        <Fila>
          {['Café da manhã', 'Almoço', 'Lanche', 'Jantar'].map((nome) => (
            <Chip
              key={nome}
              texto={nome}
              selecionado={chipSelecionado === nome}
              onPress={() => setChipSelecionado(nome)}
            />
          ))}
          <Chip texto="desabilitado" desabilitado />
          <Chip texto="Um rótulo bem comprido para ver a quebra" />
        </Fila>
      </Bloco>

      <Bloco nome="Badge">
        <Fila>
          <Badge texto="neutro" />
          <Badge texto="principal" tom="principal" />
          <Badge texto="aviso" tom="aviso" />
          <Badge texto="alerta" tom="alerta" />
          <Badge texto={12345} tom="principal" />
        </Fila>
      </Bloco>

      <Bloco nome="Card">
        <Card>
          <Txt tipo="corpoForte">Cartão simples</Txt>
          <Txt cor="fraco">Sem ação, sem destaque.</Txt>
        </Card>
        <Card onPress={() => undefined} rotulo="Cartão tocável">
          <Txt tipo="corpoForte">Tocável</Txt>
        </Card>
        <Card selecionado>
          <Txt tipo="corpoForte">Selecionado</Txt>
        </Card>
        <Card destaque>
          <Txt tipo="corpoForte">Destaque</Txt>
        </Card>
      </Bloco>

      <Bloco nome="GlassCard sobre Aurora">
        <View style={{ borderRadius: raio.xl, overflow: 'hidden', minHeight: 200, justifyContent: 'center', padding: espaco.lg }}>
          <Aurora />
          <GlassCard>
            <Txt tipo="corpoForte">Vidro sobre aurora</Txt>
            <Txt cor="fraco">Texto nunca encosta na aurora crua: só sobre o vidro.</Txt>
          </GlassCard>
        </View>
      </Bloco>

      <Bloco nome="GlassSurface — o vidro da MOLDURA (Rodada 5)">
        <Txt tipo="legenda" cor="fraco">
          A regra virou: vidro em moldura (barra de abas, cabeçalho, folha),
          sólido no conteúdo. O `GlassCard` acima fica como exceção declarada
          do cartão herói de “Hoje”.
        </Txt>
        <View
          style={{
            borderRadius: raio.xl,
            overflow: 'hidden',
            minHeight: 180,
            justifyContent: 'flex-end',
          }}
        >
          <Aurora />
          <View style={{ padding: espaco.lg, gap: espaco.sm }}>
            <Card>
              <Txt tipo="corpoForte">Conteúdo sólido</Txt>
              <Txt cor="fraco">Ele passa por baixo da moldura.</Txt>
            </Card>
          </View>
          <GlassSurface
            camada="moldura"
            style={{
              borderTopLeftRadius: raio.xl,
              borderTopRightRadius: raio.xl,
              padding: espaco.md,
            }}
          >
            <Txt tipo="corpoForte">Moldura de vidro</Txt>
            <Txt tipo="legenda" cor="fraco">Flutua sobre o conteúdo.</Txt>
          </GlassSurface>
        </View>
        <DiagnosticoDoVidro />
      </Bloco>

      <Bloco nome="IconButton — alvo de 48/56, rótulo obrigatório">
        <Fila>
          <IconButton icone="close" rotulo="Fechar" onPress={() => undefined} />
          <IconButton icone="camera" rotulo="Tirar foto" variante="suave" onPress={() => undefined} />
          <IconButton icone="add" rotulo="Adicionar" variante="principal" onPress={() => undefined} />
          <IconButton
            icone="ellipsis-horizontal"
            rotulo="Mais opções"
            variante="contorno"
            onPress={() => undefined}
          />
          <IconButton icone="trash" rotulo="Apagar" desabilitado onPress={() => undefined} />
          <IconButton
            icone="water"
            rotulo="Água"
            variante="suave"
            tamanho="grande"
            onPress={() => undefined}
          />
        </Fila>
      </Bloco>

      <Bloco nome="AdherenceStrip — catorze dias, sem mural de culpa">
        <Card>
          <AdherenceStrip dias={FAIXA_DE_EXEMPLO} />
        </Card>
        <Txt tipo="legenda" cor="fraco">
          Em dia: disco cheio. Em parte: metade. Fora do plano: contorno. Sem
          registro: um traço. A forma informa; a cor só acompanha.
        </Txt>
      </Bloco>

      <Bloco nome="Sheet — folha com gesto, botão de fechar e toque fora">
        <DemoDeFolha />
      </Bloco>

      <Bloco nome="ProgressRing">
        <Fila>
          {[0, 42, 100, 130].map((porcento) => (
            <ProgressRing
              key={porcento}
              valor={porcento}
              meta={100}
              unidade="%"
              rotulo={`Anel em ${porcento} por cento`}
            />
          ))}
        </Fila>
      </Bloco>

      <Bloco nome="ProgressBar">
        <Card style={{ gap: espaco.md }}>
          <ProgressBar fracao={0.82} rotulo="Adesão ao plano nesta semana" valorTexto="82%" />
          <ProgressBar fracao={0.31} rotulo="Adesão ao plano nesta semana" valorTexto="31%" />
          <Rotulo texto="acima do combinado: âmbar, nunca vermelho" />
          <ProgressBar fracao={1.2} rotulo="Meta do dia" valorTexto="120%" />
        </Card>
      </Bloco>

      <Bloco nome="MacroChips">
        <Card>
          <MacroChips
            macros={[
              { sigla: 'P', nome: 'Proteína', valor: '38 g' },
              { sigla: 'C', nome: 'Carboidrato', valor: '54 g' },
              { sigla: 'G', nome: 'Gordura', valor: '14 g' },
            ]}
          />
        </Card>
      </Bloco>

      <Bloco nome="PlanMealRow">
        <Card style={{ gap: espaco.xs, paddingHorizontal: espaco.xs }}>
          <PlanMealRow nome="Café da manhã" horario="07:00" kcal="320 kcal" feita onAlternar={() => undefined} />
          <PlanMealRow
            nome="Almoço"
            horario="12:30"
            kcal="620 kcal"
            proxima
            onAlternar={() => undefined}
          >
            <Txt tipo="legenda" cor="fraco" style={{ paddingLeft: 40 }}>
              Arroz, feijão, salada e uma proteína.
            </Txt>
          </PlanMealRow>
          <PlanMealRow nome="Lanche da tarde" horario="16:00" onAlternar={() => undefined} />
          <PlanMealRow nome="Jantar" horario="20:00" kcal="480 kcal" ocupado onAlternar={() => undefined} />
        </Card>
      </Bloco>

      <Bloco nome="MacroBars">
        <Card>
          <MacroBars macros={MACROS} />
        </Card>
        <Card>
          <MacroBars macros={[{ rotulo: 'Proteína', valor: 0, meta: 0 }]} />
        </Card>
      </Bloco>

      <Bloco nome="AnimatedNumber">
        <Fila>
          <AnimatedNumber valor={1842} tipo="heroi" sufixo=" kcal" />
          <AnimatedNumber valor={12345} tipo="numeroGrande" />
          <AnimatedNumber valor={72.4} casas={1} tipo="numero" sufixo=" kg" cor={cores.acento} />
        </Fila>
      </Bloco>

      <Bloco nome="Skeleton">
        <Skeleton largura="100%" altura={18} />
        <Skeleton largura="60%" altura={18} />
        <Skeleton largura={48} altura={48} arredondado />
        <SkeletonCartao linhas={3} />
      </Bloco>

      <Bloco nome="EmptyState">
        {FIGURAS.map((figura) => (
          <Card key={figura}>
            <EmptyState
              figura={figura}
              titulo={`Nada aqui ainda (${figura})`}
              texto="Diga o que fazer, não só que está vazio. Esta frase tem o tamanho de uma frase real."
              acao={{ titulo: 'Fazer a primeira coisa', onPress: () => undefined }}
            />
          </Card>
        ))}
      </Bloco>

      <Bloco nome="Toast">
        {TONS_DE_TOAST.map((tom) => (
          <Toast key={tom} texto={`Toast de tom ${tom}.`} tom={tom} />
        ))}
        {toastVisivel ? (
          <Toast
            texto="Refeição apagada."
            tom="info"
            acao={{ titulo: 'Desfazer', onPress: () => setToastVisivel(false) }}
          />
        ) : (
          <Button titulo="Mostrar o toast com ação de novo" onPress={() => setToastVisivel(true)} variante="texto" />
        )}
      </Bloco>

      <Bloco nome="LogoMarca">
        <Fila>
          <LogoMarca tamanho={28} />
          <LogoMarca tamanho={44} />
          <LogoMarca tamanho={64} cor={cores.acento} />
        </Fila>
      </Bloco>
    </View>
  );
}

function EstadosDeTela() {
  const cores = useCores();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ gap: espaco.lg }}>
      <Moldura titulo="carregando" cores={cores}>
        <SkeletonCartao linhas={2} />
        <SkeletonCartao linhas={3} />
        <SkeletonCartao linhas={2} />
      </Moldura>

      <Moldura titulo="vazio" cores={cores}>
        <EmptyState
          figura="prato"
          titulo="Nenhuma refeição hoje"
          texto="Toque em Registrar para anotar a primeira refeição do dia."
          acao={{ titulo: 'Registrar', onPress: () => undefined }}
        />
      </Moldura>

      <Moldura titulo="erro" cores={cores}>
        <View
          style={{
            backgroundColor: cores.alertaFraco,
            borderRadius: raio.md,
            padding: espaco.md,
            gap: espaco.sm,
          }}
        >
          <Txt tipo="corpoForte" cor="alerta">
            Não conseguimos carregar
          </Txt>
          <Txt tipo="legenda" cor="alerta">
            Confira a sua conexão e tente de novo.
          </Txt>
        </View>
        <Button titulo="Tentar de novo" onPress={() => undefined} variante="secundario" />
      </Moldura>

      <Moldura titulo="offline (cache a 60%)" cores={cores}>
        <Fila>
          <Badge texto="Sem internet" tom="aviso" />
        </Fila>
        <View style={{ opacity: 0.6, gap: espaco.md }}>
          <Card>
            <Txt tipo="corpoForte">Almoço · 12:30</Txt>
            <Txt cor="fraco">Arroz, feijão, frango grelhado e salada.</Txt>
          </Card>
          <Card>
            <Txt tipo="corpoForte">Lanche · 16:00</Txt>
            <Txt cor="fraco">Iogurte natural com fruta.</Txt>
          </Card>
        </View>
      </Moldura>

      <Moldura titulo="sucesso" cores={cores}>
        <Toast texto="Refeição registrada." tom="ok" />
        <Card destaque>
          <Txt tipo="corpoForte">Pronto</Txt>
          <Txt cor="fraco">O toast vem com `tato.sucesso()` no aparelho.</Txt>
        </Card>
      </Moldura>
    </ScrollView>
  );
}


const ITENS_DE_REFEICAO: ItemDeRefeicao[] = [
  { nome: 'Arroz, tipo 1, cozido', medida: '150 g', kcal: 192, origem: 'taco' },
  { nome: 'Feijão, carioca, cozido', medida: '1 concha', kcal: 76, origem: 'taco' },
  { nome: 'Frango grelhado', medida: '120 g', kcal: 191, origem: 'taco' },
  { nome: 'Farofa da vó', medida: '2 colheres', kcal: 130, origem: 'ia' },
];

const ITENS_ANALISADOS: ItemAnalisado[] = [
  { id: '1', nome: 'Arroz branco', medida: '150 g', kcal: 192, origem: 'taco', confianca: 'alta' },
  { id: '2', nome: 'Feijão carioca', medida: '100 g', kcal: 76, origem: 'taco', confianca: 'media' },
  { id: '3', nome: 'Molho sobre a carne', medida: '30 g', kcal: 60, origem: 'ia', confianca: 'baixa' },
];

/**
 * Seletor de tema e de movimento.
 *
 * Funciona porque a raiz do app monta `<ProvedorDeAparencia/>`. A escolha vale
 * para o app inteiro e fica guardada no aparelho — é a mesma preferência que
 * a tela de Perfil ajusta, e esta galeria é o lugar de conferir o efeito em
 * todos os componentes de uma vez.
 */
function SeletorDeAparencia() {
  const tema = usePreferenciaDeTema();
  const movimento = usePreferenciaDeMovimento();

  return (
    <View style={{ gap: espaco.sm }}>
      <Rotulo texto="tema" />
      <Fila>
        {(['sistema', 'claro', 'escuro'] as const).map((opcao) => (
          <Chip
            key={opcao}
            texto={opcao}
            selecionado={tema.preferencia === opcao}
            onPress={() => tema.definirPreferencia(opcao)}
          />
        ))}
      </Fila>
      <Rotulo texto="movimento" />
      <Fila>
        {(['sistema', 'normal', 'reduzido'] as const).map((opcao) => (
          <Chip
            key={opcao}
            texto={opcao}
            selecionado={movimento.preferencia === opcao}
            onPress={() => movimento.definirPreferencia(opcao)}
          />
        ))}
      </Fila>
    </View>
  );
}

/** Os quatro componentes entregues na Rodada 2 pelo designer. */
function ComponentesDaRodada2() {
  const [celebrando, setCelebrando] = useState(false);

  return (
    <View style={{ gap: espaco.xl }}>
      <Bloco nome="MealCard">
        <MealCard
          titulo="Almoço"
          horario="12:40"
          itens={ITENS_DE_REFEICAO}
          kcal={589}
          observacao="Comi fora, o arroz parecia mais que o normal."
          onPress={() => undefined}
        />
        <MealCard titulo="Café da manhã" horario="07:10" itens={[]} />
        <MealCard titulo="" itens={[]} carregando />
      </Bloco>

      <Bloco nome="PhotoReview">
        <PhotoReview
          itens={ITENS_ANALISADOS}
          kcalTotal={328}
          onEditarItem={() => undefined}
          onRemoverItem={() => undefined}
          onAdicionarItem={() => undefined}
          onSalvar={() => undefined}
          onDescartar={() => undefined}
        />
        <Rotulo texto="estado: analisando" />
        <PhotoReview itens={[]} estado="analisando" />
        <Rotulo texto="estado: erro" />
        <PhotoReview
          itens={[]}
          estado="erro"
          mensagemDeErro="Não conseguimos analisar a foto agora. Ela está guardada."
          onTentarDeNovo={() => undefined}
          onDescartar={() => undefined}
        />
      </Bloco>

      <Bloco nome="Celebracao">
        <Button
          titulo="Mostrar a celebração"
          variante="secundario"
          onPress={() => setCelebrando(true)}
        />
        <Celebracao
          visivel={celebrando}
          resumo="1.840 kcal · 6 refeições"
          onFechar={() => setCelebrando(false)}
        />
      </Bloco>

      <Bloco nome="DemoDeMovimento">
        <DemoDeMovimento />
      </Bloco>
    </View>
  );
}

/**
 * Rodada 7: a navegação em pílula e o segmento que a tornou possível.
 *
 * A pílula se posiciona sozinha no rodapé do seu contêiner, por isso a caixa
 * de altura fixa abaixo: aqui ela flutua sobre um pedaço de conteúdo, como
 * flutua sobre a tela de verdade. O botão "encolher" faz à mão o que a
 * rolagem faz sozinha no app.
 */
function NavegacaoDaRodada7() {
  return (
    <View style={{ gap: espaco.xl }}>
      <Bloco nome="Segmento (duas faces da mesma casa)">
        <ExemploDeSegmento />
      </Bloco>
      <Bloco nome="IconButton variante=moldura, com aviso">
        <Fila>
          <IconButton
            icone="chatbubbles-outline"
            variante="moldura"
            rotulo="Abrir a conversa"
            onPress={() => undefined}
          />
          <IconButton
            icone="chatbubbles-outline"
            variante="moldura"
            aviso
            rotulo="Abrir a conversa, 2 mensagens novas"
            onPress={() => undefined}
          />
        </Fila>
      </Bloco>
      <Bloco nome="BarraDeAbasEmPilula">
        <ProvedorDeRecolhimento>
          <ExemploDePilula />
        </ProvedorDeRecolhimento>
      </Bloco>
    </View>
  );
}

function ExemploDeSegmento() {
  const [face, setFace] = useState('diario');
  return <Segmento opcoes={FACES_DE_EXEMPLO} escolhida={face} onEscolher={setFace} />;
}

function ExemploDePilula() {
  const cores = useCores();
  const recolhida = useRecolhimentoDaBarra();
  const [rota, setRota] = useState('progresso');

  return (
    <View style={{ gap: espaco.md }}>
      <Button
        titulo="Encolher / abrir a pílula"
        variante="secundario"
        onPress={() => {
          if (!recolhida) return;
          recolhida.value = withSpring(recolhida.value > 0.5 ? 0 : 1, molaDaBarra);
        }}
      />
      <View
        style={{
          height: 180,
          borderRadius: raio.lg,
          backgroundColor: cores.neutroFraco,
          overflow: 'hidden',
          padding: espaco.md,
        }}
      >
        <Txt tipo="legenda" cor="apagado">
          conteúdo da tela passando por baixo
        </Txt>
        <BarraDeAbasEmPilula destinos={DESTINOS_DE_EXEMPLO} rotaAtiva={rota} onEscolher={setRota} />
      </View>
      <Txt tipo="legenda" cor="apagado">
        Com “movimento: reduzido” acima, ou com o leitor de tela ligado, a pílula fica aberta e
        parada — o botão não a encolhe.
      </Txt>
    </View>
  );
}

/**
 * Rodada 8: o leiaute da janela larga, visível sem precisar de uma janela larga.
 *
 * Os três desenhos abaixo são os componentes de verdade, montados em caixas de
 * tamanho fixo — é o único jeito de ver o trilho de 240 e o de 76 lado a lado,
 * e de ver a moldura de aparelho sem alternar a visão do app inteiro.
 *
 * A forma que o app está usando AGORA aparece escrita no primeiro bloco: é o
 * que diz, numa olhada, se esta janela está no celular, no notebook pequeno ou
 * no monitor.
 */
function OComputadorDaRodada8() {
  const forma = useForma();
  const cores = useCores();

  return (
    <View style={{ gap: espaco.xl }}>
      <Bloco nome="A forma desta janela, agora">
        <Rotulo
          texto={`computador: ${forma.computador ? 'sim' : 'não'} · trilho: ${forma.trilho} (${
            forma.larguraDoTrilho
          } px) · palco: ${forma.palco} px · faixa do topo: ${forma.faixaDoTopo} px`}
        />
        <Rotulo
          texto={
            forma.podeAlternar
              ? 'O botão de trocar de leiaute existe nesta janela (web, ≥ 1024 px).'
              : 'Sem botão de trocar de leiaute: ou não é web, ou a janela tem menos de 1024 px.'
          }
        />
      </Bloco>

      <Bloco nome="Botão de trocar o leiaute — repouso e realce">
        <Rotulo texto="Sutileza é peso visual, não alvo: em repouso não tem preenchimento, e o alvo continua com 44 px." />
        <ProvedorDeVisao>
          <Fila>
            <BotaoDeVisao />
          </Fila>
        </ProvedorDeVisao>
      </Bloco>

      <Bloco nome="TrilhoLateral — 240 px (≥ 1200) e 76 px (1024–1199)">
        <Fila>
          {[true, false].map((comRotulo) => (
            <View
              key={String(comRotulo)}
              style={{
                width: comRotulo ? 240 : 76,
                height: 420,
                borderRadius: raio.md,
                borderWidth: 1,
                borderColor: cores.borda,
                overflow: 'hidden',
              }}
            >
              <TrilhoLateral
                destinos={DESTINOS_DE_EXEMPLO}
                rotaAtiva="progresso"
                onEscolher={() => undefined}
                comRotulo={comRotulo}
                identidade={{ nome: 'Ana Freitas', papel: 'Nutricionista' }}
                acao={{ rotulo: 'Novo paciente', icone: 'person-add-outline', onPress: () => undefined }}
              />
            </View>
          ))}
        </Fila>
      </Bloco>

      <Bloco nome="DuasColunas — lado a lado no computador, pilha no celular">
        <Rotulo texto="A ordem da árvore é sempre a do celular: leitor de tela e Tab veem a mesma sequência nas duas formas." />
        <DuasColunas
          larguraDaLateral={180}
          principal={
            <Card>
              <Txt tipo="secao">Coluna da ação</Txt>
              <Txt tipo="legenda" cor="fraco">
                o plano de hoje, refeição por refeição
              </Txt>
            </Card>
          }
          lateral={
            <Card>
              <Txt tipo="secao">Acompanhamento</Txt>
              <Txt tipo="legenda" cor="fraco">
                o anel, a semana, o peso
              </Txt>
            </Card>
          }
        />
      </Bloco>

      <Bloco nome="Moldura de aparelho (modo telefone)">
        <Rotulo texto="Sem botão falso, sem entalhe, sem reflexo: um bisel de contraste baixíssimo, e só." />
        <View style={{ height: 260, borderRadius: raio.md, overflow: 'hidden' }}>
          <MolduraDeAparelho ativa>
            <View style={{ flex: 1, padding: espaco.lg }}>
              <Txt tipo="secao">O app aqui dentro</Txt>
              <Txt tipo="legenda" cor="fraco">
                mesma sessão, mesma conta, só mais estreito
              </Txt>
            </View>
          </MolduraDeAparelho>
        </View>
      </Bloco>
    </View>
  );
}

// ---------------------------------------------------------------------------

export default function Galeria() {
  const cores = useCores();
  const movimento = useMovimento();
  const [geracao, setGeracao] = useState(0);

  return (
    <Screen>
      <View style={{ gap: espaco.sm }}>
        <Fila>
          <LogoMarca tamanho={28} />
          <Txt tipo="titulo">Galeria</Txt>
        </Fila>
        <Txt cor="fraco">
          Tema em uso: <Txt tipo="corpoForte">{cores.fundo === coresDoTema('escuro').fundo ? 'escuro' : 'claro'}</Txt>
          {'  ·  '}
          Movimento: <Txt tipo="corpoForte">{movimento.reduzido ? 'reduzido' : 'normal'}</Txt>
        </Txt>
        <SeletorDeAparencia />
      </View>

      <View key={geracao} style={{ gap: espaco.xl }}>
        <Secao numero={2} titulo="Cor">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.lg }}>
            <GradeDeCor nome="claro" paleta={coresDoTema('claro')} />
            <GradeDeCor nome="escuro" paleta={coresDoTema('escuro')} />
          </View>
          <Txt tipo="legenda" cor="apagado">
            Contraste calculado nesta tela, contra `fundo` e `cartao` da própria paleta. Valor “—”
            significa cor translúcida, que não tem contraste fixo.
          </Txt>
        </Secao>

        <Secao numero={3} titulo="Tipografia">
          <Tipografia />
        </Secao>

        <Secao numero={4} titulo="Espaço, raio e alvo de toque">
          <EspacoERaio />
        </Secao>

        <Secao numero={5} titulo="Elevação">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.lg }}>
            <Elevacao nome="claro" paleta={coresDoTema('claro')} />
            <Elevacao nome="escuro" paleta={coresDoTema('escuro')} />
          </View>
        </Secao>

        <Secao numero={6} titulo="Componentes">
          <Componentes />
        </Secao>

        <Secao numero={7} titulo="Estados de tela (320×480)">
          <EstadosDeTela />
        </Secao>

        <Secao numero={8} titulo="Componentes da Rodada 2">
          <ComponentesDaRodada2 />
        </Secao>

        <Secao numero={9} titulo="Rodada 6: opaco de verdade, tetos de fonte, avatar">
          <ComponentesDaRodada6 />
        </Secao>

        <Secao numero={10} titulo="Rodada 7: a navegação em pílula">
          <NavegacaoDaRodada7 />
        </Secao>

        <Secao numero={11} titulo="Rodada 8: o app no computador">
          <OComputadorDaRodada8 />
        </Secao>

        <Secao numero={12} titulo="Rodada 9: barra em larguras reais, gavetas e acessibilidade">
          <ARodada9 />
        </Secao>

        <Secao numero={13} titulo="Rodada 11: o plano de verdade, o retrato e a régua do elogio">
          <ARodada11 />
        </Secao>
      </View>

      <Pressable
        onPress={() => setGeracao((n) => n + 1)}
        accessibilityRole="button"
        accessibilityLabel="Repetir animações"
        style={{
          minHeight: toque.confortavel,
          borderRadius: raio.md,
          borderWidth: 1,
          borderColor: cores.principal,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Txt tipo="corpoForte" cor="principal">
          Repetir animações
        </Txt>
      </Pressable>
    </Screen>
  );
}

const FACES_DE_EXEMPLO = [
  { chave: 'diario', rotulo: 'Diário' },
  { chave: 'evolucao', rotulo: 'Evolução' },
];

const DESTINOS_DE_EXEMPLO: DestinoDeAba[] = [
  { rota: 'index', rotulo: 'Hoje', icone: 'today-outline', iconeAtivo: 'today' },
  { rota: 'plano', rotulo: 'Plano', icone: 'restaurant-outline', iconeAtivo: 'restaurant' },
  {
    rota: 'progresso',
    rotulo: 'Progresso',
    icone: 'trending-up-outline',
    iconeAtivo: 'trending-up',
  },
  { rota: 'perfil', rotulo: 'Perfil', icone: 'person-outline', iconeAtivo: 'person' },
];

/** Os três destinos do profissional, com o rótulo mais largo do app. */
const DESTINOS_DO_NUTRI_DE_EXEMPLO: DestinoDeAba[] = [
  { rota: 'index', rotulo: 'Pacientes', icone: 'people-outline', iconeAtivo: 'people' },
  { rota: 'feed', rotulo: 'Atividade', icone: 'pulse-outline', iconeAtivo: 'pulse' },
  {
    rota: 'ferramentas',
    rotulo: 'Ferramentas',
    icone: 'construct-outline',
    iconeAtivo: 'construct',
  },
];

const FAIXA_DE_EXEMPLO = [
  'full', 'full', 'partial', 'no_data', 'full', 'missed', 'partial',
  'full', 'full', 'no_data', 'partial', 'full', 'full', 'partial',
].map((estado, i) => ({
  chave: `d${i}`,
  estado: estado as 'full' | 'partial' | 'missed' | 'no_data',
  inicial: ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'][i % 7],
  rotulo: `Dia ${i + 1}`,
  hoje: i === 13,
}));

/**
 * O que entrou na Rodada 6, lado a lado — inclusive as três incoerências que o
 * fiscal achou na rodada passada, agora visíveis em vez de prometidas.
 */
/**
 * Rodada 9: a barra em larguras reais, as gavetas e a acessibilidade.
 *
 * O primeiro bloco é o motivo desta seção existir. O defeito que o dono
 * fotografou (o rótulo vazando da bolha, o ícone do vizinho por baixo da
 * cápsula) só aparecia em certas larguras e com certa ordem de carregamento, e
 * não havia lugar nenhum no app onde ver as duas barras em três larguras ao
 * mesmo tempo. Agora há — e ao lado de cada uma está a CONTA que decidiu o
 * desenho, vinda da mesma função pura que o componente usa.
 */
function ARodada9() {
  const [rotaPac, setRotaPac] = useState('progresso');
  const [rotaNutri, setRotaNutri] = useState('ferramentas');
  const [gaveta, setGaveta] = useState<string | null>('aparencia');
  const { escala } = useTextoAmpliado();
  const tamanhoDoIcone = useTamanhoDeIcone();

  const papeis = [
    {
      nome: 'paciente (4 destinos)',
      destinos: DESTINOS_DE_EXEMPLO,
      rota: rotaPac,
      escolher: setRotaPac,
      pior: PIOR_ROTULO.paciente,
    },
    {
      nome: 'nutricionista (3 destinos)',
      destinos: DESTINOS_DO_NUTRI_DE_EXEMPLO,
      rota: rotaNutri,
      escolher: setRotaNutri,
      pior: PIOR_ROTULO.nutricionista,
    },
  ];

  return (
    <View style={{ gap: espaco.xl }}>
      {papeis.map((papel) => (
        <Bloco key={papel.nome} nome={`A pílula do ${papel.nome}, em 320 / 360 / 390 px`}>
          {[320, 360, 390].map((largura) => {
            const plano = planoDaPilula({
              larguraUtil: largura,
              destinos: papel.destinos.length,
              rotuloMedido: papel.pior,
              escala,
              icone: tamanhoDoIcone,
            });
            return (
              <View key={largura} style={{ gap: espaco.sm }}>
                <Rotulo
                  texto={`${largura} px · pílula ${plano.larguraAberta} · espaço do rótulo ${
                    plano.espacoParaORotulo
                  } · ${
                    plano.soIcones
                      ? 'só ícones'
                      : plano.rotuloInteiroCabe
                        ? 'rótulo inteiro'
                        : 'rótulo com reticências'
                  }`}
                />
                <View
                  style={{
                    width: largura,
                    height: 92,
                    maxWidth: '100%',
                    borderRadius: raio.lg,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: coresDoTema('claro').borda,
                    overflow: 'hidden',
                  }}
                >
                  <BarraDeAbasEmPilula
                    destinos={papel.destinos}
                    rotaAtiva={papel.rota}
                    onEscolher={papel.escolher}
                    larguraDisponivel={largura}
                  />
                </View>
              </View>
            );
          })}
        </Bloco>
      ))}

      {/*
        Os controles de verdade, e não uma imitação: mexer aqui muda a galeria
        inteira na hora — a letra dos blocos acima, o ícone da pílula ao lado, o
        contraste de tudo. É o jeito mais rápido de ver se um componente aguenta
        os quatro ajustes ligados ao mesmo tempo.
      */}
      <Bloco nome="Os controles de Acessibilidade (ligados de verdade)">
        <AjusteDeAcessibilidade />
      </Bloco>

      <Bloco nome="Gaveta (a engrenagem)">
        <View style={{ gap: espaco.md }}>
          {[
            { chave: 'conta', titulo: 'Sua conta', resumo: 'Nome, e-mail, senha e sair.', icone: 'person-circle-outline' as const },
            { chave: 'aparencia', titulo: 'Aparência', resumo: 'Tema, movimento e transparência.', icone: 'color-palette-outline' as const },
            { chave: 'acesso', titulo: 'Acessibilidade', resumo: 'Letras, ícones, contraste e foco.', icone: 'accessibility-outline' as const },
            { chave: 'sobre', titulo: 'Sobre nós', resumo: 'O que é o app e qual versão.', icone: 'information-circle-outline' as const },
          ].map((item) => (
            <Gaveta
              key={item.chave}
              titulo={item.titulo}
              resumo={item.resumo}
              icone={item.icone}
              aberta={gaveta === item.chave}
              onAlternar={() => setGaveta(gaveta === item.chave ? null : item.chave)}
            >
              <Txt tipo="legenda" cor="fraco">
                Conteúdo da gaveta “{item.titulo}”. Na tela de verdade entram os controles.
              </Txt>
            </Gaveta>
          ))}
        </View>
      </Bloco>

      <Bloco nome="Alto contraste: as duas paletas, lado a lado">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.lg }}>
          <GradeDeCor nome="claro + alto contraste" paleta={coresDoTema('claro', true)} />
          <GradeDeCor nome="escuro + alto contraste" paleta={coresDoTema('escuro', true)} />
        </View>
        <Txt tipo="legenda" cor="apagado">
          O modo troca a paleta inteira — texto puro, borda em tudo, vidro e aurora fora —, e não
          mexe em tamanho, posição nem espaçamento.
        </Txt>
      </Bloco>
    </View>
  );
}

function ComponentesDaRodada6() {
  const { escala, empilhar } = useTextoAmpliado();

  return (
    <View style={{ gap: espaco.xl }}>
      <Bloco nome="Avatar — iniciais, nunca foto">
        <Rotulo texto="Quatro tintas medidas; o nome escolhe entre elas, nunca inventa uma cor." />
        <Fila>
          {['Ana Nogueira', 'Bruno Lima', 'Carla Souza', 'Diego Alves', 'érica Álvares', 'Zuleica'].map(
            (nome) => (
              <View key={nome} style={{ alignItems: 'center', gap: espaco.xs, width: 92 }}>
                <Avatar nome={nome} />
                <Txt tipo="legenda" cor="apagado" numberOfLines={1}>
                  {nome}
                </Txt>
              </View>
            ),
          )}
        </Fila>
        <Fila>
          <Avatar nome="Ana Nogueira" tamanho={32} />
          <Avatar nome="Ana Nogueira" tamanho={48} />
          <Avatar nome="Ana Nogueira" tamanho={64} />
          <Rotulo texto="32 · 48 (padrão) · 64" />
        </Fila>
      </Bloco>

      <Bloco nome="Tetos de ampliação de fonte, por papel">
        <Rotulo
          texto={`Texto do aparelho agora: ${Math.round(escala * 100)}% · leiaute ${
            empilhar ? 'EMPILHADO' : 'lado a lado'
          }`}
        />
        <Rotulo texto="Conteúdo (corpo, legenda) vai a 200%; número herói e rótulo de aba, menos — e a ordem de tamanho nunca inverte." />
        <View style={{ gap: espaco.xs }}>
          {(Object.keys(tetoDeAmpliacao) as NomeDeFonte[]).map((papel) => (
            <Txt key={papel} tipo="legenda" cor="fraco">
              {papel}: {fonte[papel].fontSize} px × {tetoDeAmpliacao[papel]} ={' '}
              {Math.round(fonte[papel].fontSize * tetoDeAmpliacao[papel])} px no teto
            </Txt>
          ))}
          <Txt tipo="legenda" cor="apagado">
            moldura — aba: {tetoDeMoldura.aba} · faixa: {tetoDeMoldura.faixa} · folha:{' '}
            {tetoDeMoldura.folha}
          </Txt>
        </View>
      </Bloco>

      <Bloco nome="PlanMealRow empilha com texto grande">
        <Rotulo texto="Aumente o tamanho do texto no aparelho (130% ou mais) e a linha vira duas." />
        <Card>
          <PlanMealRow nome="Lanche da tarde" horario="16:00" kcal="320 kcal" proxima />
          <PlanMealRow nome="Jantar" horario="20:00" kcal="480 kcal" />
        </Card>
      </Bloco>

      <Bloco nome='"Sem vidro" agora é sem vidro'>
        <Rotulo texto="À esquerda, a moldura translúcida (94%); à direita, a opaca que a chave de conforto entrega. Troque a preferência no topo da galeria e veja a barra de abas mudar de material." />
        <Fila>
          <View style={{ gap: espaco.xs }}>
            <GlassSurface style={{ padding: espaco.md, borderRadius: raio.lg, width: 150 }}>
              <Txt tipo="legenda">molduraVidro</Txt>
            </GlassSurface>
            <Rotulo texto="translúcida" />
          </View>
          <View style={{ gap: espaco.xs }}>
            <MolduraOpacaDeDemonstracao />
            <Rotulo texto="molduraOpaca" />
          </View>
        </Fila>
      </Bloco>
    </View>
  );
}

/** A mesma caixa da `GlassSurface`, com o material opaco, para comparar. */
function MolduraOpacaDeDemonstracao() {
  const cores = useCores();
  return (
    <View
      style={{
        padding: espaco.md,
        borderRadius: raio.lg,
        width: 150,
        backgroundColor: cores.molduraOpaca,
        borderColor: cores.borda,
        borderWidth: StyleSheet.hairlineWidth * 2,
      }}
    >
      <Txt tipo="legenda">molduraOpaca</Txt>
    </View>
  );
}

/** O veredito do cinto de segurança do vidro, em tela. */
function DiagnosticoDoVidro() {
  const vidro = usePreferenciaDeTransparencia();
  return (
    <View style={{ gap: espaco.xs }}>
      <Txt tipo="legenda" cor="fraco">
        preferência: {vidro.preferencia} · desfoque agora:{' '}
        {vidro.vidroAtivo ? 'sim' : `não (${vidro.motivo ?? 'ninguém pediu'})`}
      </Txt>
      <Txt tipo="legenda" cor="fraco">
        fps medido com vidro na tela:{' '}
        {vidro.fpsMedido === null ? 'medindo…' : `${vidro.fpsMedido} (piso: 55)`}
      </Txt>
      <Fila>
        <Chip
          texto="Sistema"
          selecionado={vidro.preferencia === 'sistema'}
          onPress={() => vidro.definirPreferencia('sistema')}
        />
        <Chip
          texto="Sem vidro"
          selecionado={vidro.preferencia === 'opaco'}
          onPress={() => vidro.definirPreferencia('opaco')}
        />
      </Fila>
    </View>
  );
}

function DemoDeFolha() {
  const [aberta, setAberta] = useState(false);
  const cores = useCores();
  return (
    <>
      <Button titulo="Abrir a folha" onPress={() => setAberta(true)} />
      <Sheet
        visivel={aberta}
        titulo="O que você quer registrar?"
        aoFechar={() => setAberta(false)}
      >
        <ItemDeFolha
          titulo="Foto do prato"
          descricao="O app estima o que tem no prato."
          icone={<Txt style={{ color: cores.principal }}>1</Txt>}
          onPress={() => setAberta(false)}
        />
        <ItemDeFolha
          titulo="Escrever o que comi"
          descricao="Em palavras, do seu jeito."
          icone={<Txt style={{ color: cores.principal }}>2</Txt>}
          onPress={() => setAberta(false)}
        />
      </Sheet>
    </>
  );
}

// ---------------------------------------------------------------------------
// Rodada 11 — o plano de verdade
//
// Os dados abaixo são as linhas EXATAS do PDF que o dono mandou (o conteúdo
// alimentar; os nomes de pessoa são inventados, porque nome de paciente não
// entra em código). É de propósito: um componente de escolha testado com
// "Opção A / Opção B" não prova nada. O que precisa caber na tela é "4 fatias
// médias de batata doce cozida (280 g)" seis vezes.

const EQUIVALENTES_DO_ALMOCO: ItemDoPlano = {
  id: 'almoco-carboidrato',
  equivalentes: [
    { id: 'a1', texto: '2 escumadeiras médias cheias de arroz tipo 1 cozido', medida: '170 g' },
    { id: 'a2', texto: '4 colheres de arroz cheias, picada de batata-inglesa assada', medida: '240 g' },
    { id: 'a3', texto: '4 unidades pequenas de batata cozida', medida: '280 g' },
    { id: 'a4', texto: '4 fatias médias de batata doce cozida', medida: '280 g' },
    { id: 'a5', texto: '6 fatias pequenas de batata doce assada', medida: '240 g' },
    { id: 'a6', texto: '1 pegador de macarrão cozido', medida: '110 g' },
  ],
};

const PROTEINA_DO_ALMOCO: ItemDoPlano = {
  id: 'almoco-proteina',
  equivalentes: [
    { id: 'p1', texto: '100 gramas de peito de frango, sem pele, grelhado', medida: null },
    { id: 'p2', texto: '100 gramas de carne magra (acém, músculo, filé mignon ou patinho)', medida: null },
  ],
};

const SALADA: ItemDoPlano = {
  id: 'almoco-salada',
  aVontade: true,
  equivalentes: [{ id: 's1', texto: 'Salada', medida: null }],
};

const VARIANTES_DO_DIA: VarianteDoDia[] = [
  { id: 'v1', nome: 'Dia a dia opção 1', resumo: '4 refeições · café 07:30, almoço 12:00, lanche 16:30, jantar 20:00' },
  { id: 'v2', nome: 'Dia a dia opção 2', resumo: '4 refeições · café 07:00, almoço 12:00, lanche 16:00, jantar 21:00' },
  { id: 'v3', nome: '2 refeições (jejum)', resumo: '2 refeições · almoço 12:00 e lanche 16:00' },
  { id: 'v4', nome: 'Dia de refeição livre', resumo: '4 refeições · o jantar é livre' },
];

const BLOCOS_IMPORTADOS: BlocoImportado[] = [
  {
    id: 'b1',
    titulo: 'Dia a dia opção 1 · Almoço · entrada',
    confianca: 'entendido',
    original:
      '2 escumadeiras médias cheias de arroz tipo 1 cozido (170 g) ou 4 colheres de arroz cheias, picada de batata-inglesa assada (240 g) ou 4 unidades pequenas de batata cozida (280 g)',
    entendido: null,
  },
  {
    id: 'b2',
    titulo: 'Dia a dia opção 1 · Almoço · salada',
    confianca: 'em_duvida',
    original: 'SALADA A VONTADE',
    observacao: 'Entendi como linha sem medida. Confirme se é isso mesmo.',
  },
  {
    id: 'b3',
    titulo: '2 refeições (jejum) · Notas',
    confianca: 'nao_entendido',
    original: 'Pode comer 3 pães com ovo e 1 com doce de leite',
    observacao:
      'Não consegui transformar em itens com medida. Fica como observação da refeição, com o texto original.',
  },
];

function ARodada11() {
  const [variante, setVariante] = useState('v1');
  const [escolhas, setEscolhas] = useState<Record<string, string | undefined>>({});

  function escolher(itemId: string, equivalenteId: string) {
    setEscolhas((antes) => ({ ...antes, [itemId]: equivalenteId }));
  }

  return (
    <>
      <Bloco nome="VariantesDoDia — quatro variantes, nomes por extenso, fileira rolável">
        <VariantesDoDia variantes={VARIANTES_DO_DIA} escolhida={variante} onEscolher={setVariante} />
      </Bloco>

      <Bloco nome="EscolhaDeEquivalentes — a linha de seis alternativas, resolvida em uma">
        <Card style={{ gap: espaco.xs }}>
          <Txt tipo="corpoForte">Almoço · 12:00</Txt>
          <EscolhaDeEquivalentes
            item={EQUIVALENTES_DO_ALMOCO}
            escolhas={escolhas}
            onEscolher={escolher}
            contexto="Almoço"
          />
          <EscolhaDeEquivalentes
            item={PROTEINA_DO_ALMOCO}
            escolhas={escolhas}
            onEscolher={escolher}
            contexto="Almoço"
          />
          <EscolhaDeEquivalentes item={SALADA} escolhas={escolhas} onEscolher={escolher} />
        </Card>
        <Txt tipo="legenda" cor="apagado">
          A mesma refeição, escrita por extenso como no PDF, passa de 600 caracteres. Aqui são três
          linhas, e o “ou mais N” continua visível sem abrir nada.
        </Txt>
      </Bloco>

      <Bloco nome="BotaoDeConclusao — com números e sem números, lado a lado">
        <Fila>
          <BotaoDeConclusao
            metaDeAgua="3,5 litros por dia"
            justificativa="Plano montado para ganho de massa com ajuste gradual da ingestão de carboidrato ao longo da semana. As opções do dia a dia são intercambiáveis; o dia de refeição livre existe para você não precisar sair do plano quando a vida acontecer."
            energia="2022 kcal"
            macros={[
              { rotulo: 'Carboidratos', valor: '252,6 g' },
              { rotulo: 'Proteínas', valor: '145 g' },
              { rotulo: 'Lipídios', valor: '46,3 g' },
              { rotulo: 'Fibra', valor: '46,8 g' },
            ]}
            assinadoPor="Marina Alencar"
          />
          <BotaoDeConclusao
            metaDeAgua="3,5 litros por dia"
            justificativa="Plano montado para ganho de massa com ajuste gradual da ingestão de carboidrato ao longo da semana."
            energia="2022 kcal"
            macros={[{ rotulo: 'Carboidratos', valor: '252,6 g' }]}
            mostrarNumeros={false}
            assinadoPor="Marina Alencar"
          />
        </Fila>
        <Txt tipo="legenda" cor="apagado">
          O segundo botão é o mesmo paciente com “mostrar calorias” desligado: a água e a
          justificativa ficam, os macros somem inteiros — sem vão e sem “toque para ver”.
        </Txt>
      </Bloco>

      <Bloco nome="Conferência de destinatário — o erro de pasta, nos três estados">
        <ConferenciaDeDestinatario
          nomeNoArquivo="Daniel Braga Pereira"
          nomeDoPaciente="Helena Duarte"
          idadeNoArquivo="25 anos"
          emitidoPor="MQ Consultoria · Matheus de Queiroz Santos"
          onTrocarDePaciente={() => undefined}
        />
        <ConferenciaDeDestinatario
          nomeNoArquivo="Daniel Braga Pereira"
          nomeDoPaciente="Daniel Moraes Lima"
          idadeNoArquivo="25 anos"
          emitidoPor="MQ Consultoria"
        />
        <ConferenciaDeDestinatario
          nomeNoArquivo="Daniel Braga Pereira"
          nomeDoPaciente="Daniel Braga Pereira"
          idadeNoArquivo="25 anos"
          emitidoPor="MQ Consultoria"
        />
        <Txt tipo="legenda" cor="apagado">
          Diferente, parecido e igual. O aviso é forte e não bloqueia: apelido, nome social e plano
          trazido de outro consultório são todos legítimos.
        </Txt>
      </Bloco>

      <Bloco nome="Revisão da importação — o entendido ao lado do que estava no arquivo">
        <TarjaDeRascunho quantosPendentes={2} />
        {BLOCOS_IMPORTADOS.map((bloco) => (
          <BlocoDeRevisao key={bloco.id} bloco={bloco} />
        ))}
      </Bloco>

      <Bloco nome="Retrato — com foto, sem foto, e só de leitura">
        <Fila>
          <Retrato nome="Daniela Prado" onTrocar={() => undefined} />
          <Retrato nome="Daniela Prado" />
          <Retrato nome="Marina Alencar" tamanho={56} />
        </Fila>
        <Txt tipo="legenda" cor="apagado">
          Sem foto não falta nada: as iniciais do Avatar são um estado completo. A lista de
          pacientes da nutricionista continua sem foto — ver o comentário do componente.
        </Txt>
      </Bloco>

      <Bloco nome="FaixaDeAniversario — sem confete, sem número, sem idade">
        <FaixaDeAniversario
          primeiroNome="Daniela"
          assinatura="Um abraço, Marina"
          onFechar={() => undefined}
        />
      </Bloco>

      <Bloco nome="A régua do elogio — cada linha é um caso de teste de comemoracao.ts">
        <ReguaDoElogio />
      </Bloco>
    </>
  );
}

/** A régua, desenhada: quando o app comemora e, sobretudo, quando se cala. */
function ReguaDoElogio() {
  const cores = useCores();
  const base: ContextoDaComemoracao = {
    tipo: 'dia_fechado',
    incentivoLigado: true,
    emTriagemDeRisco: false,
    comemoracoesHoje: 0,
    notificacoesHoje: 0,
    hora: 19,
    comoNotificacao: false,
  };

  const casos: { nome: string; ctx: ContextoDaComemoracao }[] = [
    { nome: 'dia fechado, 19h, na tela', ctx: base },
    { nome: 'triagem de risco acesa', ctx: { ...base, emTriagemDeRisco: true } },
    { nome: 'incentivo desligado pela pessoa', ctx: { ...base, incentivoLigado: false } },
    { nome: 'já comemorou hoje', ctx: { ...base, comemoracoesHoje: 1 } },
    { nome: 'o que foi feito ontem', ctx: { ...base, diasDeAtraso: 1 } },
    { nome: 'notificação às 23h', ctx: { ...base, comoNotificacao: true, hora: 23 } },
    {
      nome: 'notificação com o teto do dia gasto',
      ctx: { ...base, comoNotificacao: true, notificacoesHoje: 2 },
    },
    { nome: 'aniversário, com tudo contra', ctx: { ...base, tipo: 'aniversario', emTriagemDeRisco: true, incentivoLigado: false } },
  ];

  return (
    <View style={{ gap: espaco.xs }}>
      {casos.map((caso) => {
        const decisao = decidirComemoracao(caso.ctx);
        return (
          <View
            key={caso.nome}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              gap: espaco.md,
              paddingVertical: espaco.xs,
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: cores.borda,
            }}
          >
            <Txt tipo="legenda" style={{ flex: 1 }}>
              {caso.nome}
            </Txt>
            <Txt
              tipo="legenda"
              style={{ color: decisao.comemorar ? cores.principal : cores.textoApagado }}
            >
              {decisao.comemorar ? 'comemora' : decisao.motivo}
            </Txt>
          </View>
        );
      })}
    </View>
  );
}
