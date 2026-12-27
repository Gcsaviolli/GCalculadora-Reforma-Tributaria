import creditos from '@regras/creditos.json';
import { useState } from 'react';
import { DeOndeVem, Fontes, Secao, Segmento, Selos } from '../../componentes/ui';
import type { Fonte, Grau } from '../../comum/catalogos';

interface Destino {
  tipo: string;
  texto: string;
  detalhe?: string;
}

function Celula({ destino, coluna }: { destino: Destino; coluna: string }) {
  return (
    <td data-c={coluna}>
      <span className={`destino ${destino.tipo}`}>{destino.texto}</span>
      {destino.detalhe && <small>{destino.detalhe}</small>}
    </td>
  );
}

interface LinhaTabela {
  situacao: string;
  detalhe?: string;
  destinos: Destino[];
  regra?: string;
  graus?: string[];
  fontes?: Fonte[];
}

function Tabela({ colunas, linhas, classe }: { colunas: string[]; linhas: LinhaTabela[]; classe: string }) {
  return (
    <table className={classe}>
      <thead><tr>{colunas.map((c) => <th scope="col" key={c}>{c}</th>)}</tr></thead>
      <tbody>
        {linhas.map((l) => (
          <tr key={l.situacao + (l.detalhe ?? '')}>
            <th scope="row">{l.situacao}{l.detalhe && <small className="apoio">{l.detalhe}</small>}</th>
            {l.destinos.map((d, i) => <Celula key={i} destino={d} coluna={colunas[i + 1]} />)}
            {l.regra && (
              <td className="regra">
                {l.regra}
                <small><Selos graus={(l.graus ?? []) as Grau[]} /><Fontes fontes={l.fontes ?? []} /></small>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const [, ...CLIENTES] = creditos.matriz.colunas;
const FILTRO = [['', 'Comparar os três'], ...CLIENTES.map((c, i) => [String(i), c] as const)] as const;

export function Creditos() {
  const [cliente, setCliente] = useState('');
  const { colunas, linhas } = creditos.matriz as { colunas: string[]; linhas: LinhaTabela[] };
  const uma = cliente === '' ? null : Number(cliente);
  return (
    <>
      <h2>O que reduz a base, o que gera crédito e o que não faz nada</h2>
      <p>Cada gasto da companhia tem um de três destinos: reduz a base, vira crédito ou não tem efeito. O mesmo valor nunca deduz e credita. O tipo de segurado decide quase tudo.</p>
      <div className="controles"><Segmento titulo="Quem é o segurado" dica="Identificada quer dizer que o corretor pôs a empresa na nota." quebra valor={cliente} mudar={setCliente} opcoes={FILTRO} /></div>
      <Tabela
        classe="quadro matriz"
        colunas={uma === null ? colunas : [colunas[0], colunas[uma + 1]]}
        linhas={uma === null ? linhas : linhas.map((l) => ({ ...l, destinos: [l.destinos[uma]] }))}
      />
      <p className="apoio">
        <Selos graus={['norma', 'estimativa']} />
        Valores de 2027 e 2028. Deduzir R$ 100 reduz o tributo em R$ 10,85 quando o preço acompanha a redução. Se o total cobrado do cliente já está fechado, a fórmula do regulamento devolve R$ 9,79. O crédito supõe ISS de 5% no corretor, fornecedor no regime regular e, no Simples, corretora de R$ 600 mil por ano.
      </p>
      <Secao titulo="O detalhe, caso a caso" intro="Abra só o que interessa.">
        {creditos.tabelas.map((t) => (
          <details className="de-onde-vem" key={t.id}>
            <summary>{t.titulo}</summary>
            <p>{t.introducao}</p>
            <Tabela classe={t.colunas.length === 3 ? 'quadro tres-colunas' : 'quadro'} colunas={t.colunas} linhas={t.linhas} />
          </details>
        ))}
        <details className="de-onde-vem">
          <summary>Outras particularidades do seguro</summary>
          <div className="colunas">
            {creditos.particularidades.map((p) => (
              <div key={p.titulo}>
                <h4>{p.titulo}</h4>
                <p>{p.texto}<small><Selos graus={p.graus as Grau[]} /><Fontes fontes={p.fontes} /></small></p>
              </div>
            ))}
          </div>
        </details>
      </Secao>
      <DeOndeVem ids={['deduzir-ou-creditar', 'sinistro-conforme-segurado', 'comissao-de-quem-credita', 'credito-sobre-corretagem', 'estipulante', 'reparo-contratado', 'uso-pessoal', 'garantia-e-coletivo', 'salvados', 'resseguro-cedido', 'base-negativa', 'quando-nasce-o-credito', 'quanto-vale-deduzir', 'aliquota-geral', 'exportacao-e-carga', 'seguro-do-exterior', 'entregas-da-dere', 'aliquota-do-seguro']} />
    </>
  );
}
