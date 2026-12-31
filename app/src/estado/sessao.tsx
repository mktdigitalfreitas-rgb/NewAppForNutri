import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { decidirAcessoProtegido } from './acesso';
import { Platform } from 'react-native';
import { chamarApi, ErroDaApi } from '@/api/cliente';
import { apagarGuardado, gravarGuardado, lerGuardado, limparTudoDoAparelho } from './guardado';
import { decidirHidratacao, sanearIdentidade } from './hidratacao';
import {
  aplicarConfirmacao,
  dadosDoPaciente,
  decidirConfirmacao,
  sairDaSessao,
  type DadosDoPaciente,
  type EfeitosDaSessao,
  type DesfechoDaConfirmacao,
  type RespostaDeIdentidade,
} from './confirmacao';
import { controleDeVigencia } from './vigencia';
import { marcar } from './abertura';
import { cancelarTudo } from '@/funcionalidades/lembretes/servico';
import type { Chaves, FichaDoPaciente, RespostaDeEntrada, Usuario } from '@/api/tipos';

/**
 * A sessão.
 *
 * O token fica no armazenamento seguro do aparelho (Keychain no iOS, Keystore
 * no Android), e não em armazenamento comum: é a credencial que dá acesso a
 * dado de saúde. Na web o `expo-secure-store` não existe, então cai para
 * `localStorage` — que é menos seguro, e por isso a web serve para
 * desenvolver e demonstrar, não para o paciente usar no dia a dia.
 *
 * Quem guarda o token guarda TAMBÉM a identidade (`src/estado/hidratacao.ts`),
 * e é isso que tira a rede do caminho da primeira tela: a abertura mostra o que
 * está no aparelho e pergunta `/auth/me` em segundo plano, para confirmar. Se o
 * nutricionista mudou a ficha ou desligou uma chave, a tela se corrige quando a
 * confirmação chega — em vez de a pessoa olhar "Abrindo…" até ela chegar.
 * Se a confirmação disser 401, a sessão cai na hora e volta para a entrada.
 *
 * Essa MESMA resposta já traz, para o paciente, a ficha com as chaves e o
 * próximo passo. Guardá-las aqui é o que permite às abas do paciente abrirem
 * sem um `GET /me` próprio: eram três idas e voltas em série na abertura
 * (login → /me → /me/today), agora são duas.
 */

const CHAVE_DO_TOKEN = 'nutriapp.token';
/** A identidade guardada, em `guardado` (ver `anotarIdentidade`). */
const CHAVE_DA_IDENTIDADE = 'sessao.identidade';

/** Só para a medição da abertura: diz, em uma palavra, o que o disco tinha. */
function rotuloDa(tipo: 'semSessao' | 'mostrarEConfirmar' | 'confirmarAntesDeMostrar'): string {
  if (tipo === 'semSessao') return 'sem token';
  if (tipo === 'mostrarEConfirmar') return 'token + identidade: mostra sem rede';
  return 'token sem identidade: confirma antes';
}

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
  /** As chaves do paciente, vindas da entrada. `null` para nutricionista. */
  chaves: Chaves | null;
  /**
   * A ficha do paciente, como ela veio da entrada. `null` para o
   * nutricionista — e também para o paciente antes de a sessão ser lida.
   *
   * Existe porque três telas precisam de campos que não estão em `chaves`: o
   * nome de quem assina a conclusão (`registeredBy`), a data de nascimento
   * (que decide o aniversário) e a altura. Buscá-los de novo em cada tela
   * seria um `GET /me` a mais por abertura, e eles já vieram na entrada.
   */
  ficha: FichaDoPaciente | null;
  /** `'intake'` quando o servidor quer a triagem antes da tela inicial. */
  proximoPasso: 'intake' | 'home' | null;
  entrar: (email: string, senha: string) => Promise<Usuario>;
  aceitarResposta: (resposta: RespostaDeEntrada) => Promise<Usuario>;
  sair: () => Promise<void>;
  recarregarUsuario: () => Promise<void>;
  /**
   * Passa a valer um token novo (troca de senha). Guarda e confirma quem é o
   * usuário COM ELE — nunca com o anterior, que a troca acabou de invalidar.
   */
  trocarToken: (novoToken: string) => Promise<void>;
  /** Chamada pelas telas quando a API responde 401. */
  sessaoExpirou: () => Promise<void>;
}

const Contexto = createContext<Sessao | null>(null);

export function ProvedorDeSessao({ children }: { children: ReactNode }) {
  const [carregando, setCarregando] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [paciente, setPaciente] = useState<DadosDoPaciente>({ ficha: null, proximoPasso: null });

  /**
   * Vale ainda aplicar o que a confirmação da abertura trouxer?
   *
   * Em `ref` porque é lido DEPOIS de um `await` dentro do efeito: uma variável
   * do escopo do efeito congelaria no valor que tinha quando o pedido saiu, e
   * é exatamente isso que deixava o logout ser desfeito.
   */
  const vigencia = useRef(controleDeVigencia());

  /**
   * Apaga do aparelho tudo o que era do dono da sessão.
   *
   * Um lugar só, porque são dois caminhos que precisam dela e um deles
   * esquecia metade: o "Sair" limpava, e a sessão recusada na abertura (401 —
   * conta removida pela nutricionista) deixava para trás plano em cache, fila
   * de envios e **lembretes já agendados no aparelho**, que continuariam
   * tocando (achado R4-2). Plano, preferências e fila são dado de saúde, e o
   * celular pode ser emprestado ou vendido (specs 01, 02 e 03).
   */
  const esvaziarAparelho = useCallback(async () => {
    await cancelarTudo();
    await limparTudoDoAparelho();
  }, []);

  /**
   * O que fica guardado no aparelho para a próxima abertura.
   *
   * Vai em `guardado` (sistema de arquivos do app), e não no cofre: o cofre é
   * para a credencial e tem limite de poucos KB, e a ficha do paciente não
   * cabe nele com folga. É dado de saúde em repouso — por isso `sair()` chama
   * `limparTudoDoAparelho()`, que apaga esta chave junto com o resto.
   */
  const anotarIdentidade = useCallback(
    async (novoUsuario: Usuario | null, dados: DadosDoPaciente) => {
      if (!novoUsuario) {
        await apagarGuardado(CHAVE_DA_IDENTIDADE);
        return;
      }
      await gravarGuardado(CHAVE_DA_IDENTIDADE, {
        user: novoUsuario,
        patient: dados.ficha,
        nextStep: dados.proximoPasso,
      });
    },
    [],
  );

  const aplicar = useCallback(
    async (
      novoToken: string | null,
      novoUsuario: Usuario | null,
      dados: DadosDoPaciente = { ficha: null, proximoPasso: null },
    ) => {
      await guardar(novoToken);
      await anotarIdentidade(novoUsuario, dados);
      setToken(novoToken);
      setUsuario(novoUsuario);
      setPaciente(dados);
    },
    [anotarIdentidade],
  );

  /**
   * Na abertura: lê o aparelho, mostra o que ele sabe, e confirma depois.
   *
   * A ordem importa e é o conserto desta rodada. Antes: ler o token → esperar
   * `/auth/me` → só então deixar a árvore montar. Agora: ler o token e a
   * identidade → deixar a árvore montar → confirmar. O caminho antigo
   * continua existindo para quem tem token sem identidade guardada (quem
   * atualizou o app com a sessão aberta, arquivo corrompido), porque aí o app
   * realmente não sabe quem é a pessoa e não pode adivinhar o papel.
   */
  useEffect(() => {
    const atual = vigencia.current;

    /**
     * Os efeitos que a decisão da confirmação vai usar.
     *
     * A decisão e a ordem dos efeitos moram em `confirmacao.ts`, que tem
     * teste; aqui fica só a ligação com os `useState`. Era isto que faltava:
     * com a regra dentro do provedor, apagar o conserto do R4-1 ou do R4-2
     * não deixava nenhum teste vermelho.
     */
    const efeitos: EfeitosDaSessao = {
      anotarSaida: () => vigencia.current.anotarSaida(),
      esvaziarAparelho,
      guardarToken: guardar,
      apagarIdentidade: () => apagarGuardado(CHAVE_DA_IDENTIDADE),
      anotarIdentidade: (pessoa, dados) => anotarIdentidade(pessoa, dados),
      mostrarSessao: (tokenConfirmado, pessoa, dados) => {
        setToken(tokenConfirmado);
        setUsuario(pessoa);
        setPaciente(dados);
      },
      mostrarToken: setToken,
      limparSessao: () => {
        setToken(null);
        setUsuario(null);
        setPaciente({ ficha: null, proximoPasso: null });
      },
      marcar: (rotulo) => marcar('sessao-confirmada', rotulo),
    };

    /** A confirmação. Roda com a tela já na frente da pessoa (ou antes dela). */
    const confirmar = async (tokenGuardado: string, jaMostrando: boolean) => {
      let desfecho: DesfechoDaConfirmacao;
      try {
        const resposta = await chamarApi<RespostaDeIdentidade>('/auth/me', {
          token: tokenGuardado,
          // Teto curto DE PROPÓSITO: numa abertura, falhar rápido e seguir com
          // o que está guardado é melhor que acertar devagar. O teto geral de
          // `chamarApi` serve para uma tela que a pessoa mandou carregar; aqui
          // ninguém pediu nada, e ninguém espera por uma confirmação.
          tempoLimite: 8,
        });
        desfecho = { tipo: 'resposta', resposta };
      } catch (erro) {
        desfecho = {
          tipo: 'erro',
          sessaoExpirou: erro instanceof ErroDaApi && erro.sessaoExpirou,
        };
      }
      try {
        // `aindaVale` vai como FUNÇÃO: ela é consultada lá dentro, depois do
        // `await` acima, porque entre o pedido e a resposta cabem 8 s em que a
        // pessoa pode ter saído da conta (achado R4-1).
        await aplicarConfirmacao(
          decidirConfirmacao({
            desfecho,
            aindaVale: vigencia.current.aindaVale,
            jaMostrando,
            token: tokenGuardado,
          }),
          efeitos,
        );
      } finally {
        setCarregando(false);
      }
    };

    (async () => {
      const [tokenGuardado, cru] = await Promise.all([
        recuperar(),
        lerGuardado<unknown>(CHAVE_DA_IDENTIDADE),
      ]);
      const decisao = decidirHidratacao({
        token: tokenGuardado,
        identidade: sanearIdentidade(cru),
      });
      marcar('sessao-guardada', rotuloDa(decisao.tipo));

      if (decisao.tipo === 'semSessao') {
        // Token sem identidade é meia sessão; identidade sem token não é
        // sessão nenhuma. Nos dois casos o aparelho não guarda nada de quem
        // não está mais aqui.
        if (cru) await apagarGuardado(CHAVE_DA_IDENTIDADE);
        setCarregando(false);
        return;
      }

      if (decisao.tipo === 'mostrarEConfirmar') {
        if (atual.aindaVale()) {
          setToken(decisao.token);
          setUsuario(decisao.identidade.user);
          setPaciente({
            ficha: decisao.identidade.patient,
            proximoPasso: decisao.identidade.nextStep,
          });
          // Aqui a árvore é liberada: a primeira tela aparece SEM rede.
          setCarregando(false);
        }
        void confirmar(decisao.token, true);
        return;
      }

      await confirmar(decisao.token, false);
    })();

    return () => {
      atual.desmontou();
    };
  }, [anotarIdentidade, esvaziarAparelho]);

  const aceitarResposta = useCallback(
    async (resposta: RespostaDeEntrada) => {
      await aplicar(resposta.token, resposta.user, dadosDoPaciente(resposta));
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

  const sair = useCallback(
    () =>
      // A ordem (vigência → aparelho → tela) é parte do conserto e mora em
      // `confirmacao.ts`, com teste: a confirmação da abertura pode estar em
      // viagem, e o que voltar dela depois daqui não vale mais (R4-1); os
      // lembretes e o cache saem do aparelho junto (R4-2).
      sairDaSessao({
        anotarSaida: () => vigencia.current.anotarSaida(),
        esvaziarAparelho,
        limparTudo: () => aplicar(null, null),
      }),
    [aplicar, esvaziarAparelho],
  );

  const trocarToken = useCallback(
    async (novoToken: string) => {
      await guardar(novoToken);
      setToken(novoToken);
      const resposta = await chamarApi<RespostaDeIdentidade>('/auth/me', { token: novoToken });
      const dados = dadosDoPaciente(resposta);
      setUsuario(resposta.user);
      setPaciente(dados);
      await anotarIdentidade(resposta.user, dados);
    },
    [anotarIdentidade],
  );

  const recarregarUsuario = useCallback(async () => {
    if (!token) return;
    const resposta = await chamarApi<RespostaDeIdentidade>('/auth/me', { token });
    const dados = dadosDoPaciente(resposta);
    setUsuario(resposta.user);
    setPaciente(dados);
    await anotarIdentidade(resposta.user, dados);
  }, [token, anotarIdentidade]);

  const valor = useMemo<Sessao>(
    () => ({
      carregando,
      token,
      usuario,
      chaves: paciente.ficha?.settings ?? null,
      ficha: paciente.ficha,
      proximoPasso: paciente.proximoPasso,
      entrar,
      aceitarResposta,
      sair,
      recarregarUsuario,
      trocarToken,
      sessaoExpirou: sair,
    }),
    [
      carregando,
      token,
      usuario,
      paciente,
      entrar,
      aceitarResposta,
      sair,
      recarregarUsuario,
      trocarToken,
    ],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao(): Sessao {
  const sessao = useContext(Contexto);
  if (!sessao) throw new Error('useSessao precisa estar dentro de ProvedorDeSessao');
  return sessao;
}

/**
 * O token, para quem vai chamar a API.
 *
 * Aqui ficava um `throw` quando não havia token — e era ele que transformava
 * "Sair da conta" numa tela de erro com rastro de pilha (achado B2): ao sair,
 * o token some um instante antes de a tela protegida ser desmontada. A
 * proteção continua (a tela não opera sem sessão), mas o desfecho agora é
 * voltar para a entrada, que é para onde a pessoa está indo.
 *
 * Sem sessão, o token devolvido é a string vazia: `chamarApi` recusa a chamada
 * na hora, sem bater no servidor, enquanto a navegação acontece.
 */
export function useToken(): string {
  const { token, carregando } = useSessao();
  const router = useRouter();
  const decisao = decidirAcessoProtegido({ carregando, token });

  useEffect(() => {
    if (decisao === 'voltarParaEntrada') router.replace('/entrada/entrar');
  }, [decisao, router]);

  return token ?? '';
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
        void sessaoExpirou().then(() => router.replace('/entrada/entrar'));
        return 'A sua sessão expirou. Entre novamente.';
      }
      if (erro instanceof Error && erro.message) return erro.message;
      return 'Algo deu errado. Tente de novo em instantes.';
    },
    [sessaoExpirou, router],
  );
}
