# PRD

> **Este arquivo está incompleto, e é importante saber por quê.**
>
> O PRD original foi escrito por você e colado na conversa. O container que
> hospedava o projeto foi substituído e levou o arquivo junto, e eu não
> consigo reproduzi-lo palavra por palavra — o que eu tenho é o que ficou
> registrado como decisão.
>
> **Cole o PRD original aqui de novo**, para o documento voltar a ser a fonte
> da verdade. Enquanto isso, o que está abaixo é o que o código de fato
> cumpre, e `DECISOES.md` traz o motivo de cada escolha.

## O que foi preservado do PRD

### Restrição de segurança (texto original)

> "Segredos nunca vão no app. A chave `ANTHROPIC_API_KEY` fica só na API
> (arquivo `.env`, fora do git). O app só fala com a minha API."

Cumprido: a chave é lida apenas em `src/config.ts`, usada apenas em
`src/analysis/vision.ts`, e `.env` está no `.gitignore`. O aplicativo nunca
fala com a Anthropic.

### Idioma (texto original)

> "Escreva em português do Brasil toda a interface, mensagens de erro e
> documentação. Código e nomes de variáveis em inglês."

Cumprido: toda mensagem de erro que sai da API está em português, assim como
os comentários e esta documentação. Nomes de função, variável e tabela em
inglês.

### Método de trabalho

- Planejar antes em `docs/PLANO.md`; decidir e registrar em `docs/DECISOES.md`
  em vez de perguntar, quando a dúvida não é impeditiva
- Não confiar na memória sobre versão de biblioteca: ler a versão instalada e
  a documentação daquela versão
- Usar lista de tarefas
- Testar de verdade — a API precisa de testes automatizados
- Commits pequenos por etapa, com mensagem clara em português

### As sete decisões de produto (PRD seção 1.1)

Estão implementadas e documentadas uma a uma em `DECISOES.md`. As que mais
moldaram o código:

1. **Aderência em 4 estados**, com `no_data` diferente de `missed`
2. **Chaves por paciente aplicadas no servidor** — com a exibição de calorias
   desligada, nenhum número sai da API
3. **Análise de foto em duas etapas** — o modelo diz gramas, o servidor calcula
   os nutrientes pela tabela oficial, e cada item diz de onde veio o seu número
4. **"Fiz ✓"** como caminho mais curto: um toque, sem foto e sem caloria
5. **A data é sempre a do aparelho do paciente**

### Entregáveis pedidos

- [x] README com o passo a passo
- [x] Lista do que está pronto, do que ficou de fora e dos próximos passos
- [ ] Este arquivo, com o PRD na íntegra — **falta você colá-lo de novo**
