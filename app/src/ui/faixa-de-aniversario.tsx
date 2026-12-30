import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Txt } from '@/componentes/base';
import { t } from '@/i18n';
import { curva, duracao, espaco, raio, useCores, useMovimento, useNomeDoTema } from '@/tema';
import { IconButton } from './botao-de-icone';

/**
 * "Feliz aniversário" — curto, caloroso, e sem número nenhum.
 *
 * O dono pediu o desejo no dia. As três coisas que decidi, e por quê:
 *
 *  1. **Nenhum número.** Nem a idade, nem "seu 3º aniversário no app", nem
 *     tempo de acompanhamento. Num app em que a nutricionista pode ter
 *     escondido peso e caloria justamente porque números pesam para aquele
 *     paciente, o aniversário é o último lugar onde cabe um. "Feliz
 *     aniversário, Daniel" é a mensagem inteira.
 *  2. **Nenhum confete.** A diretriz do app é celebração discreta, e confete
 *     é a animação mais cara e mais barulhenta que existe — dezenas de
 *     elementos animados, justamente o que derruba o Android intermediário. O
 *     que há é um **gradiente de aurora quente** que aparece com um
 *     esmaecimento de 400 ms e fica parado. Com movimento reduzido, aparece
 *     pronto: a mensagem é idêntica, só o esmaecimento sai.
 *  3. **Fecha, e não volta.** Um desejo de aniversário que a pessoa não pode
 *     dispensar vira obstáculo na tela que ela abriu para outra coisa. O X
 *     está lá, tem alvo inteiro, e quem fechar não vê de novo hoje — isso é
 *     com a tela, que guarda.
 *
 * **A cor é o acento quente**, e não o verde do app: o verde é a cor do plano,
 * do progresso e da aderência, e usá-lo aqui faria o aniversário parecer mais
 * uma métrica cumprida. A areia da aurora não significa nada em lugar nenhum
 * do app, que é exatamente o que se quer dela.
 *
 * Componente puro: recebe o nome e o que fazer ao fechar.
 */
export function FaixaDeAniversario({
  /** Só o primeiro nome. Quem corta é a tela — ela conhece o nome completo. */
  primeiroNome,
  /** "Um abraço, Matheus" — quem assina. Opcional. */
  assinatura,
  onFechar,
  style,
}: {
  primeiroNome: string;
  assinatura?: string | null;
  onFechar?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const tema = useNomeDoTema();
  const movimento = useMovimento();
  const opacidade = useSharedValue(movimento.reduzido ? 1 : 0);

  useEffect(() => {
    if (movimento.reduzido) {
      opacidade.value = 1;
      return;
    }
    opacidade.value = withTiming(1, movimento.tempo(duracao.normal, curva.saida));
    return () => cancelAnimation(opacidade);
  }, [opacidade, movimento]);

  const animado = useAnimatedStyle(() => ({ opacity: opacidade.value }));

  // A aurora quente, nas duas aparências. Dois pontos, não cinco: um gradiente
  // de duas paradas é uma textura, não um desenho, e custa um shader só.
  const faixa =
    tema === 'escuro'
      ? (['#2E2318', '#172A33'] as const)
      : (['#F3E6D6', '#DCEBF2'] as const);

  return (
    <Animated.View style={[{ borderRadius: raio.xl, overflow: 'hidden' }, animado, style]}>
      <LinearGradient
        colors={faixa}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: espaco.md,
          padding: espaco.lg,
        }}
      >
        <Ionicons name="sparkles-outline" size={28} color={cores.acento} />
        <View style={{ flex: 1, gap: espaco.hair }}>
          <Txt tipo="secao" style={{ color: cores.texto }}>
            {t('aniversario.titulo', { nome: primeiroNome })}
          </Txt>
          <Txt tipo="corpo" cor="fraco">
            {t('aniversario.texto')}
          </Txt>
          {assinatura ? (
            <Txt tipo="legenda" cor="apagado">
              {assinatura}
            </Txt>
          ) : null}
        </View>
        {onFechar ? (
          <IconButton icone="close" rotulo={t('comum.fechar')} onPress={onFechar} />
        ) : null}
      </LinearGradient>
    </Animated.View>
  );
}
