import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';
import { chamarApi, ErroDaApi } from '@/api/cliente';
import { limparTudoDoAparelho } from './guardado';
import { cancelarTudo } from '@/funcionalidades/lembretes/servico';
import type { RespostaDeEntrada, Usuario } from '@/api/tipos';

/**
 * A sessão.
 *
 * O token fica no armazenamento seguro do aparelho (Keychain no iOS, Keystore
 * no Android), e não em armazenamento comum: é a credencial que dá acesso a
 * dado de saúde. Na web o `expo-secure-store` não existe, então cai para
 * `localStorage` — que é menos seguro, e por isso a web serve para
 * desenvolver e demonstrar, não para o paciente usar no dia a dia.
 *
 * Quem guarda o token NÃO guarda o usuário: a cada abertura o app pergunta
 * `/auth/me` à API. Assim, se o nutricionista mudou a ficha ou desligou uma
 * chave, o app descobre na abertura em vez de operar com dado velho.
 */

const CHAVE_DO_TOKEN = 'nutriapp.token';

async function guardar(valor: string | null): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      if (valor === null) globalThis.localStorage?.removeItem(CHAVE_DO_TOKEN);
      else globalThis.localStorage?.setItem(CHAVE_DO_TOKEN, valor);
    } catch {
      // Navegador com armazenamento bloqueado: a sessão dura só esta aba.
    }
    return;
  }
  if (valor === null) await SecureStore.deleteItemAsync(CHAVE_DO_TOKEN);
  else await SecureStore.setItemAsync(CHAVE_DO_TOKEN, valor);
}

async function recuperar(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return globalThis.localStorage?.getItem(CHAVE_DO_TOKEN) ?? null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(CHAVE_DO_TOKEN);
}

interface Sessao {
  carregando: boolean;
  token: string | null;
  usuario: Usuario | null;
  entrar: (email: string, senha: string) => Promise<Usuario>;
  aceitarResposta: (resposta: RespostaDeEntrada) => Promise<Usuario>;
  sair: () => Promise<void>;
  recarregarUsuario: () => Promise<void>;
  /** Chamada pelas telas quando a API responde 401. */
  sessaoExpirou: () => Promise<void>;
}

const Contexto = createContext<Sessao | null>(null);

export function ProvedorDeSessao({ children }: { children: ReactNode }) {
  const [carregando, setCarregando] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [usuario, setUsuario] = useState<Usuario | null>(null);

  const aplicar = useCallback(async (novoToken: string | null, novoUsuario: Usuario | null) => {
    await guardar(novoToken);
    setToken(novoToken);
    setUsuario(novoUsuario);
  }, []);

  // Na abertura: recupera o token e confirma com a API quem é o usuário.
  useEffect(() => {
    let vivo = true;
    (async () => {
      const guardado = await recuperar();
      if (!guardado) {
        if (vivo) setCarregando(false);
        return;
      }
      try {
        const resposta = await chamarApi<{ user: Usuario }>('/auth/me', { token: guardado });
        if (vivo) {
          setToken(guardado);
          setUsuario(resposta.user);
        }
      } catch (erro) {
        // Token expirado ou revogado: apaga e manda para a entrada. Qualquer
        // outro erro (rede, servidor fora) NÃO apaga o token — seria tirar a
        // sessão de quem só está sem internet.
        if (erro instanceof ErroDaApi && erro.sessaoExpirou) await guardar(null);
        else if (vivo) setToken(guardado);
      } finally {
        if (vivo) setCarregando(false);
      }
    })();
    return () => {
      vivo = false;
    };
  }, []);

  const aceitarResposta = useCallback(
    async (resposta: RespostaDeEntrada) => {
      await aplicar(resposta.token, resposta.user);
      return resposta.user;
    },
    [aplicar],
  );

  const entrar = useCallback(
    async (email: string, senha: string) => {
      const resposta = await chamarApi<RespostaDeEntrada>('/auth/login', {
        metodo: 'POST',
        corpo: { email, password: senha },
      });
      return aceitarResposta(resposta);
    },
    [aceitarResposta],
  );

  const sair = useCallback(async () => {
    // Antes de soltar a sessão: nada do dono anterior pode sobrar no aparelho.
    // Plano em cache, preferências e fila de envios são dado de saúde, e o
    // celular pode ser emprestado ou vendido (specs 01, 02 e 03).
    await cancelarTudo();
    await limparTudoDoAparelho();
    await aplicar(null, null);
  }, [aplicar]);

  const recarregarUsuario = useCallback(async () => {
    if (!token) return;
    const resposta = await chamarApi<{ user: Usuario }>('/auth/me', { token });
    setUsuario(resposta.user);
  }, [token]);

  const valor = useMemo<Sessao>(
    () => ({
      carregando,
      token,
      usuario,
      entrar,
      aceitarResposta,
      sair,
      recarregarUsuario,
      sessaoExpirou: sair,
    }),
    [carregando, token, usuario, entrar, aceitarResposta, sair, recarregarUsuario],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao(): Sessao {
  const sessao = useContext(Contexto);
  if (!sessao) throw new Error('useSessao precisa estar dentro de ProvedorDeSessao');
  return sessao;
}

/**
 * O token, para quem vai chamar a API. Lança se não houver — as telas de
 * dentro do app só são montadas com sessão, então a ausência aqui é defeito
 * de navegação, não caso de uso.
 */
export function useToken(): string {
  const { token } = useSessao();
  if (!token) throw new Error('tela protegida montada sem sessão');
  return token;
}

/**
 * Trata o erro de uma chamada: devolve a mensagem e, quando a sessão caiu,
 * leva de volta para a entrada em vez de deixar a tela mostrando "sessão
 * expirada" sem saída.
 */
export function useTrataErro(): (erro: unknown) => string {
  const { sessaoExpirou } = useSessao();
  const router = useRouter();
  return useCallback(
    (erro: unknown) => {
      if (erro instanceof ErroDaApi && erro.sessaoExpirou) {
        void sessaoExpirou().then(() => router.replace('/entrar'));
        return 'A sua sessão expirou. Entre novamente.';
      }
      if (erro instanceof Error && erro.message) return erro.message;
      return 'Algo deu errado. Tente de novo em instantes.';
    },
    [sessaoExpirou, router],
  );
}
