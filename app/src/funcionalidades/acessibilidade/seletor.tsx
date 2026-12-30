import { View } from 'react-native';
import { Linha, Txt } from '@/componentes/base';
import { t } from '@/i18n';
import { espaco, usePreferenciaDeAcessibilidade } from '@/tema';
import { Chip, TextoCorrido } from '@/ui';

/**
 * Os controles de Acessibilidade — a terceira gaveta da engrenagem.
 *
 * **O pedido, nas palavras do dono:** "na acessibilidade coloque coisas
 * funcionais, tamanho das letras, tamanho dos ícones, assistente por voz, alto
 * contraste, destacar o foco". Quatro são daqui; o assistente por voz é do
 * agente funcional e entra ao lado, na mesma gaveta.
 *
 * **"Coisas funcionais" é o ponto.** O que havia antes era um parágrafo
 * dizendo que o app acompanha o aparelho — verdadeiro, e inútil para quem
 * abriu a tela querendo mexer em algo. Cada controle daqui muda o app no
 * mesmo instante, e a tela em que ele está é a primeira a mostrar o efeito.
 *
 * **O tamanho das letras, que eu tinha recusado.** A recusa da Rodada 6 estava
 * tecnicamente certa: somar a escala do app à do aparelho leva quem já usa
 * 200% para 260%, e aí a pessoa perde conteúdo por ter pedido para ler melhor.
 * O dono pediu assim mesmo, então a chave existe — mas em vez de multiplicar,
 * ela é um PISO da escala combinada, com teto em 2,0. A conta inteira, com
 * tabela de casos, está em `src/tema/acessibilidade.ts` e em `docs/DESIGN.md`.
 *
 * Nenhum `Switch` nativo aqui: os `<Chip/>` nomeiam os dois estados por
 * extenso ("Ligado"/"Desligado"), que é o que um leitor de tela anuncia sem
 * ambiguidade e o que sobrevive ao alto contraste — um interruptor diz o
 * estado só por cor e posição.
 */
export function AjusteDeAcessibilidade() {
  const { valor, definirTexto, definirIcone, definirAltoContraste, definirDestaqueDeFoco, escalaDoSistema, escalaEmVigor } =
    usePreferenciaDeAcessibilidade();

  const porcentagem = (n: number) => n.toFixed(2).replace('.', ',');

  return (
    <View style={{ gap: espaco.xl }}>
      {/* 1. TAMANHO DAS LETRAS */}
      <View style={{ gap: espaco.sm }}>
        <Txt tipo="corpoForte">{t('acessibilidade.texto')}</Txt>
        <Linha gap={espaco.sm} style={{ flexWrap: 'wrap' }}>
          <Chip
            texto={t('acessibilidade.textoDoAparelho')}
            selecionado={valor.texto === 'sistema'}
            onPress={() => definirTexto('sistema')}
          />
          <Chip
            texto={t('acessibilidade.textoMaior')}
            selecionado={valor.texto === 'medio'}
            onPress={() => definirTexto('medio')}
          />
          <Chip
            texto={t('acessibilidade.textoMuitoMaior')}
            selecionado={valor.texto === 'grande'}
            onPress={() => definirTexto('grande')}
          />
        </Linha>
        {/*
          Os DOIS números, e não só um: "em vigor" é o que a tela está usando,
          "no aparelho" é o que o sistema pediu. Quando os dois são iguais, a
          pessoa vê por que mexer aqui não mudou nada — que é a pergunta que
          esta chave inevitavelmente cria.
        */}
        <Txt tipo="legenda" cor="apagado">
          {t('acessibilidade.escalaEmVigor', { escala: porcentagem(escalaEmVigor) })}
        </Txt>
        <Txt tipo="legenda" cor="apagado">
          {t('acessibilidade.escalaDoAparelho', { escala: porcentagem(escalaDoSistema) })}
        </Txt>
        <TextoCorrido>
          <Txt tipo="legenda" cor="fraco">
            {t('acessibilidade.ajudaTexto')}
          </Txt>
        </TextoCorrido>
      </View>

      {/* 2. TAMANHO DOS ÍCONES */}
      <View style={{ gap: espaco.sm }}>
        <Txt tipo="corpoForte">{t('acessibilidade.icone')}</Txt>
        <Linha gap={espaco.sm} style={{ flexWrap: 'wrap' }}>
          <Chip
            texto={t('acessibilidade.iconeNormal')}
            selecionado={valor.icone === 'normal'}
            onPress={() => definirIcone('normal')}
          />
          <Chip
            texto={t('acessibilidade.iconeGrande')}
            selecionado={valor.icone === 'grande'}
            onPress={() => definirIcone('grande')}
          />
          <Chip
            texto={t('acessibilidade.iconeMuitoGrande')}
            selecionado={valor.icone === 'enorme'}
            onPress={() => definirIcone('enorme')}
          />
        </Linha>
        <TextoCorrido>
          <Txt tipo="legenda" cor="fraco">
            {t('acessibilidade.ajudaIcone')}
          </Txt>
        </TextoCorrido>
      </View>

      {/* 3. ALTO CONTRASTE */}
      <View style={{ gap: espaco.sm }}>
        <Txt tipo="corpoForte">{t('acessibilidade.altoContraste')}</Txt>
        <Linha gap={espaco.sm} style={{ flexWrap: 'wrap' }}>
          <Chip
            texto={t('acessibilidade.desligado')}
            selecionado={!valor.altoContraste}
            onPress={() => definirAltoContraste(false)}
          />
          <Chip
            texto={t('acessibilidade.ligado')}
            selecionado={valor.altoContraste}
            onPress={() => definirAltoContraste(true)}
          />
        </Linha>
        <TextoCorrido>
          <Txt tipo="legenda" cor="fraco">
            {t('acessibilidade.ajudaAltoContraste')}
          </Txt>
        </TextoCorrido>
      </View>

      {/* 4. DESTACAR O FOCO */}
      <View style={{ gap: espaco.sm }}>
        <Txt tipo="corpoForte">{t('acessibilidade.destacarFoco')}</Txt>
        <Linha gap={espaco.sm} style={{ flexWrap: 'wrap' }}>
          <Chip
            texto={t('acessibilidade.desligado')}
            selecionado={!valor.destacarFoco}
            onPress={() => definirDestaqueDeFoco(false)}
          />
          <Chip
            texto={t('acessibilidade.ligado')}
            selecionado={valor.destacarFoco}
            onPress={() => definirDestaqueDeFoco(true)}
          />
        </Linha>
        <TextoCorrido>
          <Txt tipo="legenda" cor="fraco">
            {t('acessibilidade.ajudaDestacarFoco')}
          </Txt>
        </TextoCorrido>
      </View>

      <Txt tipo="legenda" cor="apagado">
        {t('acessibilidade.amostra')}
      </Txt>
    </View>
  );
}
