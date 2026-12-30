import { Platform, View } from 'react-native';
import { Cartao, Linha, Txt } from '@/componentes/base';
import { t } from '@/i18n';
import {
  espaco,
  usePreferenciaDeMovimento,
  usePreferenciaDeTema,
  usePreferenciaDeTransparencia,
  useTextoAmpliado,
} from '@/tema';
import { Chip } from '@/ui';

/**
 * Aparência e conforto visual, para a tela de Perfil.
 *
 * Quatro assuntos: tema, movimento, transparência e tamanho do texto. "Sistema"
 * é o padrão em todos: o aparelho manda até a pessoa dizer o contrário. "Reduzir movimento" é
 * acessibilidade (WCAG 2.3.3) e precisa estar visível no app, não só nas
 * configurações do Android — muita gente não sabe que a opção do sistema
 * existe.
 *
 * Os `<Chip/>` são do designer e já nascem com 44 px de alvo de toque.
 */
export function AjusteDeAparencia() {
  const tema = usePreferenciaDeTema();
  const movimento = usePreferenciaDeMovimento();
  const transparencia = usePreferenciaDeTransparencia();

  return (
    <Cartao style={{ gap: espaco.md }}>
      <Txt tipo="secao">{t('aparencia.titulo')}</Txt>

      <View style={{ gap: espaco.sm }}>
        <Txt tipo="legenda" cor="fraco">{t('aparencia.tema')}</Txt>
        <Linha gap={espaco.sm} style={{ flexWrap: 'wrap' }}>
          <Chip
            texto={t('aparencia.sistema')}
            selecionado={tema.preferencia === 'sistema'}
            onPress={() => tema.definirPreferencia('sistema')}
          />
          <Chip
            texto={t('aparencia.claro')}
            selecionado={tema.preferencia === 'claro'}
            onPress={() => tema.definirPreferencia('claro')}
          />
          <Chip
            texto={t('aparencia.escuro')}
            selecionado={tema.preferencia === 'escuro'}
            onPress={() => tema.definirPreferencia('escuro')}
          />
        </Linha>
      </View>

      <View style={{ gap: espaco.sm }}>
        <Txt tipo="legenda" cor="fraco">{t('aparencia.movimento')}</Txt>
        <Linha gap={espaco.sm} style={{ flexWrap: 'wrap' }}>
          <Chip
            texto={t('aparencia.sistema')}
            selecionado={movimento.preferencia === 'sistema'}
            onPress={() => movimento.definirPreferencia('sistema')}
          />
          <Chip
            texto={t('aparencia.movimentoNormal')}
            selecionado={movimento.preferencia === 'normal'}
            onPress={() => movimento.definirPreferencia('normal')}
          />
          <Chip
            texto={t('aparencia.movimentoReduzido')}
            selecionado={movimento.preferencia === 'reduzido'}
            onPress={() => movimento.definirPreferencia('reduzido')}
          />
        </Linha>
        <Txt tipo="legenda" cor="apagado">{t('aparencia.ajudaMovimento')}</Txt>
      </View>

      {/*
        Terceira chave de conforto visual (Rodada 5): o vidro.

        Ela existe por dois motivos. O primeiro é a pessoa: quem acha a
        translucidez cansativa, ou tem um aparelho mais simples, conserta o app
        aqui sem ir aos ajustes do sistema. O segundo é honestidade de
        engenharia: o desfoque é a única coisa deste design capaz de custar
        quadro, e uma funcionalidade dessas precisa ter interruptor à mão.
      */}
      <View style={{ gap: espaco.sm }}>
        <Txt tipo="legenda" cor="fraco">{t('aparencia.transparencia')}</Txt>
        {/*
          DUAS opções, e não três (Rodada 6).

          Eram Sistema / Com vidro / Sem vidro, e as duas primeiras faziam a
          mesma coisa: a preferência só era consultada para "Sem vidro". Três
          rótulos com dois comportamentos é pior do que dois rótulos honestos —
          e não há um terceiro comportamento defensável, porque ele teria de
          passar por cima de "Reduzir transparência" do aparelho ou do piso de
          fps. O porquê está em `src/tema/decisao-do-vidro.ts`.
        */}
        <Linha gap={espaco.sm} style={{ flexWrap: 'wrap' }}>
          <Chip
            texto={t('aparencia.sistema')}
            selecionado={transparencia.preferencia === 'sistema'}
            onPress={() => transparencia.definirPreferencia('sistema')}
          />
          <Chip
            texto={t('aparencia.transparenciaOpaca')}
            selecionado={transparencia.preferencia === 'opaco'}
            onPress={() => transparencia.definirPreferencia('opaco')}
          />
        </Linha>
        <Txt tipo="legenda" cor="apagado">{t('aparencia.ajudaTransparencia')}</Txt>
        {transparencia.motivo === 'fps' ? (
          <Txt tipo="legenda" cor="apagado">{t('aparencia.vidroDesligadoPorFps')}</Txt>
        ) : null}
      </View>

      <TamanhoDoTexto />
    </Cartao>
  );
}

/**
 * Tamanho do texto — a terceira preocupação de conforto visual.
 *
 * **Por que não há chave aqui.** A proposta previa uma chave de "texto maior"
 * no app. Ela não entra, e o motivo é técnico e honesto: multiplicar a escala
 * do aparelho pela escala do app soma duas ampliações, e é assim que leiaute
 * quebra — a pessoa que já pôs 200% no sistema receberia 260% e perderia
 * conteúdo em vez de ganhar. O que o app deve fazer é ACOMPANHAR o aparelho, e
 * isso agora tem teto por papel de texto (`src/tema/tipografia.ts`).
 *
 * Então esta seção faz três coisas, todas verificáveis: diz em que escala o
 * aparelho está, mostra uma amostra no tamanho real, e diz onde se muda.
 */
function TamanhoDoTexto() {
  const { escala } = useTextoAmpliado();
  const porcentagem = `${Math.round(escala * 100)}%`;

  return (
    <View style={{ gap: espaco.sm }}>
      <Txt tipo="legenda" cor="fraco">{t('aparencia.texto')}</Txt>
      {/*
        Na web o React Native devolve `fontScale` sempre 1 (ver
        `useTextoAmpliado`). A linha afirmaria "o seu aparelho está com o texto
        em 100%" para quem está com 150% no navegador — e uma informação de
        acessibilidade que mente é pior do que a ausência dela. A amostra
        abaixo continua: ela mostra o tamanho real, que no navegador é o único
        jeito honesto de responder à mesma pergunta.
      */}
      {Platform.OS === 'web' ? null : (
        <Txt tipo="legenda" cor="apagado">
          {t('aparencia.textoEscalaAtual', { escala: porcentagem })}
        </Txt>
      )}
      {/*
        A amostra é o próprio texto do app, nos papéis que mais aparecem: quem
        aumentou a fonte vê aqui, sem sair da tela, o que vai encontrar nas
        outras. Sem `tetoDeTexto`: a amostra tem de mostrar o teto de verdade.
      */}
      <View style={{ gap: espaco.hair }}>
        <Txt tipo="secao">{t('aparencia.textoAmostraTitulo')}</Txt>
        <Txt tipo="corpo" cor="fraco">{t('aparencia.textoAmostraCorpo')}</Txt>
      </View>
      <Txt tipo="legenda" cor="apagado">{t('aparencia.ajudaTexto')}</Txt>
    </View>
  );
}
