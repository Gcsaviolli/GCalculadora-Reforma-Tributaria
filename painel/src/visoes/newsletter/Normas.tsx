import corretores from '@regras/verticais/corretores.json';
import previdencia from '@regras/verticais/previdencia_eapc.json';
import resseguradoras from '@regras/verticais/resseguradoras.json';
import seguradoras from '@regras/verticais/seguradoras.json';
import { useEffect, useState } from 'react';
import { ItensFundamento, Selo } from '../../componentes/ui';
import { FUNDAMENTOS, NORMAS, type Norma, type TipoNorma } from '../../comum/catalogos';
import { NOTICIAS } from '../../comum/noticias';
import { visaoDe, type Abrir } from '../../comum/rotas';
import { FRENTES, produtosDe } from '../../comum/vidas';
import { MOVIMENTOS } from '../../motor/vida';

const GRUPOS: [TipoNorma, string, string][] = [
  ['lei', 'O que cria a regra nova', 'Lei, decreto e ato com força de norma.'],
  ['julgado', 'O que define a data', 'Decisão que já produz efeito.'],
  ['orientacao', 'O que explica como aplicar', 'Órgão oficial ou conselho. Orienta, mas não é lei.'],
  ['setor', 'O que o setor lê', 'Entidade de classe. Ajuda a entender e não obriga.'],
  ['hoje', 'O que vale na comparação com hoje', 'Regras de IOF, PIS, Cofins, ISS e Simples.'],
];
const ABERTO = [
  ['Seguradora', seguradoras],
  ['Resseguradora', resseguradoras],
  ['Previdência', previdencia],
  ['Corretor', corretores],
] as const;

const regrasDa = (id: string) => FUNDAMENTOS.filter((f) => f.normas.includes(id));

/** Contratos de exemplo com alguma etapa que depende da norma. */
function ondeAparece(id: string) {
  const regras = new Set(regrasDa(id).map((f) => f.id));
  return FRENTES.map((frente) => ({
    frente,
    produtos: produtosDe(frente).filter((p) => p.etapas.some((e) => e.movimentos.some(([c]) => {
      // A alíquota vale para todo contrato que paga IBS e CBS, e não para um movimento só.
      if (frente !== 'resseguradora' && regras.has('aliquota-do-seguro')) return true;
      const m = MOVIMENTOS[frente].movimentos[c];
      return regras.has(m.regra) || (m.regra_hoje !== undefined && regras.has(m.regra_hoje));
    }))),
  })).filter((x) => x.produtos.length);
}

function Detalhe({ n, abrir }: { n: Norma; abrir: Abrir }) {
  const onde = ondeAparece(n.id);
  const publicacoes = NOTICIAS.itens.filter((x) => x.normas?.includes(n.id));
  return (
    <div className="norma-corpo">
      <p><a href={n.url} target="_blank" rel="noreferrer">Abrir a fonte</a></p>
      <h4>Regras desta plataforma que saem daqui</h4>
      <ItensFundamento itens={regrasDa(n.id)} />
      {onde.length > 0 && (
        <>
          <h4>Contratos em que ela aparece</h4>
          {onde.map(({ frente, produtos }) => (
            <p className="onde" key={frente}>
              <b>{visaoDe(frente)!.nome}.</b>{' '}
              {produtos.map((p) => <button key={p.id} type="button" className="elo" onClick={() => abrir({ visao: frente, aba: 'vida', item: p.id })}>{p.nome}</button>)}
            </p>
          ))}
        </>
      )}
      {publicacoes.length > 0 && (
        <>
          <h4>Na newsletter</h4>
          <ul>{publicacoes.map((x) => <li key={x.id}>{x.data_texto}: <a href={x.url} target="_blank" rel="noreferrer">{x.titulo}</a></li>)}</ul>
        </>
      )}
    </div>
  );
}

export function LeisENormas({ item, abrir }: { item?: string; abrir: Abrir }) {
  const [abertas, setAbertas] = useState<string[]>([]);
  const [visto, setVisto] = useState<string>();
  if (item && item !== visto) {
    setVisto(item);
    setAbertas([...new Set([...abertas, item])]);
  }
  useEffect(() => {
    if (item) document.getElementById(`norma-${item}`)?.scrollIntoView();
  }, [item]);
  return (
    <>
      <h2>As {NORMAS.length} normas e publicações que sustentam a plataforma</h2>
      <p>Toda etapa de todo exemplo aponta para uma regra, e toda regra aponta para um item desta lista. Abra um deles para ver o que ele define e onde aparece.</p>
      {GRUPOS.map(([tipo, titulo, texto]) => (
        <div className="grupo" key={tipo}>
          <h3>{titulo}</h3>
          <p className="apoio">{texto}</p>
          {NORMAS.filter((n) => n.tipo === tipo).map((n) => (
            <details
              className="norma"
              key={n.id}
              id={`norma-${n.id}`}
              open={abertas.includes(n.id)}
              onToggle={(e) => {
                const aberta = e.currentTarget.open;
                setAbertas((a) => (aberta === a.includes(n.id) ? a : aberta ? [...a, n.id] : a.filter((x) => x !== n.id)));
              }}
            >
              <summary>
                <span><b>{n.nome}</b><span className="define">{n.define}</span></span>
                <span className="alcance">{n.situacao}{n.quando && <small>{n.quando}</small>}</span>
              </summary>
              {abertas.includes(n.id) && <Detalhe n={n} abrir={abrir} />}
            </details>
          ))}
        </div>
      ))}
      <div className="grupo">
        <h3>O que a norma ainda não responde</h3>
        <p>Aqui a plataforma precisou escolher uma leitura. Se sair orientação, a conta muda.</p>
        {ABERTO.map(([nome, r]) => (
          <details className="de-onde-vem" key={nome}>
            <summary>{nome}, {r.pontos_interpretacao.length} pontos</summary>
            <ul>
              {r.pontos_interpretacao.map((p) => (
                <li key={p.id}>
                  <Selo grau="interpretacao" /><b>{p.titulo}</b>
                  <p>{p.leitura_adotada}</p>
                  <p className="apoio"><b>Risco.</b> {p.risco} Referência: {p.referencia}.</p>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </>
  );
}
