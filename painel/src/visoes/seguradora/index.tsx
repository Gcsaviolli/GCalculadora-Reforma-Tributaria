import paginas from '@regras/paginas.json';
import { Abas } from '../../componentes/Abas';
import { AntesDepois } from '../../componentes/graficos';
import { Impactos } from '../../componentes/Impactos';
import { CodigoDaReceita, Regras } from '../../componentes/Regras';
import { Legenda, Lista, Origem, Rico, Selos } from '../../componentes/ui';
import { ramo, type Grau } from '../../comum/catalogos';
import { compararRamo, PADRAO } from '../../comum/ramos';
import { ApuracaoSeguradora } from './Apuracao';
import { Conferir } from './Conferir';
import { Creditos } from './Creditos';
import { Demonstracoes } from './Demonstracoes';
import { Lancamentos } from './Lancamentos';
import { Produtos } from './Produtos';
import { Ramos } from './Ramos';
import { Resumo } from './Resumo';

const ABERTURA = (
  [
    ['0531', 'Seguro de automóvel, casco'],
    ['1061', 'Habitacional, morte e invalidez'],
  ] as const
).map(([codigo, nome]) => {
  const x = compararRamo(ramo(codigo), PADRAO);
  return { nome, antes: Math.round(x.hoje.total * 1000), depois: Math.round(x.novo.total * 1000), piora: x.diferenca > 0 };
});

function Confianca() {
  return (
    <>
      <h2 style={{ marginTop: 56 }}>Até onde dá para confiar</h2>
      <div className="colunas">
        {paginas.confianca.map((b) => (
          <div key={b.titulo}>
            <h3>{b.titulo}</h3>
            {b.graus.length > 0 && <p className="selos"><Selos graus={b.graus as Grau[]} /></p>}
            {b.paragrafos.map((p) => <p key={p}><Rico texto={p} /></p>)}
            {b.itens.length > 0 && <Lista itens={b.itens} />}
          </div>
        ))}
      </div>
    </>
  );
}

export function Seguradora({ aba, ir }: { aba: string; ir: (id: string) => void }) {
  return (
    <>
      <header className="faixa abertura">
        <div className="miolo">
          <div>
            <h1>No exemplo, o tributo do automóvel cai a um terço. O do habitacional dobra.</h1>
            <p>Em 1º de março, IOF, PIS e Cofins saem do seguro. Entram IBS e CBS, cobrados sobre a margem da companhia e não sobre o prêmio. O que mais decide é o IOF que some: ramo que pagava 7,38% cai, ramo que quase não pagava tende a subir.</p>
          </div>
          <AntesDepois itens={ABERTURA} nota="Tributo a cada R$ 1.000 de prêmio, para quem não toma crédito, com índices inventados." />
        </div>
      </header>
      <div className="ajustes"><div className="miolo"><Legenda /></div></div>
      <Abas
        visao="seguradora"
        ativa={aba}
        ir={ir}
        conteudo={{
          resumo: <Resumo ir={ir} />,
          creditos: <Creditos />,
          ramos: <Ramos />,
          produtos: <Produtos />,
          apuracao: <ApuracaoSeguradora />,
          lancamentos: <Lancamentos />,
          demonstracoes: <Demonstracoes />,
          impactos: (
            <>
              <h2>O que muda para a companhia, ponto a ponto</h2>
              <p>Resumo do que SUSEP, CNseg e CVM publicaram sobre a reforma até 22/12/2026. Cada ponto diz se é regra em vigor, proposta, orientação ou pleito. Toque para abrir.</p>
              <Origem id="impactos" />
              <Impactos vertical="seguradoras" filtros={['SUSEP', 'CNseg', 'CVM']} />
              <div className="grupo">
                <h3>O que não foi localizado</h3>
                <Lista itens={paginas.nao_localizado} />
                <p className="apoio">A busca cobriu páginas e documentos públicos. Não inclui material restrito a associadas, vídeo do webinar da CNseg nem planos de saúde, que são da ANS. As perguntas e respostas da CNseg foram lidas na reprodução do CQCS.</p>
              </div>
            </>
          ),
          conferir: <Conferir />,
          fontes: (
            <Regras vertical="seguradoras" titulo="De onde vem cada conta da companhia">
              <CodigoDaReceita />
              <Confianca />
            </Regras>
          ),
        }}
      />
    </>
  );
}
