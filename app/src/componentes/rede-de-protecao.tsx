import { Component, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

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
type Estado = { erro: Error | null };

export class RedeDeProtecao extends Component<Props, Estado> {
  state: Estado = { erro: null };

  static getDerivedStateFromError(erro: Error): Estado {
    return { erro };
  }

  tentarDeNovo = () => this.setState({ erro: null });

  render() {
    const { erro } = this.state;
    if (!erro) return this.props.children;

    return (
      <View style={{ flex: 1, backgroundColor: '#F4F7F5', padding: 24, justifyContent: 'center' }}>
        <ScrollView contentContainerStyle={{ gap: 16 }}>
          <Text style={{ fontSize: 22, fontWeight: '700', color: '#0C1210' }}>
            Esta tela não abriu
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
              {erro.message || String(erro)}
            </Text>
            {erro.stack ? (
              <Text selectable style={{ fontSize: 11, color: '#6B7A73', marginTop: 12 }}>
                {erro.stack.split('\n').slice(0, 8).join('\n')}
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
              Tentar de novo
            </Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }
}
