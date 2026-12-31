import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { API_URL } from '@/api/config';

/**
 * Abrir o PDF original de uma importação.
 *
 * **Por que não é um link.** `GET /patients/:id/plan-imports/:id/arquivo`
 * EXIGE `Authorization` — o arquivo é o plano alimentar de uma pessoa, e um
 * endereço público seria o vazamento mais bobo possível. Então não dá para
 * jogar a URL num `Linking.openURL`: o visualizador do sistema não manda
 * cabeçalho nenhum e receberia 401.
 *
 * Os dois caminhos:
 *
 *  - **celular**: baixa com o cabeçalho para a pasta de cache e pede ao
 *    sistema para pré-visualizar o arquivo local;
 *  - **web**: busca com `fetch`, vira `blob:` e abre numa aba.
 *
 * O servidor devolve este arquivo com `content-security-policy: default-src
 * 'none'; sandbox` porque é um PDF de terceiro, e PDF executa JavaScript.
 * Essa proteção vale para o visualizador do navegador; no celular, quem abre
 * é o aplicativo de PDF do sistema, fora do nosso alcance — e é por isso que
 * o arquivo baixado vai para o CACHE, que o sistema limpa, e não para um
 * lugar permanente do app.
 */
export async function abrirPdfDaImportacao(
  patientId: string | number,
  importId: number,
  token: string | null,
): Promise<void> {
  if (!token) throw new Error('Sem sessão.');
  const url = `${API_URL}/patients/${patientId}/plan-imports/${importId}/arquivo`;

  if (Platform.OS === 'web') {
    const resposta = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!resposta.ok) throw new Error('Não conseguimos abrir o arquivo.');
    const blob = await resposta.blob();
    const endereco = URL.createObjectURL(blob);
    window.open(endereco, '_blank', 'noopener,noreferrer');
    // Revogar na hora cancelaria a aba que acabou de abrir; um minuto é mais
    // do que o navegador precisa para ler o blob.
    setTimeout(() => URL.revokeObjectURL(endereco), 60_000);
    return;
  }

  const pasta = new Directory(Paths.cache, 'planos-importados');
  if (!pasta.exists) pasta.create({ intermediates: true });
  const destino = new File(pasta, `plano-${importId}.pdf`);
  if (destino.exists) destino.delete();
  const baixado = await File.downloadFileAsync(url, destino, {
    headers: { Authorization: `Bearer ${token}` },
  });
  await baixado.preview({ mimeType: 'application/pdf' });
}
