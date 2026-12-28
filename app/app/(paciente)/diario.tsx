import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Image, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { API_URL } from '@/api/config';
import { chamarApi } from '@/api/cliente';
import type { Refeicao } from '@/api/tipos';
import { Aviso, Botao, Carregando, Cartao, Linha, Tela, Txt, Vazio } from '@/componentes/base';
import { ListaDeItens } from '@/componentes/nutrientes';
import { useRecurso } from '@/estado/recurso';
import { useToken } from '@/estado/sessao';
import { dataRelativa, horaDe, inteiro, somarDias, hoje } from '@/formato';
import { t } from '@/i18n';
import { espaco, raio, useCores } from '@/tema';

interface Resposta {
  from: string;
  to: string;
  meals: Refeicao[];
}

/**
 * O diário: o que foi registrado, agrupado por dia.
 *
 * As fotos vêm por `/photos/:arquivo`, que exige sessão — o endereço não é
 * público. Por isso o `Image` leva o cabeçalho de autorização: sem ele a
 * imagem volta 401 e aparece em branco.
 */
export default function Diario() {
  const cores = useCores();
  const router = useRouter();
  const token = useToken();

  const ate = hoje();
  const de = somarDias(ate, -29);

  const buscar = useCallback(
    () => chamarApi<Resposta>(`/me/diary?from=${de}&to=${ate}`, { token }),
    [token, de, ate],
  );
  const { dados, erro, carregando, atualizando, recarregar } = useRecurso(buscar);

  const porDia = useMemo(() => {
    const mapa = new Map<string, Refeicao[]>();
    for (const refeicao of dados?.meals ?? []) {
      const lista = mapa.get(refeicao.date) ?? [];
      lista.push(refeicao);
      mapa.set(refeicao.date, lista);
    }
    return [...mapa.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [dados]);

  if (carregando) return <Carregando />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }} edges={['top']}>
      <Tela atualizando={atualizando} onAtualizar={recarregar}>
        <Linha style={{ justifyContent: 'space-between' }}>
          <Txt tipo="titulo">{t('diario.titulo')}</Txt>
          <Botao
            titulo={t('diario.registrar')}
            icone="add"
            onPress={() => router.push('/(paciente)/registrar')}
          />
        </Linha>

        {erro ? <Aviso texto={erro} /> : null}

        {porDia.length === 0 ? (
          <Vazio
            icone="book-outline"
            titulo={t('diario.nadaRegistrado')}
            texto={t('diario.textoNadaRegistrado')}
            acao={{ titulo: t('diario.registrarAgora'), onPress: () => router.push('/(paciente)/registrar') }}
          />
        ) : (
          porDia.map(([data, refeicoes]) => (
            <View key={data} style={{ gap: espaco.md }}>
              <Txt tipo="secao">{dataRelativa(data)}</Txt>
              {refeicoes.map((refeicao) => (
                <Cartao key={refeicao.id} style={{ gap: espaco.md }}>
                  <Linha style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Txt tipo="corpoForte">{refeicao.title}</Txt>
                      <Linha gap={espaco.sm}>
                        <Txt tipo="legenda" cor="apagado">
                          {refeicao.time ?? horaDe(refeicao.createdAt)}
                        </Txt>
                        {refeicao.origin === 'photo_ai' ? (
                          <Linha gap={2}>
                            <Ionicons name="camera" size={12} color={cores.textoApagado} />
                            <Txt tipo="legenda" cor="apagado">{t('diario.porFoto')}</Txt>
                          </Linha>
                        ) : null}
                      </Linha>
                    </View>
                    {refeicao.kcal !== undefined ? (
                      <Txt tipo="corpoForte" cor="fraco">{inteiro(refeicao.kcal)} kcal</Txt>
                    ) : null}
                  </Linha>

                  {refeicao.photoFile ? (
                    <Image
                      source={{
                        uri: `${API_URL}/photos/${refeicao.photoFile}`,
                        headers: { Authorization: `Bearer ${token}` },
                      }}
                      style={{ width: '100%', height: 160, borderRadius: raio.sm }}
                      resizeMode="cover"
                    />
                  ) : null}

                  <ListaDeItens
                    itens={refeicao.items}
                    mostrarNutrientes={refeicao.kcal !== undefined}
                  />

                  {refeicao.comments.length > 0 ? (
                    <View style={{ gap: espaco.sm }}>
                      {refeicao.comments.map((comentario) => (
                        <Linha
                          key={comentario.id}
                          gap={espaco.sm}
                          style={{
                            backgroundColor:
                              comentario.authorRole === 'nutritionist'
                                ? cores.principalFraco
                                : cores.neutroFraco,
                            borderRadius: raio.sm,
                            padding: espaco.sm,
                            alignItems: 'flex-start',
                          }}
                        >
                          <Txt>{comentario.emoji ?? '💬'}</Txt>
                          <View style={{ flex: 1, gap: 2 }}>
                            {comentario.body ? (
                              <Txt tipo="legenda">{comentario.body}</Txt>
                            ) : null}
                            <Txt tipo="legenda" cor="apagado">
                              {comentario.authorRole === 'nutritionist'
                                ? t('diario.doSeuNutricionista')
                                : t('diario.voce')}
                            </Txt>
                          </View>
                        </Linha>
                      ))}
                    </View>
                  ) : null}
                </Cartao>
              ))}
            </View>
          ))
        )}
      </Tela>
    </SafeAreaView>
  );
}
