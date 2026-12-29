import { useEffect, useState } from 'react';
import { API_URL } from '@/api/config';

/**
 * Foto de refeição para componentes que só aceitam um endereço de imagem.
 *
 * `GET /photos/:arquivo` exige `Authorization` — o endereço não é público, e é
 * assim de propósito: é foto de refeição de paciente. Onde a tela monta o
 * `<Image/>` ela passa o cabeçalho direto (é o que `(paciente)/diario.tsx` faz
 * há rodadas). Mas `MealCard` e `PhotoReview` recebem só `fotoUri` e montam o
 * `<Image/>` por dentro: sem cabeçalho a imagem volta 401 e fica em branco.
 *
 * Em vez de deixar os dois componentes fora das telas — que foi o que
 * aconteceu por três rodadas —, este gancho baixa a foto UMA vez com o
 * cabeçalho e devolve um `data:` URI, que `<Image/>` aceita em qualquer
 * plataforma e sem rede. Pedir ao designer um prop de cabeçalho continua
 * sendo o caminho mais limpo (BOARD §5); isto não impede aquilo.
 *
 * O cache é por arquivo e vive enquanto o app estiver aberto: o diário mostra
 * a mesma foto em Hoje e na lista do dia, e baixar duas vezes a mesma imagem
 * numa rede de celular é desperdício que a pessoa paga.
 */
const cache = new Map<string, string>();
const emVoo = new Map<string, Promise<string>>();

/** Limite do cache: foto de refeição é grande e o app roda em aparelho modesto. */
const MAXIMO_EM_CACHE = 30;

async function baixar(arquivo: string, token: string): Promise<string> {
  const resposta = await fetch(`${API_URL}/photos/${encodeURIComponent(arquivo)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resposta.ok) throw new Error(`foto ${resposta.status}`);
  const blob = await resposta.blob();
  return await new Promise<string>((resolver, rejeitar) => {
    const leitor = new FileReader();
    leitor.onerror = () => rejeitar(new Error('não consegui ler a foto'));
    leitor.onloadend = () => resolver(String(leitor.result));
    leitor.readAsDataURL(blob);
  });
}

/**
 * Devolve o `data:` URI da foto, ou `undefined` enquanto baixa e quando falha.
 * Falhar aqui não é erro de tela: o cartão simplesmente mostra o ícone de
 * prato no lugar da miniatura, que é melhor do que um quadrado quebrado.
 */
export function useFotoAutenticada(arquivo: string | null | undefined, token: string | null): string | undefined {
  const [uri, setUri] = useState<string | undefined>(() =>
    arquivo ? cache.get(arquivo) : undefined,
  );

  useEffect(() => {
    if (!arquivo || !token) {
      setUri(undefined);
      return;
    }
    const guardada = cache.get(arquivo);
    if (guardada) {
      setUri(guardada);
      return;
    }

    let vivo = true;
    // Duas telas pedindo a mesma foto no mesmo quadro compartilham o download.
    let promessa = emVoo.get(arquivo);
    if (!promessa) {
      promessa = baixar(arquivo, token);
      emVoo.set(arquivo, promessa);
    }
    promessa
      .then((resultado) => {
        if (cache.size >= MAXIMO_EM_CACHE) {
          const maisAntiga = cache.keys().next().value;
          if (maisAntiga !== undefined) cache.delete(maisAntiga);
        }
        cache.set(arquivo, resultado);
        if (vivo) setUri(resultado);
      })
      .catch(() => {
        if (vivo) setUri(undefined);
      })
      .finally(() => {
        emVoo.delete(arquivo);
      });

    return () => {
      vivo = false;
    };
  }, [arquivo, token]);

  return uri;
}
