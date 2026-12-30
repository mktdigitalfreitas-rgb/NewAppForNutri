import { ScrollView, View } from 'react-native';
import { Txt } from '@/componentes/base';
import { t } from '@/i18n';
import { espaco, useCores } from '@/tema';
import { Chip } from './chip';
import { varianteEmVigor, type VarianteDoDia } from './equivalentes';

/**
 * O seletor das variantes do dia.
 *
 * **Por que não é o `Segmento`.** O segmentado do app é uma `row` de larguras
 * iguais e serve a duas ou três faces curtas ("Diário" / "Evolução"). O plano
 * real tem QUATRO variantes com nomes que a nutricionista escreveu por
 * extenso — "Dia a dia opção 1", "Dia a dia opção 2", "2 refeições (jejum)",
 * "Dia de refeição livre". Em 320 px isso dá 70 px por face: todas as quatro
 * sairiam como "Dia…", que é o mesmo rótulo quatro vezes. Abreviar por conta
 * própria ("Opção 1", "Jejum") seria o app reescrevendo a prescrição.
 *
 * Então: **fileira rolável de pílulas, com o nome inteiro**. Rola na
 * horizontal, cada pílula tem o tamanho do seu texto, e o nome nunca é
 * cortado. O preço é que a quarta variante pode começar fora da tela — e é
 * por isso que a fileira tem respiro à direita e a borda do conteúdo fica
 * visível: um recorte de pílula é a pista mais barata de "tem mais aqui".
 *
 * **Abaixo da fileira, uma linha de resumo da variante escolhida.** Não é
 * enfeite: é o que diz que mudar de pílula muda o DIA inteiro, e não só um
 * rótulo. Sem ela, trocar "Dia a dia opção 1" por "2 refeições (jejum)" e ver
 * a lista encolher parece um defeito.
 *
 * Componente puro: recebe as variantes, a escolhida e um aviso de troca.
 */
export function VariantesDoDia({
  variantes,
  escolhida,
  onEscolher,
}: {
  variantes: readonly VarianteDoDia[];
  escolhida?: string | null;
  onEscolher: (id: string) => void;
}) {
  const cores = useCores();
  const vigente = varianteEmVigor(variantes, escolhida);

  // Uma variante só não é escolha: a fileira viraria um botão que não faz
  // nada. Nesse caso o plano não tem variantes, e o seletor não existe.
  if (variantes.length < 2 || !vigente) return null;

  return (
    <View style={{ gap: espaco.sm }}>
      <Txt tipo="micro" cor="apagado">
        {t('plano.comoEOSeuDia')}
      </Txt>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        // A rolagem precisa de alvo de toque inteiro, então o respiro é do
        // conteúdo e não do contêiner: assim a primeira pílula encosta na
        // margem da tela como todo o resto do conteúdo.
        contentContainerStyle={{ gap: espaco.sm, paddingRight: espaco.xl }}
        accessibilityRole="tablist"
      >
        {variantes.map((variante) => (
          <Chip
            key={variante.id}
            texto={variante.nome}
            selecionado={variante.id === vigente.id}
            onPress={() => onEscolher(variante.id)}
          />
        ))}
      </ScrollView>
      {vigente.resumo ? (
        <Txt tipo="legenda" cor="fraco" style={{ color: cores.textoFraco }}>
          {vigente.resumo}
        </Txt>
      ) : null}
    </View>
  );
}
