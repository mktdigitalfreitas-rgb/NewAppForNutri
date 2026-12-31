import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';
import { Botao, Campo, Cartao, Etiqueta, Linha, Txt } from '@/componentes/base';
import type { ItemEmRevisao } from '@/funcionalidades/fotos/revisao';
import { itensSemQuantidade, lerGramas } from '@/funcionalidades/fotos/revisao';
import { gramas, inteiro } from '@/formato';
import { t } from '@/i18n';
import { espaco, useCores } from '@/tema';

/**
 * A lista de itens em revisão, no caminho em que `PhotoReview` não serve.
 *
 * ===========================================================================
 * Por que ela existe, e não é cópia de `PhotoReview`
 * ===========================================================================
 *
 * `PhotoReview` (de `@/ui`) imprime o total assim:
 *
 *     {Math.round(total)} kcal
 *
 * sem conferir se há total. Com "mostrar calorias" desligada, a API OMITE o
 * `kcal` de cada item, o total vira `0` e a tela diz **"Total 0 kcal"** — o
 * número que a nutricionista decidiu não mostrar, zerado, exatamente no lugar
 * em que mais chama a atenção. O critério do PRD §8 é que não apareça nenhum.
 *
 * Como `src/ui` é do designer, o conserto não é mexer no componente: é não
 * chamá-lo nesse caso. O pedido do prop `mostrarNumeros` está no BOARD. Até
 * ele chegar, quem revisa sem números vê esta lista — que diz o nome, a
 * quantidade, a origem e a incerteza, e nada mais.
 *
 * E ela serve ao registro por TEXTO de qualquer modo: lá não há foto para
 * `PhotoReview` mostrar, e há duas coisas que ele não sabe desenhar — o item
 * que o servidor marcou como incerto e o pedaço de texto que ele não
 * reconheceu.
 */
export function ListaEmRevisao({
  linhas,
  mostrarNumeros,
  incertos = {},
  onMudarGramas,
  onRemover,
}: {
  linhas: ItemEmRevisao[];
  /** `false` quando a API omitiu as calorias: aí nenhum número aparece. */
  mostrarNumeros: boolean;
  /** Índice → motivo da incerteza, como o servidor o escreveu. */
  incertos?: Record<number, string | null>;
  onMudarGramas: (indice: number, texto: string) => void;
  onRemover: (indice: number) => void;
}) {
  const cores = useCores();

  return (
    <View style={{ gap: espaco.md }}>
      {linhas.map((linha, indice) => {
        const semQuantidade = lerGramas(linha.texto) === null;
        const incerto = indice in incertos;
        return (
          <Cartao key={`${linha.base.name}-${indice}`} style={{ gap: espaco.sm }}>
            <Linha style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Txt tipo="corpoForte" style={{ flexShrink: 1 }} numberOfLines={2}>
                {linha.item.name}
              </Txt>
              {linha.item.source === 'ia' ? (
                <Etiqueta texto={t('comum.estimativa')} cor={cores.aviso} fundo={cores.avisoFraco} />
              ) : linha.item.source === 'manual' ? (
                <Etiqueta
                  texto={t('registrar.semValores')}
                  cor={cores.textoApagado}
                  fundo={cores.neutroFraco}
                />
              ) : (
                <Etiqueta
                  texto={t('comum.taco')}
                  cor={cores.principal}
                  fundo={cores.principalFraco}
                />
              )}
            </Linha>

            {/*
              A INCERTEZA do servidor aparece como incerteza. Ela não é número
              e por isso vale mesmo com as calorias desligadas: a pergunta
              continua sendo "é esse alimento mesmo?". Esconder isto seria o
              app apresentar um palpite como se fosse leitura.
            */}
            {incerto ? (
              <Linha gap={espaco.sm} style={{ alignItems: 'flex-start' }}>
                <Ionicons
                  name="help-circle-outline"
                  size={16}
                  color={cores.aviso}
                  style={{ marginTop: 2 }}
                />
                <Txt tipo="legenda" style={{ color: cores.aviso, flex: 1 }}>
                  {incertos[indice] ?? t('textoLivre.incerto')}
                </Txt>
              </Linha>
            ) : null}

            <Campo
              rotulo={t('foto.quantidadeEmGramas')}
              valor={linha.texto}
              onChange={(valor) => onMudarGramas(indice, valor)}
              keyboardType="decimal-pad"
              erro={semQuantidade ? t('foto.informeGramas') : undefined}
              ajuda={
                mostrarNumeros && linha.item.kcal !== undefined
                  ? `${gramas(linha.item.grams)} · ${inteiro(linha.item.kcal)} kcal`
                  : linha.item.grams > 0
                    ? gramas(linha.item.grams)
                    : undefined
              }
            />

            <Botao
              titulo={t('foto.remover', { nome: linha.item.name })}
              variante="texto"
              icone="trash-outline"
              onPress={() => onRemover(indice)}
            />
          </Cartao>
        );
      })}

      {/*
        O total, só quando há número para somar. Nenhum `?? 0` aqui: é
        justamente o zero inventado que põe "0 kcal" na tela de quem não vê
        caloria nenhuma.
      */}
      {mostrarNumeros ? <TotalDaRevisao linhas={linhas} /> : null}
    </View>
  );
}

function TotalDaRevisao({ linhas }: { linhas: ItemEmRevisao[] }) {
  const comNumero = linhas.filter((linha) => linha.item.kcal !== undefined);
  if (comNumero.length === 0) return null;
  // `?? 0` legítimo: `comNumero` já descartou quem não tem o campo, e o
  // compilador não sabe disso. Sem o filtro acima, uma lista inteira sem
  // caloria somaria zero e a tela imprimiria "0 kcal".
  const total = comNumero.reduce((soma, linha) => soma + Number(linha.item.kcal), 0);
  const estimado = linhas.some((linha) => linha.item.source === 'ia');
  return (
    <Cartao>
      <Linha style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt tipo="corpoForte">{t(estimado ? 'comum.totalEstimado' : 'comum.total')}</Txt>
        <Txt tipo="numero">
          {estimado ? '≈ ' : ''}
          {inteiro(total)} kcal
        </Txt>
      </Linha>
    </Cartao>
  );
}

/** As quantidades que faltam, para a tela recusar o salvamento com nome. */
export function faltandoQuantidade(linhas: ItemEmRevisao[]): string[] {
  return itensSemQuantidade(linhas);
}
