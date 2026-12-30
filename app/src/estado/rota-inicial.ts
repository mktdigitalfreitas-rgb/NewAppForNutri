/**
 * Para onde a pessoa vai, a cada mudança de rota.
 *
 * Era uma regra escrita dentro do `useEffect` de `app/_layout.tsx`, e por isso
 * nunca tinha sido testada. Ela tinha um buraco (achado N1 do testador):
 * qualquer rota do grupo `entrada` devolvia o usuário logado para a área dele,
 * e a tela de trocar a senha mora justamente em `entrada/`. Resultado: o botão
 * "Trocar senha" do Perfil não abria nada, nos dois papéis — clicava e voltava
 * para a tela inicial.
 *
 * Trocar a senha por vontade própria é uma tela de gente logada. Ela continua
 * em `entrada/` porque é a MESMA tela do primeiro acesso, e manter duas seria
 * manter duas. Então a regra passa a conhecê-la pelo nome.
 *
 * Fica em função pura porque é regra, e regra se testa — como em `acesso.ts`.
 */
export type DecisaoDeRota =
  /** Nada a fazer: a pessoa pode ficar onde está. */
  | { tipo: 'ficar' }
  /** Trocar a rota atual por esta. */
  | { tipo: 'ir'; para: string };

export interface EstadoDaRota {
  /** A sessão ainda está sendo lida do aparelho. */
  carregando: boolean;
  token: string | null;
  usuario: { role: 'patient' | 'nutritionist'; mustChangePassword?: boolean } | null;
  /** `useSegments()`: `['entrada', 'trocar-senha']`, `['(paciente)', 'perfil']`… */
  segmentos: readonly string[];
  /**
   * `__DEV__`: estamos num bundle de desenvolvimento?
   *
   * Só serve para a galeria (`/dev/gallery`). Como é um campo e não uma
   * leitura global, o teste consegue provar os DOIS mundos — e provar que em
   * produção a exceção não existe.
   */
  emDesenvolvimento?: boolean;
}

const FICAR: DecisaoDeRota = { tipo: 'ficar' };

export const ROTA_TROCAR_SENHA = '/entrada/trocar-senha';
export const ROTA_ENTRAR = '/entrada/entrar';

export function decidirRota(estado: EstadoDaRota): DecisaoDeRota {
  if (estado.carregando) return FICAR;

  const grupo = estado.segmentos[0];
  // `undefined` é a rota raiz, e ela NÃO conta como estar na entrada: a raiz é
  // uma tela de abertura que não decide nada, e tratá-la como entrada deixava
  // o app parado nela para sempre.
  const naEntrada = grupo === 'entrada';
  const naTrocaDeSenha = naEntrada && estado.segmentos[1] === 'trocar-senha';

  /*
    A GALERIA (`/dev/gallery`).

    É onde o fiscal e o dono veem os componentes, e estava inalcançável: o
    roteador não conhecia o grupo `dev`, então qualquer tentativa de abri-la
    era desfeita no quadro seguinte — logado, voltava para a área do papel;
    deslogado, para a entrada.

    A exceção vem ANTES da checagem de sessão de propósito: a galeria não lê
    sessão, não chama API e não mostra dado de ninguém — são componentes com
    dados de mentira. Exigir login para vê-la só faria o fiscal ter de inventar
    uma conta.

    E ela não abre caminho para tela protegida porque é presa ao grupo `dev`,
    que em bundle de produção não renderiza (`app/dev/_layout.tsx` devolve para
    a raiz quando `__DEV__` é falso). Aqui a mesma condição é repetida: sem
    `emDesenvolvimento`, `dev` é um grupo como outro qualquer e quem não tem
    sessão continua indo para a entrada. São duas trancas na mesma porta,
    porque uma delas é desenho de tela e pode ser mexida sem que ninguém se
    lembre desta regra.
  */
  if (grupo === 'dev' && estado.emDesenvolvimento) return FICAR;

  if (!estado.token || !estado.usuario) {
    return naEntrada ? FICAR : { tipo: 'ir', para: ROTA_ENTRAR };
  }

  // Troca obrigatória: é uma porta, não um aviso. Quem entrou com a senha que
  // o profissional ditou não navega para mais nada antes de definir a sua.
  if (estado.usuario.mustChangePassword) {
    return naTrocaDeSenha ? FICAR : { tipo: 'ir', para: ROTA_TROCAR_SENHA };
  }

  // O conserto do N1: a troca de senha é também uma tela de quem já está
  // dentro, e o Perfil manda para cá.
  if (naTrocaDeSenha) return FICAR;

  const grupoCerto = estado.usuario.role === 'nutritionist' ? '(nutricionista)' : '(paciente)';
  // A ficha de um paciente é uma pilha fora das abas, e pertence à área do
  // nutricionista: sem esta exceção o roteador a devolveria para a lista no
  // instante em que ela abrisse.
  const naFichaDeAlguem = grupo === 'paciente' && estado.usuario.role === 'nutritionist';
  if (grupo === grupoCerto || naFichaDeAlguem) return FICAR;

  return { tipo: 'ir', para: estado.usuario.role === 'nutritionist' ? '/(nutricionista)' : '/(paciente)' };
}

/** Para onde volta quem terminou (ou desistiu de) trocar a senha. */
export function areaDe(role: 'patient' | 'nutritionist' | undefined): string {
  return role === 'nutritionist' ? '/(nutricionista)' : '/(paciente)';
}
