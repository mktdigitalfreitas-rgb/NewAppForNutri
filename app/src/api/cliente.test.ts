import { afterEach, describe, expect, it, vi } from 'vitest';

// `./config` arrasta `expo-constants` e o React Native, que não existem num
// runner de nó. O endereço é a única coisa que o cliente usa dali.
vi.mock('./config', () => ({ API_URL: 'http://api.de.teste', VERSAO_DO_TERMO: '2026-01' }));

const { chamarApi, ErroDaApi } = await import('./cliente');

/**
 * O cabeçalho `Authorization`.
 *
 * Esta suíte existe por causa de um defeito que atravessou todas as rodadas
 * sem ninguém notar: os testes da API mandam o token na mão, então NENHUM
 * deles passava pelo lugar onde o app decide se manda o crachá ou não. O que
 * o app escreve no cabeçalho não tinha teste algum.
 *
 * As três regras abaixo são a razão de `chamarApi` existir, e cada uma quebra
 * de um jeito diferente: sem cabeçalho a tela nasce vazia; com cabeçalho
 * errado a sessão é apagada; e exigir cabeçalho onde não cabe derruba a
 * entrada.
 */

function fingirFetch(resposta: { status: number; corpo: unknown }) {
  const espiao = vi.fn(async () =>
    new Response(JSON.stringify(resposta.corpo), {
      status: resposta.status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', espiao);
  return espiao;
}

afterEach(() => vi.unstubAllGlobals());

describe('chamarApi e o crachá da sessão', () => {
  it('com sessão, manda o token no cabeçalho Authorization', async () => {
    const espiao = fingirFetch({ status: 200, corpo: { ok: true } });

    await chamarApi('/me/today?date=2026-12-30', { token: 'abc.def.ghi' });

    expect(espiao).toHaveBeenCalledTimes(1);
    const [url, opcoes] = espiao.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api.de.teste/me/today?date=2026-12-30');
    expect((opcoes.headers as Record<string, string>).Authorization).toBe('Bearer abc.def.ghi');
  });

  it('sem sessão (null), não deixa a chamada sair anônima', async () => {
    // `useSessao().token` vale `null` enquanto a sessão é lida do aparelho.
    // Sair daqui sem cabeçalho significa um 401 VINDO DO SERVIDOR, e esse 401
    // faz o app apagar a sessão e o cache — por um pedido que não devia ter
    // saído. Antes do conserto, `null` escapava do guarda (que só pegava `''`)
    // e a requisição ia para a rede sem `Authorization`.
    const espiao = fingirFetch({ status: 401, corpo: { error: 'unauthorized' } });

    await expect(chamarApi('/me/reminders', { token: null })).rejects.toMatchObject({
      status: 401,
      codigo: 'sem_sessao',
    });
    expect(espiao).not.toHaveBeenCalled();
  });

  it('sem sessão (string vazia), idem', async () => {
    const espiao = fingirFetch({ status: 401, corpo: { error: 'unauthorized' } });

    await expect(chamarApi('/me/today', { token: '' })).rejects.toBeInstanceOf(ErroDaApi);
    expect(espiao).not.toHaveBeenCalled();
  });

  it('chamada pública sai sem cabeçalho, e não como sessão expirada', async () => {
    // O contrapeso do teste acima: a entrada NÃO tem token, e tratá-la como
    // sessão ausente deixaria ninguém entrar no app.
    const espiao = fingirFetch({ status: 200, corpo: { token: 'novo' } });

    await chamarApi('/auth/login', { metodo: 'POST', corpo: { email: 'a@b.c', password: 'x' } });

    expect(espiao).toHaveBeenCalledTimes(1);
    const [, opcoes] = espiao.mock.calls[0] as unknown as [string, RequestInit];
    expect((opcoes.headers as Record<string, string>).Authorization).toBeUndefined();
    expect((opcoes.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('401 do servidor vira ErroDaApi com sessaoExpirou', async () => {
    fingirFetch({ status: 401, corpo: { error: 'unauthorized', message: 'Sessão expirada.' } });

    const erro = await chamarApi('/me', { token: 'velho' }).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroDaApi);
    expect((erro as InstanceType<typeof ErroDaApi>).sessaoExpirou).toBe(true);
  });
});
