# Spec 02 — Plano alimentar offline

Ideia 7 do backlog · Opportunity score **16** · Esforço **M** · Dono: engenheiro-funcional

## Origem
Obrigação do PRD §2.3-1b ("o plano nunca pode sumir por falta de internet"),
**ausente do app**: grep por `offline`, `AsyncStorage` e `cache` em `app/` não
retorna nada. O Nutrium vende o plano digital como algo "sempre à mão"
([App Store](https://apps.apple.com/app/nutrium/id1136652584)); entre as
reclamações publicadas do Dietbox está **o plano alimentar que "some" numa
versão** ([guia 2026](https://hackceleration.com/pt/labs/melhor/software-para-nutricionista),
editorial, possível viés comercial).

## História de usuário
> Como paciente, quero abrir o meu plano no restaurante, no metrô ou com o
> dado móvel acabando, e ver exatamente o que posso comer, para não ter que
> escolher no escuro justamente na hora da refeição.

## Hipótese a validar
Acreditamos que **guardar o plano no aparelho** para **pacientes que abrem o
app fora de casa** eliminará o abandono no momento da decisão. Saberemos que
acertamos quando **0** aberturas da tela Plano mostrarem erro de rede nos
registros de 30 dias, e quando nenhum dos 10 primeiros pacientes relatar "o
plano não abriu".

## Fluxo
1. Toda resposta de `GET /me/plan` bem-sucedida é gravada no aparelho junto com
   o instante da gravação.
2. Ao abrir a aba **Plano** ou a tela **Hoje**, o app **mostra primeiro o que
   está no cache** e, em paralelo, busca a versão nova. Nada de spinner em tela
   cheia sobre conteúdo que já existe.
3. Chegou versão nova: a tela atualiza sem piscar e a tarja de "desatualizado"
   some.
4. Falhou a rede: fica o cache, com uma tarja discreta no topo —
   "Sem internet. Mostrando o plano de <data>." — e um botão "Tentar de novo".
5. Logout e exclusão de conta apagam o cache.

## Regras
- O cache guarda **só o plano e a rotina**: refeições (`diet_meals` com nome,
  horário, descrição, kcal, substituições, `weekday`) e `routine_tasks`.
  **Não** guarda diário, fotos, peso nem mensagens.
- Se `patient_settings.show_calories` estiver desligada, a API já não manda
  kcal; o cache guarda o que a API mandou, nunca mais do que isso. **O cache
  não pode virar a brecha que vaza número para quem optou por não ver.**
- O cache é gravado por `patient_id`. Troca de usuário no mesmo aparelho
  descarta o cache anterior antes de gravar.
- Cache sem limite de validade: um plano de 20 dias atrás, marcado como tal, é
  melhor que tela vazia. A tarja é o que protege.

## Estados
| Estado | O que a tela mostra |
|---|---|
| Primeira abertura, sem rede, sem cache | Vazio honesto: "Ainda não baixamos o seu plano. Conecte-se uma vez e ele fica guardado aqui." |
| Cache fresco (< 24 h) e sem rede | Plano normal + tarja discreta com a data |
| Cache velho (≥ 24 h) e sem rede | Plano normal + tarja mais visível + "Tentar de novo" |
| Plano vazio no servidor | "Sua nutricionista ainda não montou o seu plano." (não é erro) |
| Erro 401 (sessão expirada) | Manda para o login **sem** apagar o cache: ao voltar, o plano está lá |

## Dados
- Nenhuma tabela nova no servidor.
- No aparelho: `plan.cache.v1.<patientId>` = `{ fetchedAt, payload }`, onde
  `payload` é a resposta literal de `GET /me/plan`.
- Versionar a chave (`v1`): mudança de formato invalida o cache em vez de
  quebrar a tela.

## Analytics
`plan_opened{source:"cache"|"network"}`, `plan_cache_hit{ageHours}`,
`plan_cache_miss_offline`, `plan_refresh_failed{reason}`, `plan_cache_cleared{reason}`.

## Critérios de aceite (testáveis)
1. Abrir o Plano com rede, ativar o modo avião, matar o app, reabrir: **o plano
   aparece**, com a tarja de data.
2. A tela Plano nunca mostra spinner de tela cheia quando existe cache.
3. Login com outro paciente no mesmo aparelho **não** mostra o plano do
   anterior em momento nenhum.
4. Logout apaga a chave de cache (verificável no armazenamento).
5. Com `show_calories` desligada, o conteúdo gravado no cache **não contém**
   nenhum campo de kcal ou macro (teste de unidade sobre o payload gravado).
6. Sessão expirada e novo login mostram o plano do cache antes de a rede
   responder.

## Riscos
- **Privacidade**: plano alimentar é dado de saúde em repouso no aparelho. Em
  Android/iOS o armazenamento do app já é isolado por sandbox, mas a limpeza no
  logout é obrigatória, e o guardião-segurança deve revisar esta spec.
- Cache velho dando orientação vencida: mitigado pela tarja com data. Não
  inventar expiração silenciosa — sumir com o plano é o bug que estamos
  consertando.
