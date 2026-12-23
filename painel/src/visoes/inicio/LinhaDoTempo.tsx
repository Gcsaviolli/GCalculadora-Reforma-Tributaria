import tempo from '@regras/linha_do_tempo.json';
import { useState } from 'react';
import { Destaques, Fontes, Secao, Segmento, Selo } from '../../componentes/ui';
import type { Grau } from '../../comum/catalogos';
import { pct } from '../../comum/formato';
import { aliquotaCorretagem, aliquotaFinanceira, ANOS, fracaoIss } from '../../motor/regras';

const LINHAS = [
  { nome: 'Seguro', cor: 'var(--melhora)', valor: (a: number) => aliquotaFinanceira(a).total },
  { nome: 'Corretagem', cor: 'var(--piora)', valor: aliquotaCorretagem },
];
const TETO = 0.13;
const TODOS_OS_ANOS = ['2026', ...ANOS.map(String)];

export function LinhaDoTempo() {
  const [ano, setAno] = useState('2027');
  const n = Number(ano);
  const eventos = tempo.eventos.filter((e) => e.ano === n);
  return (
    <>
      <h2>De 2026 a 2033, ano a ano</h2>
      <p>A lei já fixou a soma de IBS e CBS de cada ano. Escolha um ano para ver as alíquotas e o que acontece nele.</p>
      <div className="controles"><Segmento titulo="Ano" quebra valor={ano} mudar={setAno} opcoes={TODOS_OS_ANOS.map((a) => [a, a] as const)} /></div>
      <Destaques
        itens={
          n < 2027
            ? [{ valor: 'IOF, PIS e Cofins', texto: 'no seguro', grau: 'norma' }, { valor: 'PIS, Cofins e ISS', texto: 'na corretagem', grau: 'norma' }]
            : [
                { valor: pct(aliquotaFinanceira(n).total, 2), texto: 'de IBS e CBS no seguro', grau: 'norma' },
                { valor: pct(aliquotaCorretagem(n), 2), texto: 'de IBS e CBS na corretagem', grau: 'norma' },
                { valor: fracaoIss(n) ? `${pct(fracaoIss(n), 0)} do ISS` : 'Sem ISS', texto: 'na corretagem', grau: 'norma' },
              ]
        }
      />
      <ol className="eventos">
        {eventos.map((e) => (
          <li key={e.titulo}>
            <time>{e.quando}</time>
            <div>
              <h3>{e.titulo}</h3>
              <p>{e.texto}</p>
              <p className="apoio"><Selo grau={e.grau as Grau} /><Fontes fontes={e.fontes} /></p>
            </div>
          </li>
        ))}
      </ol>
      <Secao titulo="A soma de IBS e CBS em cada ano" intro="As duas alíquotas se encontram em 2033, quando o ISS acaba.">
        <div className="legenda" style={{ marginTop: 14 }}>
          {LINHAS.map((l) => <span key={l.nome}><i style={{ background: l.cor }} />{l.nome}</span>)}
        </div>
        <div className="anos">
          {ANOS.map((a) => (
            <button key={a} type="button" aria-pressed={a === n} onClick={() => setAno(String(a))}>
              <span className="anos-barras">
                {LINHAS.map((l) => <i key={l.nome} style={{ height: `${(l.valor(a) / TETO) * 100}%`, background: l.cor }}><b><span className="so-leitor">{l.nome} </span>{pct(l.valor(a), 2)}</b></i>)}
              </span>
              {a}
            </button>
          ))}
        </div>
        <p className="apoio"><Selo grau="norma" />LC 214, art. 233, na redação da LC 227. O texto foi relido em 23/12/2026. A divisão entre CBS e IBS só está definida para 2027 e 2028: 10,75% e 0,10% no seguro.</p>
      </Secao>
    </>
  );
}
