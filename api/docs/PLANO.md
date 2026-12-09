# Plano e estado

## O que foi feito, na ordem

1. **Base da API** — configuração num lugar só, bibliotecas (datas, texto,
   senha, erros, energia, fotos), camada de banco com parâmetros nomeados,
   esquema de 19 tabelas
2. **Camada de dados** — dez módulos, um por assunto (usuários, pacientes,
   plano, registros, mensagens, alimentos, aderência, feed, análise)
3. **Autenticação e servidor** — cadastro, entrada, troca de senha, consentimento,
   exclusão de conta; tradutor de erros que devolve sempre
   `{ error, message }` em português
4. **Base de alimentos e calculadora de energia** — 73 alimentos da TACO,
   importador com conferência, três fórmulas conferidas
5. **Análise de foto em duas etapas** — visão devolve gramas, servidor calcula
   nutrientes; armazenamento em Supabase, disco ou memória
6. **Rotas** — 54 no total: paciente (`/me/*`) e nutricionista
   (`/patients/*`, `/feed`, `/invite-code`, `/quick-replies`)
7. **Testes e seed** — 117 testes, 40 de autorização; três pacientes de
   demonstração com 30 dias de histórico

## Reconstrução

O container que hospedava este projeto foi substituído, e todo o código se
perdeu — não havia cópia em lugar nenhum, porque o envio para o GitHub nunca
funcionou neste ambiente (credenciais inválidas).

O que sobreviveu foi o **projeto do Supabase**. O esquema das 19 tabelas foi
recuperado consultando o catálogo do próprio Postgres (`pg_attribute`,
`pg_attrdef`, `pg_constraint`, `pg_indexes`, `attidentity`) e regenerado como
DDL, em vez de reinventado de memória. Depois foi conferido aplicando-o num
PGlite e testando cascata, geração de id, tipos numéricos e restrições.

**Lição registrada:** enquanto o código não estiver num repositório fora deste
container, ele está a um reinício de desaparecer.

## O que falta

| | O quê | Por que importa |
|---|---|---|
| 1 | **Pôr no git** | é o que impede a perda acontecer de novo |
| 2 | **O aplicativo de celular** | é a parte grande que ainda não existe |
| 3 | **TACO oficial** | os 73 alimentos atuais não foram conferidos linha por linha |
| 4 | **Avaliar a análise de foto** | sem fotos pesadas na balança, não há como dizer o quanto ela acerta |
| 5 | **Disparo de notificação** | o registro do aparelho existe; falta quem envie |

## Como eu começaria o aplicativo

Pela tela **"Hoje"**, que é a que o paciente abre todo dia e a única que a API
entrega numa chamada só (`GET /me/today`): plano do dia, o que já foi cumprido,
rotina, resumo da semana e sequência de dias.

Depois, nesta ordem: registrar refeição (manual antes de foto), "Fiz ✓",
mensagens, progresso.

Do lado do profissional, a lista de pacientes com os alertas
(`GET /patients`) é a tela que responde à pergunta que ele tem ao abrir o app:
quem precisa de atenção hoje.
