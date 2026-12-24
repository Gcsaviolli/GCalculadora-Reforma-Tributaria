import { Abas } from '../componentes/Abas';
import { Abertura } from '../componentes/Abertura';
import type { PropsVisao } from '../comum/rotas';
import { CalcularResseguradora } from './calcular/Resseguradora';
import { Vida } from './Vida';

export function Resseguradora({ aba, ir, item, escolher, abrir }: PropsVisao) {
  return (
    <>
      <Abertura titulo="O resseguro fica com alíquota zero" normas={['lc-214', 'decreto-12955', 'lc-126', 'lei-9718']} abrir={abrir}>
        {'Resseguro e retrocessão não pagam IBS nem CBS, inclusive quando o prêmio vai para o exterior. Alíquota zero não é isenção: a resseguradora local mantém o crédito das compras.'}
      </Abertura>
      <Abas
        visao="resseguradora"
        ativa={aba}
        ir={ir}
        conteudo={{
          vida: <Vida frente="resseguradora" item={item('vida')} mudar={(id) => escolher('vida', id)} abrir={abrir} />,
          calcular: <CalcularResseguradora item={item('calcular')} mudar={(id) => escolher('calcular', id)} />,
        }}
      />
    </>
  );
}
