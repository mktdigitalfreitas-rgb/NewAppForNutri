import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTrataErro } from './sessao';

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

  useEffect(() => {
    void executar('inicial');
  }, [executar]);

  useFocusEffect(
    useCallback(() => {
      // Sem `carregando`: voltar o foco não deve apagar a tela que já está
      // desenhada para mostrar um indicador de carregamento.
      void executar('atualizacao');
    }, [executar]),
  );

  const recarregar = useCallback(() => executar('atualizacao'), [executar]);

  return { dados, erro, carregando, atualizando, recarregar };
}
