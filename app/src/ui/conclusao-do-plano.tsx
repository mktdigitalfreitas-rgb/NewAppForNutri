import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Txt } from '@/componentes/base';
import { t } from '@/i18n';
import { espaco, raio, toque, useCores } from '@/tema';
import { Button } from './botao';
import { Sheet } from './folha';

/**
 * A "Conclusão" do plano — e a razão de ela ser um BOTÃO.
 *
 * O plano real vem em dois documentos: o plano e a explicação dele. O dono foi
 * explícito — a explicação fica **separada, atrás de um botão**, e não
 * misturada com as refeições. O pedido é de produto e a razão é de desenho, e
 * as duas coincidem:
 *
 *  - O plano é consultado **em pé, no mercado, com uma mão**, dez vezes por
 *    semana. A conclusão é lida **uma vez**, sentado, quando o plano chega. Um
 *    texto de leitura única no topo de uma tela de consulta diária é um
 *    pedágio: a pessoa aprende a rolar por cima dele e, de quebra, aprende a
 *    rolar por cima do que vem junto.
 *  - A conclusão carrega os **números do plano** (2022 kcal, 46,3 g de
 *    lipídios, 252,6 g de carboidratos, 145 g de proteínas, 46,8 g de fibra no
 *    exemplo que o dono mandou). Esses números são exatamente os que a
 *    nutricionista pode ter escolhido esconder deste paciente. Atrás de um
 *    botão, esconder é trivial e não deixa buraco na tela; no meio da lista,
 *    esconder deixa um vão onde a pessoa percebe que falta algo.
 *
 * **O que acontece com a chave de esconder números.** Com `mostrarNumeros`
 * desligado, os macros não aparecem — nem em cinza, nem borrados, nem com um
 * "toque para ver". A meta de água e a justificativa da nutricionista
 * **continuam**: elas são orientação, não medida, e são o que a maioria
 * precisa ler. O botão também continua, com o mesmo nome: um botão que some
 * conforme a configuração é uma tela diferente para cada paciente, e aí a
 * nutricionista não sabe mais o que o paciente vê.
 *
 * Componente puro: tudo entra por props.
 */

export type MacroDaConclusao = {
  /** "Carboidratos", "Proteínas"… Já no idioma da tela. */
  rotulo: string;
  /** "252,6 g". Formatado por quem chama — formatar é do app, não daqui. */
  valor: string;
};

export function BotaoDeConclusao({
  /** O texto de justificativa que a nutricionista escreveu. */
  justificativa,
  /** "3,5 litros por dia", já formatado. */
  metaDeAgua,
  /** O total de energia, já formatado ("2022 kcal"). Só com números à vista. */
  energia,
  macros = [],
  mostrarNumeros = true,
  /** Quem assina a conclusão. Dá rosto ao texto; sem isso vira bula. */
  assinadoPor,
}: {
  justificativa?: string | null;
  metaDeAgua?: string | null;
  energia?: string | null;
  macros?: readonly MacroDaConclusao[];
  mostrarNumeros?: boolean;
  assinadoPor?: string | null;
}) {
  const cores = useCores();
  const [aberta, setAberta] = useState(false);

  const temConteudo =
    Boolean(justificativa) ||
    Boolean(metaDeAgua) ||
    (mostrarNumeros && (Boolean(energia) || macros.length > 0));

  // Sem conclusão nenhuma, o botão não aparece: um botão que abre uma folha
  // vazia é pior do que a ausência dele.
  if (!temConteudo) return null;

  return (
    <>
      <Button
        titulo={t('plano.conclusao')}
        variante="secundario"
        icone="document-text-outline"
        onPress={() => setAberta(true)}
      />

      <Sheet
        visivel={aberta}
        titulo={t('plano.conclusao')}
        aoFechar={() => setAberta(false)}
      >
        <ScrollView contentContainerStyle={{ gap: espaco.lg }}>
          {metaDeAgua ? (
            <LinhaDaConclusao
              icone="water-outline"
              titulo={t('plano.metaDeAgua')}
              valor={metaDeAgua}
            />
          ) : null}

          {justificativa ? (
            <View style={{ gap: espaco.sm }}>
              <Txt tipo="micro" cor="apagado">
                {t('plano.porQueEsteplano')}
              </Txt>
              {/*
                Texto corrido, e não lista de tópicos: é a voz da
                nutricionista, e picotá-la em marcadores a transformaria em
                instrução de bula. O `corpo` amplia até 200%.
              */}
              <Txt tipo="corpo" cor="fraco">
                {justificativa}
              </Txt>
              {assinadoPor ? (
                <Txt tipo="legenda" cor="apagado">
                  {t('plano.assinadoPor', { nome: assinadoPor })}
                </Txt>
              ) : null}
            </View>
          ) : null}

          {mostrarNumeros && (energia || macros.length > 0) ? (
            <View style={{ gap: espaco.sm }}>
              <Txt tipo="micro" cor="apagado">
                {t('plano.oQueOPlanoSoma')}
              </Txt>
              {energia ? (
                <Txt tipo="numero" style={{ color: cores.texto }}>
                  {energia}
                </Txt>
              ) : null}
              <View
                style={{
                  borderRadius: raio.lg,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: cores.borda,
                  backgroundColor: cores.cartao,
                  overflow: 'hidden',
                }}
              >
                {macros.map((macro, indice) => (
                  <View
                    key={macro.rotulo}
                    accessible
                    accessibilityLabel={`${macro.rotulo}: ${macro.valor}`}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: espaco.md,
                      minHeight: toque.minimo,
                      paddingHorizontal: espaco.md,
                      paddingVertical: espaco.sm,
                      borderTopWidth: indice === 0 ? 0 : StyleSheet.hairlineWidth,
                      borderTopColor: cores.borda,
                    }}
                  >
                    <Txt tipo="corpo" cor="fraco" style={{ flexShrink: 1 }}>
                      {macro.rotulo}
                    </Txt>
                    <Txt tipo="corpoForte">{macro.valor}</Txt>
                  </View>
                ))}
              </View>
              {/*
                A frase que impede o número de virar meta pessoal. Os macros
                descrevem o plano que a nutricionista montou; não são uma nota
                que o paciente tira no fim do dia.
              */}
              <Txt tipo="legenda" cor="apagado">
                {t('plano.macrosSaoDoPlano')}
              </Txt>
            </View>
          ) : null}
        </ScrollView>
      </Sheet>
    </>
  );
}

function LinhaDaConclusao({
  icone,
  titulo,
  valor,
}: {
  icone: keyof typeof Ionicons.glyphMap;
  titulo: string;
  valor: string;
}) {
  const cores = useCores();
  return (
    <View
      accessible
      accessibilityLabel={`${titulo}: ${valor}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaco.md,
        padding: espaco.md,
        borderRadius: raio.lg,
        backgroundColor: cores.principalFraco,
      }}
    >
      <Ionicons name={icone} size={24} color={cores.principal} />
      <View style={{ flex: 1, gap: espaco.hair }}>
        <Txt tipo="legenda" cor="fraco">
          {titulo}
        </Txt>
        <Txt tipo="corpoForte">{valor}</Txt>
      </View>
    </View>
  );
}
