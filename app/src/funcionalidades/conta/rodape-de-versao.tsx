import { View } from 'react-native';
import { Txt } from '@/componentes/base';
import { lerVersaoInstalada } from '@/estado/versao-instalada';
import { textoDaVersao } from '@/estado/versao';

/**
 * O rodapé do Perfil, nos dois papéis: que versão este aparelho está rodando.
 *
 * Discreto de propósito (legenda apagada, centralizada, no fim da rolagem):
 * não compete com o conteúdo da tela, mas está sempre no mesmo lugar quando
 * alguém precisa dizer ao profissional o que o aparelho tem.
 *
 * A leitura é feita a cada render e não guarda estado: os valores de
 * `expo-updates` são fixos durante a execução do app (uma atualização nova só
 * passa a valer depois que o app reinicia), então não há o que recarregar.
 */
export function RodapeDeVersao() {
  const { versao, origem } = textoDaVersao(lerVersaoInstalada());

  return (
    <View style={{ gap: 2 }}>
      <Txt tipo="legenda" cor="apagado" style={{ textAlign: 'center' }}>
        {versao}
      </Txt>
      {origem ? (
        <Txt tipo="legenda" cor="apagado" style={{ textAlign: 'center' }}>
          {origem}
        </Txt>
      ) : null}
    </View>
  );
}
