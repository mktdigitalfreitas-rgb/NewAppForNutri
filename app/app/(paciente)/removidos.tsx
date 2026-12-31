import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi } from '@/api/cliente';
import type { RespostaDeRemocoes } from '@/api/tipos';
import { Aviso, Botao, Carregando, Cartao, Linha, Tela, Txt, Vazio } from '@/componentes/base';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import {
  ordenarRecibos,
  podeDesfazer,
  recadoDoEstado,
} from '@/funcionalidades/remocoes/recibo';
import {
  AvisoDeRemocao,
  useRemocaoComRecibo,
} from '@/funcionalidades/remocoes/usar-remocao';
import { dataCurta, quandoFoi } from '@/formato';
import { t } from '@/i18n';
import { espaco, useCores } from '@/tema';

/**
 * "Removidos recentemente" — a gaveta de onde dá para trazer de volta.
 *
 * **Por que uma tela, e não só o aviso com "Desfazer".** O aviso resolve o
 * toque errado notado na hora. Ele não resolve o caso em que a pessoa fecha o
 * app, volta no dia seguinte e percebe que falta o almoço de terça. Para esse
 * caso existe esta tela, e é ela que torna a janela de 72 horas uma promessa
 * verificável em vez de um detalhe de implementação do servidor.
 *
 * A lista mostra TAMBÉM os recibos que já venceram, com a frase dizendo por
 * quê. Sumir com eles faria a pessoa procurar o que removeu, não achar, e
 * concluir que o app perdeu o registro — que é o oposto do que aconteceu.
 */
export default function Removidos() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();

  const buscar = useCallback(
    () => chamarApi<RespostaDeRemocoes>('/me/removals', { token }),
    [token],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);
  const remocao = useRemocaoComRecibo(token);

  if (carregando && !dados) return <Carregando />;

  const recibos = ordenarRecibos(dados?.recibos ?? []);
  const janela = dados?.janelaDeDesfazerHoras ?? 72;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <AvisoDeRemocao
        estado={remocao}
        aoDesfazer={(recibo) => void remocao.desfazer(recibo, recarregar)}
      />
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        <Botao
          titulo={t('comum.voltar')}
          variante="texto"
          icone="chevron-back"
          onPress={() => router.back()}
          style={{ alignSelf: 'flex-start' }}
        />
        <Txt tipo="titulo">{t('removidos.titulo')}</Txt>

        {erro ? <Aviso texto={erro} /> : null}

        {recibos.length === 0 ? (
          <Vazio
            icone="trash-outline"
            titulo={t('removidos.vazio')}
            texto={t('removidos.textoVazio', { horas: janela })}
          />
        ) : (
          <>
            <Txt tipo="legenda" cor="apagado">
              {t('removidos.janela', { horas: janela })}
            </Txt>
            {recibos.map((recibo) => {
              const recado = recadoDoEstado(recibo);
              return (
                <Cartao key={recibo.id} style={{ gap: espaco.sm }}>
                  <Linha gap={espaco.sm} style={{ alignItems: 'flex-start' }}>
                    <Ionicons
                      name={recibo.tipo === 'peso' ? 'scale-outline' : 'restaurant-outline'}
                      size={18}
                      color={cores.textoApagado}
                      style={{ marginTop: espaco.hair }}
                    />
                    <View style={{ flex: 1, gap: espaco.hair }}>
                      <Txt tipo="corpoForte">
                        {t(recibo.tipo === 'peso' ? 'removidos.peso' : 'removidos.refeicao')}
                      </Txt>
                      <Txt tipo="legenda" cor="fraco">
                        {recibo.descricao}
                      </Txt>
                      <Txt tipo="legenda" cor="apagado">
                        {dataCurta(recibo.data)} ·{' '}
                        {t('removidos.removidoEm', { quando: quandoFoi(recibo.removidoEm) })}
                      </Txt>
                    </View>
                  </Linha>

                  {podeDesfazer(recibo) ? (
                    <Botao
                      titulo={t('removidos.desfazer')}
                      variante="secundario"
                      icone="arrow-undo-outline"
                      onPress={() => void remocao.desfazer(recibo, recarregar)}
                    />
                  ) : recado ? (
                    <Txt tipo="legenda" cor="apagado">
                      {t(recado)}
                    </Txt>
                  ) : null}
                </Cartao>
              );
            })}
          </>
        )}
      </Tela>
    </SafeAreaView>
  );
}
