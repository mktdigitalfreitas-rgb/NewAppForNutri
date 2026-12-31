/**
 * A foto do perfil.
 *
 * ===========================================================================
 * Ela fica NO APARELHO, e isso é uma decisão, não um esquecimento
 * ===========================================================================
 *
 * A API não tem rota de foto de perfil: `PATCH /auth/profile` aceita nome e
 * e-mail, e nada mais. Havia duas saídas, e a segunda seria pior:
 *
 *  1. guardar a foto no aparelho e dizer isso;
 *  2. pedir ao outro engenheiro uma rota nova, com armazenamento, remoção
 *     na exclusão de conta (LGPD), limite de tamanho, limpeza de EXIF — a
 *     mesma lista que a foto de refeição exigiu — e deixar a tela sem foto
 *     até lá.
 *
 * Retrato no perfil é enfeite com valor afetivo, não dado clínico. Trocar
 * de celular e perder a foto é um preço pequeno; uma rota de imagem feita às
 * pressas num sistema com dado de saúde é um preço grande. A escolha está em
 * `docs/DECISOES.md`, e o texto da tela não promete o que não entrega: ele
 * diz que a foto fica neste aparelho.
 *
 * O arquivo é COPIADO para a pasta de documentos do app: o endereço que o
 * seletor devolve aponta para um cache do sistema, que some sem avisar, e a
 * foto voltaria a ser um retângulo cinza dias depois.
 */
import { Directory, File, Paths } from 'expo-file-system';
import { gravarGuardado, lerGuardado } from '@/estado/guardado';

const PASTA = 'retrato';

export function chaveDoRetrato(usuarioId: number): string {
  return `perfil.retrato.v1.${usuarioId}`;
}

/** O endereço da foto guardada, ou `null`. */
export async function lerRetrato(usuarioId: number): Promise<string | null> {
  const guardado = await lerGuardado<{ uri: string }>(chaveDoRetrato(usuarioId));
  if (!guardado?.uri) return null;
  try {
    // Arquivo apagado por fora (limpeza do sistema, troca de aparelho) não
    // pode virar uma imagem quebrada: vale como "sem foto".
    return new File(guardado.uri).exists ? guardado.uri : null;
  } catch {
    return null;
  }
}

/**
 * Copia a imagem escolhida para dentro do app e guarda o endereço.
 *
 * O nome do arquivo leva o instante da gravação: sobrescrever sempre o mesmo
 * nome faz o `<Image/>` continuar mostrando a foto antiga, porque o endereço
 * não mudou e o cache de imagem é por endereço.
 */
export async function gravarRetrato(usuarioId: number, origem: string): Promise<string> {
  const pasta = new Directory(Paths.document, PASTA);
  if (!pasta.exists) pasta.create({ intermediates: true });

  const extensao = new File(origem).extension || '.jpg';
  const destino = new File(pasta, `retrato-${usuarioId}-${Date.now()}${extensao}`);
  new File(origem).copy(destino);

  const anterior = await lerRetrato(usuarioId);
  await gravarGuardado(chaveDoRetrato(usuarioId), { uri: destino.uri });
  if (anterior && anterior !== destino.uri) apagarArquivo(anterior);
  return destino.uri;
}

export async function removerRetrato(usuarioId: number): Promise<void> {
  const atual = await lerRetrato(usuarioId);
  await gravarGuardado(chaveDoRetrato(usuarioId), { uri: null });
  if (atual) apagarArquivo(atual);
}

function apagarArquivo(uri: string): void {
  try {
    const arquivo = new File(uri);
    if (arquivo.exists) arquivo.delete();
  } catch {
    // Não poder apagar a foto antiga não impede a nova de valer.
  }
}
