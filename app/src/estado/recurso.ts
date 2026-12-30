import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ErroDeRede } from '@/api/cliente';
import { gravarGuardado, lerGuardado } from './guardado';
import { controleDePrimeiraCarga } from './primeira-carga';
import { useSessao, useTrataErro } from './sessao';

/**
 * Carregar algo da API, com os quatro estados que toda tela precisa.
 *
 * Existe para que nenhuma tela escreva de novo os mesmos quatro `useState` —
 * e, principalmente, para que o tratamento de sessão expirada seja igual em
 * todas: `useTrataErro` leva de volta para a entrada quando a API responde
 * 401, em vez de a tela mostrar "sessão expirada" sem saída.
 *
 * Recarrega ao voltar o foco, porque é o caso real de uso: o paciente registra
 * uma refeição, volta para "Hoje", e o número tem de estar lá.
 */
export function useRecurso<T>(buscar: () => Promise<T>) {
  const trataErro = useTrataErro();
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);

  const executar = useCallback(
    async (modo: 'inicial' | 'atualizacao') => {
      if (modo === 'atualizacao') setAtualizando(true);
      try {
        const resultado = await buscar();
        setDados(resultado);
        setErro(null);
      } catch (e) {
        setErro(trataErro(e));
      } finally {
        setCarregando(false);
        setAtualizando(false);
      }
    },
    [buscar, trataErro],
  );

  // Montar é também receber o foco: sem este controle os dois efeitos abaixo
  // disparavam juntos e TODO pedido saía em duplicata. Ver `primeira-carga.ts`.
  const primeiraCarga = useRef(controleDePrimeiraCarga<typeof executar>());

  useEffect(() => {
    primeiraCarga.current.carregou(executar);
    void executar('inicial');
  }, [executar]);

  useFocusEffect(
    useCallback(() => {
      if (!primeiraCarga.current.deveAtualizarAoFocar(executar)) return;
      // Sem `carregando`: voltar o foco não deve apagar a tela que já está
      // desenhada para mostrar um indicador de carregamento.
      void executar('atualizacao');
    }, [executar]),
  );

  const recarregar = useCallback(() => executar('atualizacao'), [executar]);

  return { dados, erro, carregando, atualizando, recarregar };
}

/**
 * Carregar algo da API **que também fica guardado no aparelho**.
 *
 * É a fundação da spec 02 ("o plano nunca pode sumir por falta de internet").
 * A diferença para `useRecurso` é a ordem: primeiro o que já está no aparelho,
 * depois a rede. Assim a tela nunca mostra indicador de carregamento em cima
 * de conteúdo que já existe — e, sem rede, mostra o conteúdo com a data em vez
 * de uma mensagem de erro.
 *
 * Regras que valem para todo uso deste hook:
 *
 *  - o cache guarda **exatamente** o que a API mandou, nunca mais do que isso.
 *    Com `show_calories` desligada a API já omite o número, e o cache herda a
 *    omissão: ele não pode virar a brecha que vaza número para quem optou por
 *    não ver;
 *  - a chave é versionada (`v1`) — mudança de formato invalida em vez de
 *    quebrar a tela;
 *  - a chave leva o id do usuário: nenhum dado de alguém aparece para outro;
 *  - sessão expirada **não** apaga o cache. Ao voltar, o plano está lá.
 */
export function useRecursoComCache<T>(chave: string, buscar: () => Promise<T>) {
  const trataErro = useTrataErro();
  const { usuario } = useSessao();
  const [dados, setDados] = useState<T | null>(null);
  const [origem, setOrigem] = useState<'cache' | 'rede' | null>(null);
  const [guardadoEm, setGuardadoEm] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [semRede, setSemRede] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);

  const chaveCompleta = usuario ? `${chave}.v1.${usuario.id}` : null;

  const executar = useCallback(
    async (modo: 'inicial' | 'atualizacao') => {
      if (!chaveCompleta) return;
      if (modo === 'atualizacao') setAtualizando(true);

      if (modo === 'inicial') {
        const guardado = await lerGuardado<{ guardadoEm: string; dados: T }>(chaveCompleta);
        if (guardado) {
          setDados(guardado.dados);
          setGuardadoEm(guardado.guardadoEm);
          setOrigem('cache');
          // Já há o que mostrar: a tela sai do estado de carregamento agora,
          // e a busca na rede segue em paralelo.
          setCarregando(false);
        }
      }

      try {
        const resultado = await buscar();
        const agora = new Date().toISOString();
        setDados(resultado);
        setOrigem('rede');
        setGuardadoEm(agora);
        setErro(null);
        setSemRede(false);
        await gravarGuardado(chaveCompleta, { guardadoEm: agora, dados: resultado });
      } catch (e) {
        const mensagem = trataErro(e);
        setSemRede(e instanceof ErroDeRede);
        // Com cache na tela, o erro não vira aviso vermelho: a tarja de
        // "mostrando a versão de <data>" já conta a verdade, e apagar o
        // conteúdo seria exatamente o defeito que esta função conserta.
        setErro(mensagem);
      } finally {
        setCarregando(false);
        setAtualizando(false);
      }
    },
    [buscar, chaveCompleta, trataErro],
  );

  // Mesmo controle do `useRecurso`: o foco da montagem não repete o pedido.
  const primeiraCarga = useRef(controleDePrimeiraCarga<typeof executar>());

  useEffect(() => {
    primeiraCarga.current.carregou(executar);
    void executar('inicial');
  }, [executar]);

  useFocusEffect(
    useCallback(() => {
      if (!primeiraCarga.current.deveAtualizarAoFocar(executar)) return;
      void executar('atualizacao');
    }, [executar]),
  );

  const recarregar = useCallback(() => executar('atualizacao'), [executar]);

  return {
    dados,
    origem,
    guardadoEm,
    erro,
    /** `true` quando a falha foi de rede, e não de regra de negócio. */
    semRede,
    carregando,
    atualizando,
    recarregar,
  };
}
