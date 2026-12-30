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
 * Configurações — a tela da engrenagem.
 *
 * **O que ela resolve, além do pedido.** Com a Conversa de volta à barra, a
 * barra teria cinco itens; e com uma tela de "Configurações" ao lado de uma de
 * "Perfil" haveria duas casas para a mesma coisa — em muitos apps elas SÃO a
 * mesma tela. O corte foi por função, não por nome:
 *
 *  - **"Sua conta"** (nome, e-mail, senha, privacidade, sair, excluir) é dado
 *    da pessoa, mora no Perfil, e é coisa que se abre três ou quatro vezes por
 *    ano. Não merece um quarto da barra de navegação; merece ser o primeiro
 *    item daqui.
 *  - **"Ajustes do app"** (tema, movimento, transparência, acessibilidade) é
 *    como o app se comporta neste aparelho. Vive aqui, que é onde todo mundo
 *    procura quando vê uma engrenagem.
 *
 * O ajuste de aparência SAIU do Perfil quando chegou aqui: a mesma coisa em
 * dois lugares é a definição de interface que confunde, e uma das duas sempre
 * fica para trás quando muda.
 */
export default function Ajustes() {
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
            onPress={() => router.push('/(paciente)/perfil')}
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
