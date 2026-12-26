import { lazy, Suspense } from 'react';
import { Abas } from '../../componentes/Abas';
import { Abertura } from '../../componentes/Abertura';
import type { PropsVisao } from '../../comum/rotas';
import { Credito } from './Credito';
import { Resumo } from './Resumo';

// A lista de municípios é grande e só é baixada por quem abre a aba.
const Iss = lazy(() => import('./Iss').then((m) => ({ default: m.Iss })));

export function Geral({ aba, ir, item, escolher, abrir }: PropsVisao) {
  return (
    <>
      <Abertura titulo="Quem paga, quanto paga e quem toma crédito" normas={['lc-214', 'lc-227', 'senado-61', 'lc-116', 'ec-132']} abrir={abrir}>
        {'O mapa da reforma no mercado de seguros. Siga o dinheiro de um contrato, veja se você toma crédito e ache o ISS do seu município.'}
      </Abertura>
      <Abas
        visao="geral"
        ativa={aba}
        ir={ir}
        conteudo={{
          resumo: <Resumo abrir={abrir} />,
          credito: <Credito item={item('credito')} abrir={abrir} />,
          iss: <Suspense fallback={<p className="carregando" role="status">Carregando a lista de municípios.</p>}><Iss item={item('iss')} escolher={(id) => escolher('iss', id)} abrir={abrir} /></Suspense>,
        }}
      />
    </>
  );
}
