import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chamarApi, mensagemDoErro } from '@/api/cliente';
import { Aviso, Botao, Campo, Cartao, Linha, Tela, Txt } from '@/componentes/base';
import { useToken } from '@/estado/sessao';
import { hoje } from '@/formato';
import { t } from '@/i18n';
import { espaco, useCores } from '@/tema';

/**
 * Registro de medidas.
 *
 * Todos os campos são opcionais, e isso é de propósito: quem mediu só a
 * cintura deve conseguir registrar só a cintura. Exigir a fita toda faria a
 * pessoa não registrar nada.
 */
export default function Medidas() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();

  const [cintura, setCintura] = useState('');
  const [quadril, setQuadril] = useState('');
  const [braco, setBraco] = useState('');
  const [peito, setPeito] = useState('');
  const [coxa, setCoxa] = useState('');
  const [notas, setNotas] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  function medida(texto: string): number | null {
    const valor = Number(texto.replace(',', '.'));
    return Number.isFinite(valor) && valor > 0 ? valor : null;
  }

  async function salvar() {
    const corpo = {
      date: hoje(),
      waistCm: medida(cintura),
      hipCm: medida(quadril),
      armCm: medida(braco),
      chestCm: medida(peito),
      thighCm: medida(coxa),
      notes: notas.trim() || null,
    };
    const algumaMedida = [corpo.waistCm, corpo.hipCm, corpo.armCm, corpo.chestCm, corpo.thighCm]
      .some((valor) => valor !== null);
    if (!algumaMedida) {
      setErro(t('medidas.pelomenosUma'));
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      await chamarApi('/me/measurements', { metodo: 'POST', token, corpo });
      router.back();
    } catch (e) {
      setErro(mensagemDoErro(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela>
        <Linha style={{ justifyContent: 'space-between' }}>
          <Txt tipo="titulo">{t('medidas.titulo')}</Txt>
          <Botao titulo={t('medidas.cancelar')} variante="texto" onPress={() => router.back()} />
        </Linha>

        {erro ? <Aviso texto={erro} /> : null}

        <Cartao style={{ gap: espaco.lg }}>
          <Txt tipo="legenda" cor="fraco">
            {t('medidas.ajuda')}
          </Txt>
          <Campo rotulo={t('medidas.cintura')} valor={cintura} onChange={setCintura} keyboardType="decimal-pad" dica="88" />
          <Campo rotulo={t('medidas.quadril')} valor={quadril} onChange={setQuadril} keyboardType="decimal-pad" dica="101" />
          <Campo rotulo={t('medidas.braco')} valor={braco} onChange={setBraco} keyboardType="decimal-pad" dica="31" />
          <Campo rotulo={t('medidas.peito')} valor={peito} onChange={setPeito} keyboardType="decimal-pad" />
          <Campo rotulo={t('medidas.coxa')} valor={coxa} onChange={setCoxa} keyboardType="decimal-pad" />
          <Campo
            rotulo={t('medidas.observacao')}
            valor={notas}
            onChange={setNotas}
            dica={t('medidas.dicaObservacao')}
            multiline
          />
        </Cartao>

        <View style={{ gap: espaco.sm }}>
          <Botao titulo={t('medidas.salvar')} onPress={salvar} carregando={salvando} />
          <Txt tipo="legenda" cor="apagado" style={{ textAlign: 'center' }}>
            {t('medidas.substituem')}
          </Txt>
        </View>
      </Tela>
    </SafeAreaView>
  );
}
