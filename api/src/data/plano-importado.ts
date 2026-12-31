/**
 * A importação de plano no banco: o PDF guardado, o rascunho, e a aprovação
 * que o transforma em plano de verdade.
 *
 * A regra que organiza tudo aqui: **o que a transcrição produz é rascunho, e
 * rascunho não alimenta ninguém.** Nada sai de `plan_imports` para
 * `plan_variants`/`diet_meals` sem alguém chamar `aprovarImportacao`, que é
 * o que a nutricionista aciona depois de revisar.
 */
import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import type { Db } from '../db/index.js';
import type { CabecalhoDoDocumento, AvisoDeConferencia } from '../plano-importado/cabecalho.js';
import type { RascunhoDoPlano, TrechoNaoEntendido } from '../plano-importado/transcrever.js';
import type { ConclusaoDoPlano } from '../plano-importado/conclusao.js';

/**
 * Alguém já aprovou (ou descartou) esta importação enquanto esta aprovação
 * corria. A transação volta atrás inteira e a rota devolve um 400 com a
 * frase — nunca um plano gravado duas vezes.
 */
export class ImportacaoJaResolvida extends Error {
  constructor() {
    super('Esta importação já foi aprovada ou descartada.');
    this.name = 'ImportacaoJaResolvida';
  }
}

export type TipoDeImportacao = 'plano' | 'explicacao';
export type EstadoDaImportacao = 'rascunho' | 'aprovado' | 'descartado';

export interface LinhaDeImportacao {
  id: number;
  patient_id: number;
  nutritionist_id: number;
  kind: TipoDeImportacao;
  status: EstadoDaImportacao;
  file_name: string;
  file_size: number;
  file_sha256: string;
  pages: number;
  header_json: string | null;
  warnings_json: string | null;
  draft_json: string | null;
  unparsed_json: string | null;
  conclusion_json: string | null;
  read_ms: number | null;
  /** Quando os bytes do PDF saíram do banco. Nulo = o arquivo ainda está lá. */
  file_purged_at: string | null;
  created_at: string;
  approved_at: string | null;
  approved_by: number | null;
}

export interface ImportacaoCompleta {
  linha: LinhaDeImportacao;
  cabecalho: CabecalhoDoDocumento | null;
  avisos: AvisoDeConferencia[];
  rascunho: RascunhoDoPlano | null;
  naoEntendido: TrechoNaoEntendido[];
  conclusao: ConclusaoDoPlano | null;
}

const COLUNAS_SEM_O_ARQUIVO = `id, patient_id, nutritionist_id, kind, status, file_name,
  file_size, file_sha256, pages, header_json, warnings_json, draft_json, unparsed_json,
  conclusion_json, read_ms, file_purged_at, created_at, approved_at, approved_by`;

const ler = <T>(texto: string | null): T | null => {
  if (!texto) return null;
  try {
    return JSON.parse(texto) as T;
  } catch {
    return null;
  }
};

export function montarImportacao(linha: LinhaDeImportacao): ImportacaoCompleta {
  return {
    linha,
    cabecalho: ler<CabecalhoDoDocumento>(linha.header_json),
    avisos: ler<AvisoDeConferencia[]>(linha.warnings_json) ?? [],
    rascunho: ler<RascunhoDoPlano>(linha.draft_json),
    naoEntendido: ler<TrechoNaoEntendido[]>(linha.unparsed_json) ?? [],
    conclusao: ler<ConclusaoDoPlano>(linha.conclusion_json),
  };
}

export interface NovaImportacao {
  patientId: number;
  nutritionistId: number;
  kind: TipoDeImportacao;
  fileName: string;
  bytes: Buffer;
  pages: number;
  cabecalho: CabecalhoDoDocumento | null;
  avisos: AvisoDeConferencia[];
  rascunho: RascunhoDoPlano | null;
  naoEntendido: TrechoNaoEntendido[];
  conclusao: ConclusaoDoPlano | null;
  readMs: number;
}

export async function criarImportacao(
  db: Db,
  entrada: NovaImportacao,
): Promise<ImportacaoCompleta> {
  const sha = createHash('sha256').update(entrada.bytes).digest('hex');
  const linha = await db.get<LinhaDeImportacao>(
    `INSERT INTO plan_imports
       (patient_id, nutritionist_id, kind, file_name, file_bytes, file_size, file_sha256,
        pages, header_json, warnings_json, draft_json, unparsed_json, conclusion_json, read_ms)
     VALUES (@patientId, @nutritionistId, @kind, @fileName, @bytes, @size, @sha,
             @pages, @header, @warnings, @draft, @unparsed, @conclusion, @readMs)
     RETURNING ${COLUNAS_SEM_O_ARQUIVO}`,
    {
      patientId: entrada.patientId,
      nutritionistId: entrada.nutritionistId,
      kind: entrada.kind,
      fileName: entrada.fileName,
      bytes: entrada.bytes,
      size: entrada.bytes.length,
      sha,
      pages: entrada.pages,
      header: entrada.cabecalho ? JSON.stringify(entrada.cabecalho) : null,
      warnings: JSON.stringify(entrada.avisos),
      draft: entrada.rascunho ? JSON.stringify(entrada.rascunho) : null,
      unparsed: JSON.stringify(entrada.naoEntendido),
      conclusion: entrada.conclusao ? JSON.stringify(entrada.conclusao) : null,
      readMs: entrada.readMs,
    },
  );
  return montarImportacao(linha!);
}

export async function listarImportacoes(
  db: Db,
  patientId: number,
): Promise<ImportacaoCompleta[]> {
  const linhas = await db.all<LinhaDeImportacao>(
    `SELECT ${COLUNAS_SEM_O_ARQUIVO} FROM plan_imports
      WHERE patient_id = @patientId ORDER BY created_at DESC, id DESC`,
    { patientId },
  );
  return linhas.map(montarImportacao);
}

export async function acharImportacao(
  db: Db,
  patientId: number,
  id: number,
): Promise<ImportacaoCompleta | undefined> {
  const linha = await db.get<LinhaDeImportacao>(
    `SELECT ${COLUNAS_SEM_O_ARQUIVO} FROM plan_imports
      WHERE id = @id AND patient_id = @patientId`,
    { id, patientId },
  );
  return linha ? montarImportacao(linha) : undefined;
}

/**
 * O PDF original, em bytes.
 *
 * Existe para UMA coisa: conferir a transcrição contra a fonte quando ela
 * estiver errada. Por isso ele é guardado, e por isso esta função existe
 * separada das outras — ninguém carrega megabytes sem pedir.
 */
export async function arquivoDaImportacao(
  db: Db,
  patientId: number,
  id: number,
): Promise<
  | { estado: 'ok'; nome: string; bytes: Buffer }
  | { estado: 'expurgado'; nome: string; em: string | null }
  | { estado: 'ausente' }
> {
  const linha = await db.get<{
    file_name: string;
    file_bytes: Buffer | Uint8Array | null;
    file_purged_at: string | null;
  }>(
    `SELECT file_name, file_bytes, file_purged_at FROM plan_imports
      WHERE id = @id AND patient_id = @patientId`,
    { id, patientId },
  );
  if (!linha) return { estado: 'ausente' };
  /**
   * Arquivo expurgado NÃO é "não encontrado".
   *
   * São duas respostas diferentes, e dar a errada manda a pessoa procurar um
   * defeito que não existe: o arquivo saiu de propósito, no prazo, porque é
   * documento de outra pessoa. A linha continua aqui com o rascunho inteiro.
   */
  if (!linha.file_bytes) {
    return { estado: 'expurgado', nome: linha.file_name, em: linha.file_purged_at };
  }
  return { estado: 'ok', nome: linha.file_name, bytes: Buffer.from(linha.file_bytes) };
}

/** Grava a revisão da nutricionista por cima do que a transcrição produziu. */
export async function salvarRascunho(
  db: Db,
  patientId: number,
  id: number,
  rascunho: RascunhoDoPlano,
  conclusao: ConclusaoDoPlano | null,
): Promise<ImportacaoCompleta | undefined> {
  const linha = await db.get<LinhaDeImportacao>(
    `UPDATE plan_imports
        SET draft_json = @draft,
            unparsed_json = @unparsed,
            conclusion_json = COALESCE(@conclusion, conclusion_json)
      WHERE id = @id AND patient_id = @patientId AND status = 'rascunho'
      RETURNING ${COLUNAS_SEM_O_ARQUIVO}`,
    {
      id,
      patientId,
      draft: JSON.stringify(rascunho),
      unparsed: JSON.stringify(rascunho.naoEntendido),
      conclusion: conclusao ? JSON.stringify(conclusao) : null,
    },
  );
  return linha ? montarImportacao(linha) : undefined;
}

/**
 * Descartar APAGA O CONTEÚDO — os bytes do PDF **e o que foi lido dele**.
 *
 * Duas correções, e a segunda é a que importava:
 *
 * **1. Os bytes.** Antes isto só escrevia `status = 'descartado'` e deixava o
 * arquivo no banco, para sempre.
 *
 * **2. O que foi EXTRAÍDO do arquivo.** Depois da primeira correção, os bytes
 * saíam e `header_json` e `draft_json` ficavam — e é neles que mora o dado
 * que identifica alguém: nome completo, idade, profissional que assina,
 * e-mail e telefone no cabeçalho; o plano alimentar inteiro no rascunho.
 * Apagar o continente e guardar o conteúdo não é apagar nada.
 *
 * O caso real é o mais comum do mundo: os arquivos se chamam todos
 * "plano.pdf", a nutricionista pega o errado, vê na tela de conferência que
 * aquele PDF é de outra pessoa e toca "descartar". A pessoa do documento
 * **não é paciente daquele consultório** — não há vínculo, não há consulta,
 * não há finalidade nenhuma, e portanto não há base legal para guardar o dado
 * de saúde dela nem por mais um dia (LGPD art. 15, III e art. 16).
 *
 * O que FICA, de propósito: nome do arquivo, tamanho, impressão digital
 * (sha256), número de páginas, quem importou e quando. É o histórico de que
 * alguém tentou importar aquilo — e é o que permite reconhecer o reenvio do
 * mesmo arquivo. Nada disso descreve a pessoa do documento.
 */
export async function descartarImportacao(
  db: Db,
  patientId: number,
  id: number,
): Promise<boolean> {
  const mexeu = await db.run(
    `UPDATE plan_imports
        SET status = 'descartado',
            file_bytes = NULL,
            file_purged_at = now(),
            header_json = NULL,
            warnings_json = NULL,
            draft_json = NULL,
            unparsed_json = NULL,
            conclusion_json = NULL
      WHERE id = @id AND patient_id = @patientId AND status = 'rascunho'`,
    { id, patientId },
  );
  return mexeu > 0;
}

/**
 * Os RESTOS: linhas que já perderam o arquivo e guardaram o que foi lido dele.
 *
 * Existe por causa do que já está gravado. Enquanto "descartar" apagava só os
 * bytes, toda importação descartada ficou no banco com `header_json` (nome
 * completo, idade, profissional, e-mail, telefone) e `draft_json` (o plano
 * alimentar inteiro) de uma pessoa que pode nem ser paciente do consultório.
 * O conserto do caminho novo não limpa o que o caminho velho deixou — isto
 * limpa, na mesma corrida da manutenção, sem ninguém precisar lembrar.
 *
 * Mexe só em linha que JÁ ESTÁ sem arquivo: é a prova de que ela foi
 * descartada ou de que o prazo dela venceu. Linha com PDF ainda dentro do
 * prazo não é resto, e é o expurgo por data que cuida dela.
 */
export async function limparRestosDeImportacoes(
  db: Db,
  opcoes: { limite?: number } = {},
): Promise<number> {
  return db.run(
    `UPDATE plan_imports
        SET header_json = NULL,
            warnings_json = NULL,
            draft_json = NULL,
            unparsed_json = NULL,
            conclusion_json = NULL
      WHERE id IN (
        SELECT id FROM plan_imports
         WHERE file_bytes IS NULL
           AND (header_json IS NOT NULL
                OR warnings_json IS NOT NULL
                OR draft_json IS NOT NULL
                OR unparsed_json IS NOT NULL
                OR conclusion_json IS NOT NULL)
         ORDER BY id
         LIMIT @teto
      )`,
    { teto: opcoes.limite ?? 200 },
  );
}

/**
 * O PRAZO do PDF: passado ele, os bytes saem, aprovado ou não.
 *
 * O arquivo é guardado por um motivo só — conferir a transcrição contra a
 * fonte quando ela estiver errada —, e essa conferência acontece nos
 * primeiros dias. Depois de meio ano o que resta é um documento de terceiro
 * parado num banco, que é risco sem contrapartida. A manutenção automática
 * chama isto junto com o expurgo das remoções vencidas; não há segundo
 * relógio para alguém esquecer de dar corda.
 */
export async function expurgarPdfsVencidos(
  db: Db,
  opcoes: { dias: number; agora?: Date; limite?: number } = { dias: 180 },
): Promise<number> {
  const agora = opcoes.agora ?? new Date();
  const limite = new Date(agora.getTime() - opcoes.dias * 24 * 60 * 60_000).toISOString();
  /**
   * O prazo leva o CABEÇALHO junto, e o rascunho do que não foi aprovado.
   *
   * O expurgo mexia só nos bytes, e deixava `header_json` — nome completo,
   * idade, profissional, e-mail e telefone da pessoa do documento — parado no
   * banco para sempre. Esse bloco existe para UMA coisa: a tela de
   * conferência dizer "este PDF diz ser de Fulano, 25 anos" antes de alguém
   * aprovar. Passada a aprovação (ou passado meio ano sem ninguém olhar),
   * essa finalidade acabou.
   *
   * **E o rascunho sai junto, aprovado ou não** — ele não é só a lista de
   * comida. Dentro dele vai `linhasDeCabecalho`, que é o topo do documento
   * COPIADO CRU: nome, "IDADE 34 anos", e-mail e telefone, as mesmas linhas
   * do cabeçalho. Poupar `draft_json` "porque o plano aprovado já vive no
   * banco" deixava o dado de identificação de volta, por outra coluna — este
   * teste existe porque foi exatamente o que aconteceu ao escrever isto.
   *
   * O plano EM VIGOR não depende disto: a aprovação copia tudo para
   * `plan_variants`/`diet_meals`, e é de lá que o app lê. O que sai daqui é a
   * cópia de conferência, cuja finalidade acabou.
   */
  return db.run(
    `UPDATE plan_imports
        SET file_bytes = NULL,
            file_purged_at = @agora,
            header_json = NULL,
            draft_json = NULL,
            unparsed_json = NULL,
            conclusion_json = NULL,
            warnings_json = NULL
      WHERE file_bytes IS NOT NULL
        AND id IN (
          SELECT id FROM plan_imports
           WHERE file_bytes IS NOT NULL AND created_at <= @limite
           ORDER BY created_at
           LIMIT @teto
        )`,
    { agora: agora.toISOString(), limite, teto: opcoes.limite ?? 50 },
  );
}

// ---------------------------------------------------------------------------
// A aprovação

export interface VarianteGravada {
  id: number;
  name: string;
  position: number;
  is_default: number;
}

/**
 * Transforma o rascunho em plano de verdade.
 *
 * **Substitui as variantes anteriores que vieram de importação**, e não as
 * acumula: importar o plano novo do mesmo paciente duas vezes não pode
 * deixá-lo com oito variantes e nenhuma pista de qual vale. As variantes
 * antigas são ARQUIVADAS, não apagadas, pelo mesmo motivo de sempre neste
 * sistema — o histórico de quem cumpriu aquela refeição continua de pé.
 *
 * O plano SEM variante (`diet_meals.variant_id IS NULL`), que é o plano
 * montado à mão, não é tocado: são dois caminhos, e quem usa um não perde o
 * outro.
 */
export async function aprovarImportacao(
  db: Db,
  entrada: {
    patientId: number;
    importId: number;
    aprovadoPor: number;
    rascunho: RascunhoDoPlano;
  },
): Promise<VarianteGravada[]> {
  return db.tx(async (tx) => {
    await tx.run(
      `UPDATE plan_variants SET archived_at = now()
        WHERE patient_id = @patientId AND archived_at IS NULL`,
      { patientId: entrada.patientId },
    );

    const gravadas: VarianteGravada[] = [];
    for (const [posicao, variante] of entrada.rascunho.variantes.entries()) {
      const linha = await tx.get<VarianteGravada>(
        `INSERT INTO plan_variants (patient_id, name, position, is_default, source_import_id)
         VALUES (@patientId, @name, @position, @padrao, @importId)
         RETURNING id, name, position, is_default`,
        {
          patientId: entrada.patientId,
          name: variante.nome,
          position: posicao,
          padrao: posicao === 0 ? 1 : 0,
          importId: entrada.importId,
        },
      );
      gravadas.push(linha!);

      for (const [ordem, refeicao] of variante.refeicoes.entries()) {
        const meal = await tx.get<{ id: number }>(
          `INSERT INTO diet_meals (patient_id, variant_id, name, time, description, position)
           VALUES (@patientId, @variantId, @name, @time, @descricao, @position)
           RETURNING id`,
          {
            patientId: entrada.patientId,
            variantId: linha!.id,
            name: refeicao.nome || 'Refeição',
            time: refeicao.horario,
            // As notas vão para `description`, que é o campo de texto livre
            // que o app já mostra. Assim elas aparecem mesmo num aplicativo
            // que ainda não conheça itens.
            descricao: refeicao.notas.length > 0 ? refeicao.notas.join('\n') : null,
            position: ordem,
          },
        );

        let posicaoDoItem = 0;
        for (const secao of refeicao.secoes) {
          for (const item of secao.itens) {
            const gravado = await tx.get<{ id: number }>(
              `INSERT INTO diet_meal_items
                 (meal_id, section, position, free_amount, raw_text, parsed)
               VALUES (@mealId, @secao, @position, @livre, @cru, @entendido)
               RETURNING id`,
              {
                mealId: meal!.id,
                secao: secao.nome,
                position: posicaoDoItem,
                livre: item.semQuantidade ? 1 : 0,
                cru: item.original,
                entendido: item.entendido ? 1 : 0,
              },
            );
            posicaoDoItem += 1;

            for (const [ordemDaOpcao, opcao] of item.opcoes.entries()) {
              await tx.run(
                `INSERT INTO diet_meal_item_options
                   (item_id, position, description, grams, measure, variations)
                 VALUES (@itemId, @position, @descricao, @gramas, @medida, @variacoes)`,
                {
                  itemId: gravado!.id,
                  position: ordemDaOpcao,
                  descricao: opcao.descricao,
                  gramas: opcao.gramas,
                  medida: opcao.medida,
                  variacoes: opcao.variacoes.length > 0 ? opcao.variacoes.join('|') : null,
                },
              );
            }
          }
        }
      }
    }

    /**
     * `AND status = 'rascunho'` dentro da transação é o que fecha a corrida.
     *
     * A rota confere o estado antes (ler-e-depois-escrever), e entre a leitura
     * e a escrita cabe a outra instância: duas aprovações simultâneas da mesma
     * importação arquivavam as variantes duas vezes e gravavam o plano em
     * dobro. Com a condição aqui, a segunda não encontra mais a linha no
     * estado que exige, e a transação inteira volta atrás.
     */
    const tomou = await tx.run(
      `UPDATE plan_imports SET status = 'aprovado', approved_at = now(), approved_by = @quem
        WHERE id = @id AND status = 'rascunho'`,
      { id: entrada.importId, quem: entrada.aprovadoPor },
    );
    if (tomou === 0) throw new ImportacaoJaResolvida();

    return gravadas;
  });
}

export async function salvarConclusao(
  db: Db,
  patientId: number,
  conclusao: ConclusaoDoPlano,
  importId: number | null,
): Promise<void> {
  await db.run(
    `INSERT INTO plan_conclusions
       (patient_id, water_ml, kcal, protein_g, carb_g, fat_g, fiber_g, body,
        source_import_id, updated_at)
     VALUES (@patientId, @agua, @kcal, @proteina, @carbo, @lipidio, @fibra, @corpo,
             @importId, now())
     ON CONFLICT (patient_id) DO UPDATE SET
       water_ml = excluded.water_ml, kcal = excluded.kcal, protein_g = excluded.protein_g,
       carb_g = excluded.carb_g, fat_g = excluded.fat_g, fiber_g = excluded.fiber_g,
       body = excluded.body, source_import_id = excluded.source_import_id,
       updated_at = now()`,
    {
      patientId,
      agua: conclusao.aguaMl,
      kcal: conclusao.kcal,
      proteina: conclusao.proteinaG,
      carbo: conclusao.carboidratoG,
      lipidio: conclusao.lipidioG,
      fibra: conclusao.fibraG,
      corpo: conclusao.paragrafos.join('\n\n'),
      importId,
    },
  );
}

export interface LinhaDeConclusao {
  patient_id: number;
  water_ml: number | null;
  kcal: number | null;
  protein_g: number | null;
  carb_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  body: string | null;
  updated_at: string;
}

export async function lerConclusaoDoPaciente(
  db: Db,
  patientId: number,
): Promise<LinhaDeConclusao | undefined> {
  return db.get<LinhaDeConclusao>(
    'SELECT * FROM plan_conclusions WHERE patient_id = @patientId',
    { patientId },
  );
}

// ---------------------------------------------------------------------------
// Leitura do plano em variantes

export interface OpcaoGravada {
  id: number;
  item_id: number;
  position: number;
  description: string;
  grams: number | null;
  measure: string | null;
  variations: string | null;
}

export interface ItemGravado {
  id: number;
  meal_id: number;
  section: string | null;
  position: number;
  free_amount: number;
  raw_text: string | null;
  parsed: number;
}

export async function listarVariantes(db: Db, patientId: number): Promise<VarianteGravada[]> {
  return db.all<VarianteGravada>(
    `SELECT id, name, position, is_default FROM plan_variants
      WHERE patient_id = @patientId AND archived_at IS NULL
      ORDER BY "position", id`,
    { patientId },
  );
}

export async function itensDasRefeicoes(
  db: Db,
  mealIds: number[],
): Promise<Map<number, Array<ItemGravado & { opcoes: OpcaoGravada[] }>>> {
  const saida = new Map<number, Array<ItemGravado & { opcoes: OpcaoGravada[] }>>();
  if (mealIds.length === 0) return saida;

  const itens = await db.all<ItemGravado>(
    `SELECT * FROM diet_meal_items WHERE meal_id = ANY(@ids) ORDER BY meal_id, "position", id`,
    { ids: mealIds },
  );
  if (itens.length === 0) return saida;

  const opcoes = await db.all<OpcaoGravada>(
    `SELECT * FROM diet_meal_item_options WHERE item_id = ANY(@ids)
      ORDER BY item_id, "position", id`,
    { ids: itens.map((item) => item.id) },
  );
  const porItem = new Map<number, OpcaoGravada[]>();
  for (const opcao of opcoes) {
    const lista = porItem.get(opcao.item_id);
    if (lista) lista.push(opcao);
    else porItem.set(opcao.item_id, [opcao]);
  }

  for (const item of itens) {
    const lista = saida.get(item.meal_id) ?? [];
    lista.push({ ...item, opcoes: porItem.get(item.id) ?? [] });
    saida.set(item.meal_id, lista);
  }
  return saida;
}
