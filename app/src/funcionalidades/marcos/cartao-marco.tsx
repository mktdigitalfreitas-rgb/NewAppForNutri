import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { View } from 'react-native';
import { chamarApi } from '@/api/cliente';
import type { Marco } from '@/api/tipos';
import { Botao, Cartao, Linha, Txt } from '@/componentes/base';
import { useToken } from '@/estado/sessao';
import { t } from '@/i18n';
import { espaco, useCores } from '@/tema';
import { textoDoMarco } from './catalogo';

/**
 * O cartão de um marco recém-alcançado, na tela Hoje (spec 04).
 *
 * Discreto de propósito: uma linha com o que a pessoa fez, "No seu ritmo." e
 * um botão "Obrigado" que o dispensa. Sem confete, sem som, sem contagem
 * regressiva e sem nada a perder.
 *
 * O "Obrigado" grava o visto NO SERVIDOR: o mesmo parabéns não volta, nem
 * depois de reinstalar o app. E se a rede falhar, o cartão some da tela do
 * mesmo jeito — insistir num parabéns é o contrário do que ele serve.
 */
export function CartaoDeMarco({ marco, aoDispensar }: { marco: Marco; aoDispensar?: () => void }) {
  const cores = useCores();
  const token = useToken();
  const [dispensado, setDispensado] = useState(false);

  const texto = textoDoMarco(marco.code);
  if (texto === null || dispensado) return null;

  async function dispensar() {
    setDispensado(true);
    aoDispensar?.();
    try {
      await chamarApi(`/me/milestones/${marco.code}/seen`, { metodo: 'POST', token });
    } catch {
      // Sem rede, o cartão volta na próxima abertura. Não é erro para mostrar
      // a quem acabou de receber um reconhecimento.
    }
  }

  return (
    <Cartao style={{ gap: espaco.sm }}>
      <Linha gap={espaco.sm} style={{ alignItems: 'flex-start' }}>
        <Ionicons name="ribbon-outline" size={20} color={cores.principal} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt tipo="corpoForte">{t(texto.titulo)}</Txt>
          <Txt tipo="legenda" cor="fraco">{t('marcos.noSeuRitmo')}</Txt>
        </View>
      </Linha>
      <Botao
        titulo={t('marcos.obrigado')}
        variante="texto"
        onPress={dispensar}
        style={{ alignSelf: 'flex-start' }}
      />
    </Cartao>
  );
}

/**
 * A faixa de marcos em Progresso: o que já foi construído e, no MÁXIMO, um
 * próximo marco.
 *
 * Nunca uma lista de coisas a conquistar — lista de pendência é lista de
 * dívida. Sem marco nenhum, a faixa não existe: não há "0 conquistas".
 */
export function FaixaDeMarcos({
  conquistados,
  proximo,
}: {
  conquistados: Marco[];
  proximo?: string | null;
}) {
  const cores = useCores();
  const comTexto = conquistados.filter((marco) => textoDoMarco(marco.code) !== null);
  const textoDoProximo = proximo ? textoDoMarco(proximo) : null;

  if (comTexto.length === 0) return null;

  return (
    <Cartao style={{ gap: espaco.md }}>
      <Txt tipo="secao">{t('marcos.tituloDaFaixa')}</Txt>
      {comTexto.map((marco) => (
        <Linha key={marco.code} gap={espaco.sm} style={{ alignItems: 'flex-start' }}>
          <Ionicons name="ribbon-outline" size={18} color={cores.principal} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt>{t(textoDoMarco(marco.code)!.titulo)}</Txt>
            <Txt tipo="legenda" cor="apagado">
              {t('marcos.emData', { data: marco.achievedOn.split('-').reverse().join('/') })}
            </Txt>
          </View>
        </Linha>
      ))}
      {textoDoProximo ? (
        <Linha gap={espaco.sm} style={{ alignItems: 'flex-start' }}>
          <Ionicons name="ellipse-outline" size={18} color={cores.textoApagado} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt cor="fraco">{t(textoDoProximo.proximo)}</Txt>
            <Txt tipo="legenda" cor="apagado">{t('marcos.aCaminho')}</Txt>
          </View>
        </Linha>
      ) : null}
    </Cartao>
  );
}
