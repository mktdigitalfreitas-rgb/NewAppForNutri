import { View } from 'react-native';
import { Txt } from '@/componentes/base';
import { lerVersaoInstalada } from '@/estado/versao-instalada';
import { textoDaVersao } from '@/estado/versao';
import { t } from '@/i18n';
import { espaco, marca } from '@/tema';
import { TextoCorrido } from '@/ui';

/**
 * "Sobre nós" — a quarta gaveta da engrenagem.
 *
 * Ela não existia; o dono pediu. O que entra aqui é o que se procura numa tela
 * de "sobre" e que em outro lugar seria ruído:
 *
 *  - **o que é o app**, em duas frases, com o nome vindo da marca
 *    (white-label: trocar o nome do nutricionista não mexe nesta tela);
 *  - **a ressalva de quem decide** — o app calcula e lembra, a profissional
 *    orienta. Um app de saúde que não diz isso convida a pessoa a decidir
 *    sozinha com um número na mão;
 *  - **a versão instalada**, que é o primeiro dado de qualquer suporte;
 *  - **de onde vêm os números**: a citação da TACO é exigência da licença dela
 *    ("é permitida a reprodução desde que citada a fonte") e já aparece em toda
 *    tela que mostra caloria; aqui ela é a fonte, por extenso;
 *  - **as licenças do que usamos**, dito com honestidade e sem marca de
 *    terceiro nenhuma na tela: nomes de software livre, as licenças, e nada de
 *    logo alheio.
 *
 * Sem e-mail inventado e sem página de suporte que não existe: o caminho real
 * de ajuda neste app é a nutricionista, e é isso que está escrito.
 */
export function SobreNos() {
  const { versao, origem } = textoDaVersao(lerVersaoInstalada());

  return (
    <View style={{ gap: espaco.lg }}>
      <View style={{ gap: espaco.sm }}>
        <Txt tipo="corpoForte">{t('sobre.oQueE', { nome: marca.nome })}</Txt>
        <TextoCorrido>
          <Txt tipo="legenda" cor="fraco">
            {t('sobre.textoOQueE')}
          </Txt>
        </TextoCorrido>
        <TextoCorrido>
          <Txt tipo="legenda" cor="fraco">
            {t('sobre.naoSubstitui')}
          </Txt>
        </TextoCorrido>
      </View>

      <View style={{ gap: espaco.hair }}>
        <Txt tipo="corpoForte">{t('sobre.versao')}</Txt>
        <Txt tipo="legenda" cor="fraco">
          {versao}
        </Txt>
        {origem ? (
          <Txt tipo="legenda" cor="apagado">
            {origem}
          </Txt>
        ) : null}
      </View>

      <View style={{ gap: espaco.sm }}>
        <Txt tipo="corpoForte">{t('sobre.fontes')}</Txt>
        <TextoCorrido>
          <Txt tipo="legenda" cor="fraco">
            {t('comum.fonteTaco')}
          </Txt>
        </TextoCorrido>
      </View>

      <View style={{ gap: espaco.sm }}>
        <Txt tipo="corpoForte">{t('sobre.licencas')}</Txt>
        <TextoCorrido>
          <Txt tipo="legenda" cor="fraco">
            {t('sobre.textoLicencas')}
          </Txt>
        </TextoCorrido>
      </View>

      <View style={{ gap: espaco.sm }}>
        <Txt tipo="corpoForte">{t('sobre.contato')}</Txt>
        <TextoCorrido>
          <Txt tipo="legenda" cor="fraco">
            {t('sobre.textoContato')}
          </Txt>
        </TextoCorrido>
      </View>
    </View>
  );
}
