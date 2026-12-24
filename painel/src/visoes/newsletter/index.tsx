import { Abas } from '../../componentes/Abas';
import { Legenda } from '../../componentes/ui';
import { diasAte, plural } from '../../comum/formato';
import { NOTICIAS } from '../../comum/noticias';
import type { PropsVisao } from '../../comum/rotas';
import { ALIQUOTAS } from '../../motor/regras';
import { Calendario } from './Calendario';
import { Edicao } from './Edicao';
import { LeisENormas } from './Normas';

const dataPorExtenso = (iso: string) => iso.split('-').reverse().join('/');

export function Newsletter({ aba, ir, item, abrir }: PropsVisao) {
  const dias = diasAte(ALIQUOTAS.vigencia.inicio);
  return (
    <>
      <header className="faixa abertura">
        <div className="miolo">
          <div>
            <h1>Em 1º de março, o seguro troca de imposto</h1>
            <p>IOF, PIS e Cofins saem. IBS e CBS entram. Esta edição conta o que foi publicado e mostra o efeito em contratos de seguro, resseguro, previdência e corretagem, do início ao fim.</p>
            <p className="apoio">Edição {NOTICIAS.edicao}, de {dataPorExtenso(NOTICIAS.atualizado_em)}.{dias > 0 && ` Faltam ${plural(dias, 'dia', 'dias')} para a virada.`}</p>
          </div>
          <div>
            <h2>Próximas datas</h2>
            <ul className="agenda">
              {NOTICIAS.proximas_datas.map((d) => (
                <li key={d.titulo}><b>{d.rotulo}</b><span>{d.titulo} <a href={d.url} target="_blank" rel="noreferrer">Fonte</a></span></li>
              ))}
            </ul>
          </div>
        </div>
      </header>
      <div className="ajustes"><div className="miolo"><Legenda /></div></div>
      <Abas visao="newsletter" ativa={aba} ir={ir} conteudo={{ edicao: <Edicao abrir={abrir} />, normas: <LeisENormas item={item('normas')} abrir={abrir} />, calendario: <Calendario /> }} />
    </>
  );
}
