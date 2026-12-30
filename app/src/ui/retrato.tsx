import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Txt } from '@/componentes/base';
import { t } from '@/i18n';
import { espaco, raio, toque, useCores } from '@/tema';
import { Avatar } from './avatar';
import { useAnelDeFoco } from './foco';
import { tato } from './tato';

/**
 * Retrato — a foto de perfil, e a decisão que ela reabre.
 *
 * **O `Avatar` recusa foto, de propósito e por escrito** ("foto de pessoa é
 * dado sensível… o componente nem tem o prop — não é uma omissão, é a
 * decisão"). O dono pediu foto no perfil. A recusa continua certa **onde ela
 * foi escrita** — a lista de pacientes da nutricionista —, e é errada aqui.
 * Por isso a foto não entrou no `Avatar`: entrou num componente separado, com
 * a fronteira explícita.
 *
 * **A fronteira, em uma linha:** o retrato é do DONO do perfil, na tela DELE.
 * A lista de pacientes continua de iniciais. Os dois motivos:
 *
 *  - *Privacidade.* Vinte rostos numa lista é um mural de pacientes que
 *    aparece em qualquer tela que a nutricionista abra perto de outra pessoa.
 *    Um rosto no próprio perfil é a pessoa se reconhecendo no app dela.
 *  - *Função.* Na lista, a foto não ajuda a achar ninguém mais rápido que as
 *    iniciais, e ocupa a mesma caixa.
 *
 * **Sem foto não falta nada.** O padrão são as iniciais do `Avatar`, que já
 * são um desenho acabado — não um ícone cinza de pessoa, não um vazio pedindo
 * para ser preenchido. Quem nunca puser foto nunca verá uma tela incompleta.
 * Por isso o convite ("tocar para escolher") é discreto e não é um estado de
 * erro.
 *
 * **O corte é sempre circular e sempre central** (`resizeMode="cover"`): a
 * pessoa escolhe a imagem, o app escolhe o enquadramento. Um editor de corte
 * é uma tela inteira a mais para um ganho que o círculo já entrega em 95% das
 * fotos de rosto; e `expo-image-picker` tem o recorte do próprio sistema, que
 * é melhor do que qualquer um que eu desenhasse aqui.
 *
 * Componente puro: recebe a URI e um aviso de toque. Quem abre a galeria,
 * quem envia e quem apaga é a tela.
 */
export function Retrato({
  nome,
  fotoUri,
  tamanho = 96,
  onTrocar,
  style,
}: {
  /** Para as iniciais e para o rótulo acessível. */
  nome: string;
  /** `null` ou ausente = sem foto, e isso é um estado completo. */
  fotoUri?: string | null;
  tamanho?: number;
  /** Ausente = retrato só de leitura (o paciente visto pela nutricionista). */
  onTrocar?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const foco = useAnelDeFoco();

  const miolo = fotoUri ? (
    <Image
      source={{ uri: fotoUri }}
      // Decorativo: quem diz o nome é o rótulo do botão ou a linha ao lado.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      resizeMode="cover"
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: raio.cheio,
        backgroundColor: cores.neutroFraco,
      }}
    />
  ) : (
    <Avatar nome={nome} tamanho={tamanho} />
  );

  const comAnel = (
    <View style={{ width: tamanho, height: tamanho }}>
      {miolo}
      {/*
        Um aro fino por cima da foto. Não é enfeite: uma foto clara sobre o
        fundo claro do app perde a borda, e o círculo deixa de existir. 1.4.11
        pede 3:1 no contorno de um componente, e `bordaForte` dá 3,51:1 sobre a
        superfície clara.
      */}
      <View
        accessible={false}
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: raio.cheio,
            borderWidth: StyleSheet.hairlineWidth * 2,
            borderColor: cores.bordaForte,
          },
        ]}
      />
    </View>
  );

  if (!onTrocar) return <View style={style}>{comAnel}</View>;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={fotoUri ? t('perfil.trocarFoto') : t('perfil.porFoto')}
      accessibilityHint={t('perfil.dicaDaFoto')}
      onPress={() => {
        tato.leve();
        onTrocar();
      }}
      onFocus={foco.props.onFocus}
      onBlur={foco.props.onBlur}
      style={[
        { alignItems: 'center', gap: espaco.sm, borderRadius: raio.cheio },
        foco.estilo,
        style,
      ]}
    >
      <View>
        {comAnel}
        {/*
          A pastilha de câmera. Fica FORA do círculo da foto, encostada na
          borda inferior: por dentro, ela cobriria o queixo de qualquer
          retrato. Tem o alvo mínimo inteiro, embora o alvo real seja o
          conjunto.
        */}
        <View
          accessible={false}
          style={{
            position: 'absolute',
            right: -espaco.xs,
            bottom: -espaco.xs,
            width: toque.minimo - 8,
            height: toque.minimo - 8,
            borderRadius: raio.cheio,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: cores.principal,
            borderWidth: 2,
            borderColor: cores.fundo,
          }}
        >
          <Ionicons name="camera" size={18} color={cores.principalTexto} />
        </View>
      </View>
      {!fotoUri ? (
        <Txt tipo="legenda" cor="apagado">
          {t('perfil.semFoto')}
        </Txt>
      ) : null}
    </Pressable>
  );
}
