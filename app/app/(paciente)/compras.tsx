import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import type { ItemDaCompra, ListaDeCompras } from '@/api/tipos';
import { Aviso, Botao, Carregando, Cartao, Linha, Tela, Txt, Vazio } from '@/componentes/base';
import { useExigeChave } from '@/funcionalidades/conta/chave-obrigatoria';
import {
  comItemMarcado,
  contagemDeMarcados,
  listaVazia,
  segundaDaSemana,
  somarSemanas,
  textoDaQuantidade,
} from '@/funcionalidades/compras/lista';
import { useSessao, useToken } from '@/estado/sessao';
import { dataCurta, hoje } from '@/formato';
import { t, tn } from '@/i18n';
import { espaco, raio, toque, useCores } from '@/tema';
import { tato } from '@/ui';

/**
 * A lista de compras da semana (PRD §2.3).
 *
 * Ela sai do PLANO, não do diário: é o que a pessoa precisa comprar para
 * conseguir cumprir o que foi combinado. Vem do servidor já agrupada pelos
 * setores de um mercado de verdade e na ordem em que se anda por ele —
 * hortifrúti, açougue, peixaria, laticínios, mercearia, bebidas — porque uma
 * lista em ordem alfabética faz a pessoa atravessar a loja seis vezes.
 *
 * **O setor "Conferir"** é o que o leitor não reconheceu na base de alimentos.
 * Ele existe em vez de um chute: dizer "hortifrúti" para algo que pode ser
 * qualquer coisa manda a pessoa ao corredor errado.
 *
 * **A marcação é otimista.** No corredor do mercado a rede cai; o visto
 * aparece na hora e volta atrás se o servidor recusar. Ele recusa num caso
 * previsto — o teto de marcações por semana —, e aí a mensagem dele é que
 * aparece, porque é ela que diz o que fazer.
 */
export default function Compras() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();
  const { chaves } = useSessao();
  // Com a lista desligada não há esta tela. A porta fechada tem de continuar
  // fechada mesmo quando alguém cola o endereço.
  useExigeChave(chaves?.shoppingListEnabled, '/(paciente)/plano');

  const [semana, setSemana] = useState(() => segundaDaSemana(hoje()));
  const [lista, setLista] = useState<ListaDeCompras | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [erroDaAcao, setErroDaAcao] = useState<string | null>(null);

  const buscar = useCallback(
    async (modo: 'inicial' | 'atualizacao') => {
      if (modo === 'atualizacao') setAtualizando(true);
      try {
        const resposta = await chamarApi<ListaDeCompras>(
          `/me/shopping-list?weekStart=${semana}`,
          { token },
        );
        setLista(resposta);
        setErro(null);
      } catch (e) {
        setErro(mensagemDoErro(e));
      } finally {
        setCarregando(false);
        setAtualizando(false);
      }
    },
    [token, semana],
  );

  useEffect(() => {
    setCarregando(true);
    void buscar('inicial');
  }, [buscar]);

  async function marcar(item: ItemDaCompra) {
    if (!lista) return;
    const anterior = lista;
    const desejado = !item.marcado;
    tato.leve();
    setLista(comItemMarcado(lista, item.chave, desejado));
    setErroDaAcao(null);
    try {
      await chamarApi('/me/shopping-list/check', {
        metodo: 'POST',
        token,
        corpo: { itemKey: item.chave, checked: desejado, weekStart: semana },
      });
    } catch (e) {
      // Volta ao que era: um visto que ficou na tela e não no servidor é pior
      // do que nenhum, porque a pessoa deixa de comprar o que não comprou.
      setLista(anterior);
      setErroDaAcao(mensagemDoErro(e));
    }
  }

  const { marcados, total } = contagemDeMarcados(lista);

  if (carregando && !lista) return <Carregando />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={() => buscar('atualizacao')}>
        <Botao
          titulo={t('plano.titulo')}
          variante="texto"
          icone="chevron-back"
          onPress={() => router.back()}
          style={{ alignSelf: 'flex-start' }}
        />
        <Txt tipo="titulo">{t('compras.titulo')}</Txt>

        <Linha style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Botao
            titulo={t('compras.semanaAnterior')}
            variante="texto"
            icone="chevron-back"
            onPress={() => setSemana((atual) => somarSemanas(atual, -1))}
          />
          <Botao
            titulo={t('compras.proximaSemana')}
            variante="texto"
            icone="chevron-forward"
            onPress={() => setSemana((atual) => somarSemanas(atual, 1))}
          />
        </Linha>
        {lista ? (
          <Txt tipo="legenda" cor="apagado">
            {t('compras.daSemana', {
              de: dataCurta(lista.weekStart),
              ate: dataCurta(lista.weekEnd),
            })}
          </Txt>
        ) : null}

        {erro ? <Aviso texto={erro} /> : null}
        {erroDaAcao ? <Aviso texto={erroDaAcao} tipo="atencao" /> : null}

        {total > 0 ? (
          <Txt tipo="legenda" cor="fraco">
            {t('compras.marcados', { n: marcados, total })}
          </Txt>
        ) : null}

        {/*
          As refeições do plano que não têm alimento escrito. A lista diz
          quantas são em vez de fingir que o plano inteiro coube nela: quem
          sabe que faltou alguma coisa vai olhar o plano; quem não sabe sai do
          mercado sem o que precisava.
        */}
        {lista && lista.refeicoesSemTexto > 0 ? (
          <Aviso texto={tn('compras.semTexto', lista.refeicoesSemTexto)} tipo="atencao" />
        ) : null}

        {listaVazia(lista) ? (
          <Vazio
            icone="cart-outline"
            titulo={t('compras.vazia')}
            texto={t('compras.textoVazia')}
            acao={{ titulo: t('plano.titulo'), onPress: () => router.push('/(paciente)/plano') }}
          />
        ) : (
          (lista?.setores ?? []).map((setor) => (
            <View key={setor.setor} style={{ gap: espaco.sm }}>
              <Txt tipo="secao">{setor.rotulo}</Txt>
              <Cartao style={{ gap: 0, paddingVertical: 0 }}>
                {setor.itens.map((item, indice) => (
                  <LinhaDaCompra
                    key={item.chave}
                    item={item}
                    primeira={indice === 0}
                    onMarcar={() => void marcar(item)}
                  />
                ))}
              </Cartao>
            </View>
          ))
        )}
      </Tela>
    </SafeAreaView>
  );
}

/**
 * Uma linha da lista: caixa de marcação, nome, quantidade.
 *
 * A marca é por FORMA e por cor — o quadrado preenchido com o visto é legível
 * para quem não distingue o verde do cinza. E o alvo é a linha inteira, não o
 * quadradinho: no mercado, com uma mão no carrinho, mirar 24 px não dá.
 */
function LinhaDaCompra({
  item,
  primeira,
  onMarcar,
}: {
  item: ItemDaCompra;
  primeira: boolean;
  onMarcar: () => void;
}) {
  const cores = useCores();
  const quantidade = textoDaQuantidade(item);

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: item.marcado }}
      aria-checked={item.marcado}
      accessibilityLabel={t(item.marcado ? 'compras.desmarcar' : 'compras.marcar', {
        nome: item.nome,
      })}
      onPress={onMarcar}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaco.md,
        minHeight: toque.grande,
        paddingVertical: espaco.sm,
        borderTopWidth: primeira ? 0 : StyleSheet.hairlineWidth,
        borderTopColor: cores.borda,
        backgroundColor: pressed ? cores.principalFraco : 'transparent',
      })}
    >
      <View
        accessible={false}
        style={{
          width: 24,
          height: 24,
          borderRadius: raio.sm,
          borderWidth: 2,
          borderColor: item.marcado ? cores.principal : cores.bordaForte,
          backgroundColor: item.marcado ? cores.principal : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {item.marcado ? (
          <Ionicons name="checkmark" size={16} color={cores.principalTexto} />
        ) : null}
      </View>
      <View style={{ flex: 1, gap: espaco.hair }}>
        <Txt
          tipo={item.marcado ? 'corpo' : 'corpoForte'}
          cor={item.marcado ? 'apagado' : undefined}
          style={item.marcado ? { textDecorationLine: 'line-through' } : undefined}
        >
          {item.nome}
        </Txt>
        {quantidade ? (
          <Txt tipo="legenda" cor="fraco">
            {quantidade}
          </Txt>
        ) : null}
        {item.semQuantidade ? (
          <Txt tipo="legenda" cor="apagado">
            {t('compras.semQuantidade')}
          </Txt>
        ) : null}
        {item.ocorrencias > 1 ? (
          <Txt tipo="legenda" cor="apagado">
            {t('compras.emVariasRefeicoes', { n: item.ocorrencias })}
          </Txt>
        ) : null}
      </View>
    </Pressable>
  );
}
