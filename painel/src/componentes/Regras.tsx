import capitalizacao from '@regras/verticais/capitalizacao.json';
import corretores from '@regras/verticais/corretores.json';
import previdencia from '@regras/verticais/previdencia_eapc.json';
import resseguradoras from '@regras/verticais/resseguradoras.json';
import seguradoras from '@regras/verticais/seguradoras.json';
import paginas from '@regras/paginas.json';
import type { ReactNode } from 'react';
import type { Vertical } from '../comum/catalogos';
import { Origem, Selo, TodasAsRegras } from './ui';

const REGRAS = { corretores, seguradoras, resseguradoras, previdencia_eapc: previdencia, capitalizacao };

export function Regras({ vertical, titulo, children }: { vertical: Vertical; titulo: string; children?: ReactNode }) {
  const r = REGRAS[vertical];
  return (
    <>
      <h2>{titulo}</h2>
      <p>Toda conta desta visão tem uma regra por trás. O selo diz se ela vem da lei, de outra fonte ou de nós.</p>
      <Origem id="fontes" />
      <div className="grupo">
        <h3>Base legal</h3>
        <ul>
          {r.base_legal.map((b) => (
            <li key={b.norma + b.artigos}>
              <a href={b.url} target="_blank" rel="noreferrer">{b.norma}, {b.artigos}</a>. {b.nota}
            </li>
          ))}
        </ul>
      </div>
      <div className="grupo">
        <h3>Onde a página precisou interpretar</h3>
        <div className="colunas">
          {r.pontos_interpretacao.map((p) => (
            <div key={p.id}>
              <h4>{p.titulo}</h4>
              <p>{p.leitura_adotada}</p>
              <p className="apoio"><b>Risco.</b> {p.risco}</p>
              <p className="apoio"><Selo grau="interpretacao" />{p.referencia}</p>
            </div>
          ))}
        </div>
      </div>
      <TodasAsRegras vertical={vertical} />
      {children}
    </>
  );
}

export function CodigoDaReceita() {
  return (
    <div className="grupo">
      <h3>O que vem do GitHub da Receita</h3>
      <div className="rolavel">
        <table className="lancamentos">
          <thead><tr><th scope="col">O que está lá</th><th scope="col">Uso nesta página</th></tr></thead>
          <tbody>{paginas.codigo_receita.map((x) => <tr key={x.item}><td>{x.item}</td><td>{x.uso}</td></tr>)}</tbody>
        </table>
      </div>
      <p>A calculadora oficial não apura a margem do seguro e não traz alíquota de 2027 para serviços financeiros. Essa parte é o que esta página acrescenta. As tabelas e as regras do código foram usadas, mas o programa oficial, que exige Java 25, não foi executado.</p>
      <p className="apoio">
        Código da Receita sob licença MIT, Copyright (c) 2026 Receita Federal do Brasil. Versões:{' '}
        <a href="https://github.com/ReceitaFederal/calculadora-rtc-regime-regular/tree/0d4b073da96db8d015e50736d1552bbc7623224e">regime regular 1.7.3</a>,{' '}
        <a href="https://github.com/ReceitaFederal/calculadora-rtc-simples-nacional/tree/a926d5a76095ac0295a6612a9a54db7ffead2396">Simples Nacional 1.0.2</a>. Esta página não é da Receita.
      </p>
    </div>
  );
}
