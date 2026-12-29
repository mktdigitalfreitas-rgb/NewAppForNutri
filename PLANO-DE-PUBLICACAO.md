# Como estas atualizações chegam no app

Escrito em 29/12/2026, depois do portão 2. Levantado conferindo o estado real
da produção, não de memória.

## O que existe hoje, de verdade

| peça | versão no ar | o que falta |
| --- | --- | --- |
| Banco (Supabase) | **migração 1**, aplicada em 22/12 | migrações **2, 3, 4, 5 e 6** |
| API (função de borda) | versão de 22/12 | todo o trabalho das rodadas 1 e 2 |
| APK no celular | construído em **23/12, 11:10** | idem |
| Site (Netlify) | o pacote que você arrastou | idem |
| GitHub | **nada**: 33+ commits presos neste container | autorização de escrita |

## A ordem importa, e não é a óbvia

**1º o banco. 2º a API. 3º os aplicativos.** Nunca o contrário.

O código novo lê a tabela `photo_uploads` e a coluna `users.session_epoch`,
que **não existem na produção**. Publicar a função antes das migrações
derruba a API no primeiro acesso.

Na ordem certa é seguro, e o motivo é que as migrações 2 e 3 só **acrescentam**
tabela e coluna: o código velho que está no ar hoje simplesmente ignora o que
não conhece. Ou seja, depois do passo 1 o sistema continua funcionando com a
API antiga, e dá para parar ali se algo parecer errado.

## As três armadilhas que eu fui conferir

**1. Publicar desloga você do app que já tem instalado?** **Não.** Fui ler a
função de revogação de sessão: ela trata o token sem contador como válido
enquanto a conta nunca tiver revogado nada. O guardião escreveu isso de
propósito, para que a migração não deslogasse ninguém. Você continua logado.

**2. O APK novo instala por cima, ou vai pedir para desinstalar?** **Instala
por cima**, sem perder nada. O Android só aceita atualização assinada com a
mesma chave, e conferi a impressão digital: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:
54:78:76:BA:A6:F3:8C:AB:F6:25`, válida desde 2013 — é a chave de depuração
padrão que vem no modelo do Expo, igual em qualquer máquina. Por isso o APK
reconstruído continua compatível.

**Mas isso tem prazo de validade.** Chave de depuração serve para teste
fechado e **não serve para a Play Store**: qualquer pessoa pode assinar um APK
falso com ela, porque é pública. Antes da loja é preciso gerar uma chave de
verdade — e essa precisa ser **guardada fora daqui**, porque se ela se perder
você nunca mais consegue atualizar o app publicado. Nunca.

**3. A API nova continua servindo o APK velho?** Na janela entre o passo 2 e
o passo 3 você pode abrir o app antigo. As mudanças que poderiam quebrar isso
são a validação mais rígida do nome da foto (o app antigo manda nome em UUID,
que passa) e a senha mínima de 10 caracteres (vale só para senha nova, não
para login). Mesmo assim, **isto é para o fiscal testar antes**, rodando o
pacote web antigo contra a API nova. Não é para eu afirmar daqui.

## O passo a passo

**Passo 1 — banco.** Eu aplico as migrações 2 e 3 pelo Supabase. Um minuto.
Nada visível muda para você.

**Passo 1b — alimentos (eu tinha esquecido).** O fiscal mostrou que a TACO de
597 alimentos **não chega à produção** pelos passos acima: ela é importada por
`npm run import:foods`, não por migração, e nada importa sozinho na subida.
Publicar a função sem isto deixa o banco com os alimentos antigos. Rodo
`import:foods` contra a produção, contando antes e depois.

**Passo 1c — migração 4.** Criada depois que escrevi este plano, é o registro
de auditoria LGPD. Precisa estar aplicada **antes** da função, senão a
auditoria nasce sem rastro.

**Passo 1d — migrações 5 e 6 (Rodada 4).** Mais duas, criadas depois do
portão 3:

- **5** — `pin_attempts` e `pin_locked_until` em `invite_codes`: é o bloqueio
  do PIN. Sem ela, o cadastro de paciente por código **para de funcionar**,
  porque a rota lê colunas que não existem.
- **6** — `automation_settings` e `automation_log`: as automações. Sem ela, as
  automações simplesmente não acontecem; salvar o plano **continua
  funcionando**, porque a chamada é protegida por `try/catch` de propósito.

Como as duas só acrescentam, a ordem segura é a mesma: **banco primeiro,
função depois**.

**Passo 2 — API.** Eu empacoto e publico a função. Passa antes pelo Vulnify,
como você pediu, e eu confiro o `/health` depois. Dois minutos. Reversível
republicando a versão anterior.

**Passo 3 — APK.** Eu construo (cerca de 9 minutos) e te mando o arquivo.
**Você instala por cima do atual**, sem desinstalar.

**Passo 4 — site.** Eu gero o pacote e te mando. **Você arrasta no Netlify e
clica em Publish** — lembrando da armadilha que já nos pegou: arrastar cria
uma versão que fica parada até alguém publicar.

Os passos 3 e 4 dependem de você porque eu não instalo nada no seu celular
nem entro na sua conta do Netlify.

## Autorização dada

Em 29/12 o dono autorizou publicar **assim que o fiscal aprovar o portão
final**, sem perguntar de novo. A autorização cobre o que eu faço sozinho:
migrações 4, 5 e 6, importação dos alimentos, e a função de borda — nesta
ordem, com
o Vulnify antes e a conferência do `/health` depois.

Não cobre, porque não depende de mim: instalar o APK no celular dele e
arrastar o pacote no Netlify. Esses eu entrego prontos e ele conclui.

Se o fiscal **reprovar**, nada é publicado e eu volto a ele com o motivo.

## O risco maior não é nenhum desses

**Todo este trabalho existe em um único container, que é descartável.** São
mais de 33 commits — duas rodadas inteiras, o design system, 297 testes, o
modelo de ameaças, as correções de segurança — e o `git push` responde 403
desde o começo.

Se este container for reciclado antes de você autorizar o GitHub, **tudo isso
se perde**, inclusive a chave que assina o APK. Os APKs e os pacotes que eu já
te mandei sobrevivem, porque estão com você; o código-fonte, não.

Autorizar leva um minuto, em `https://claude.ai/connect-github`, e é a coisa
mais valiosa que você pode fazer hoje — mais do que publicar.

## O que o fiscal não assina ainda

Para **teste fechado**, com você e talvez um paciente de confiança: pode
publicar. Para **a loja, com paciente de verdade**: ainda não, e não é por
segurança. Falta medir se a estimativa de caloria presta (`npm run eval`) e
importar a TACO inteira, que hoje tem 73 alimentos e empurra quase tudo para o
chute da IA. As duas coisas estão sendo feitas agora, na Rodada 3.
