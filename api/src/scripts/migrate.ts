import { config } from '../config.js';
import { loadMigrations, openDatabase, runMigrations } from '../db/index.js';

const db = await openDatabase();
const pending = loadMigrations();
console.log(`Migrações no projeto: ${pending.map((m) => m.version).join(', ') || 'nenhuma'}`);

const applied = await runMigrations(db);
console.log(
  applied.length > 0
    ? `Migrações aplicadas agora: ${applied.join(', ')}`
    : 'Nenhuma migração pendente — banco já está atualizado.',
);
console.log(
  config.databaseUrl
    ? `Banco: ${config.databaseUrl.replace(/:[^:@]*@/, ':***@')}`
    : `Banco: Postgres embutido em ${config.localDbDir} (desenvolvimento local)`,
);
await db.close();
