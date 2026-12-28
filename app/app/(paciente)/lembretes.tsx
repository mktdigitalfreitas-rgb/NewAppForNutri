import { useState } from 'react';
import { Switch, View } from 'react-native';
import { Aviso, Botao, Cartao, Linha, Separador, Tela, Txt } from '@/componentes/base';
import { Chip } from '@/ui';
import { horarioLegivel, type TipoDeLembrete } from '@/funcionalidades/lembretes/agenda';
import { useLembretes } from '@/funcionalidades/lembretes/contexto';
import { abrirConfiguracoesDoSistema } from '@/funcionalidades/lembretes/servico';
import { dataHoraCurta, nomeDoDiaDaSemana } from '@/formato';
import { t } from '@/i18n';
import { espaco, useCores } from '@/tema';

/**
 * "Meus lembretes" — a tela que a spec 01 exige para que o lembrete deixe de
 * ser uma caixa-preta.
 *
 * O que ela resolve: hoje, em qualquer app, quando a notificação para de
 * chegar não há como saber se o problema é o app, a permissão do sistema ou a
 * economia de bateria do fabricante. Aqui a pessoa vê as três coisas e tem um
 * botão que prova na hora.
 */
export default function MeusLembretes() {
  const cores = useCores();
  const {
    pronto,
    suportado,
    preferencias,
    permissao,
    agendados,
    diagnostico,
    origem,
    payloadDe,
    alternar,
    definirDiaDaPesagem,
    desligarTudo,
    atualizar,
    testar,
  } = useLembretes();

  const [ocupado, setOcupado] = useState(false);
  const [recado, setRecado] = useState<{ texto: string; tipo: 'ok' | 'erro' | 'atencao' } | null>(null);

  async function comOcupado(acao: () => Promise<void>) {
    setOcupado(true);
    try {
      await acao();
    } finally {
      setOcupado(false);
    }
  }

  const chaves: { tipo: TipoDeLembrete; titulo: string; ajuda: string; ligado: boolean }[] = [
    {
      tipo: 'meals',
      titulo: t('lembretes.tipoRefeicoes'),
      ajuda: t('lembretes.tipoRefeicoesAjuda'),
      ligado: preferencias.meals,
    },
    {
      tipo: 'water',
      titulo: t('lembretes.tipoAgua'),
      ajuda: t('lembretes.tipoAguaAjuda'),
      ligado: preferencias.water,
    },
    {
      tipo: 'weight',
      titulo: t('lembretes.tipoPesagem'),
      ajuda: t('lembretes.tipoPesagemAjuda'),
      ligado: preferencias.weight,
    },
  ];

  const algumLigado = preferencias.meals || preferencias.water || preferencias.weight;

  return (
    <Tela atualizando={!pronto} onAtualizar={() => void atualizar()}>
      <View style={{ gap: espaco.xs }}>
        <Txt tipo="titulo">{t('lembretes.titulo')}</Txt>
        <Txt cor="fraco">{t('lembretes.subtitulo')}</Txt>
      </View>

      {!suportado ? <Aviso texto={t('lembretes.permissaoIndisponivel')} tipo="atencao" /> : null}

      {suportado && permissao === 'negada' ? (
        <Cartao style={{ gap: espaco.md }}>
          <Aviso texto={t('lembretes.permissaoNegada')} tipo="atencao" />
          <Botao
            titulo={t('lembretes.abrirConfiguracoes')}
            onPress={() => void abrirConfiguracoesDoSistema()}
            variante="secundario"
            icone="settings-outline"
          />
        </Cartao>
      ) : null}

      {recado ? <Aviso texto={recado.texto} tipo={recado.tipo} /> : null}

      <Cartao style={{ gap: espaco.lg }}>
        {chaves.map((chave, indice) => (
          <View key={chave.tipo} style={{ gap: espaco.sm }}>
            {indice > 0 ? <Separador /> : null}
            <Linha style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1, gap: espaco.hair, paddingRight: espaco.md }}>
                <Txt tipo="corpoForte">{chave.titulo}</Txt>
                <Txt tipo="legenda" cor="apagado">
                  {chave.ajuda}
                </Txt>
              </View>
              <Switch
                value={chave.ligado}
                disabled={ocupado || !suportado}
                onValueChange={(ligado) => void comOcupado(() => alternar(chave.tipo, ligado))}
                accessibilityLabel={chave.titulo}
                trackColor={{ true: cores.principal, false: cores.borda }}
              />
            </Linha>
          </View>
        ))}

        {preferencias.weight ? (
          <View style={{ gap: espaco.sm }}>
            <Separador />
            <Txt tipo="corpoForte">{t('lembretes.diaDaPesagem')}</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm }}>
              {[0, 1, 2, 3, 4, 5, 6].map((dia) => (
                <Chip
                  key={dia}
                  texto={nomeDoDiaDaSemana(dia, 'curto')}
                  selecionado={preferencias.weightWeekday === dia}
                  desabilitado={ocupado}
                  onPress={() => void comOcupado(() => definirDiaDaPesagem(dia))}
                />
              ))}
            </View>
          </View>
        ) : null}

        {algumLigado ? (
          <Botao
            titulo={t('lembretes.desligarTudo')}
            onPress={() => void comOcupado(desligarTudo)}
            variante="texto"
            icone="notifications-off-outline"
          />
        ) : null}
      </Cartao>

      <View style={{ gap: espaco.sm }}>
        <Txt tipo="secao">{t('lembretes.agendados')}</Txt>
        {agendados.length === 0 ? (
          <Cartao>
            <Txt tipo="corpoForte">{t('lembretes.nenhumAgendado')}</Txt>
            <Txt cor="fraco" style={{ marginTop: espaco.xs }}>
              {permissao === 'concedida' || !preferencias.meals
                ? t('lembretes.semHorarioNoPlano')
                : t('lembretes.permissaoNaoPerguntada')}
            </Txt>
          </Cartao>
        ) : (
          <Cartao style={{ gap: espaco.md }}>
            {agendados.map((agendamento) => (
              <Linha key={agendamento.chave} style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1, paddingRight: espaco.md }}>
                  <Txt tipo="corpoForte" numberOfLines={1}>
                    {agendamento.titulo}
                  </Txt>
                  <Txt tipo="legenda" cor="apagado">
                    {agendamento.diaDaSemana === null
                      ? t('lembretes.todoDia')
                      : nomeDoDiaDaSemana(agendamento.diaDaSemana, 'longo')}
                  </Txt>
                </View>
                <Txt tipo="corpoForte" cor="principal">
                  {horarioLegivel(agendamento)}
                </Txt>
              </Linha>
            ))}
          </Cartao>
        )}
        {origem === 'cache' ? <Aviso texto={t('lembretes.semRedeUsandoCache')} tipo="atencao" /> : null}
      </View>

      <View style={{ gap: espaco.sm }}>
        <Txt tipo="secao">{t('lembretes.diagnostico')}</Txt>
        <Cartao style={{ gap: espaco.sm }}>
          <Txt cor="fraco">
            {permissao === 'concedida'
              ? t('lembretes.permissaoConcedida')
              : permissao === 'negada'
                ? t('lembretes.permissaoNegada')
                : permissao === 'indisponivel'
                  ? t('lembretes.permissaoIndisponivel')
                  : t('lembretes.permissaoNaoPerguntada')}
          </Txt>
          {diagnostico ? (
            <Txt tipo="legenda" cor="apagado">
              {t('lembretes.contagemNoSistema', { n: diagnostico.agendadasNoSistema })}
            </Txt>
          ) : null}
          {diagnostico?.agendadoEm ? (
            <Txt tipo="legenda" cor="apagado">
              {t('lembretes.reagendadoEm', { data: dataHoraCurta(diagnostico.agendadoEm) })}
            </Txt>
          ) : null}
          {payloadDe ? (
            <Txt tipo="legenda" cor="apagado">
              {t('lembretes.horariosDe', { data: dataHoraCurta(payloadDe) })}
            </Txt>
          ) : null}

          <Botao
            titulo={t('lembretes.testar')}
            icone="notifications-outline"
            variante="secundario"
            desabilitado={ocupado || !suportado}
            onPress={() =>
              void comOcupado(async () => {
                const ok = await testar();
                setRecado(
                  ok
                    ? { texto: t('lembretes.testeEnviado'), tipo: 'ok' }
                    : { texto: t('lembretes.testeFalhou'), tipo: 'erro' },
                );
              })
            }
          />
          <Botao
            titulo={t('lembretes.reagendar')}
            variante="texto"
            desabilitado={ocupado}
            onPress={() => void comOcupado(atualizar)}
          />
          {recado?.tipo === 'erro' ? (
            <Txt tipo="legenda" cor="apagado">
              {t('lembretes.economiaDeBateria')}
            </Txt>
          ) : null}
        </Cartao>
      </View>
    </Tela>
  );
}
