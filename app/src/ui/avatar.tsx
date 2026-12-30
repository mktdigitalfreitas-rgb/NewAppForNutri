import { View, type StyleProp, type ViewStyle } from 'react-native';
import { espaco, raio, tetoDeMoldura, toque, useCores, type Cores } from '@/tema';
import { iniciaisDoNome, tintaDoNome, type Tinta } from './iniciais';
import { Txt } from '@/componentes/base';

/**
 * Avatar — iniciais, nunca foto.
 *
 * **Para quem é.** Para a nutricionista. Na tela do paciente, avatar é enfeite;
 * na lista de pacientes é reconhecimento — ela varre vinte nomes e as iniciais
 * aceleram a leitura, que é a operação mais repetida do lado profissional.
 *
 * **Por que não aceita foto.** Foto de pessoa é dado sensível, e o PRD já trata
 * a foto de corpo como o dado mais delicado do app. Um enfeite não justifica
 * abrir essa porta: guardar, servir e apagar retrato de paciente é um problema
 * de privacidade inteiro, e aqui o ganho seria estético. Por isso o componente
 * nem tem o prop — não é uma omissão, é a decisão.
 *
 * **A cor é determinística, e isso é o perigo.** Cor gerada por algoritmo é a
 * forma clássica de furar o AA sem perceber: um HSL girado pelo hash do nome
 * produz, mais cedo ou mais tarde, texto amarelo sobre bege. Aqui o hash não
 * escolhe uma cor — escolhe entre **quatro pares já medidos** do tema (tabela
 * em `docs/DESIGN.md`, 4.67:1 no pior deles, no claro). O pior caso do Avatar é
 * o pior caso da tabela, e nenhum nome pode inventar um quinto.
 *
 * **Nome acessível.** O avatar é decorativo para o leitor de tela: a linha ao
 * lado já diz o nome inteiro, e ouvir "A, N" antes de "Ana Nogueira" é ruído.
 * Por isso ele é escondido, e não rotulado.
 */

/** Os quatro pares, no tema em uso. As quatro linhas de contraste estão medidas. */
function paleta(cores: Cores, tinta: Tinta): { fundo: string; texto: string } {
  switch (tinta) {
    case 'principal':
      return { fundo: cores.principalFraco, texto: cores.principal };
    case 'acento':
      return { fundo: cores.acentoFraco, texto: cores.acento };
    case 'aviso':
      return { fundo: cores.avisoFraco, texto: cores.aviso };
    case 'neutro':
      return { fundo: cores.neutroFraco, texto: cores.texto };
  }
}

// As duas decisões de texto ficam em `iniciais.ts`, que não importa React e
// por isso tem teste. Reexportadas aqui para quem só conhece o `Avatar`.
export { iniciaisDoNome, tintaDoNome } from './iniciais';

export function Avatar({
  nome,
  tamanho = toque.confortavel,
  style,
}: {
  nome: string;
  /** Diâmetro. O padrão (48) é o alvo de toque confortável. */
  tamanho?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const { fundo, texto } = paleta(cores, tintaDoNome(nome));
  const iniciais = iniciaisDoNome(nome);

  return (
    <View
      // Decorativo: quem diz o nome é a linha ao lado.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width: tamanho,
          height: tamanho,
          borderRadius: raio.cheio,
          backgroundColor: fundo,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: espaco.hair,
        },
        style,
      ]}
    >
      <Txt
        tipo="legenda"
        numberOfLines={1}
        // Moldura, não conteúdo: o círculo tem diâmetro fixo, então a letra tem
        // teto. O nome inteiro, que é o conteúdo, está na linha ao lado e
        // amplia até 200%.
        tetoDeTexto={tetoDeMoldura.faixa}
        style={{
          color: texto,
          fontWeight: '700',
          fontSize: Math.round(tamanho * 0.36),
          letterSpacing: 0.2,
        }}
      >
        {iniciais}
      </Txt>
    </View>
  );
}
