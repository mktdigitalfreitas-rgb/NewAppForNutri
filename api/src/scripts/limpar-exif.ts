/**
 * Tira o EXIF (inclusive o GPS) das fotos que já estavam guardadas.
 *
 *   npx tsx src/scripts/limpar-exif.ts            # só conta, NÃO altera nada
 *   npx tsx src/scripts/limpar-exif.ts --aplicar  # reescreve as fotos
 *
 * ## O que ele faz, em português
 *
 * Toda foto nova já entra sem metadado desde a Rodada 2. As fotos que foram
 * enviadas ANTES disso continuam com o que o celular gravou dentro delas —
 * e um celular grava, entre outras coisas, **a coordenada de onde a foto foi
 * tirada**. Como a refeição costuma ser fotografada em casa, isso é o
 * endereço do paciente guardado junto da imagem, sem que ninguém precise
 * dele para nada.
 *
 * Este script percorre as fotos que o banco conhece, retira esses
 * metadados e grava a imagem de volta. **A imagem em si não muda**: nenhum
 * pixel é recomprimido, nada é apagado, nada fica com qualidade pior. O que
 * sai é só a etiqueta invisível.
 *
 * ## Como usar com segurança
 *
 * 1. Rode primeiro **sem** `--aplicar`. Ele não escreve nada e mostra
 *    quantas fotos têm metadado.
 * 2. Tenha uma cópia do bucket antes de aplicar (o painel do Supabase
 *    permite baixar). Este script não apaga nada, mas cópia é cópia.
 * 3. Rode com `--aplicar`. Pode rodar de novo quantas vezes quiser: o que
 *    já está limpo é apenas contado.
 *
 * Ele usa as mesmas variáveis de ambiente da API (`DATABASE_URL`,
 * `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`).
 * Sem elas, trabalha no banco e nas fotos locais de desenvolvimento.
 */
import { createPhotoStorage } from '../lib/photos.js';
import { limparMetadadosDasFotos } from '../security/limpeza-exif.js';
import { openDatabase } from '../db/index.js';

const aplicar = process.argv.includes('--aplicar');

const db = await openDatabase();
const storage = createPhotoStorage();

console.log(
  aplicar
    ? `Limpando metadados das fotos (destino: ${storage.kind}). Isto ALTERA os arquivos.`
    : `Conferindo as fotos (destino: ${storage.kind}). Nada será alterado — use --aplicar para alterar.`,
);

const relatorio = await limparMetadadosDasFotos(db, storage, {
  aplicar,
  aoAndar: (feitos, total) => {
    if (feitos % 25 === 0 || feitos === total) console.log(`  ${feitos}/${total}`);
  },
});

console.log('');
console.log(`Fotos registradas no banco: ${relatorio.total}`);
console.log(`  já estavam limpas:        ${relatorio.limpos}`);
console.log(`  tinham metadado:          ${relatorio.comMetadado}`);
console.log(`  reescritas agora:         ${relatorio.reescritos}`);
console.log(`  não estavam no armazenamento: ${relatorio.ausentes}`);
console.log(`  não deu para tratar:      ${relatorio.falhas}`);
if (relatorio.reescritos > 0) {
  console.log(`  bytes de metadado removidos: ${relatorio.bytesRemovidos}`);
}
if (!aplicar && relatorio.comMetadado > 0) {
  console.log('');
  console.log(`Para remover de verdade: npx tsx src/scripts/limpar-exif.ts --aplicar`);
}

await db.close();
