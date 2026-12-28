import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Botao, Cartao, Linha, Txt } from '@/componentes/base';
import { gravarGuardado, lerGuardado } from '@/estado/guardado';
import { t } from '@/i18n';
import { espaco } from '@/tema';
import { useLembretes } from './contexto';

const CHAVE_DISPENSADO = 'lembretes.conviteDispensado';

/**
 * "Quer ser lembrado?" — o convite da spec 01, passo 1.
 *
 * A spec desenha isto como uma TELA do primeiro acesso. Virou um cartão na
 * tela Hoje por uma razão concreta: a decisão do dono sobre a spec 10
 * (`api/docs/DECISOES.md` §23) fixa que o primeiro acesso vai da troca de
 * senha direto para Hoje, e há teste cobrando isso. Uma tela a mais no
 * caminho contrariaria a decisão. O cartão cumpre o mesmo objetivo — pedir a
 * permissão no momento em que ela faz sentido, e nunca na primeira abertura —
 * sem interromper ninguém. Registrado em `docs/DECISOES.md`.
 */
export function ConviteDeLembretes() {
  const { suportado, permissao, preferencias, alternar } = useLembretes();
  const [dispensado, setDispensado] = useState<boolean | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    void lerGuardado<boolean>(CHAVE_DISPENSADO).then((valor) => setDispensado(valor === true));
  }, []);

  const jaConfigurou = permissao === 'concedida' || preferencias.water || preferencias.weight;
  if (!suportado || dispensado !== false || jaConfigurou) return null;

  // Permissão negada: a spec proíbe insistir mais de uma vez.
  if (permissao === 'negada') return null;

  async function dispensar() {
    setDispensado(true);
    await gravarGuardado(CHAVE_DISPENSADO, true);
  }

  async function aceitar() {
    setOcupado(true);
    try {
      await alternar('meals', true);
      await dispensar();
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Cartao style={{ gap: espaco.md }}>
      <View style={{ gap: espaco.xs }}>
        <Txt tipo="secao">{t('lembretes.conviteTitulo')}</Txt>
        <Txt cor="fraco">{t('lembretes.conviteTexto')}</Txt>
      </View>
      <Linha gap={espaco.sm}>
        <Botao
          titulo={t('lembretes.conviteAceitar')}
          icone="notifications-outline"
          carregando={ocupado}
          onPress={() => void aceitar()}
          style={{ flex: 1 }}
        />
        <Botao
          titulo={t('lembretes.conviteAgoraNao')}
          variante="texto"
          onPress={() => void dispensar()}
        />
      </Linha>
    </Cartao>
  );
}
