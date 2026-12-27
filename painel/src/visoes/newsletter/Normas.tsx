import corretores from '@regras/verticais/corretores.json';
import resseguradoras from '@regras/verticais/resseguradoras.json';
import seguradoras from '@regras/verticais/seguradoras.json';
import { useEffect, useState } from 'react';
import { Escolher } from '../../componentes/controles';
import { Bloco, Dobra, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { Fontes, Selo } from '../../componentes/Selos';
import { FUNDAMENTOS, fundamento, NORMAS, type Norma, type TipoNorma } from '../../comum/catalogos';
import { plural } from '../../comum/formato';
import { NOTICIAS, VERTICAL } from '../../comum/noticias';
import { semAcento } from '../../comum/termos';
import { FRENTES_DO_MERCADO, telaDoContrato, type Abrir, type FrenteId } from '../../comum/rotas';
import { FRENTES, produtosDe } from '../../comum/vidas';
import { MOVIMENTOS } from '../../motor/vida';

const GRUPOS: [tipo: TipoNorma, titulo: string, texto: string][] = [
  ['lei', 'O que cria a regra nova', 'Lei, decreto e ato com força de norma. É o que obriga.'],
  ['julgado', 'O que define a data', 'Decisão que já produz efeito.'],
  ['orientacao', 'O que explica como aplicar', 'Órgão oficial ou conselho. Orienta, mas não é lei.'],
  ['setor', 'O que o setor lê', 'Entidade de classe. Ajuda a entender e não obriga.'],
  ['hoje', 'O que vale na comparação com hoje', 'Regras de IOF, PIS, Cofins, ISS e Simples.'],
];
const ABERTO = [['Seguradora', seguradoras], ['Resseguradora', resseguradoras], ['Corretora', corretores]] as const;

const regrasDa = (id: string) => FUNDAMENTOS.filter((f) => f.normas.includes(id));
/** Tudo o que se pode achar pela busca: nome, o que define e as regras que saem da norma. */
const TEXTO = new Map(NORMAS.map((n) => [n.id, semAcento([n.nome, n.define, ...regrasDa(n.id).flatMap((f) => [f.titulo, f.explicacao])].join(' '))]));

/** Contratos de exemplo com alguma etapa que depende da norma. */
function ondeAparece(id: string) {
  const regras = new Set(regrasDa(id).map((f) => f.id));
  return FRENTES.flatMap((frente) =>
    produtosDe(frente)
      .filter((p) => p.etapas.some((e) => e.movimentos.some(([c]) => {
        // A alíquota vale para todo contrato que paga IBS e CBS, e não para um movimento só.
        if (frente !== 'resseguradora' && regras.has('aliquota-do-seguro')) return true;
        const m = MOVIMENTOS[frente].movimentos[c];
        return regras.has(m.regra) || (m.regra_hoje !== undefined && regras.has(m.regra_hoje));
      })))
      .map((p) => ({ id: p.id, nome: p.nome, tela: telaDoContrato(frente, p.id) })),
  );
}

function Detalhe({ n, abrir }: { n: Norma; abrir: Abrir }) {
  const onde = ondeAparece(n.id);
  const regras = regrasDa(n.id);
  const publicacoes = NOTICIAS.itens.filter((x) => x.normas?.includes(n.id));
  return (
    <>
      <p><a className="botao leve" href={n.url} target="_blank" rel="noreferrer">Abrir a fonte</a></p>
      {regras.length > 0 && (
        <>
          <h3>{plural(regras.length, 'regra desta plataforma sai', 'regras desta plataforma saem')} daqui</h3>
          <ul className="regras-da-norma">{regras.map((f) => <li key={f.id}><p><b>{f.titulo}.</b> {f.explicacao}</p><p className="ficha"><span><Selo grau={f.grau} /></span><span><Fontes fontes={f.fontes} /></span></p></li>)}</ul>
        </>
      )}
      {onde.length > 0 && (
        <>
          <h3>Contratos em que ela aparece</h3>
          <p className="links-simples">{onde.map((p) => <Ir key={p.id} para={p.tela} abrir={abrir}>{p.nome}</Ir>)}</p>
        </>
      )}
      {publicacoes.length > 0 && (
        <>
          <h3>Na newsletter</h3>
          <p className="links-simples">{publicacoes.map((x) => <Ir key={x.id} para={`newsletter/edicao/${x.id}`} abrir={abrir}>{x.titulo}</Ir>)}</p>
        </>
      )}
    </>
  );
}

/** O detalhe só é montado quando a pessoa abre. São mais de cem regras. */
function UmaNorma({ n, pedida, abrir }: { n: Norma; pedida: boolean; abrir: Abrir }) {
  const [aberta, setAberta] = useState(pedida);
  useEffect(() => {
    if (!pedida) return;
    setAberta(true);
    document.getElementById(`norma-${n.id}`)?.scrollIntoView();
  }, [pedida, n.id]);
  return (
    <details className="dobra norma" id={`norma-${n.id}`} open={aberta} onToggle={(e) => setAberta(e.currentTarget.open)}>
      <summary><span>{n.nome}<small>{n.define}</small></span></summary>
      <div className="dentro">
        <p className="apoio">{[n.situacao, n.quando].filter(Boolean).join('. ')}</p>
        {aberta && <Detalhe n={n} abrir={abrir} />}
      </div>
    </details>
  );
}

const TODAS = 'todas';
export function LeisENormas({ item, abrir }: { item?: string; abrir: Abrir }) {
  const [escrito, setEscrito] = useState('');
  const [frente, setFrente] = useState<FrenteId | typeof TODAS>(TODAS);
  const [visto, setVisto] = useState<string>();
  if (item && item !== visto) {
    // Quem chega por um link vê a norma, mesmo que o filtro a escondesse.
    setVisto(item);
    setFrente(TODAS);
    setEscrito('');
  }
  const busca = semAcento(escrito.trim());
  const visiveis = NORMAS.filter((n) => TEXTO.get(n.id)!.includes(busca) && (frente === TODAS || regrasDa(n.id).some((f) => f.verticais.includes(VERTICAL[frente]))));
  return (
    <Pagina titulo="De onde vem cada regra" guia={`São ${NORMAS.length} normas e publicações. Toda conta desta plataforma aponta para uma regra, e toda regra aponta para um item desta lista. Abra um deles para ver o que ele define e onde aparece.`}>
      <div className="filtros">
        <label className="campo"><span>Procurar</span><input type="search" value={escrito} placeholder="Salvado, Simples, reserva" onChange={(e) => setEscrito(e.target.value)} /></label>
        <Escolher titulo="Frente" valor={frente} mudar={setFrente} opcoes={[[TODAS, 'Todas'], ...FRENTES_DO_MERCADO]} />
      </div>
      <p className="apoio contagem" role="status">{visiveis.length ? `${visiveis.length} de ${NORMAS.length} na lista` : 'Nenhuma norma com essa palavra. Tente outra ou escolha Todas.'}</p>
      {GRUPOS.filter(([tipo]) => visiveis.some((n) => n.tipo === tipo)).map(([tipo, titulo, texto]) => (
        <Bloco key={tipo} titulo={titulo} intro={texto}>
          {visiveis.filter((n) => n.tipo === tipo).map((n) => <UmaNorma key={n.id} n={n} pedida={n.id === item} abrir={abrir} />)}
        </Bloco>
      ))}
      <Bloco titulo="O que a norma ainda não responde" intro="Aqui a plataforma precisou escolher uma leitura. Se sair orientação, a conta muda.">
        <p className="ponto-de-partida">{fundamento('programa-de-conformidade').explicacao} <Fontes fontes={fundamento('programa-de-conformidade').fontes} /></p>
        {ABERTO.map(([nome, r]) => (
          <Dobra key={nome} titulo={nome} nota={plural(r.pontos_interpretacao.length, 'ponto em aberto', 'pontos em aberto')}>
            <ul className="em-aberto">
              {r.pontos_interpretacao.map((p) => (
                <li key={p.id}>
                  <h3>{p.titulo}</h3>
                  <p><b>O que adotamos.</b> {p.leitura_adotada}</p>
                  <p><b>Risco.</b> {p.risco}</p>
                  <small>Referência: {p.referencia}.</small>
                </li>
              ))}
            </ul>
          </Dobra>
        ))}
      </Bloco>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'geral/perguntas', texto: 'Respostas curtas e o significado das palavras.' },
          { para: 'newsletter/calendario', texto: 'Quando cada norma produz efeito.' },
          { para: 'colaborador/seguradora/juridico', nome: 'Jurídico da seguradora', texto: 'O que revisar em contrato e em cláusula.' },
        ]}
      />
    </Pagina>
  );
}
