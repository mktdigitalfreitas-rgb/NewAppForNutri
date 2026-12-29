/**
 * Registro de auditoria de acesso ao dado do paciente (achado M6).
 *
 * O que isto responde, e que antes não tinha resposta: **quem leu a ficha de
 * quem, e quando**. `GET /patients/:id/report` devolve o histórico clínico
 * inteiro de uma pessoa, e até esta rodada nada registrava que isso tinha
 * acontecido. Para dado sensível de saúde a LGPD espera esse rastro (art. 37
 * e 46), e sem ele a titular não consegue exercer o direito de saber com quem
 * o dado dela foi compartilhado.
 *
 * ## Onde o registro é escrito, e por que ali
 *
 * Dentro de `owned()` — a função por onde passa **toda** rota de
 * profissional que fala de um paciente — e dentro de `GET /photos/:arquivo`,
 * que é o outro caminho em que a profissional alcança dado de paciente. Nos
 * dois casos o registro vem **depois** de a autorização passar: auditamos
 * acesso concedido, não tentativa recusada (a tentativa recusada é 404 e não
 * revela nem que o paciente existe — gravá-la criaria um índice de "quem
 * tentou qual id", que é informação nova que hoje não existe em lugar nenhum).
 *
 * Escrever dentro de `owned()` é o ponto da decisão: uma rota nova de
 * `/patients/:id*` **não consegue** esquecer de auditar, porque não consegue
 * chegar ao dado sem passar por ali. É a mesma razão pela qual a autorização
 * mora numa função só.
 *
 * ## O que NÃO entra no registro
 *
 * Nome, e-mail, peso, caloria, texto de mensagem, anotação clínica, nome de
 * arquivo de foto: nada disso. Só ids numéricos, o papel, um rótulo de
 * recurso vindo do **molde** da rota (`/patients/:id/report`, nunca o id
 * preenchido pelo cliente) e o verbo HTTP. Um log de auditoria que copia o
 * dado sensível é um segundo vazamento — com a agravante de ser o arquivo que
 * ninguém lembra de proteger.
 *
 * O nome do arquivo da foto é o caso mais tentador e fica de fora de
 * propósito: ele é o que dá acesso à imagem (§4/A2), então copiá-lo para uma
 * tabela a mais aumenta a superfície sem acrescentar nada que o par
 * (paciente, "foto", instante) já não diga.
 *
 * ## Por que a falha de auditoria não derruba a requisição
 *
 * Se o INSERT falhar, a profissional continua atendendo. A escolha é
 * consciente e é a inversa da regra geral deste arquivo ("errar fechado"):
 * aqui errar fechado significa impedir uma consulta clínica porque uma tabela
 * de log está indisponível. O preço é um buraco no rastro, e ele fica
 * visível — a falha vai para o log da aplicação com o motivo.
 */
import type { Db } from '../db/index.js';

/** Rótulos aceitos. Allowlist: o que não está aqui não é gravado. */
const RECURSOS = [
  'ficha',
  'configuracoes',
  'plano',
  'rotina',
  'aderencia',
  'diario',
  'progresso',
  'relatorio',
  'triagem',
  'mensagens',
  'comentario',
  'energia',
  'refeicao',
  'foto',
] as const;

export type RecursoAuditado = (typeof RECURSOS)[number];

/**
 * Traduz o molde da rota para um rótulo de recurso.
 *
 * Recebe `/patients/:id/report` — o **molde**, não o endereço preenchido —
 * então nada vindo do cliente atravessa para o registro. Rota desconhecida
 * cai em `ficha`, que é o rótulo mais genérico: é melhor registrar um acesso
 * com rótulo grosseiro do que não registrar.
 */
export function recursoDaRota(molde: string | undefined): RecursoAuditado {
  const caminho = molde ?? '';
  if (caminho.includes('/settings')) return 'configuracoes';
  if (caminho.includes('/plan')) return 'plano';
  if (caminho.includes('/routine')) return 'rotina';
  if (caminho.includes('/adherence')) return 'aderencia';
  if (caminho.includes('/diary')) return 'diario';
  if (caminho.includes('/progress')) return 'progresso';
  if (caminho.includes('/report')) return 'relatorio';
  if (caminho.includes('/intake')) return 'triagem';
  if (caminho.includes('/messages')) return 'mensagens';
  if (caminho.includes('/comments')) return 'comentario';
  if (caminho.includes('/energy')) return 'energia';
  if (caminho.includes('/meals')) return 'refeicao';
  if (caminho.includes('/photos')) return 'foto';
  return 'ficha';
}

export interface AcessoAuditado {
  actorUserId: number;
  actorRole: string;
  patientId: number;
  recurso: RecursoAuditado;
  /** Verbo HTTP, em maiúsculas. */
  acao: string;
}

/**
 * Grava uma linha de auditoria. Nunca lança.
 *
 * O `aviso` recebe a falha quando houver — na API é o `request.log.error`,
 * para o buraco no rastro não ficar silencioso.
 */
export async function registrarAcesso(
  db: Db,
  acesso: AcessoAuditado,
  aviso?: (erro: unknown) => void,
): Promise<void> {
  if (!RECURSOS.includes(acesso.recurso)) return;
  try {
    await db.run(
      `INSERT INTO access_audit (actor_user_id, actor_role, patient_id, resource, action)
       VALUES (@actorUserId, @actorRole, @patientId, @recurso, @acao)`,
      {
        actorUserId: acesso.actorUserId,
        actorRole: acesso.actorRole,
        patientId: acesso.patientId,
        recurso: acesso.recurso,
        acao: acesso.acao.slice(0, 10).toUpperCase(),
      },
    );
  } catch (erro) {
    aviso?.(erro);
  }
}
