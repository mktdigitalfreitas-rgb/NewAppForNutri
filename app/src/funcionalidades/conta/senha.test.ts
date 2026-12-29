import { describe, expect, it, vi } from 'vitest';
import { problemaNaSenha, trocarSenha } from './senha';

describe('trocarSenha', () => {
  it('aplica o token NOVO devolvido pelo servidor (achado B1)', async () => {
    const aplicarTokenNovo = vi.fn(async () => undefined);
    const chamar = vi.fn(async () => ({ ok: true, token: 'token.novo' }));

    const seguiu = await trocarSenha(
      { atual: 'provisoria123', nova: 'tres palavras minhas', repetida: 'tres palavras minhas' },
      { chamar, aplicarTokenNovo },
    );

    expect(seguiu).toBe(true);
    // Sem esta linha o app seguia com o token antigo — que a própria troca
    // acabara de invalidar — e o paciente via "Sessão expirada" no primeiro
    // acesso, sem nunca ter entrado.
    expect(aplicarTokenNovo).toHaveBeenCalledWith('token.novo');
    expect(chamar).toHaveBeenCalledWith({
      currentPassword: 'provisoria123',
      newPassword: 'tres palavras minhas',
    });
  });

  it('sem token na resposta, avisa que é preciso entrar de novo', async () => {
    const aplicarTokenNovo = vi.fn(async () => undefined);
    const seguiu = await trocarSenha(
      { atual: 'a', nova: 'tres palavras minhas', repetida: 'tres palavras minhas' },
      { chamar: async () => ({ ok: true }), aplicarTokenNovo },
    );
    expect(seguiu).toBe(false);
    expect(aplicarTokenNovo).not.toHaveBeenCalled();
  });

  it('erro da API sobe para a tela mostrar', async () => {
    await expect(
      trocarSenha(
        { atual: 'errada', nova: 'tres palavras minhas', repetida: 'tres palavras minhas' },
        {
          chamar: async () => {
            throw new Error('A senha atual está incorreta.');
          },
          aplicarTokenNovo: async () => undefined,
        },
      ),
    ).rejects.toThrow('A senha atual está incorreta.');
  });
});

describe('problemaNaSenha', () => {
  it('cobra os 10 caracteres que a API exige (achado A5)', () => {
    expect(problemaNaSenha({ nova: 'abc1234', repetida: 'abc1234' })).toBe('curta');
    expect(problemaNaSenha({ nova: 'nove carac', repetida: 'nove carac' })).toBeNull();
  });

  it('senhas diferentes não passam', () => {
    expect(problemaNaSenha({ nova: 'tres palavras', repetida: 'tres palavra' })).toBe(
      'naoConferem',
    );
  });
});
