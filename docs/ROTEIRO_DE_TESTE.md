# Roteiro de teste no celular

Para você, dono do projeto, conferir com as mãos o que os testes automáticos
não alcançam: câmera, notificação, modo escuro, offline. Cada roteiro diz
**o que fazer**, **o que tem de acontecer** e **o que anotar se não
acontecer**.

Leva cerca de 40 minutos no total. Dá para fazer em pedaços: cada roteiro é
independente, menos o 0, que prepara tudo.

---

## 0. Preparar (uma vez, 10 minutos)

Na máquina onde está o código:

```bash
npm run check        # a régua: tem de terminar VERDE
npm run seed         # cria a nutricionista e os 3 pacientes de demonstração
npm run dev:api      # deixa rodando, numa aba
npm run dev:app      # noutra aba; aparece um QR Code
```

No celular, instale o **Expo Go** e aponte a câmera para o QR Code. Se o
celular e o computador não estiverem na mesma rede, não funciona — use o
`NutriApp.apk` em vez disso.

**Contas de demonstração** (a senha é a mesma em todas, `demo1234`):

| papel | e-mail |
| --- | --- |
| nutricionista | `nutricionista@exemplo.com` |
| paciente com tudo ligado | `mariana@exemplo.com` |
| paciente que registra pouco | `rafael@exemplo.com` |
| paciente sem calorias e sem peso na tela | `beatriz@exemplo.com` |

> Essas senhas são públicas: estão escritas no código da semente. Nunca rode
> `npm run seed` contra o banco de produção — o script se recusa, mas não
> conte com isso.

---

## 1. Foto de uma refeição (o caminho mais importante)

1. Entre como **Mariana**.
2. Toque em **Registrar por foto** e fotografe um prato de comida de verdade.
3. Espere a análise.

**Tem de acontecer:**

- Se o servidor estiver **sem `ANTHROPIC_API_KEY`**, aparece um aviso amarelo
  dizendo que a análise é um exemplo. Isso é o esperado, não é defeito — mas
  os itens que aparecem são sempre os mesmos (arroz, feijão, frango).
- Cada item mostra uma etiqueta: **TACO** (veio da tabela oficial) ou
  **estimativa** (a IA chutou). No rodapé da lista aparece a frase da fonte:
  "Valores nutricionais: TACO — ... NEPA/UNICAMP, 2011".
- Dá para **corrigir os gramas** de cada item, e o total muda junto.
- Dá para remover um item.
- Ao salvar, a refeição aparece em **Hoje** e no **Diário**, com a foto.

**Anote se:** o total não mudar ao corrigir os gramas; aparecer caloria sem
dizer de onde veio; a foto sumir depois de salvar.

**Para testar com a IA de verdade** é preciso pôr `ANTHROPIC_API_KEY` no
`api/.env` e reiniciar a API. Com a chave, a precisão dos números pode ser
medida: veja o roteiro 8.

## 2. Modo escuro e movimento reduzido

1. Como qualquer paciente, abra **Perfil** e role até **Aparência**.
2. Toque em **Escuro**.

**Tem de acontecer:** o app inteiro escurece na hora, inclusive a barra de
status. Feche o app **completamente** e abra de novo: continua escuro.

3. Volte para **Sistema** e troque o tema nas configurações do Android.
   O app tem de acompanhar sem reiniciar.
4. Em **Movimento**, escolha **Reduzido**. As animações passam a acontecer sem
   deslocamento (aparecem, não deslizam).

**Anote se:** alguma tela ficar com texto escuro sobre fundo escuro; a escolha
se perder ao reabrir.

## 3. Interruptores por paciente (o mais sensível do app)

1. Entre como **nutricionista** e abra a ficha do **Rafael**.
2. Confirme que **mostrar calorias** está desligado para ele.
3. Saia e entre como **Rafael**.

**Tem de acontecer:** nenhum número de caloria em tela nenhuma — nem em Hoje,
nem no plano, nem no diário, nem no resultado de uma foto. A conta não é
escondida na tela: o servidor não manda o campo.

**Anote qualquer tela em que aparecer um kcal.** Isso é o defeito mais grave
que este roteiro procura: o interruptor existe para quem tem histórico de
transtorno alimentar.

## 4. Lembretes (precisa de celular, não funciona no navegador)

1. Como **Mariana**, abra **Perfil → Lembretes** e ligue os lembretes de
   refeição. Aceite a permissão quando o Android pedir.
2. Toque em **Testar notificação agora**: tem de chegar uma notificação em
   segundos.
3. Olhe o texto na tela de bloqueio: **não pode ter caloria, peso nem
   cobrança**. Só algo como "Hora do almoço".
4. Agora, no computador, entre como nutricionista, abra o plano da Mariana e
   **mude o horário do almoço** (de 12:30 para 13:15, por exemplo). Salve.
5. No celular, feche o app e abra de novo (ou mande para segundo plano e
   volte).
6. Volte em **Perfil → Lembretes** e confira a lista de horários agendados.

**Tem de acontecer:** o horário novo aparece agendado, e o antigo sumiu. A
metade do servidor disso tem teste automático (`api/test/lembretes.test.ts`);
a metade do aparelho é este passo.

**Anote se:** o lembrete tocar no horário velho no dia seguinte.

## 5. Offline

1. Como **Mariana**, abra o **Plano** com internet.
2. Ligue o modo avião.
3. Feche e abra o app.

**Tem de acontecer:** o plano aparece, com um aviso de que está mostrando a
última versão baixada e de quando ela é. Registrar uma refeição offline tem de
avisar que vai enviar depois, e enviar sozinho quando a internet voltar.

**Anote se:** a tela ficar em branco ou girando para sempre.

## 6. Feed e comentários

1. Como **nutricionista**, abra o **Feed**.
2. Comente numa refeição da Mariana, por texto e por emoji.
3. Entre como **Mariana** e abra o **Diário**.

**Tem de acontecer:** o comentário aparece identificado como "da sua
nutricionista".

## 7. Galeria de componentes (só em desenvolvimento)

Com o app rodando pelo Expo Go, abra o endereço `/dev/gallery`.

**Até esta rodada isto não funcionava**: o roteador não conhecia o grupo
`dev` e desfazia a navegação no quadro seguinte, com ou sem sessão aberta.
Agora abre.

**Tem de acontecer:** a galeria abre com 10 seções. A 8 mostra os componentes
da Rodada 2; a 9, os da Rodada 6; a 10, a navegação em pílula (aberta e
encolhida). A demonstração de movimento mostra lado a lado o normal e o
reduzido. No **app publicado** essa rota não existe: é redirecionada para a
inicial — duas vezes, pelo portão `__DEV__` da própria área e pelo roteador.

## 8. A medição da análise de foto (no computador, não no celular)

```bash
npm run eval
```

**Tem de acontecer:** sai um quadro com 6 refeições, o erro médio de kcal e o
acerto de alimento, e termina em "Dentro dos limites".

Enquanto não houver fotos de referência, isso mede só a segunda metade da
análise (o casamento com a tabela TACO e a aritmética) e o erro de gramas
aparece como **não medido** — de propósito.

**Para medir de verdade**, que é o que falta para a loja: pese os alimentos de
uma refeição numa balança de cozinha, fotografe, salve a foto em
`api/eval/photos/` e preencha o caso em `api/eval/casos.json`. O passo a passo
está em `api/eval/README.md`. Bastam 5 ou 6 refeições para o número começar a
valer.

## 9. O cartão de refeição com a foto (Rodada 4)

Até agora a foto da refeição aparecia só no diário do paciente. O cartão novo
mostra a miniatura, os itens e **de onde veio cada número**.

1. Registre uma refeição por foto (roteiro 1).
2. Abra **Hoje**. A refeição aparece num cartão com a miniatura da foto à
   esquerda e o total à direita.
3. Toque no cartão: ele leva para o Diário.
4. Olhe as etiquetas: item que casou com a tabela diz **TACO**; item que a IA
   estimou diz **Estimativa**, e o total aparece com `≈`.
5. **Entre com a conta do nutricionista**, abra o paciente → Diário. **Agora a
   foto da refeição aparece para ele também** — antes não aparecia em lugar
   nenhum do lado do profissional.

**Tem de acontecer:** a miniatura carrega (ela é baixada com a sua sessão; se
você sair e entrar de novo, carrega de novo). Se a foto falhar, aparece um
ícone de prato, nunca um quadrado quebrado.

**Com "mostrar calorias" desligado** para aquele paciente (roteiro 3), o
cartão dele muda de forma e **não diz a palavra caloria em lugar nenhum** —
nem "— kcal".

---

## 10. O PIN de 6 dígitos e o bloqueio (Rodada 4)

1. Na conta do nutricionista, aba **Ferramentas**: o PIN agora tem **6
   dígitos**. Se o seu ainda tiver 4, ele é trocado sozinho na primeira vez
   que esta tela abre — **o código continua o mesmo**, só o PIN muda.
2. Saia, escolha "Sou paciente e tenho um código".
3. Digite o código certo e um PIN errado, **cinco vezes**.
4. Na sexta tentativa, use o **PIN certo**.

**Tem de acontecer:** a sexta tentativa é recusada com "Muitas tentativas com
este Código do Profissional. Tente de novo em 15 minuto(s)" — **mesmo com o
PIN certo**. É isso que prova que o bloqueio é do código, e não do seu
celular: trocar de rede não adianta.

Depois de 15 minutos o código volta a funcionar. Se não quiser esperar, gere
um código novo em Ferramentas.

---

## 11. As automações (Rodada 4)

Na conta do nutricionista, aba **Ferramentas**, cartão **Automações**.

1. Veja as três, todas ligadas, cada uma com a explicação do que faz.
2. Abra um paciente, mude o plano dele e salve.
3. **Entre com a conta daquele paciente** e abra Mensagens.

**Tem de acontecer:** chegou uma mensagem avisando que o plano mudou, marcada
como automática — não como se a nutricionista tivesse escrito.

4. Volte ao nutricionista, mude o plano do mesmo paciente **de novo** no mesmo
   dia. **Não pode** chegar uma segunda mensagem.
5. Desligue "Avisar quando o plano mudar" e mude o plano de outro paciente.
   **Não pode** chegar nada.
6. Aperte **Rodar agora**. Na primeira vez ele diz quantas mensagens enviou;
   **aperte de novo** e ele tem de dizer "Nada a fazer agora".
7. Role até **O que já foi feito**: cada linha diz a automação, o detalhe e
   quando foi.

**O que conferir nas mensagens automáticas:** nenhuma delas fala em caloria,
em peso ou em número. É regra, não acaso — `npm run check` reprova se alguém
escrever um número ali.

---

## 12. Os quatro defeitos que impediam de usar (Rodada 5)

Cada um destes tem teste automatizado — isto aqui é a conferência no aparelho.

**12.1 Primeiro acesso do paciente (B1).** Cadastre um paciente, entre com o
e-mail dele e a senha provisória, escolha uma senha de **10 caracteres ou
mais** e toque em "Salvar e continuar". *Tem de entrar no app, na tela Hoje.*
Antes: "Sessão expirada. Entre novamente." Confira também que, com 7
caracteres, o botão fica apagado e o campo diz "pelo menos 10 caracteres".

**12.2 Sair da conta (B2).** Perfil → "Sair da conta", nos dois papéis. *Tem de
cair na tela de entrada.* Depois repita com "Excluir a minha conta": o desfecho
é a mesma tela de entrada, nunca a tela de erro.

**12.3 Salvar o plano (B3).** Como paciente, marque duas refeições com
"Fiz ✓". Como nutricionista, abra a ficha → Plano e rotina → Editar → Salvar
plano (pode ser sem mudar nada). Volte à lista: *a adesão tem de continuar a
mesma*. Depois, no app do paciente, os "Fiz ✓" continuam marcados.
Experimente também **renomear** uma refeição: o histórico dela acompanha o
nome novo. E **tirar** uma refeição do plano: ela some das duas telas, **sem
mexer nos dias passados** (ver 13.1).

**12.4 Gramas na revisão da foto (B4).** Tire a foto, toque em "Ajustar" num
item, **apague** o campo de gramas e digite o mesmo número de novo. *As
calorias têm de voltar ao que eram.* Com o campo vazio, "Confirmar e salvar"
recusa e diz qual item está sem quantidade — nada é salvo com 0 kcal.

---

## 13. O que mudou na Rodada 6

**13.1 O plano muda, o passado não (N2).** Anote a adesão da Mariana na lista
de pacientes. Abra a ficha → Plano e rotina → Editar → "Adicionar refeição" →
"Ceia / 22:00 / 150 kcal" → Salvar plano. Volte à lista: *a adesão tem de
estar igualzinha*. No app da paciente, "Hoje" passa a pedir a Ceia, e o **dia
anterior** (seta para trás no Progresso/Hoje) continua mostrando as quatro
refeições de antes — sem Ceia. Repita tirando uma refeição: os dias passados
não se mexem, e de hoje em diante ela não é mais cobrada.
Depois **recrie** a refeição tirada com o mesmo nome: ela volta **por fazer**,
sem o "Fiz ✓" antigo.

**13.2 Trocar a senha pelo Perfil (N1).** Perfil → "Trocar senha", nos dois
papéis. *Tem de abrir a tela "Trocar a senha"* (antes voltava para a tela
inicial). Com a senha atual errada, o servidor recusa em português; com a
certa, salva e você **continua logado**. "Cancelar" volta para a sua área.

**13.3 Primeiro acesso sem campo decorativo (N3).** No primeiro acesso a tela
agora pede **só** a senha nova e a repetição: o servidor não conferia a senha
atual nesse caso, e campo que ninguém confere não deve ser pedido. (Se o
guardião decidir conferir, o campo volta.)

**13.4 Nome da refeição vinda da foto (N6).** Na revisão da foto, escolha
"Jantar" e salve **sem digitar título**. No diário — seu e do nutricionista —
o registro tem de aparecer como **"Jantar"**, não como "Refeição".

---

## 14. Atualizações pelo ar (depois do APK novo)

Só vale com o **APK novo**, o primeiro que leva dentro o endereço do servidor
de atualizações e o certificado de assinatura. Instale esse APK uma vez.

**14.0 Onde se confere a versão.** Abra **Perfil** (nos dois papéis) e role
até o fim. No rodapé, abaixo de "NutriApp · dados hospedados no Brasil",
aparece em letra pequena:

- `Versão 1.0.0` — a versão do app, a mesma do `app.json`;
- e, logo abaixo, de onde veio o conteúdo que está rodando:
  - recém-instalado pelo APK: **"Conteúdo original da instalação, de
    28/12/2026 · código a1b2c3d4"**;
  - depois que uma atualização pelo ar pegou: **"Atualização de 30/12/2026 ·
    código f47ac10b"**.

Esse `código` são os primeiros 8 caracteres do identificador da atualização
publicada: é com ele que eu caso o que está no seu aparelho com o que está no
servidor quando algo der errado. No navegador (a bancada web) aparece só a
linha da versão — lá não existe atualização pelo ar.

**14.1 A atualização chega sem instalar nada.** Anote antes o que o rodapé do
Perfil diz (passo 14.0). Peça uma mudança visível, eu publico com
`npm run publicar:atualizacao`, e no celular: **feche o app, abra** (a
atualização baixa em segundo plano), **feche e abra de novo**. A mudança tem
de aparecer — sem instalar APK nenhum — e o rodapé do Perfil tem de ter
virado "Atualização de <a data de hoje> · código <outro>". É esse rodapé que
prova que pegou.

**14.2 A fechadura (o teste que prova a assinatura).** Com a chave privada
guardada no lugar certo, publicar funciona. Agora peça para eu escrever no
balde do Storage **um manifesto trocado sem a chave privada** — é o que faria
quem roubasse a chave de serviço do Supabase. O celular tem de **ignorar** essa
atualização: o app continua com a versão que já tinha, e o log do aparelho diz
`Code signing verification failed`. Nada muda na tela, e é esse o sucesso.

**14.3 O que continua exigindo APK novo.** Biblioteca com código nativo,
permissão nova do Android, ícone, e qualquer mudança da `version` do app. Não
é limitação desta escolha, é da plataforma.

---

## 15. A Rodada 7: velocidade, a triagem ligada e a foto que voltou

Esta rodada mexeu em três coisas que você consegue sentir no aparelho.

**15.1 O app parecer mais rápido (o motivo da rodada).** Entre na conta da
Mariana e **toque uma vez em cada aba de baixo**: Plano, Diário, Progresso,
Conversa, Perfil, Hoje.

- *Tem de acontecer:* cada tela aparece praticamente no toque. Enquanto o dado
  não chega, você vê o indicador girando **dentro da tela**, nunca uma área
  cinza vazia. Da segunda vez em diante é instantâneo.
- *Anote se:* alguma aba ficar com a área de conteúdo em branco por mais de um
  piscar de olhos, ou se o indicador aparecer e sumir duas vezes seguidas.

**15.2 Abrir o app.** Feche o app de verdade (tire da lista de recentes) e
abra. Entre.

- *Tem de acontecer:* da senha até a tela "Hoje" com conteúdo, uma espera só —
  não três. Em rede ruim ainda demora, mas numa única etapa.
- *Anote se:* a tela "Hoje" aparecer vazia e só depois preencher em dois
  pulos.

**15.3 A lista de pacientes (conta da nutricionista).** Abra o app como
nutricionista.

- *Tem de acontecer:* a lista aparece com adesão, dias sem registro e
  mensagens não lidas de cada paciente, igual a antes. O que mudou é interno:
  o servidor passou a montar a lista inteira em 9 consultas, e não em 9 por
  paciente.
- *Anote se:* algum número da lista estiver diferente do que a ficha daquele
  paciente mostra por dentro.

**15.4 A triagem do primeiro acesso (NOVA — as suas perguntas no ar).** Como
nutricionista, **Cadastrar paciente** com um e-mail novo; anote a senha
provisória. Saia, entre com ela, troque a senha.

- *Tem de acontecer:* logo depois da troca, aparece **"Como você se sente com
  números"**, com o seu texto de abertura e as quatro perguntas. Cada pergunta
  tem "Prefiro não responder", e o rodapé tem **Pular**. Responder leva a
  "Obrigado" — **sem nota, sem faixa, sem cor, sem nada sobre a pessoa**. Se
  você pular, vai direto para Hoje, e o app não insiste em nenhuma abertura
  seguinte.
- *Depois:* volte para a conta da nutricionista, abra a ficha desse paciente e
  role até **"Respostas do primeiro acesso"**. Você lê as respostas **com as
  palavras dela**, e a data. Se ela tiver marcado "Atrapalha, prefiro não ver",
  "Prefiro não ver peso no app" ou "Sim, pelo menos no começo", aparece a
  sugestão de desligar calorias e peso, **com um botão**: a chave continua
  ligada até você tocar nele. Confira que continua: Beatriz, na demonstração,
  já tem as respostas semeadas.
- *Anote se:* aparecer qualquer número, nota, barra ou rótulo sobre a pessoa —
  em qualquer das duas telas. Isso é defeito grave, não ajuste.

**15.5 A foto no servidor de verdade (só na API publicada).** Com o app
apontando para a API de produção: registre uma refeição por foto e depois abra
o **Diário**.

- *Tem de acontecer:* a miniatura da refeição aparece. Antes desta rodada,
  baixar a foto do balde respondia erro 500 — o envio ia, a imagem não voltava.
- *Anote se:* o cartão aparecer com um quadrado cinza no lugar da foto.
- *Observação:* exige a API republicada pelo orquestrador; sem isso, o defeito
  antigo continua no ar.

---

## 16. A Rodada 8: o peso em tendência

**16.1 A tendência como leitura principal (conta do paciente).** Entre como um
paciente que tenha peso ligado (na demonstração, Mariana) e abra **Progresso**.

- *Tem de acontecer:* o número grande do cartão de peso agora tem a palavra
  **"tendência"** embaixo, e a última pesagem aparece menor, com a data
  ("última pesagem em 28 dez: 91,4 kg"). Abaixo do gráfico, duas variações:
  **nos 7 dias** e **nos 30 dias**, cada uma com sinal (+ ou −) e em kg.
- *No gráfico:* a linha grossa é a tendência; os pesos crus viraram **pontinhos
  pequenos e apagados**. A linha da meta continua pontilhada.
- *Anote se:* aparecer percentual, seta, cor verde/vermelha ou qualquer palavra
  de elogio ou cobrança sobre o resultado. Nada disso pode existir ali.

**16.2 O susto que não acontece mais.** Registre, hoje, um peso **1,5 kg acima**
do último.

- *Tem de acontecer:* o pontinho do gráfico sobe bastante, e o número grande
  (a tendência) sobe **pouco** — algo em torno de 100 a 200 g. Esse é o ponto
  inteiro da função: um dia de sal não vira um resultado.
- *Depois:* registre de novo o peso anterior no dia seguinte, se quiser ver a
  linha voltar devagar.

**16.3 Quem tem pouca pesagem.** Num paciente com **uma ou duas** pesagens só.

- *Tem de acontecer:* o número grande é o peso cru, e logo abaixo: "Ainda
  calculando a tendência…". Sem gráfico de tendência e sem variação de 7/30.

**16.4 Quem não vê peso (o caso que importa).** Entre como o paciente que está
com **peso desligado** na ficha (na produção, o paciente 7, com calorias e peso
em `false`).

- *Tem de acontecer:* a tela de Progresso **não tem cartão de peso nenhum** —
  nem número, nem gráfico, nem campo para registrar, nem a palavra
  "tendência". Só o calendário de dias registrados e, se houver, as medidas.
- *Anote se:* aparecer qualquer peso ou tendência. Isso é defeito grave.

**16.5 O lado do profissional.** Abra a ficha desse mesmo paciente (o de peso
desligado) → **Progresso**.

- *Tem de acontecer:* você, como profissional, vê o gráfico completo —
  tendência, pontinhos crus e a linha da meta — e os números "tendência hoje",
  "última pesagem", "tendência nos 7 dias" e "nos 30 dias". A chave poupa o
  paciente, não cega quem acompanha.
- *Lacuna longa:* se o paciente passou mais de 21 dias sem pesar, a linha de
  tendência **para** antes do vazio e recomeça depois. Isso é proposital: a
  média de um peso de dois meses atrás com o de hoje não diria nada.

---

## 17. A Rodada 8: marcos que nunca zeram

**17.1 O reconhecimento aparece uma vez.** Na conta de um paciente de
demonstração, registre uma refeição e volte para **Hoje**.

- *Tem de acontecer:* um cartão discreto com o que foi feito ("Primeira
  refeição registrada.") e, embaixo, **"No seu ritmo."**, com um botão
  **"Obrigado"**. Sem confete, sem som, sem contagem.
- *Toque em "Obrigado":* o cartão some. **Feche o app, abra de novo: ele não
  volta.** O visto fica no servidor, então nem reinstalar o traz de volta.

**17.2 A corrente saiu da tela Hoje.** Olhe o cabeçalho de **Hoje**.

- *Tem de acontecer:* **não há mais** a chama com "N dias seguidos" ali. A
  contagem virou uma linha pequena, cinza, no fim do cartão de aderência em
  **Progresso** — sem cor de alerta quando é interrompida.
- *Anote se:* aparecer qualquer frase do tipo "não perca", "você vai perder",
  "falta 1 dia" ou qualquer urgência. Isso é proibido no projeto.

**17.3 Nada se perde quando a pessoa some.** Anote os marcos que aparecem em
**Progresso** e as datas. Passe alguns dias sem registrar nada (ou peça ao
orquestrador para simular) e abra de novo.

- *Tem de acontecer:* **a mesma lista, com as mesmas datas.** Nenhum marco
  volta a ficar pendente e nada recomeça do zero.

**17.4 O próximo marco é UM só.** Na faixa de Progresso.

- *Tem de acontecer:* abaixo dos conquistados, no máximo **um** item em cinza,
  com "A caminho". Nunca uma lista de coisas a conquistar.

**17.5 Desligar os marcos.** Na conta da nutricionista, abra a ficha do
paciente → cartão **"O que este paciente vê no app"** → desligue **"Marcos e
conquistas"**.

- *Tem de acontecer:* na conta do paciente, **nenhuma tela** fala em marco:
  nem cartão em Hoje, nem faixa em Progresso. Sem nenhuma explicação ao
  paciente de que algo foi desligado.
- *E na ficha:* você, profissional, continua vendo a lista "Marcos
  conquistados", com as datas. É histórico de comportamento, não placar.

**17.6 Quem não vê peso.** No paciente com peso desligado.

- *Tem de acontecer:* o marco "Primeiro peso registrado" **nunca** aparece, nem
  como conquistado nem como próximo.

---

## 18. A Rodada 8: o resumo da sua carteira

**18.1 Abrir o resumo.** Na conta da nutricionista: aba **Ferramentas** →
cartão **"Resumo da semana"** → botão.

- *Tem de acontecer:* a tela abre com o período da semana no topo, o subtítulo
  **"Quem precisa de você esta semana, e por quê."** e três blocos, nesta
  ordem: **Precisam de você**, **Indo bem**, **Números da semana**.
- *Cada nome do primeiro bloco* tem uma linha de motivo em português ("4 dias
  sem registrar", "registrou e ainda não teve retorno seu") e um botão de ação
  ("Abrir conversa", "Abrir diário"). Toque: vai direto ao lugar certo.
- *Anote se:* aparecer qualquer posição ("1º"), nota, pontuação, percentual por
  paciente, "melhor" ou "pior". Nada disso pode existir — é a linha que a spec
  proíbe cruzar.

**18.2 Com o seed.** Com os três pacientes da demonstração, a **Beatriz** (que
sumiu) tem de estar em "Precisam de você" com o motivo de dias sem registrar,
e a **Mariana** em "Indo bem".

**18.3 Semanas anteriores.** Toque em **"Semana anterior"** algumas vezes.

- *Tem de acontecer:* o resumo de cada semana abre, inclusive de quatro semanas
  atrás. A tela não fica em branco quando aquela semana nunca foi gerada: o
  resumo é montado na hora.

**18.4 Rodar a automação duas vezes.** Em Ferramentas → automações → ligue
**"Resumo da sua carteira, às segundas"** e toque em "Rodar agora" **duas
vezes**.

- *Tem de acontecer:* a segunda execução **não** cria um segundo resumo da
  mesma semana. Na lista de execuções, aparece uma linha só para a semana.

**18.5 Quem não vê o resumo.** Entre na conta de um paciente.

- *Tem de acontecer:* nada no app do paciente menciona o resumo da carteira. Ele
  é do profissional e só dele.

---

## O que este roteiro NÃO cobre

- **Push remoto** (notificação enviada pelo servidor): depende de uma conta
  Expo, que o projeto ainda não tem. Os lembretes do roteiro 4 são locais,
  agendados no próprio aparelho, e funcionam sem isso. As automações do
  roteiro 11 chegam na caixa de mensagens do app, não na tela de bloqueio —
  é o mesmo motivo.
- **Agendador de verdade:** as automações rodam quando alguém bate na rota
  (o botão "Rodar agora", ou um cron de fora). Numa função de borda não há
  processo vivo para acordar sozinho às segundas.
- **Contêiner da API:** o `api/Dockerfile` foi escrito e não foi construído
  — não há Docker na máquina onde ele nasceu.
- **iPhone**: nunca foi testado em um.
- **A atualização pelo ar chegando de verdade** (roteiro 14): depende do APK
  novo, de o balde existir no Storage e da rotação da chave de serviço, que
  ainda não aconteceu. Tudo que dá para provar sem aparelho — bytes literais,
  assinatura, recusa de pacote adulterado — está em `npm run check`.
- **Build de loja**: o APK atual é gerado à mão; a configuração de tela de
  abertura (splash) entrou depois do APK que está instalado e só aparece no
  próximo.

---

## 19. A Rodada 9: a abertura do app (é a queixa do dono)

Tudo aqui se testa **abrindo o app**, e o que se cronometra é uma coisa só:
**quanto tempo até aparecer conteúdo** — número, nome, botão. Não vale contar
o "Abrindo…": ele é espera, não conteúdo.

### 19.1 A sequência não tem mais tela vazia no meio

1. Feche o app de verdade (passe nos recentes e arraste para cima).
2. Abra e **olhe a sequência**, sem pressa de tocar em nada.
3. *Tem de acontecer:* tela de abertura com a marca → **conteúdo**. Duas
   etapas. Se você vir um retângulo em branco entre uma e outra, o conserto
   não pegou neste aparelho — me diga.

### 19.2 Abrir sem internet, já tendo entrado antes

1. Entre no app normalmente, uma vez, com internet.
2. Feche o app. **Ligue o modo avião.**
3. Abra o app e conte os segundos.
4. *Tem de acontecer:* a sua tela inicial aparece em cerca de **um segundo**,
   com o seu nome e com o seu dia como ele estava na última vez — o anel, o
   plano do dia, tudo. No alto da tela há uma tarja amarela dizendo "Sem
   internet. Mostrando o seu dia como estava em …", com a data e a hora.
   É essa tarja que diz a verdade; ela não é defeito.
5. *Não pode acontecer:* "Abrindo…" parado, cartão de erro no lugar do seu
   dia, ou cair na tela de entrada. Modo avião não é sessão expirada.
   (Até a rodada 10 o que aparecia aqui era **cartão de erro**: este
   documento prometia o que o app não fazia. Agora faz — e se no seu aparelho
   ainda aparecer erro, me diga, porque aí a promessa continua falsa.)
6. **Só na primeiríssima vez** — aparelho novo, app recém-instalado, nunca
   aberto com internet — não há o que mostrar, e a tela diz "Ainda não
   baixamos o seu dia" com um botão de tentar de novo. É o esperado.

### 19.3 Abrir com internet ruim

1. Mesma coisa, mas em vez do modo avião use uma rede ruim de verdade (dados
   móveis com uma barra, ou o wi-fi do elevador).
2. *Tem de acontecer:* o conteúdo aparece na mesma hora, igual ao teste
   anterior. A confirmação com o servidor acontece atrás, e você só percebe se
   algo mudou do outro lado (o nutricionista desligou uma chave, por exemplo):
   aí a tela se ajusta sozinha alguns segundos depois.

### 19.4 A sessão que caiu de verdade continua caindo

1. Peça para o nutricionista excluir/desativar a sua conta (ou troque a sua
   senha em outro aparelho).
2. Abra o app **com internet**.
3. *Tem de acontecer:* a tela aparece por um instante com o que estava
   guardado e, assim que a confirmação volta, o app leva você para a entrada.
   Esse instante é o preço de a tela não esperar pela rede; ele só existe para
   quem já tinha entrado neste aparelho.

### 19.5 Sair da conta enquanto o app ainda está confirmando (30 segundos)

1. Modo avião **desligado**, mas numa rede ruim (ou peça para alguém tirar o
   wi-fi no meio) — o que se quer é que a confirmação com o servidor demore.
2. Abra o app e, **nos primeiros segundos**, vá em Perfil → "Sair da conta".
3. *Tem de acontecer:* você volta para a tela de entrada e **fica** nela.
4. *Não pode acontecer:* a tela do paciente voltar sozinha alguns segundos
   depois, como se você não tivesse saído. Isso acontecia: a resposta atrasada
   do servidor ressuscitava a sessão e regravava os seus dados no aparelho.

### 19.6 Conta encerrada limpa o aparelho (precisa da nutricionista)

1. Entre no app, use-o um pouco (abra "Hoje" e "Meu plano"), e ligue os
   lembretes.
2. Peça para a nutricionista desativar a sua conta.
3. Abra o app com internet: ele leva você para a entrada (teste 19.4).
4. *Tem de acontecer:* **nenhum lembrete do app toca depois disso**, e ao
   entrar com outra conta no mesmo aparelho não aparece nada da conta
   anterior. Antes, só o botão "Sair" limpava; a conta encerrada deixava para
   trás o plano guardado e os lembretes agendados.

### 19.7 Os ícones

1. Abra o app e olhe a barra de abas no primeiro segundo.
2. *Tem de acontecer:* os ícones estão lá. A fonte deles agora vai embutida no
   app (Android e iPhone).
3. *Se você vir o espaço do ícone vazio por um piscar* — e só no primeiro
   segundo da primeira abertura — está dentro do esperado, e é o que se trocou
   pelo app abrir antes. Se o ícone **não voltar**, é defeito: me diga.

### 19.8 O vão embaixo das telas de entrada e da ficha do paciente

1. Abra "Entrar", "Entrar com código" e a ficha de um paciente.
2. *Tem de acontecer:* o conteúdo termina perto do fim da tela. Antes havia
   70 px de vazio reservados para uma barra de abas que não existe nessas
   telas.

### 19.9 No computador (opcional, 3 minutos)

`npm run medir:abertura` constrói a versão web e mede quatro aberturas (a
segunda abertura de quem já usou o app, a primeira, a de quem tem meia sessão
guardada e a de quem nunca entrou), com uma API de mentira que responde no
tempo que você mandar: `--atraso 6000` finge uma rede ruim.

O número que importa é **`primeiro-conteudo`** — o instante em que a tela tem
o que você veio ver. A linha `ABERTURA-SONDA texto-na-tela=` ao lado dele é a
conferência independente: o medidor lê o texto da tela a cada 40 ms e diz
quando "Seu dia" apareceu. Se as duas discordarem, acredite na sonda.
`primeira-tela` é outra coisa: é a moldura, que pode ainda estar dizendo
"Abrindo…". Não é o celular, mas é a mesma régua antes e depois.

## 20. Os consertos de 30/12 (10 minutos, pelo ar)

### 20.1 A pílula encolhe no SEU celular (o conserto mais provável de notar)

1. Abra "Hoje" e role a lista para baixo **devagar**, com o dedo, como você
   leria uma lista de verdade.
2. *Tem de acontecer:* a pílula de navegação encolhe depois de uns poucos
   milímetros de rolagem, e volta a abrir assim que você sobe um pouco.
3. *O que se consertou:* a conta exigia 6 px **por quadro**, e não 6 px
   rolados. Num aparelho de 120 Hz — a maioria dos Android novos — isso vira
   720 px por segundo, e a pílula podia não encolher nunca numa rolagem
   tranquila. Se o seu celular tem 120 Hz, era este o defeito.
4. *Também tem de continuar valendo:* segure o dedo parado na tela, só
   tremendo. A pílula não pode piscar.

### 20.2 "Hoje" sem internet tem porta para a Conversa

1. Ponha o celular em modo avião e abra o app (com a sessão já aberta).
2. Se a tela "Hoje" vier com o dia guardado, volte um dia para trás até cair
   no estado **sem nada guardado** — ou limpe os dados do app e entre de novo
   em modo avião.
3. *Tem de acontecer:* mesmo na tela de "não conseguimos carregar", o
   cabeçalho está lá com o seu nome e com a **engrenagem**, e a **Conversa
   continua na barra de baixo**. Toque nela: a Conversa abre com as mensagens
   guardadas, e o que você escrever fica na fila para sair quando a internet
   voltar.
4. *O que se consertou:* esse estado não tinha cabeçalho nenhum, e portanto
   nenhuma porta para a Conversa — que é justamente quando mais se quer
   perguntar alguma coisa. O cabeçalho também subiu para o lugar certo —
   antes, só nesse estado, a área de cima do celular era contada duas vezes e
   o conteúdo descia um pouco.
5. *Mudou na rodada seguinte:* aquele botão de Conversa do cabeçalho virou a
   engrenagem, porque a Conversa voltou a ser item da barra. O ponto de
   mensagem nova foi junto: agora ele fica sobre o ícone da Conversa, na
   barra.

### 20.3 A Conversa com as mensagens desligadas

Precisa da conta da nutricionista.

1. Na ficha do paciente, desligue "Mensagens".
2. No celular do paciente, puxe para atualizar.
3. *Tem de acontecer:* o item **Conversa some da barra** (antes era um botão
   no cabeçalho que sumia). Se você espiar o servidor, `GET /me/unread` nem
   chega a ser pedido pelo app — e, se alguém o pedir à mão, responde 403.

### 20.4 O site no computador continua entrando (depois de mexer no endereço)

1. Abra o site publicado e entre.
2. *O que se consertou:* o servidor aceitava **um** endereço de site. Quando o
   do GitHub Pages foi autorizado, o da Netlify parou de funcionar no mesmo
   instante — sem erro em lugar nenhum, porque quem recusa é o navegador.
   Agora `app_config.cors_origin` aceita vários, separados por vírgula: ao
   mudar de hospedagem, acrescente o novo, confira que o antigo ainda entra, e
   só então tire o velho.

## 21. A Rodada 10: o computador ganha forma (15 minutos, no navegador)

Tudo desta seção é **no computador**, numa janela larga. No celular nada
mudou, e isso também é coisa de conferir: o item 21.5 é só isso.

### 21.1 A lista não sai mais da tela (é o maior ganho para quem atende)

1. Entre como **nutricionista** numa janela de pelo menos 1200 px de largura.
2. *Tem de acontecer:* a lista de pacientes ocupa uma coluna à esquerda, de
   largura fixa, e à direita está escrito "Escolha um paciente".
3. Clique num paciente.
4. *Tem de acontecer:* a ficha abre **à direita**, e a lista continua no mesmo
   lugar, do mesmo tamanho, com o paciente aberto marcado em verde. A lista
   não pisca nem muda de largura.
5. Clique em outro paciente, e em outro. *Tem de acontecer:* só o lado direito
   troca.

### 21.2 O "voltar" do navegador, e o link colado

1. Com três pacientes abertos em sequência, aperte o **voltar do navegador**.
   *Tem de acontecer:* volta ao paciente anterior, depois ao anterior, e por
   fim à lista. Nunca sai do painel nem cai numa tela branca.
2. Copie o endereço de uma ficha (algo como `.../paciente/3`), abra uma aba
   nova e cole.
3. *Tem de acontecer:* abre a ficha certa, **com a lista já montada ao lado**.
4. Nessa aba nova, clique em "Pacientes" no alto da ficha. *Tem de acontecer:*
   vai para a lista — mesmo sem haver histórico para voltar. (Era aqui que o
   botão ficava inerte.)

### 21.3 A janela espremida (1024–1199 px)

1. Com uma ficha aberta, estreite a janela até algo em torno de 1100 px.
2. *Tem de acontecer:* a ficha passa a entrar **por cima** da lista, que
   continua visível atrás; o trilho da esquerda encolhe para só ícones.
3. Aperte **Esc**. *Tem de acontecer:* a ficha fecha e a lista volta inteira.
4. Alargue de novo até passar de 1200. *Tem de acontecer:* a ficha volta a ser
   coluna fixa, sem fechar e sem recarregar nada.

### 21.4 O dia e a semana lado a lado (conta de paciente)

1. Entre como **paciente** (Mariana) numa janela larga.
2. *Tem de acontecer:* "Hoje" fica em duas colunas — à esquerda o plano, o
   botão de registrar e a rotina; à direita o anel do dia, **"Sua semana"** e o
   peso. A semana é informação que no celular mora em Progresso.
3. No canto superior direito há a **engrenagem** (não mais o ícone de
   conversa): ela abre Configurações.
4. Se houver mensagem não lida, o item **Conversa** do trilho tem um pontinho
   vermelho. Abra a Conversa e volte: o ponto some.

### 21.5 No celular nada disso aparece

1. Abra as mesmas telas no celular (ou aperte "Ver em celular" no alto da
   janela).
2. *Tem de acontecer:* "Hoje" é a pilha de sempre, **começando pelo anel**, sem
   o cartão "Sua semana"; a ficha de um paciente é a página empilhada de
   sempre, sem lista ao lado. Se alguma dessas duas coisas aparecer no
   celular, é defeito.

---

## 22. Importar o plano de um PDF, e o aniversário (20 minutos)

> **A tela existe desde a Rodada 12.** O roteiro do celular é o **23**, logo
> abaixo. O que vem aqui continua valendo como conferência pelo terminal,
> para separar defeito de tela de defeito de servidor.

### 22.0 Antes: um aviso sobre os seus PDFs

Os dois arquivos que você mandou **não vão passar**, e isso é de propósito.
Eles foram exportados com as páginas viradas em imagem, e leitura de texto
não alcança imagem. O app vai recusar com uma frase explicando. Para testar
de verdade, use os arquivos de exemplo que o próprio repositório gera (passo
22.1) — ou peça ao consultório um PDF exportado com **texto selecionável**
(se você consegue marcar uma palavra do plano com o cursor no computador,
serve). A explicação longa dos porquês está em `docs/DECISOES.md`.

### 22.1 Pelo terminal, hoje

```bash
cd api && node scripts/gerar-pdfs-de-exemplo.mjs   # cria test/pdfs/*.pdf
npm run dev                                         # noutra aba
```

Entre como nutricionista e pegue o token (o bloco de `curl` do `docs/API.md`
faz isso). Depois:

```bash
# 1. ENVIAR o PDF — vira RASCUNHO, e nada muda para o paciente
curl -s -X POST localhost:3333/patients/1/plan-imports \
  -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d "{\"fileName\":\"plano.pdf\",\"fileBase64\":\"$(base64 -w0 api/test/pdfs/plano-consultorio-a.pdf)\"}"
```

*Tem de acontecer:* volta `201`, com `status: "rascunho"`, as quatro
variantes ("DIA A DIA OPÇÃO 1", "DIA A DIA OPÇÃO 2", "2 REFS (JEJUM)", "DIA
DE REF LIVRE"), cada item com a lista de equivalentes ("arroz **ou** batata
**ou** macarrão", com as gramas de cada um), e um bloco `documento` dizendo
*este PDF diz ser de Joana Ribeiro da Silva, 34 anos*.

Se o paciente de id 1 **não** se chamar Joana, repare no campo `avisos`:
deve vir `nome-diferente`. Esse aviso é o que salva de importar o plano de
um paciente na ficha de outro.

```bash
# 2. Conferir que o paciente ainda NÃO recebeu nada
curl -s localhost:3333/me/plan -H "Authorization: Bearer $TOKEN_DO_PACIENTE"
#    → "variantes": []   ← tem de estar vazio

# 3. APROVAR
curl -s -X POST localhost:3333/patients/1/plan-imports/1/aprovar \
  -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{}'

# 4. Agora sim
curl -s localhost:3333/me/plan -H "Authorization: Bearer $TOKEN_DO_PACIENTE"
```

*Tem de acontecer:* agora as quatro variantes aparecem para o paciente, com
as opções de troca de cada item. **Só a aprovação põe o plano em vigor** —
essa é a regra principal desta função inteira.

```bash
# 5. O PDF original continua lá, para conferir a transcrição contra a fonte
curl -s localhost:3333/patients/1/plan-imports/1/arquivo \
  -H "Authorization: Bearer $TOKEN" -o /tmp/conferir.pdf && xdg-open /tmp/conferir.pdf

# 6. A recusa honesta
curl -s -X POST localhost:3333/patients/1/plan-imports \
  -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d "{\"fileName\":\"x.pdf\",\"fileBase64\":\"$(base64 -w0 api/test/pdfs/plano-em-imagem.pdf)\"}"
```

*Tem de acontecer:* `422`, `pdf_sem_texto`, e uma frase dizendo que as
páginas são imagens e pedindo um PDF com texto selecionável. **Não** pode
voltar um plano vazio.

```bash
# 7. A Conclusão (o segundo PDF), separada do plano
curl -s -X POST localhost:3333/patients/1/plan-imports \
  -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d "{\"kind\":\"explicacao\",\"fileName\":\"e.pdf\",\"fileBase64\":\"$(base64 -w0 api/test/pdfs/explicacao-com-macros.pdf)\"}"
# aprovar como no passo 3, e então:
curl -s localhost:3333/me/plan/conclusao -H "Authorization: Bearer $TOKEN_DO_PACIENTE"
```

*Tem de acontecer:* meta de água, calorias, macros e o texto. Agora desligue
"mostrar calorias" para esse paciente e repita: os números **somem do texto
também**, e aparece uma frase dizendo que trechos foram escondidos. Se algum
número de caloria sobrar no texto, é defeito.

Com o arquivo `explicacao-sem-macros.pdf` (que imita o seu, com os números
dentro de um gráfico), os macros vêm **vazios** e a resposta traz a frase
pedindo que sejam digitados à mão. É o certo: melhor em branco que chutado.

### 22.2 No celular, quando a tela chegar

1. Na ficha de um paciente, **Plano alimentar → Importar PDF**. Escolha o
   arquivo.
2. *Tem de acontecer:* uma tela de **revisão**, dizendo em cima de quem o
   PDF diz ser. Confira se é o paciente certo **antes de qualquer coisa**.
3. Role até o fim: o que o app não entendeu aparece numa lista separada,
   **com o trecho original do PDF do lado**. Corrija ou apague.
4. **Aprovar**. Só então entre com a conta do paciente: as variantes
   aparecem como abas ("Dia a dia 1", "Jejum", …), e tocar num item mostra
   as trocas equivalentes com as gramas.
5. Ainda na conta do paciente, o botão **Conclusão** abre a explicação, fora
   da tela das refeições.

### 22.3 Feliz aniversário

Não dá para esperar o dia: mude a data de nascimento do paciente para hoje
na ficha e force uma corrida das automações — é o botão "rodar agora" da
tela de automações, ou, pelo terminal:

```bash
curl -s -X POST localhost:3333/automations/run \
  -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{}'
```

1. *Tem de acontecer:* chega **uma** mensagem de parabéns na conversa.
2. Force de novo, três vezes. *Tem de acontecer:* continua **uma**. Receber
   "feliz aniversário" duas vezes é a diferença entre carinho e robô.
3. Leia o texto: ele não fala de peso, de meta nem de dieta, e não "libera"
   nada. Se falar, é defeito.
4. Na tela de bloqueio, a notificação não diz o nome de ninguém.

---

## 23. A Rodada 12: as telas que ligaram o que já existia (25 minutos)

Até agora, doze rotas da API e cinco componentes prontos não tinham uma
única tela que os usasse. Este roteiro é a conferência de que passaram a ter.
Faça na ordem: o 23.1 produz o plano que o 23.2 lê.

### 23.1 Importar o plano de um PDF, no celular (nutricionista)

Antes: gere os PDFs de exemplo, como no passo 22.1
(`cd api && node scripts/gerar-pdfs-de-exemplo.mjs`) e deixe um deles num
lugar que o celular alcance — mande para você mesmo pelo WhatsApp ou pelo
e-mail, e salve nos Arquivos do aparelho. **Os dois PDFs que você mandou não
passam**, e o porquê está no 22.0.

1. Entre como nutricionista, abra um paciente e toque em **Importar de PDF**
   (é o segundo atalho da ficha, ao lado de "Plano e rotina").
   *Tem de acontecer:* a tela abre dizendo que nenhum arquivo foi importado
   ainda, com dois botões: o do plano e o da explicação.
2. Toque em **Enviar o PDF do plano** e escolha o arquivo.
   *Tem de acontecer:* a gaveta de arquivos do sistema abre **mostrando só
   PDFs**; depois de escolher, o botão fica "Enviando o arquivo…" por alguns
   segundos e a tela de revisão abre sozinha.
   *Se não acontecer:* anote se travou na gaveta (problema do seletor) ou se
   voltou com um aviso (a frase do aviso é o que interessa).
3. Na revisão, confira nesta ordem:
   - a **tarja âmbar** no topo diz que é rascunho e **quantos trechos pedem
     conferência**. Nada disto vale para o paciente ainda;
   - logo abaixo, a **conferência de destinatário**: "o arquivo diz ser de
     Joana Ribeiro da Silva" contra o nome da ficha. Se você importou na
     ficha errada de propósito, ela fica **vermelha** e oferece trocar de
     ficha. Faça esse teste uma vez — é o erro mais caro desta função;
   - cada refeição é um cartão com o selo "Entendido" / "Em dúvida" / "Não
     entendido" **escrito**, não só colorido, e com **o trecho original do
     PDF colado embaixo**. Compare duas ou três linhas com o papel;
   - os equivalentes aparecem todos ("• arroz … / ou batata … / ou
     macarrão …"). Aqui é de propósito: quem revisa precisa ver todos.
4. Toque em **Só o que preciso conferir**.
   *Tem de acontecer:* ficam só os cartões com pendência. Se não houver
   nenhum, aparece "Nada pendente".
5. Toque em **Abrir o PDF original**.
   *Tem de acontecer:* o PDF abre no visualizador do aparelho. (Este é o
   passo mais provável de falhar em aparelho sem leitor de PDF instalado —
   anote o modelo se falhar.)
6. Role até o fim: **Trechos que ficaram de fora**, cada um com a página e o
   motivo. Eles não vão para o paciente, e a tela diz isso.
7. Toque em **Publicar para o paciente**.
   *Tem de acontecer:* a tarja some, o estado vira "publicado", e o botão de
   publicar desaparece.
8. Volte, importe outro e toque em **Descartar o rascunho**.
   *Tem de acontecer:* ele pergunta antes ("Descartar este rascunho?") e só
   descarta depois do segundo toque.

### 23.2 O plano de verdade, do lado do paciente

Entre como o paciente em cuja ficha você publicou, e abra **Meu plano**.

1. *Tem de acontecer:* no topo, uma **fileira de pílulas** com os nomes
   inteiros das variantes ("DIA A DIA OPÇÃO 1", "2 REFS (JEJUM)"…), e abaixo
   dela uma linha dizendo quantas refeições aquela variante tem.
2. Toque em outra pílula. *Tem de acontecer:* a lista de refeições troca
   inteira, e a linha de resumo muda junto. Feche o app e abra de novo: a
   variante escolhida continua escolhida.
3. Numa linha com várias opções, repare na legenda **"ou mais 5 opções"** com
   o ícone de troca. Ela **nunca** pode sumir numa linha que tem alternativa:
   uma linha que parece uma ordem quando é uma escolha tira do paciente a
   liberdade que a nutricionista escreveu.
4. Toque na linha. *Tem de acontecer:* abre uma folha com as alternativas
   como botões grandes, a atual marcada com um círculo **preenchido e com
   visto** (forma, não só cor). Escolha outra: a folha fecha, a linha mostra
   a nova e ganha "· sua escolha".
5. **Compare a linha com o PDF.** Ela tem de estar escrita igual —
   "2 escumadeiras médias cheias de arroz tipo 1 cozido (170 g)". Se aparecer
   a medida **duas vezes**, ou "200 g" onde o papel diz "200 ml", é defeito
   de tradução: anote a linha inteira.
6. Desligue as redes do celular (modo avião) e abra "Meu plano" de novo.
   *Tem de acontecer:* o plano continua lá, com a tarja dizendo de quando é.

### 23.3 O botão "Conclusão" (é o que você consegue testar primeiro)

Importe o **PDF da explicação** pelo segundo botão do 23.1 e publique.

1. No app do paciente, em "Meu plano": *tem de acontecer:* aparece um botão
   **Conclusão** acima das refeições. Sem explicação importada, ele **não
   existe** — não é para abrir uma folha vazia.
2. Toque. *Tem de acontecer:* a folha mostra a meta de água ("3,5 litros por
   dia"), o texto da justificativa com o nome de quem assina, e os totais do
   dia quando eles existem.
3. **O teste que importa:** na ficha desse paciente, desligue **"mostrar
   calorias"**, volte ao app do paciente e abra a Conclusão de novo.
   *Tem de acontecer:* nenhum número de caloria nem de macro, em lugar
   nenhum da folha — nem "0 kcal", nem campo vazio com a palavra. O texto da
   justificativa vem com os números apagados pelo servidor e uma frase
   dizendo isso. Se aparecer **qualquer** número de energia, é defeito grave.

### 23.4 Desfazer com recibo

1. No diário do paciente, toque em **Remover esta refeição**.
   *Tem de acontecer:* a refeição some da lista e aparece um aviso no topo:
   "Removido. Almoço de …", com o botão **Trazer de volta**. O aviso **não
   some sozinho** — é essa a diferença entre um desfazer que existe e um que
   não existe.
2. Toque em **Trazer de volta**. *Tem de acontecer:* a refeição volta, com a
   foto e os comentários.
3. Remova de novo e **feche o aviso**. Toque em **Removidos recentemente**
   (no fim do diário).
   *Tem de acontecer:* a remoção está lá, com o dia e o "removido há X", e o
   botão de trazer de volta.
4. Em Progresso, registre um peso e toque em **Remover a pesagem de …**.
   Mesmo comportamento. *Repare:* o recibo diz "Pesagem de 30/12" e **não
   diz o valor** — de propósito.

### 23.5 Registrar pelo texto

Em "Registrar", toque em **Escrever o que comi** e escreva algo com uma parte
boa e uma parte impossível:

> almoço: 2 conchas de feijão, 100 g de arroz, uma coisa que não existe

1. *Tem de acontecer, nesta ordem:* **primeiro** o aviso do servidor sobre o
   que a leitura é, **depois** a lista de itens. Se a lista vier antes, é
   defeito.
2. Os itens que o servidor não teve certeza aparecem com um **ponto de
   interrogação âmbar e o motivo escrito**. Nenhum palpite é apresentado como
   leitura.
3. "uma coisa que não existe" aparece em **O que não reconhecemos**. Ela
   **não pode** simplesmente sumir.
4. Ajuste as gramas de um item, salve, e confira no diário.
5. Com **"mostrar calorias" desligada**: nenhum número de energia em lugar
   nenhum desta tela — nem na linha do item, nem no total.

### 23.6 Lista de compras

Ligue a chave "lista de compras" na ficha do paciente. Em "Meu plano", no
fim, toque em **Lista de compras da semana**.

1. *Tem de acontecer:* os itens vêm agrupados por **corredor do mercado**
   (Hortifrúti, Açougue, …), na ordem em que se anda pela loja. O que o
   leitor não reconheceu cai em **Conferir** — e isso é melhor do que um
   chute.
2. Toque numa linha inteira (não no quadradinho). *Tem de acontecer:* ela
   marca na hora, com visto **e** texto riscado, e o contador no topo sobe.
3. Ponha o celular em modo avião e marque outra. *Tem de acontecer:* ela
   marca e **volta atrás** com um aviso dizendo o que houve. Um visto que
   ficou só na tela faria você não comprar o que não comprou.
4. Ande para a **semana anterior** e volte. As marcações são por semana.

### 23.7 Perfil e aniversário

1. No Perfil do paciente, toque no retrato.
   *Tem de acontecer:* a galeria abre, você recorta quadrado, e a foto fica.
   Feche e abra o app: ela continua.
   *Repare na frase abaixo:* ela diz que a foto fica **neste aparelho** e não
   vai para o servidor. É a verdade — a API não tem rota de foto de perfil
   (ver `docs/DECISOES.md` §27).
2. Abaixo do e-mail: **data de nascimento** e **nutricionista responsável**,
   em leitura. Quem os altera é o nutricionista, na ficha.
3. **Aniversário:** na ficha, ponha a data de nascimento do paciente como
   hoje. No app do paciente, abra a tela Hoje.
   *Tem de acontecer:* uma faixa "Feliz aniversário, Fulano!" no topo, sem
   número nenhum e sem a idade. Feche-a: ela não volta hoje.
4. *O teste que importa:* desligue o incentivo e confira que a faixa de
   **aniversário** continua aparecendo. Aniversário não é prêmio por
   comportamento — é a régua de `src/ui/comemoracao.ts` que manda, e ela é a
   mesma para quem está em acompanhamento de risco alimentar.
