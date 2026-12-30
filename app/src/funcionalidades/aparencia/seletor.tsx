import { View } from 'react-native';
import { Cartao, Linha, Txt } from '@/componentes/base';
import { t } from '@/i18n';
import {
  espaco,
  usePreferenciaDeMovimento,
  usePreferenciaDeTema,
  usePreferenciaDeTransparencia,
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
export function AjusteDeAparencia({ comMoldura = true }: { comMoldura?: boolean } = {}) {
  const tema = usePreferenciaDeTema();
  const movimento = usePreferenciaDeMovimento();
  const transparencia = usePreferenciaDeTransparencia();

  /*
    `comMoldura` existe por causa das gavetas (Rodada 9): dentro de uma
    `<Gaveta/>` o cartão e o título seriam uma moldura dentro da outra, com o
    mesmo texto escrito duas vezes. Fora dela — na galeria, ou em qualquer tela
    que ainda queira a seção solta — nada muda.
  */
  const Moldura = comMoldura ? Cartao : View;

  return (
    <Moldura style={{ gap: espaco.md }}>
      {comMoldura ? <Txt tipo="secao">{t('aparencia.titulo')}</Txt> : null}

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

    </Moldura>
  );
}

/*
  **A seção "Tamanho do texto" saiu daqui (Rodada 9).**

  Ela existia para DIZER em que escala o aparelho estava e onde mudar, já que o
  app não tinha chave própria. Agora tem: o dono pediu, e a chave está na gaveta
  de Acessibilidade, junto com o tamanho dos ícones, o alto contraste e o
  destaque de foco — com a conta que impede a soma de duas ampliações
  (`src/tema/acessibilidade.ts`). Deixar a informação nos dois lugares seria a
  mesma coisa em duas casas, que é o erro que esta tela nasceu corrigindo: uma
  das duas sempre fica para trás quando muda.
*/
