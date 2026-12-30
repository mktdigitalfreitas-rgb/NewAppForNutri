import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Txt } from '@/componentes/base';
import { t } from '@/i18n';
import { espaco, raio, useCores, type Cores } from '@/tema';
import { Badge } from './badge';
import { Button } from './botao';
import { Card } from './cartao';
import { compararNomes } from './destinatario';

/**
 * A revisão de um plano importado de arquivo.
 *
 * **A regra de produto, antes do pixel.** O plano chega pronto de fora (o PDF
 * que a nutricionista já manda hoje) e o servidor o transcreve. O resultado é
 * **rascunho**. Ele não entra em vigor sozinho, não aparece para o paciente e
 * não substitui nada enquanto uma pessoa não disser que está certo. Essa é a
 * diferença entre uma ferramenta e um risco clínico: um leitor automático que
 * trocar "100 g" por "1000 g" numa linha de carne, e publicar, prescreveu
 * sozinho.
 *
 * **Por isso a revisão é a experiência, e não a confirmação dela.** A tela não
 * é "importamos, confirme"; é "leia o que entendemos, ao lado do que estava
 * escrito". Três decisões saem daí:
 *
 *  1. **O trecho original fica ao lado do entendido, sempre** — não só no que
 *     deu errado. Conferir é comparar; esconder a fonte atrás de um "ver
 *     original" faz a pessoa aceitar por cansaço. No celular, "ao lado" é
 *     logo abaixo, com a linha de origem recuada e em fundo próprio.
 *  2. **O que o leitor não entendeu aparece primeiro e por inteiro**, com o
 *     texto cru visível. Um campo vazio com "não reconhecido" obriga a pessoa
 *     a voltar ao PDF; o texto cru ali permite corrigir olhando a tela.
 *  3. **Nada é vermelho.** Um PDF mal lido não é erro de quem importou, e
 *     oito blocos vermelhos fazem a pessoa querer sair da tela. Dúvida é
 *     âmbar, não-entendido é neutro com contorno — e os dois dizem em PALAVRA
 *     o que são, porque cor sozinha não informa (1.4.1).
 *
 * Componente puro. Quem lê o arquivo, quem guarda o rascunho e quem o publica
 * é a tela; daqui sai a leitura.
 */

/**
 * Quanto o leitor confia no que transcreveu, em três palavras.
 *
 * Igual à escala da revisão de foto, de propósito: é a mesma pergunta ("dá
 * para confiar nisto?") e aprender duas escalas no mesmo app é uma a mais.
 */
export type ConfiancaDaLeitura = 'entendido' | 'em_duvida' | 'nao_entendido';

export type BlocoImportado = {
  id: string;
  /** "Dia a dia opção 1 · Almoço", já montado por quem chama. */
  titulo: string;
  /** O trecho do PDF, como estava escrito. Nunca editado para caber. */
  original: string;
  confianca: ConfiancaDaLeitura;
  /**
   * O que o leitor entendeu, desenhado por quem chama — normalmente as linhas
   * de {@link EscolhaDeEquivalentes} em modo de leitura, ou os campos de
   * edição da nutricionista.
   */
  entendido?: ReactNode;
  /** Uma frase dizendo o que ficou em aberto. Só quando há algo em aberto. */
  observacao?: string | null;
};

function aparencia(confianca: ConfiancaDaLeitura, cores: Cores) {
  switch (confianca) {
    case 'entendido':
      return {
        cor: cores.textoApagado,
        fundo: 'transparent',
        borda: cores.borda,
        icone: 'checkmark-circle-outline' as const,
        texto: t('importacao.entendido'),
      };
    case 'em_duvida':
      return {
        cor: cores.aviso,
        fundo: cores.avisoFraco,
        borda: cores.aviso,
        icone: 'help-circle-outline' as const,
        texto: t('importacao.emDuvida'),
      };
    case 'nao_entendido':
      return {
        cor: cores.acento,
        fundo: cores.neutroFraco,
        borda: cores.bordaForte,
        icone: 'reader-outline' as const,
        texto: t('importacao.naoEntendido'),
      };
  }
}

/**
 * A tarja que acompanha a revisão inteira, do alto da tela.
 *
 * Não é um aviso que se fecha. Enquanto o rascunho for rascunho, a tarja fica:
 * a pessoa precisa poder sair da tela, voltar duas horas depois e saber, sem
 * procurar, que aquilo ainda não está valendo para ninguém.
 */
export function TarjaDeRascunho({ quantosPendentes = 0 }: { quantosPendentes?: number }) {
  const cores = useCores();
  return (
    <View
      accessibilityRole="summary"
      style={{
        flexDirection: 'row',
        gap: espaco.md,
        alignItems: 'flex-start',
        padding: espaco.md,
        borderRadius: raio.lg,
        backgroundColor: cores.avisoFraco,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: cores.aviso,
      }}
    >
      <Ionicons name="eye-off-outline" size={20} color={cores.aviso} />
      <View style={{ flex: 1, gap: espaco.hair }}>
        <Txt tipo="corpoForte" style={{ color: cores.texto }}>
          {t('importacao.rascunho')}
        </Txt>
        <Txt tipo="legenda" cor="fraco">
          {quantosPendentes > 0
            ? t('importacao.rascunhoComPendencia', { n: quantosPendentes })
            : t('importacao.rascunhoTexto')}
        </Txt>
      </View>
    </View>
  );
}

export function BlocoDeRevisao({ bloco }: { bloco: BlocoImportado }) {
  const cores = useCores();
  const estilo = aparencia(bloco.confianca, cores);

  return (
    <Card style={{ gap: espaco.md, borderColor: estilo.borda }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: espaco.sm,
        }}
      >
        <Txt tipo="corpoForte" style={{ flexShrink: 1 }}>
          {bloco.titulo}
        </Txt>
        {/*
          Estado em PALAVRA, com ícone de forma distinta por nível. Quem não
          distingue âmbar de cinza lê "Em dúvida" e vê outro desenho.
        */}
        <Badge
          texto={estilo.texto}
          tom={bloco.confianca === 'em_duvida' ? 'aviso' : 'neutro'}
        />
      </View>

      {bloco.entendido ? <View style={{ gap: espaco.xs }}>{bloco.entendido}</View> : null}

      {bloco.observacao ? (
        <View style={{ flexDirection: 'row', gap: espaco.sm, alignItems: 'flex-start' }}>
          <Ionicons name={estilo.icone} size={16} color={estilo.cor} style={{ marginTop: 2 }} />
          <Txt tipo="legenda" style={{ color: estilo.cor, flex: 1 }}>
            {bloco.observacao}
          </Txt>
        </View>
      ) : null}

      <TrechoOriginal texto={bloco.original} />
    </Card>
  );
}

/**
 * O trecho do PDF, como estava.
 *
 * Fundo próprio e **barra vertical à esquerda**: a mesma convenção de citação
 * que todo mundo já conhece de e-mail e de texto, e que não depende de cor
 * para dizer "isto é de outro lugar". O texto não é truncado nem reflanqueado:
 * se a linha do plano tem 300 caracteres, ela tem 300 caracteres aqui — quem
 * está conferindo precisa do que está escrito, não de um resumo.
 */
export function TrechoOriginal({ texto }: { texto: string }) {
  const cores = useCores();
  return (
    <View
      accessible
      accessibilityLabel={t('importacao.rotuloDoOriginal', { texto })}
      style={{
        flexDirection: 'row',
        gap: espaco.md,
        padding: espaco.md,
        borderRadius: raio.md,
        backgroundColor: cores.neutroFraco,
      }}
    >
      <View
        accessible={false}
        style={{ width: 3, borderRadius: raio.cheio, backgroundColor: cores.bordaForte }}
      />
      <View style={{ flex: 1, gap: espaco.xs }}>
        <Txt tipo="micro" cor="apagado">
          {t('importacao.noArquivo')}
        </Txt>
        <Txt tipo="legenda" cor="fraco">
          {texto}
        </Txt>
      </View>
    </View>
  );
}

/**
 * "De quem este arquivo diz ser?" — a primeira coisa da tela de revisão.
 *
 * **O erro que isto previne não é de leitura, é de pasta.** O layout do PDF é
 * sempre o mesmo, mas o arquivo pode vir de qualquer consultório: outro
 * logotipo, outro nutricionista, outro paciente no cabeçalho. Dois PDFs de
 * nomes parecidos na pasta de downloads é a situação mais banal do mundo, e o
 * resultado dela é um plano alimentar trocado — comida errada, por semanas,
 * com a autoridade de uma prescrição.
 *
 * Nenhum cadastro é alterado por um arquivo (isso está trancado no servidor).
 * O que falta é a profissional **perceber na hora**, e perceber é trabalho de
 * desenho:
 *
 *  - Os dois nomes aparecem **juntos, no topo, antes de qualquer refeição** —
 *    "no arquivo" e "importando para". Lado a lado é o único arranjo em que a
 *    diferença salta; em telas separadas, ninguém compara.
 *  - Quando não combinam, o aviso é **forte**: tom de alerta, título em
 *    negrito, ícone de alerta. Não é um rodapé cinza. Esta é a única vez em
 *    que o app usa o tom `alerta` fora de erro de sistema, e a exceção está
 *    justificada: quem lê é a profissional, não o paciente, e o risco é
 *    clínico. A regra "nada de vermelho de alarme" protege o paciente de ser
 *    julgado pelo que comeu — ela não existe para suavizar um aviso de
 *    segurança para quem prescreve.
 *  - E **não bloqueia**. Apelido, nome social, nome de casada, abreviação, ou
 *    a pessoa mudou de nutricionista e trouxe o plano antigo: todos são
 *    legítimos e o app não os conhece. Avisar alto e deixar decidir.
 *
 * O cabeçalho do PDF também traz quem emitiu (consultório e profissional).
 * Mostrar isso não é enfeite: é o segundo sinal de "este arquivo não é o meu",
 * e é o que resolve o caso em que os nomes de paciente batem por acaso.
 */
export function ConferenciaDeDestinatario({
  nomeNoArquivo,
  nomeDoPaciente,
  idadeNoArquivo,
  emitidoPor,
  onTrocarDePaciente,
}: {
  /** O nome que o cabeçalho do arquivo declara. */
  nomeNoArquivo: string;
  /** O paciente em cuja ficha se está importando. */
  nomeDoPaciente: string;
  /** "25 anos", já formatado. Mais um sinal de que o arquivo é outro. */
  idadeNoArquivo?: string | null;
  /** "MQ Consultoria · Matheus de Queiroz Santos", como veio no arquivo. */
  emitidoPor?: string | null;
  /** Quando existe, vira o botão do aviso: trocar a ficha de destino. */
  onTrocarDePaciente?: () => void;
}) {
  const cores = useCores();
  const relacao = compararNomes(nomeNoArquivo, nomeDoPaciente);
  const bate = relacao === 'igual';

  const tom =
    relacao === 'diferente'
      ? { cor: cores.alerta, fundo: cores.alertaFraco, icone: 'alert-circle' as const }
      : relacao === 'parecido'
        ? { cor: cores.aviso, fundo: cores.avisoFraco, icone: 'help-circle' as const }
        : { cor: cores.textoApagado, fundo: 'transparent', icone: 'checkmark-circle-outline' as const };

  return (
    <View style={{ gap: espaco.sm }}>
      <View
        style={{
          borderRadius: raio.lg,
          borderWidth: bate ? StyleSheet.hairlineWidth : 2,
          borderColor: bate ? cores.borda : tom.cor,
          backgroundColor: cores.cartao,
          overflow: 'hidden',
        }}
      >
        <LinhaDeNome
          rotulo={t('importacao.noArquivoDiz')}
          nome={nomeNoArquivo}
          detalhe={[idadeNoArquivo, emitidoPor].filter(Boolean).join(' · ') || null}
        />
        <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: cores.borda }} />
        <LinhaDeNome
          rotulo={t('importacao.importandoPara')}
          nome={nomeDoPaciente}
          detalhe={null}
        />
      </View>

      {bate ? null : (
        <View
          accessibilityRole="alert"
          style={{
            flexDirection: 'row',
            gap: espaco.md,
            alignItems: 'flex-start',
            padding: espaco.md,
            borderRadius: raio.lg,
            backgroundColor: tom.fundo,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: tom.cor,
          }}
        >
          <Ionicons name={tom.icone} size={22} color={tom.cor} />
          <View style={{ flex: 1, gap: espaco.xs }}>
            <Txt tipo="corpoForte" style={{ color: cores.texto }}>
              {relacao === 'diferente'
                ? t('importacao.outraPessoa')
                : t('importacao.nomeParecido')}
            </Txt>
            <Txt tipo="legenda" cor="fraco">
              {t('importacao.decidaVoce')}
            </Txt>
            {onTrocarDePaciente ? (
              <Button
                titulo={t('importacao.trocarDePaciente')}
                variante="secundario"
                onPress={onTrocarDePaciente}
              />
            ) : null}
          </View>
        </View>
      )}
    </View>
  );
}

function LinhaDeNome({
  rotulo,
  nome,
  detalhe,
}: {
  rotulo: string;
  nome: string;
  detalhe: string | null;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${rotulo}: ${nome}${detalhe ? `. ${detalhe}` : ''}`}
      style={{ padding: espaco.md, gap: espaco.hair }}
    >
      <Txt tipo="micro" cor="apagado">
        {rotulo}
      </Txt>
      <Txt tipo="corpoForte">{nome}</Txt>
      {detalhe ? (
        <Txt tipo="legenda" cor="apagado">
          {detalhe}
        </Txt>
      ) : null}
    </View>
  );
}
