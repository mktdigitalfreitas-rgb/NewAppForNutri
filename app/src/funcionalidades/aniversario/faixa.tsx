import { useEffect, useState } from 'react';
import { gravarGuardado, lerGuardado } from '@/estado/guardado';
import { useSessao } from '@/estado/sessao';
import { hoje as hojeIso, primeiroNome } from '@/formato';
import { FaixaDeAniversario } from '@/ui';
import { decidirFaixaDeAniversario } from './regra';

/**
 * A faixa de aniversário na tela Hoje.
 *
 * Quem decide se ela aparece é a régua de `src/ui/comemoracao.ts`, por meio
 * de `decidirFaixaDeAniversario`. Este componente só junta as três coisas que
 * ela precisa saber e que vivem no app: a data de nascimento (da ficha, que
 * veio na entrada), o dia de hoje (do aparelho — o dia é o do paciente) e se
 * a pessoa já fechou a faixa hoje.
 *
 * **Fechar vale pelo dia, não para sempre.** A chave guardada é a data; no
 * ano que vem ela não bate mais e a faixa volta. Guardar um "nunca mais"
 * seria transformar um gesto de hoje ("agora já vi") numa decisão
 * permanente que ninguém tomou.
 *
 * `emTriagemDeRisco` é `false` aqui de propósito e não por falta de dado: o
 * app não recebe esse sinal, e não recebê-lo é parte do desenho da triagem —
 * o paciente nunca lê um rótulo sobre si mesmo. Para o aniversário isso não
 * muda nada: a régua deixa o aniversário passar mesmo em triagem, porque
 * aniversário não é sobre comida. Há teste disso em `regra.test.ts`.
 */
export function FaixaDeAniversarioDoDia() {
  const { usuario, ficha } = useSessao();
  const [fechadaEm, setFechadaEm] = useState<string | null>(null);
  const [lido, setLido] = useState(false);
  const hoje = hojeIso();
  const chave = usuario ? `aniversario.fechado.v1.${usuario.id}` : null;

  useEffect(() => {
    if (!chave) return;
    let vivo = true;
    void lerGuardado<{ data: string }>(chave).then((guardado) => {
      if (!vivo) return;
      setFechadaEm(guardado?.data ?? null);
      setLido(true);
    });
    return () => {
      vivo = false;
    };
  }, [chave]);

  // Antes de o disco responder, a faixa não aparece: piscá-la e escondê-la
  // em seguida é pior do que mostrá-la meio segundo depois.
  if (!lido || !ficha) return null;

  const decisao = decidirFaixaDeAniversario({
    nascimento: ficha.birthDate,
    hoje,
    fechadaEm,
    emTriagemDeRisco: false,
    incentivoLigado: true,
  });
  if (!decisao.comemorar) return null;

  return (
    <FaixaDeAniversario
      primeiroNome={primeiroNome(ficha.name)}
      assinatura={ficha.registeredBy ?? null}
      onFechar={() => {
        setFechadaEm(hoje);
        if (chave) void gravarGuardado(chave, { data: hoje });
      }}
    />
  );
}
