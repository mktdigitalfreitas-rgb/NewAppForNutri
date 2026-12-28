import { createContext } from 'react';

/**
 * Os dois contextos de override do tema, isolados num arquivo sem dependência.
 *
 * Por que um arquivo só para isto: `cores.ts` precisa LER o contexto e
 * `provedor.tsx` precisa ESCREVER nele, mas o provedor também importa `cores`.
 * Com o contexto aqui, a dependência vira uma árvore (`contexto` ←
 * `cores`/`movimento` ← `provedor`) em vez de um ciclo.
 *
 * Valor `null` significa "não há provedor": cada hook cai na preferência do
 * SISTEMA. É o que mantém as 31 telas existentes funcionando sem provedor
 * nenhum na árvore.
 */

export type NomeDeTema = 'claro' | 'escuro';

/** `'sistema'` segue o aparelho; os outros dois são escolha manual da pessoa. */
export type PreferenciaDeTema = NomeDeTema | 'sistema';

/** Tema resolvido, imposto por `<ProvedorDeTema/>`. `null` = seguir o sistema. */
export const ContextoDeTema = createContext<NomeDeTema | null>(null);

/** `'sistema'` segue a configuração de acessibilidade do aparelho. */
export type PreferenciaDeMovimento = 'sistema' | 'normal' | 'reduzido';

/** Flag de movimento reduzido imposta. `null` = seguir o sistema. */
export const ContextoDeMovimento = createContext<boolean | null>(null);
