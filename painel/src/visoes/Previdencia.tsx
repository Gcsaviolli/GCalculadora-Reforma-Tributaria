import { Abas } from '../componentes/Abas';
import { Abertura } from '../componentes/Abertura';
import type { PropsVisao } from '../comum/rotas';
import { CalcularPrevidencia } from './calcular/Previdencia';
import { Vida } from './Vida';

export function Previdencia({ aba, ir, item, escolher, abrir }: PropsVisao) {
  return (
    <>
      <Abertura titulo="O imposto recai sobre a taxa, e não sobre a reserva" normas={['lc-214', 'lc-227', 'decreto-12955', 'lei-9718']} abrir={abrir}>
        {'O dinheiro do participante fica fora de IBS e CBS na entrada, no rendimento e no resgate. Pagam o carregamento e a taxa que ficam com a entidade. O cliente não toma crédito, nem quando é empresa.'}
      </Abertura>
      <Abas
        visao="previdencia"
        ativa={aba}
        ir={ir}
        conteudo={{
          vida: <Vida frente="previdencia" item={item('vida')} mudar={(id) => escolher('vida', id)} abrir={abrir} />,
          calcular: <CalcularPrevidencia item={item('calcular')} mudar={(id) => escolher('calcular', id)} />,
        }}
      />
    </>
  );
}
