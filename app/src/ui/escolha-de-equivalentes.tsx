import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Txt } from '@/componentes/base';
import { t } from '@/i18n';
import { espaco, raio, toque, useCores, useTextoAmpliado } from '@/tema';
import {
  equivalenteEmVigor,
  foiDecidida,
  quantasEscondidas,
  temEscolha,
  textoDoEquivalente,
  type EscolhasDoPaciente,
  type ItemDoPlano,
} from './equivalentes';
import { Sheet } from './folha';
import { useAnelDeFoco } from './foco';
import { tato } from './tato';

/**
 * Uma linha do plano, com o "ou" resolvido.
 *
 * **O problema que isto resolve** está escrito por extenso em
 * `equivalentes.ts`: no plano real cada linha é um conjunto de até seis
 * alternativas ligadas por "ou", e imprimir todas em todas as linhas
 * transforma um almoço em 600 caracteres de parágrafo.
 *
 * **O desenho.** A linha mostra UMA alternativa — a que vale agora — e, logo
 * abaixo, em legenda, "ou mais 5 opções" com o ícone de troca. A linha inteira
 * é o alvo; tocar abre a folha com as alternativas como lista de alvos
 * grandes, uma por linha, com a atual marcada. Escolher fecha a folha.
 *
 * **O que o desenho recusa, e por quê:**
 *
 *  - *Acordeão dentro da lista.* Expandir empurra o resto da refeição para
 *    fora da tela e deixa a pessoa rolando atrás do lugar de onde saiu. A
 *    folha preserva o contexto porque não mexe nele.
 *  - *Carrossel horizontal de alternativas.* Esconde quantas são, não tem
 *    ordem evidente e é hostil a quem navega por teclado ou por acionamento.
 *  - *Menu suspenso nativo.* Um `Picker` com "4 fatias médias de batata doce
 *    cozida (280 g)" trunca no primeiro aparelho que encontrar.
 *  - *Só um ícone de troca, sem texto.* Um ícone não diz QUANTAS opções há, e
 *    é justamente o número que convida a abrir.
 *
 * **O "ou mais N" nunca some.** Uma linha que parece uma ordem quando na
 * verdade é uma escolha tira do paciente a liberdade que a nutricionista
 * escreveu. Quando não há alternativa, a legenda não aparece e a linha não é
 * tocável — afordância falsa ensina a pessoa a não tocar em nada.
 *
 * Componente puro: recebe o item, as escolhas e um aviso de troca. Quem grava
 * é a tela.
 */
export function EscolhaDeEquivalentes({
  item,
  escolhas,
  onEscolher,
  /** Rótulo da refeição, para o leitor de tela saber de onde é esta linha. */
  contexto,
}: {
  item: ItemDoPlano;
  escolhas?: EscolhasDoPaciente;
  onEscolher: (itemId: string, equivalenteId: string) => void;
  contexto?: string;
}) {
  const cores = useCores();
  const foco = useAnelDeFoco();
  const [aberta, setAberta] = useState(false);

  const vigente = equivalenteEmVigor(item, escolhas);
  const escondidas = quantasEscondidas(item);
  const escolhivel = temEscolha(item);
  const decidida = foiDecidida(item, escolhas);

  if (!vigente) return null;

  const texto = item.aVontade ? vigente.texto : textoDoEquivalente(vigente);

  const corpo = (
    <View style={{ flexDirection: 'row', gap: espaco.sm, alignItems: 'flex-start', flex: 1 }}>
      {/*
        O ponto. Decorativo: ele marca o início da linha para quem vê, e o
        leitor de tela já recebe a linha inteira como um alvo só.
      */}
      <View
        accessible={false}
        style={{
          width: 6,
          height: 6,
          borderRadius: raio.cheio,
          backgroundColor: item.aVontade ? cores.acento : cores.principal,
          marginTop: 9,
        }}
      />
      <View style={{ flex: 1, gap: espaco.hair }}>
        <Txt tipo="corpo" style={{ color: cores.texto }}>
          {texto}
        </Txt>
        {item.aVontade ? (
          <Txt tipo="legenda" cor="apagado">
            {t('plano.semMedida')}
          </Txt>
        ) : escolhivel ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.xs }}>
            <Ionicons name="swap-horizontal" size={14} color={cores.principal} />
            <Txt tipo="legenda" style={{ color: cores.principal }}>
              {t('plano.ouMaisOpcoes', { n: escondidas })}
            </Txt>
            {decidida ? (
              <Txt tipo="legenda" cor="apagado">
                {t('plano.suaEscolha')}
              </Txt>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );

  if (!escolhivel) {
    return <View style={{ paddingVertical: espaco.sm }}>{corpo}</View>;
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          contexto
            ? t('plano.linhaComContexto', { contexto, texto, n: escondidas })
            : t('plano.linha', { texto, n: escondidas })
        }
        accessibilityHint={t('plano.dicaTrocar')}
        onPress={() => {
          tato.leve();
          setAberta(true);
        }}
        onFocus={foco.props.onFocus}
        onBlur={foco.props.onBlur}
        style={({ pressed }) => [
          {
            minHeight: toque.minimo,
            paddingVertical: espaco.sm,
            paddingHorizontal: espaco.sm,
            marginHorizontal: -espaco.sm,
            borderRadius: raio.md,
            backgroundColor: pressed ? cores.principalFraco : 'transparent',
          },
          foco.estilo,
        ]}
      >
        {corpo}
      </Pressable>

      <FolhaDeEquivalentes
        visivel={aberta}
        item={item}
        escolhido={vigente.id}
        titulo={contexto ?? t('plano.escolherEquivalente')}
        aoFechar={() => setAberta(false)}
        aoEscolher={(equivalenteId) => {
          tato.sucesso();
          onEscolher(item.id, equivalenteId);
          setAberta(false);
        }}
      />
    </>
  );
}

/**
 * As alternativas, como lista de alvos.
 *
 * `radiogroup`/`radio` e não `button`: é uma escolha única entre N, e dizer
 * isso ao leitor de tela muda a navegação dele. O estado vai também em
 * `aria-checked` escrito à mão, porque o `react-native-web` não encaminha
 * `accessibilityState` ao DOM — o mesmo buraco que a Rodada 10 achou nas abas.
 *
 * A folha rola: seis alternativas de três linhas cada, com a letra em 200%,
 * passam da altura da tela. O teto é 60% da altura disponível da folha, e o
 * `ScrollView` resolve o resto sem que nada seja cortado em silêncio.
 */
function FolhaDeEquivalentes({
  visivel,
  item,
  escolhido,
  titulo,
  aoFechar,
  aoEscolher,
}: {
  visivel: boolean;
  item: ItemDoPlano;
  escolhido: string;
  titulo: string;
  aoFechar: () => void;
  aoEscolher: (equivalenteId: string) => void;
}) {
  const cores = useCores();
  const { escala } = useTextoAmpliado();

  return (
    <Sheet visivel={visivel} titulo={titulo} aoFechar={aoFechar}>
      <Txt tipo="legenda" cor="fraco">
        {t('plano.explicacaoEquivalentes')}
      </Txt>
      <ScrollView
        style={{ maxHeight: 320 * Math.min(escala, 1.6) }}
        contentContainerStyle={{ gap: espaco.sm }}
        accessibilityRole="radiogroup"
      >
        {item.equivalentes.map((equivalente, indice) => {
          const marcado = equivalente.id === escolhido;
          return (
            <Pressable
              key={equivalente.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: marcado }}
              aria-checked={marcado}
              accessibilityLabel={
                indice === 0
                  ? t('plano.opcaoPrimeira', { texto: textoDoEquivalente(equivalente) })
                  : textoDoEquivalente(equivalente)
              }
              onPress={() => aoEscolher(equivalente.id)}
              style={({ pressed }) => ({
                minHeight: toque.grande,
                flexDirection: 'row',
                alignItems: 'center',
                gap: espaco.md,
                padding: espaco.md,
                borderRadius: raio.lg,
                borderWidth: marcado ? 2 : StyleSheet.hairlineWidth,
                borderColor: marcado ? cores.principal : cores.borda,
                backgroundColor: pressed
                  ? cores.principalFraco
                  : marcado
                    ? cores.principalFraco
                    : cores.cartao,
              })}
            >
              {/*
                Marca por FORMA e por cor: o círculo preenchido com o visto é
                legível para quem não distingue o verde do cinza.
              */}
              <View
                accessible={false}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: raio.cheio,
                  borderWidth: 2,
                  borderColor: marcado ? cores.principal : cores.bordaForte,
                  backgroundColor: marcado ? cores.principal : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {marcado ? (
                  <Ionicons name="checkmark" size={16} color={cores.principalTexto} />
                ) : null}
              </View>
              <View style={{ flex: 1, gap: espaco.hair }}>
                <Txt tipo={marcado ? 'corpoForte' : 'corpo'}>{equivalente.texto}</Txt>
                {equivalente.medida ? (
                  <Txt tipo="legenda" cor="fraco">
                    {equivalente.medida}
                  </Txt>
                ) : null}
                {indice === 0 ? (
                  <Txt tipo="legenda" cor="apagado">
                    {t('plano.primeiraDaLista')}
                  </Txt>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      <Txt tipo="legenda" cor="apagado">
        {t('plano.escolhaNaoMudaOPlano')}
      </Txt>
    </Sheet>
  );
}
