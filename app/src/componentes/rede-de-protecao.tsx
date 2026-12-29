import { Component, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import {
  type FalhaRegistrada,
  limparUltimaFalha,
  lerUltimaFalha,
  registrarFalha,
} from '@/estado/registro-de-falha';

/**
 * Rede de proteção: o app não fecha mais por causa de um erro de tela.
 *
 * Sem isto, um erro de JavaScript em qualquer tela derruba o aplicativo
 * inteiro — na versão de release, sem aviso nenhum: a pessoa toca numa aba e
 * o app simplesmente some. Foi exatamente o que aconteceu ao abrir o Perfil,
 * e o pior não foi o erro: foi não haver como saber qual era.
 *
 * Esta tela mostra a mensagem do erro em vez de engoli-la. Isso é deliberado
 * mesmo em produção: num app usado por uma dezena de pessoas em teste
 * fechado, a pessoa conseguir ler e relatar o erro vale mais do que esconder
 * um texto técnico atrás de um "algo deu errado".
 *
 * Usa só primitivas do React Native, de propósito: se o erro tiver nascido no
 * tema ou nos componentes de base, uma tela de erro que depende deles falharia
 * junto — e aí o app fecharia de novo, agora sem explicação nenhuma.
 */
type Props = { children: ReactNode };
type Estado = { erro: Error | null; anterior: FalhaRegistrada | null };

export class RedeDeProtecao extends Component<Props, Estado> {
  state: Estado = { erro: null, anterior: null };

  static getDerivedStateFromError(erro: Error): Estado {
    return { erro, anterior: null };
  }

  componentDidMount() {
    // Se a abertura anterior terminou em falha, a caixa-preta guardou o
    // motivo. É a única forma de ver um erro que matou o processo.
    const anterior = lerUltimaFalha();
    if (anterior) this.setState({ anterior });
  }

  componentDidCatch(erro: Error) {
    registrarFalha(erro);
  }

  tentarDeNovo = () => {
    limparUltimaFalha();
    this.setState({ erro: null, anterior: null });
  };

  render() {
    const { erro, anterior } = this.state;
    if (!erro && !anterior) return this.props.children;

    const titulo = erro ? 'Esta tela não abriu' : 'Da última vez, o app fechou sozinho';
    const mensagem = erro ? erro.message || String(erro) : anterior!.mensagem;
    const pilha = erro ? erro.stack : anterior!.pilha;

    return (
      <View style={{ flex: 1, backgroundColor: '#F4F7F5', padding: 24, justifyContent: 'center' }}>
        <ScrollView contentContainerStyle={{ gap: 16 }}>
          <Text style={{ fontSize: 22, fontWeight: '700', color: '#0C1210' }}>
            {titulo}
          </Text>
          <Text style={{ fontSize: 15, lineHeight: 22, color: '#3C4A44' }}>
            O resto do app continua funcionando. Toque em “Tentar de novo” ou volte para
            outra aba.
          </Text>
          <Text style={{ fontSize: 15, lineHeight: 22, color: '#3C4A44' }}>
            Se puder, mande o texto abaixo para quem cuida do app — é ele que diz o que
            aconteceu.
          </Text>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16 }}>
            <Text selectable style={{ fontSize: 13, color: '#0C1210' }}>
              {mensagem}
            </Text>
            {pilha ? (
              <Text selectable style={{ fontSize: 11, color: '#6B7A73', marginTop: 12 }}>
                {pilha.split('\n').slice(0, 8).join('\n')}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={this.tentarDeNovo}
            style={{
              backgroundColor: '#1B6B4A',
              borderRadius: 12,
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>
              {erro ? 'Tentar de novo' : 'Continuar'}
            </Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }
}
