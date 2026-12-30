import { describe, expect, it } from 'vitest';
import { decidirHidratacao, sanearIdentidade } from './hidratacao';
import { decidirRota } from './rota-inicial';
import { decidirAcessoProtegido } from './acesso';

const USUARIO = {
  id: 7,
  role: 'patient' as const,
  name: 'Ana',
  email: 'ana@exemplo.com',
  mustChangePassword: false,
};

const IDENTIDADE = { user: USUARIO, patient: null, nextStep: 'home' as const };

describe('decidirHidratacao', () => {
  it('sem token: a entrada aparece sem esperar rede', () => {
    expect(decidirHidratacao({ token: null, identidade: null })).toEqual({ tipo: 'semSessao' });
  });

  it('token vazio conta como ausência, igual ao guarda de `chamarApi`', () => {
    expect(decidirHidratacao({ token: '', identidade: IDENTIDADE })).toEqual({ tipo: 'semSessao' });
  });

  it('identidade sem token não é sessão', () => {
    expect(decidirHidratacao({ token: null, identidade: IDENTIDADE })).toEqual({
      tipo: 'semSessao',
    });
  });

  it('token com identidade: mostra agora e confirma depois', () => {
    expect(decidirHidratacao({ token: 'abc', identidade: IDENTIDADE })).toEqual({
      tipo: 'mostrarEConfirmar',
      token: 'abc',
      identidade: IDENTIDADE,
    });
  });

  it('token SEM identidade: confirma antes de mostrar, como era antes', () => {
    // Este é o caso de quem atualizou o app com a sessão aberta. O app não
    // sabe o papel da pessoa, e adivinhar seria mandá-la para a área errada.
    expect(decidirHidratacao({ token: 'abc', identidade: null })).toEqual({
      tipo: 'confirmarAntesDeMostrar',
      token: 'abc',
    });
  });
});

describe('sanearIdentidade', () => {
  it('aceita o que o app mesmo gravou', () => {
    expect(sanearIdentidade({ user: USUARIO, patient: null, nextStep: 'home' })).toEqual(IDENTIDADE);
  });

  it.each([
    ['nada', null],
    ['texto solto', 'olá'],
    ['objeto vazio', {}],
    ['sem usuário', { patient: null }],
    ['papel inventado', { user: { ...USUARIO, role: 'admin' } }],
    ['id que não é número', { user: { ...USUARIO, id: '7' } }],
    ['sem nome', { user: { ...USUARIO, name: undefined } }],
    ['sem email', { user: { ...USUARIO, email: 42 } }],
  ])('recusa %s', (_caso, cru) => {
    expect(sanearIdentidade(cru)).toBeNull();
  });

  it('`mustChangePassword` só é verdade se estiver escrito que é', () => {
    const lido = sanearIdentidade({ user: { ...USUARIO, mustChangePassword: 'sim' } });
    expect(lido?.user.mustChangePassword).toBe(false);
  });

  it('a porta da troca obrigatória de senha atravessa o disco', () => {
    // Se isto se perdesse, quem tem senha provisória abriria o app já dentro.
    const lido = sanearIdentidade({ user: { ...USUARIO, mustChangePassword: true } });
    expect(decidirRota({ carregando: false, token: 'abc', usuario: lido!.user, segmentos: [] })).toEqual(
      { tipo: 'ir', para: '/entrada/trocar-senha' },
    );
  });

  it('descarta ficha sem chaves: tela do paciente não abre às cegas', () => {
    const lido = sanearIdentidade({ user: USUARIO, patient: { id: 1 }, nextStep: 'home' });
    expect(lido?.patient).toBeNull();
  });

  it('passo desconhecido vira nulo', () => {
    expect(sanearIdentidade({ user: USUARIO, nextStep: 'sei-la' })?.nextStep).toBeNull();
  });
});

/**
 * A parte perigosa da mudança: a tela protegida NÃO pode aparecer para quem
 * não tem sessão só porque a abertura ficou mais rápida. Os dois guardas que
 * decidem isso continuam recebendo exatamente o que a hidratação produz.
 */
describe('hidratar sem rede não abre porta nenhuma', () => {
  it('quem não tem sessão guardada vai para a entrada, não para a área', () => {
    const decisao = decidirHidratacao({ token: null, identidade: null });
    expect(decisao.tipo).toBe('semSessao');
    // Foi o que o provedor passou adiante: carregando false, token nulo.
    expect(decidirAcessoProtegido({ carregando: false, token: null })).toBe('voltarParaEntrada');
    expect(
      decidirRota({ carregando: false, token: null, usuario: null, segmentos: ['(paciente)'] }),
    ).toEqual({ tipo: 'ir', para: '/entrada/entrar' });
  });

  it('enquanto o disco não respondeu, nada é decidido', () => {
    expect(decidirAcessoProtegido({ carregando: true, token: null })).toBe('esperar');
    expect(
      decidirRota({ carregando: true, token: null, usuario: null, segmentos: ['(paciente)'] }),
    ).toEqual({ tipo: 'ficar' });
  });

  it('a sessão guardada leva para a área do papel que está guardado', () => {
    const decisao = decidirHidratacao({
      token: 'abc',
      identidade: { ...IDENTIDADE, user: { ...USUARIO, role: 'nutritionist' } },
    });
    if (decisao.tipo !== 'mostrarEConfirmar') throw new Error('esperava mostrar e confirmar');
    expect(
      decidirRota({
        carregando: false,
        token: decisao.token,
        usuario: decisao.identidade.user,
        segmentos: [],
      }),
    ).toEqual({ tipo: 'ir', para: '/(nutricionista)' });
  });
});
