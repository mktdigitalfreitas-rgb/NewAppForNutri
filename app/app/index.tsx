import { Carregando } from '@/componentes/base';
import { t } from '@/i18n';

/**
 * A rota raiz não decide nada: quem decide é o roteador em `_layout.tsx`, que
 * já está montado quando esta tela aparece. Ela existe para a primeira
 * fração de segundo não ser uma tela branca.
 */
export default function Abertura() {
  return <Carregando texto={t('comum.abrindo')} />;
}
