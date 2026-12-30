import { Stack, useRouter } from 'expo-router';
import { Tela } from '@/componentes/base';
import { EmptyState } from '@/ui';
import { t } from '@/i18n';

/**
 * Rota que não existe, na língua e na roupa do app.
 *
 * **O que havia aqui antes: nada.** Sem este arquivo o expo-router desenha a
 * própria tela de erro — "Unmatched Route / Page could not be found", em
 * inglês, fundo branco, tipografia do sistema, nenhum caminho de volta a não
 * ser o botão de voltar do navegador. O fiscal achou isso aberto há muitas
 * rodadas, e é a única tela do app inteiro que não foi desenhada.
 *
 * Ela não é rara como parece: o site publicado tem endereço de verdade, e todo
 * endereço de verdade envelhece. Link antigo em conversa, print com a URL
 * cortada, uma rota que mudou de nome entre duas versões — tudo isso chega
 * aqui. Quem chega está perdido, e o pior que se pode fazer com alguém perdido
 * é falar com ele em outro idioma.
 *
 * Por isso reusa a mesma peça dos outros estados vazios (`EmptyState`, figura
 * "busca"): não é tela de erro, é um estado de ausência com saída — e a saída
 * é `replace`, e não `back`, porque voltar devolveria ao mesmo endereço morto.
 *
 * Sem barra de abas: não se pertence a nenhuma aba quando não se pertence a
 * nenhuma rota.
 */
export default function RotaInexistente() {
  const router = useRouter();

  return (
    <>
      <Stack.Screen options={{ title: t('comum.rotaInexistenteTitulo') }} />
      <Tela comBarraDeAbas={false}>
        <EmptyState
          figura="busca"
          titulo={t('comum.rotaInexistenteTitulo')}
          texto={t('comum.rotaInexistenteTexto')}
          acao={{
            titulo: t('comum.rotaInexistenteAcao'),
            // `replace`: o endereço morto sai do histórico. Com `push`, o botão
            // de voltar do navegador traria a pessoa de volta para cá.
            onPress: () => router.replace('/'),
          }}
        />
      </Tela>
    </>
  );
}
