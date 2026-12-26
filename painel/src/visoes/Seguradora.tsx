import { Abas } from '../componentes/Abas';
import { Abertura } from '../componentes/Abertura';
import type { PropsVisao } from '../comum/rotas';
import { CalcularSeguradora } from './calcular/Seguradora';
import { Companhia } from './Companhia';
import { Creditos } from './Creditos';
import { Vida } from './Vida';

export function Seguradora({ aba, ir, item, escolher, abrir }: PropsVisao) {
  return (
    <>
      <Abertura titulo="O imposto sai do prêmio e vai para a margem" normas={['lc-214', 'lc-227', 'decreto-12955', 'decreto-13194', 'ato-conjunto-23']} abrir={abrir}>
        {'Até fevereiro de 2027, IOF, PIS e Cofins pesam sobre o prêmio. De março em diante, IBS e CBS pesam sobre o que sobra depois da comissão e, quando o segurado não toma crédito, do sinistro.'}
      </Abertura>
      <Abas
        visao="seguradora"
        ativa={aba}
        ir={ir}
        conteudo={{
          vida: <Vida frente="seguradora" item={item('vida')} mudar={(id) => escolher('vida', id)} abrir={abrir} />,
          companhia: <Companhia abrir={abrir} />,
          creditos: <Creditos />,
          calcular: <CalcularSeguradora item={item('calcular')} mudar={(id) => escolher('calcular', id)} />,
        }}
      />
    </>
  );
}
