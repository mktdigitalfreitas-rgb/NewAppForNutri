import { View } from 'react-native';
import { Cartao, Linha, Txt } from '@/componentes/base';
import { t } from '@/i18n';
import { espaco, usePreferenciaDeMovimento, usePreferenciaDeTema } from '@/tema';
import { Chip } from '@/ui';

/**
 * Ajuste de aparência, para a tela de Perfil.
 *
 * Duas escolhas, três opções cada, com "Sistema" como padrão em ambas: o
 * aparelho manda até a pessoa dizer o contrário. "Reduzir movimento" é
 * acessibilidade (WCAG 2.3.3) e precisa estar visível no app, não só nas
 * configurações do Android — muita gente não sabe que a opção do sistema
 * existe.
 *
 * Os `<Chip/>` são do designer e já nascem com 44 px de alvo de toque.
 */
export function AjusteDeAparencia() {
  const tema = usePreferenciaDeTema();
  const movimento = usePreferenciaDeMovimento();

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
    </Cartao>
  );
}
