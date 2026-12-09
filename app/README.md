# NutriApp — aplicativo (Expo / React Native)

O aplicativo que o nutricionista e o paciente usam. Ele conversa **só** com a
API deste projeto (`../api`) e **não guarda nenhum segredo**: a chave da
Anthropic, a senha do banco e a chave de serviço do Supabase ficam na API.
O que o app guarda é o token da sessão, no cofre do aparelho.

Para publicar na internet e instalar no celular, siga o
[PUBLICAR.md](../PUBLICAR.md) na raiz do projeto.

## Passo a passo para rodar

Você precisa do Node 20 ou mais novo. Tudo abaixo é gratuito.

**1. Suba a API primeiro** (em outro terminal):

```bash
cd ../api && npm install && npm run migrate && npm run import:foods && npm run seed && npm run dev
```

**2. Se for abrir o app no NAVEGADOR**, diga à API qual origem liberar. No
arquivo `../api/.env`:

```bash
CORS_ORIGIN=http://localhost:8081
```

Sem isso o navegador recusa a resposta antes de o app vê-la, e a tela mostra
"Não conseguimos falar com o servidor". No celular não precisa.

**3. Instale e rode o app:**

```bash
cd app && npm install
```

```bash
npm run web
```

Para o celular, instale o **Expo Go** (grátis, na loja do seu aparelho) e rode:

```bash
npm start
```

Leia o QR Code com o Expo Go. O celular e o computador precisam estar na mesma
rede — o app descobre sozinho o endereço da API a partir do endereço do Metro.

**4. Entre com as contas de demonstração** (criadas pelo `npm run seed`):

| quem | e-mail | senha |
| --- | --- | --- |
| nutricionista | `nutricionista@exemplo.com` | `demo1234` |
| paciente (em dia) | `mariana@exemplo.com` | `demo1234` |
| paciente (parcial) | `rafael@exemplo.com` | `demo1234` |
| paciente (sumida, sem calorias) | `beatriz@exemplo.com` | `demo1234` |

Entre como **Beatriz** para ver a decisão central do projeto funcionando: com a
chave de calorias desligada, nenhum número de caloria aparece em tela nenhuma
— porque nenhum sai da API.

## Onde fica cada coisa

```
app/
  app/                        as telas (o caminho do arquivo é a rota)
    entrada/                  entrar, entrar com código, cadastrar, trocar senha
    (paciente)/               hoje, plano, diário, progresso, conversa, perfil
    (nutricionista)/          pacientes, atividade, ferramentas, perfil
    paciente/[id]/            a ficha de um paciente, POR CIMA das abas
  src/
    api/                      cliente HTTP, tipos e descoberta do endereço
    componentes/              base, nutrientes, gráficos
    estado/                   sessão e carregamento de dados
    tema.ts                   cores, claro e escuro
    formato.ts                datas, números e plurais em português
```

## As decisões que o código carrega

**Nenhum segredo no app.** `src/api/config.ts` guarda só o endereço da API.
Qualquer coisa que precise de uma chave passa pelo servidor.

**Os campos de caloria são opcionais nos tipos, de propósito.** A API OMITE o
campo quando a chave do paciente está desligada — não manda nulo. Em
`src/api/tipos.ts` eles são opcionais, e por isso o compilador obriga cada tela
a tratar a ausência. `<Nutrientes>` devolve nulo quando a kcal não veio, então
não há "espaço reservado" para um número que não existe.

**Cor nunca sozinha.** Os quatro estados de aderência têm cor **e** palavra, e
o estado "sem registro" é CINZA, não vermelho: "não sei" não é "não fez".

**As datas são texto `AAAA-MM-DD`, e o app as interpreta à mão.**
`new Date('2026-12-09')` é meia-noite em UTC e volta um dia em qualquer fuso a
oeste de Greenwich. O "hoje" usa o fuso do aparelho.

**A barra de meta não fica vermelha quando se passa dela.** Num app de
nutrição, pintar de vermelho quem comeu mais é julgar a pessoa pela tela. A cor
de atenção só entra acima de 115%.

**A troca de senha obrigatória é uma porta, não um aviso.** Quem entrou com a
senha que o profissional ditou não navega para mais nada antes de definir a
sua.

## Verificação

```bash
npm run typecheck
```

```bash
npm run lint
```

O app foi percorrido de verdade no navegador contra a API com o seed: entrada,
as quatro abas do profissional, a ficha e suas seis telas de dentro, e as seis
abas de dois pacientes diferentes. Foram exercitadas as ações que escrevem —
comentar uma refeição, trocar uma chave, calcular o gasto energético — e
conferido que, ao desligar a chave de calorias na ficha, a resposta `/me/today`
daquela paciente para de trazer kcal na mesma hora.

## O que ainda NÃO está feito

- **Notificações** (lembretes de refeição). A API já guarda o token de push
  (`POST /me/push-token`), mas o app ainda não pede permissão nem o envia.
- **Lista de compras.** A chave existe na ficha; a tela não.
- **Fome e humor** no registro de refeição: a chave existe, os campos ainda
  não aparecem no formulário.
- **Modo offline.** Sem internet o app avisa, mas não guarda o registro para
  enviar depois.
- **Testes automatizados do app.** A verificação acima foi feita dirigindo o
  app num navegador, não por uma suíte que roda sozinha.
