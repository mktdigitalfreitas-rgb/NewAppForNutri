import { useEffect, useRef, useState } from 'react';
import { Platform, Text, TextInput, type StyleProp, type TextStyle } from 'react-native';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { curva, duracao, fonte, tetoDeFonte, useCores, useMovimento, type NomeDeFonte } from '@/tema';

const EntradaAnimada = Animated.createAnimatedComponent(TextInput);

/**
 * Formata em pt-BR (milhar com ponto, decimal com vírgula) SEM
 * `toLocaleString`, porque esta função também roda dentro de um worklet, onde
 * a API de internacionalização não está disponível.
 */
function formatar(valor: number, casas: number): string {
  'worklet';
  const negativo = valor < 0;
  const absoluto = Math.abs(valor);
  const texto = absoluto.toFixed(casas);
  const ponto = texto.indexOf('.');
  const inteiro = ponto === -1 ? texto : texto.slice(0, ponto);
  const decimal = ponto === -1 ? '' : texto.slice(ponto + 1);

  let comMilhar = '';
  for (let i = 0; i < inteiro.length; i += 1) {
    const restante = inteiro.length - i;
    comMilhar += inteiro[i];
    if (restante > 1 && (restante - 1) % 3 === 0) comMilhar += '.';
  }

  return `${negativo ? '-' : ''}${comMilhar}${decimal ? `,${decimal}` : ''}`;
}

/**
 * AnimatedNumber — o número conta até o valor.
 *
 * Desempenho, que é o motivo de o componente existir em dois caminhos:
 *
 *  - Nativo: o valor vive num `SharedValue` e o texto é escrito por
 *    `useAnimatedProps` sobre um `TextInput` — caminho que NÃO atravessa a
 *    ponte a cada quadro. Um `setState` por quadro faria o oposto.
 *  - Web: `useAnimatedProps` em texto não é suportado, então cai para
 *    `requestAnimationFrame` com teto de 30 Hz. 30 Hz é imperceptível num
 *    número que conta e corta pela metade o trabalho de re-render.
 *
 * Com movimento reduzido o valor aparece direto, sem contar.
 */
export function AnimatedNumber({
  valor,
  casas = 0,
  tipo = 'numeroGrande',
  cor,
  sufixo,
  style,
}: {
  valor: number;
  casas?: number;
  tipo?: Extract<NomeDeFonte, 'heroi' | 'numeroGrande' | 'numero'>;
  cor?: string;
  sufixo?: string;
  style?: StyleProp<TextStyle>;
}) {
  const cores = useCores();
  const movimento = useMovimento();
  const naWeb = Platform.OS === 'web';
  const estiloBase = [fonte[tipo], { color: cor ?? cores.texto }, style];

  // ---- Caminho da web: rAF limitado a 30 Hz -------------------------------
  const [exibidoNaWeb, setExibidoNaWeb] = useState(valor);
  const anterior = useRef(valor);

  useEffect(() => {
    if (!naWeb) return;
    if (movimento.reduzido) {
      anterior.current = valor;
      setExibidoNaWeb(valor);
      return;
    }
    const de = anterior.current;
    const ate = valor;
    if (de === ate) return;

    const inicio = Date.now();
    let quadro = 0;
    let ultimo = 0;
    const passo = () => {
      const t = Math.min(1, (Date.now() - inicio) / duracao.contagem);
      // Mesma desaceleração da curva `saida`, só que em JS.
      const suavizado = 1 - Math.pow(1 - t, 3);
      const agora = Date.now();
      if (agora - ultimo >= 33 || t === 1) {
        ultimo = agora;
        setExibidoNaWeb(de + (ate - de) * suavizado);
      }
      if (t < 1) quadro = requestAnimationFrame(passo);
      else anterior.current = ate;
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valor, naWeb, movimento.reduzido]);

  // ---- Caminho nativo: SharedValue + useAnimatedProps ---------------------
  const progresso = useSharedValue(valor);

  useEffect(() => {
    if (naWeb) return;
    progresso.value = withTiming(valor, movimento.tempo(duracao.contagem, curva.saida));
  }, [valor, naWeb, progresso, movimento]);

  const props = useAnimatedProps(() => {
    const texto = formatar(progresso.value, casas) + (sufixo ?? '');
    // `defaultValue` junto de `text` mantém o valor correto também no primeiro
    // quadro, antes de a animação começar.
    return { text: texto, defaultValue: texto };
  });

  if (naWeb) {
    return (
      <Text
        maxFontSizeMultiplier={tetoDeFonte(tipo)}
        accessibilityLabel={`${formatar(valor, casas)}${sufixo ?? ''}`}
        style={estiloBase}
      >
        {formatar(exibidoNaWeb, casas)}
        {sufixo}
      </Text>
    );
  }

  return (
    <EntradaAnimada
      // Não é um campo: é a única forma de escrever texto sem passar pela
      // ponte a cada quadro. Fica inerte e fora do foco.
      editable={false}
      // O leitor de tela deve ouvir o valor final, não a contagem.
      accessibilityLabel={`${formatar(valor, casas)}${sufixo ?? ''}`}
      underlineColorAndroid="transparent"
      defaultValue={`${formatar(valor, casas)}${sufixo ?? ''}`}
      animatedProps={props}
      // O número herói é o texto que mais sofre com ampliação: 56 × 2 não cabe
      // em 320 px. O teto por papel está em `tema/tipografia.ts`.
      maxFontSizeMultiplier={tetoDeFonte(tipo)}
      style={[...estiloBase, { padding: 0 }]}
    />
  );
}
