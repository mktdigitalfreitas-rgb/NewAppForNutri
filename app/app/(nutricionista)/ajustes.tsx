import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Botao, Cartao, Tela, Txt } from '@/componentes/base';
import { AjusteDeAparencia } from '@/funcionalidades/aparencia/seletor';
import { RodapeDeVersao } from '@/funcionalidades/conta/rodape-de-versao';
import { t } from '@/i18n';
import { espaco, useCores, useTextoAmpliado } from '@/tema';
import { TextoCorrido } from '@/ui';

/**
 * Configurações do nutricionista — a mesma tela do paciente, outro papel.
 *
 * É deliberado que os dois papéis tenham a MESMA engrenagem, no mesmo canto,
 * com as mesmas seções: uma profissional que atende olhando o app e um
 * paciente que pergunta "onde fica isso?" precisam estar olhando para o mesmo
 * app. O que muda de um lado para o outro são os destinos da barra, não onde
 * ficam os ajustes.
 *
 * O corte entre "sua conta" e "ajustes do app", e por que o Perfil saiu da
 * barra, estão escritos em `app/(paciente)/ajustes.tsx` e em `docs/DESIGN.md`.
 */
export default function AjustesDoNutricionista() {
  const cores = useCores();
  const router = useRouter();
  const { escala } = useTextoAmpliado();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela>
        <Txt tipo="titulo">{t('ajustes.titulo')}</Txt>
        <Txt cor="fraco">{t('ajustes.subtitulo')}</Txt>

        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="secao">{t('ajustes.suaConta')}</Txt>
          <Txt tipo="legenda" cor="fraco">
            {t('ajustes.textoSuaConta')}
          </Txt>
          <Botao
            titulo={t('ajustes.abrirConta')}
            variante="secundario"
            icone="person-circle-outline"
            onPress={() => router.push('/(nutricionista)/perfil')}
          />
        </Cartao>

        <AjusteDeAparencia />

        <Cartao style={{ gap: espaco.md }}>
          <Txt tipo="secao">{t('ajustes.acessibilidade')}</Txt>
          {/*
            Texto longo para em 68 caracteres mesmo no monitor: largura de
            palco não é largura de linha.
          */}
          <TextoCorrido>
            <Txt tipo="legenda" cor="fraco">
              {t('ajustes.textoAcessibilidade')}
            </Txt>
          </TextoCorrido>
          {/*
            O tamanho do texto não é ajustável DENTRO do app de propósito: quem
            precisa dele já o configurou no aparelho, e um segundo controle que
            multiplica o primeiro leva a letra a tamanhos que nenhuma tela
            comporta. O que o app faz é DIZER que acompanha, e mostrar o valor
            em vigor — assim a pessoa sabe que mexeu no lugar certo.
          */}
          <Txt tipo="legenda" cor="apagado">
            {t('ajustes.tamanhoDoTexto', { escala: escala.toFixed(2).replace('.', ',') })}
          </Txt>
        </Cartao>

        <View style={{ gap: espaco.xs }}>
          <RodapeDeVersao />
        </View>
      </Tela>
    </SafeAreaView>
  );
}
