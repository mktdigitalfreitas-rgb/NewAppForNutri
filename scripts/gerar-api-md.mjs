#!/usr/bin/env node
/**
 * Gera `docs/API.md` lendo `api/src/routes/*.ts`.
 *
 * Documentação de API escrita à mão mente em três meses: alguém acrescenta
 * uma rota e esquece o documento. Aqui a lista sai do código, e o `npm run
 * check` reprova quando o arquivo gerado difere do que está versionado — o
 * mesmo truque de `verifica-marca.mjs`.
 *
 *   node scripts/gerar-api-md.mjs            escreve docs/API.md
 *   node scripts/gerar-api-md.mjs --conferir só compara, sai 1 se divergir
 *
 * O que NÃO sai do código: a explicação de cada grupo de rotas, que está no
 * mapa `DESCRICOES` abaixo. É texto humano, e tem de ser mantido por humano.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const PASTA = join(RAIZ, 'api/src/routes');
const DESTINO = join(RAIZ, 'docs/API.md');

/** Quem pode chamar, pelo `preHandler` da rota. */
const GUARDA = {
  requireAuth: 'qualquer sessão',
  requirePatient: 'paciente',
  requireNutritionist: 'nutricionista',
};

const DESCRICOES = {
  'auth.ts': {
    titulo: 'Entrada e conta',
    texto:
      'Criar conta, entrar, trocar senha, consentimento da LGPD e exclusão da conta. ' +
      'O cadastro de paciente exige o Código do Profissional **e** o PIN de 6 dígitos; ' +
      'cinco PINs errados trancam aquele código por 15 minutos.',
  },
  'me.ts': {
    titulo: 'O lado do paciente (`/me`)',
    texto:
      'Tudo que o paciente vê do próprio dado. Nenhuma destas rotas aceita um id de ' +
      'outra pessoa: a ficha sai sempre do token. Quando o nutricionista desliga ' +
      '"mostrar calorias", o campo `kcal` **não sai** da resposta — esconder na tela ' +
      'seria burlável olhando a requisição.',
  },
  'patients.ts': {
    titulo: 'O lado do nutricionista',
    texto:
      'Lista de pacientes, ficha, plano, rotina, aderência, diário, relatório, ' +
      'mensagens, feed e Código do Profissional. Toda rota com `:id` passa por ' +
      '`owned()`, que confere que aquela ficha é deste profissional e grava a leitura ' +
      'no registro de auditoria (LGPD art. 37/46).',
  },
  'foods.ts': {
    titulo: 'Tabela de alimentos',
    texto:
      'Busca na TACO (4ª edição, NEPA/UNICAMP, 2011) carregada por `npm run ' +
      'import:foods`. É o que dá o nutriente de cada item: a IA diz o que é e quantos ' +
      'gramas, a tabela diz o resto.',
  },
  'plano-importado.ts': {
    titulo: 'Importar o plano de um PDF',
    texto:
      'O plano pronto, feito fora do app, lido e transcrito. O resultado é sempre um ' +
      '**rascunho**: ele só entra em vigor em `/aprovar`, depois de a nutricionista ' +
      'revisar. O PDF original fica guardado e sai em `/arquivo`, para conferir a ' +
      'transcrição contra a fonte. O que o documento diz do paciente (nome, idade, ' +
      'profissional que assina) é **conferência** e nunca escreve no cadastro — a ' +
      'resposta avisa quando o nome do PDF não parece o do paciente. PDF cujo miolo é ' +
      'imagem é recusado com `422` e uma frase honesta, nunca transcrito como plano ' +
      'vazio.',
  },
  'photos.ts': {
    titulo: 'Fotos das refeições',
    texto:
      'O endereço **não é público**: exige `Authorization`, e só a dona da foto ou o ' +
      'nutricionista dela recebem o arquivo. Os metadados EXIF (inclusive GPS) são ' +
      'removidos antes de guardar.',
  },
};

const rotas = [];
for (const arquivo of readdirSync(PASTA).filter((n) => n.endsWith('.ts')).sort()) {
  if (arquivo === 'guards.ts' || arquivo === 'presenters.ts') continue;
  const fonte = readFileSync(join(PASTA, arquivo), 'utf8');
  const padrao = /app\.(get|post|put|patch|delete)\(\s*'([^']+)'\s*,?\s*(\{[^}]*\})?/g;
  for (const achado of fonte.matchAll(padrao)) {
    const [, metodo, caminho, opcoes = ''] = achado;
    const guarda = Object.keys(GUARDA).find((g) => opcoes.includes(g));
    rotas.push({
      arquivo,
      metodo: metodo.toUpperCase(),
      caminho,
      quem: guarda ? GUARDA[guarda] : 'pública',
    });
  }
}
// `/health` mora em app.ts porque responde antes de qualquer guarda.
rotas.push({ arquivo: 'app.ts', metodo: 'GET', caminho: '/health', quem: 'pública' });

const porArquivo = new Map();
for (const rota of rotas) {
  const lista = porArquivo.get(rota.arquivo) ?? [];
  lista.push(rota);
  porArquivo.set(rota.arquivo, lista);
}

const ORDEM = [
  'auth.ts',
  'me.ts',
  'patients.ts',
  'plano-importado.ts',
  'foods.ts',
  'photos.ts',
  'app.ts',
];
const linhas = [
  '<!-- GERADO por scripts/gerar-api-md.mjs. Não edite à mão: o `npm run check`',
  '     compara este arquivo com o que sai do código e reprova se divergir.',
  '     Para mudar a descrição de um grupo, edite o mapa DESCRICOES do script. -->',
  '',
  '# API do NutriApp',
  '',
  `**${rotas.length} rotas.** Servidor Fastify em \`api/\`, Postgres (Supabase em produção,`,
  'Postgres embutido em desenvolvimento). Endereço local: `http://localhost:3333`.',
  '',
  '## Como falar com ela',
  '',
  '```bash',
  'curl http://localhost:3333/health',
  '',
  '# entrar e guardar o token',
  'TOKEN=$(curl -s -X POST http://localhost:3333/auth/login \\',
  '  -H "content-type: application/json" \\',
  `  -d '{"email":"nutricionista@exemplo.com","password":"demo1234"}' | sed 's/.*"token":"\\([^"]*\\)".*/\\1/')`,
  '',
  'curl http://localhost:3333/patients -H "Authorization: Bearer $TOKEN"',
  '```',
  '',
  'Tudo é JSON. O token é um JWT de 30 dias, com a época da conta dentro: trocar a',
  'senha derruba as sessões antigas na hora.',
  '',
  '## Erros',
  '',
  'Sempre o mesmo formato, com código estável em `error` e texto para a pessoa em',
  '`message`:',
  '',
  '```json',
  '{ "error": "too_many_requests", "message": "Muitas tentativas com este Código do Profissional. Tente de novo em 15 minuto(s)." }',
  '```',
  '',
  '| estado | quando |',
  '| --- | --- |',
  '| `400 bad_request` | corpo inválido (validado com zod) ou regra de negócio |',
  '| `401 unauthorized` | sem token, token vencido ou sessão revogada |',
  '| `403 forbidden` | papel errado, ou ficha que não é sua |',
  '| `404 not_found` | não existe — ou não existe **para você** |',
  '| `409 conflict` | já existe (e-mail repetido, foto já usada) |',
  '| `429 too_many_requests` | limite de taxa, ou código trancado por PIN errado |',
  '',
  '## As rotas',
  '',
];

for (const arquivo of ORDEM) {
  const lista = porArquivo.get(arquivo);
  if (!lista) continue;
  const info = DESCRICOES[arquivo];
  if (info) {
    linhas.push(`### ${info.titulo}`, '', info.texto, '');
  } else {
    linhas.push('### Saúde do servidor', '');
  }
  linhas.push('| método | caminho | quem pode |', '| --- | --- | --- |');
  for (const rota of lista.sort((a, b) => a.caminho.localeCompare(b.caminho) || a.metodo.localeCompare(b.metodo))) {
    linhas.push(`| \`${rota.metodo}\` | \`${rota.caminho}\` | ${rota.quem} |`);
  }
  linhas.push('');
}

linhas.push(
  '## O que a documentação não substitui',
  '',
  'O corpo exato de cada rota está no esquema zod, dentro do próprio arquivo de rota —',
  'é a única descrição que não pode ficar desatualizada, porque é ela que valida. Para',
  'ver uma rota funcionando de verdade, `api/test/` tem um teste por caminho.',
  '',
);

const conteudo = linhas.join('\n');

if (process.argv.includes('--conferir')) {
  let atual = '';
  try {
    atual = readFileSync(DESTINO, 'utf8');
  } catch {
    console.error('docs/API.md não existe. Rode: node scripts/gerar-api-md.mjs');
    process.exit(1);
  }
  if (atual !== conteudo) {
    console.error('docs/API.md está desatualizado. Rode: node scripts/gerar-api-md.mjs');
    process.exit(1);
  }
  console.log(`docs/API.md em dia (${rotas.length} rotas).`);
} else {
  writeFileSync(DESTINO, conteudo, 'utf8');
  console.log(`docs/API.md gerado com ${rotas.length} rotas.`);
}
