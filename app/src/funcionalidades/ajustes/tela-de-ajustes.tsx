import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Botao, Tela, Txt } from '@/componentes/base';
import { AjusteDeAcessibilidade } from '@/funcionalidades/acessibilidade/seletor';
import { AjusteDeAparencia } from '@/funcionalidades/aparencia/seletor';
import { SobreNos } from '@/funcionalidades/sobre/sobre-nos';
import { t } from '@/i18n';
import { espaco, useCores } from '@/tema';
import { Gaveta, TextoCorrido } from '@/ui';

/**
 * A tela da engrenagem, em QUATRO GAVETAS.
 *
 * **O pedido:** "na engrenagem quero gavetas: Sua conta, Aparência,
 * Acessibilidade, sobre nós". Era uma lista corrida de cartões — tudo aberto,
 * tudo ao mesmo tempo, e a rolagem crescendo a cada ajuste novo.
 *
 * **Por que a tela é uma só para os dois papéis.** A nutricionista e o paciente
 * veem a MESMA engrenagem, no mesmo canto, com as mesmas quatro gavetas na
 * mesma ordem. Uma profissional que atende olhando o app e um paciente que
 * pergunta "onde fica isso?" precisam estar olhando para o mesmo app. O que
 * muda entre os papéis são os destinos da barra, não onde ficam os ajustes —
 * por isso a diferença entre as duas telas de rota é só para onde "Sua conta"
 * leva.
 *
 * **As gavetas abrem independentes**, e não uma de cada vez: comparar Aparência
 * com Acessibilidade é a coisa mais provável de se querer fazer aqui (as duas
 * mexem em como a tela parece), e um acordeão que fecha a anterior transformaria
 * isso num vaivém.
 *
 * **Todas começam fechadas.** Fechadas, as quatro cabem na primeira tela sem
 * rolagem — inclusive com a letra em "muito maior" —, e a tela responde de
 * relance à pergunta "o que dá para mexer aqui?". Era exatamente o que a lista
 * corrida não respondia.
 */
export function TelaDeAjustes({ aoAbrirConta }: { aoAbrirConta: () => void }) {
  const cores = useCores();
  const [abertas, setAbertas] = useState<Record<string, boolean>>({});
  const alternar = (chave: string) =>
    setAbertas((atual) => ({ ...atual, [chave]: !atual[chave] }));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela>
        <Txt tipo="titulo">{t('ajustes.titulo')}</Txt>
        <Txt cor="fraco">{t('ajustes.subtitulo')}</Txt>

        <View style={{ gap: espaco.md }}>
          <Gaveta
            titulo={t('ajustes.suaConta')}
            resumo={t('ajustes.textoSuaConta')}
            icone="person-circle-outline"
            aberta={abertas.conta === true}
            onAlternar={() => alternar('conta')}
          >
            {/*
              A conta em si (nome, e-mail, senha, privacidade, sair, excluir)
              continua morando no Perfil, que é uma tela inteira com formulário
              e confirmações. A gaveta é a PORTA: quem veio trocar o tema não
              passa por um formulário no caminho.
            */}
            <TextoCorrido>
              <Txt tipo="legenda" cor="fraco">
                {t('ajustes.textoSuaConta')}
              </Txt>
            </TextoCorrido>
            <Botao
              titulo={t('ajustes.abrirConta')}
              variante="secundario"
              icone="open-outline"
              onPress={aoAbrirConta}
            />
          </Gaveta>

          <Gaveta
            titulo={t('aparencia.titulo')}
            resumo={t('aparencia.resumo')}
            icone="color-palette-outline"
            aberta={abertas.aparencia === true}
            onAlternar={() => alternar('aparencia')}
          >
            <AjusteDeAparencia comMoldura={false} />
          </Gaveta>

          <Gaveta
            titulo={t('acessibilidade.titulo')}
            resumo={t('acessibilidade.resumo')}
            icone="accessibility-outline"
            aberta={abertas.acessibilidade === true}
            onAlternar={() => alternar('acessibilidade')}
          >
            <AjusteDeAcessibilidade />
          </Gaveta>

          <Gaveta
            titulo={t('sobre.titulo')}
            resumo={t('sobre.resumo')}
            icone="information-circle-outline"
            aberta={abertas.sobre === true}
            onAlternar={() => alternar('sobre')}
          >
            <SobreNos />
          </Gaveta>
        </View>
      </Tela>
    </SafeAreaView>
  );
}
