import { lazy, Suspense, useEffect, useRef, useState, type ComponentType, type LazyExoticComponent } from 'react';
import { Balao } from './componentes/Balao';
import { Icone, Marca } from './componentes/Icone';
import { Ir } from './componentes/pagina';
import { Protecao } from './componentes/Protecao';
import { Recado } from './componentes/Recado';
import { guardado, guardar } from './comum/guardar';
import { diasAte } from './comum/formato';
import { abasDe, escreverEndereco, lerEndereco, LINKS, nomeDaTela, primeiraAba, VISOES, visaoDe, type Endereco, type PropsVisao, type VisaoId } from './comum/rotas';
import { ALIQUOTAS } from './motor/regras';
import { Newsletter } from './visoes/newsletter';

// A newsletter abre a página e já vem junto. As outras visões chegam na primeira visita.
const TELAS: Record<VisaoId, ComponentType<PropsVisao> | LazyExoticComponent<ComponentType<PropsVisao>>> = {
  newsletter: Newsletter,
  geral: lazy(() => import('./visoes/geral').then((m) => ({ default: m.Geral }))),
  executivo: lazy(() => import('./visoes/executivo').then((m) => ({ default: m.Executivo }))),
  colaborador: lazy(() => import('./visoes/colaborador').then((m) => ({ default: m.Colaborador }))),
  autonomo: lazy(() => import('./visoes/autonomo').then((m) => ({ default: m.Autonomo }))),
  contratos: lazy(() => import('./visoes/contratos').then((m) => ({ default: m.Contratos }))),
  dere: lazy(() => import('./visoes/dere').then((m) => ({ default: m.Dere }))),
};
const Busca = lazy(() => import('./componentes/Busca').then((m) => ({ default: m.Busca })));

type Tema = 'light' | 'dark';
function temaInicial(): Tema {
  const salvo = guardado('tema');
  if (salvo === 'light' || salvo === 'dark') return salvo;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const chaveDe = ({ visao, aba }: Endereco) => `${visao}/${aba}`;
/** Nas telas do Executivo a frente escolhida em uma vale nas outras. */
const mesmoItem = (chave: string) => (chave.startsWith('executivo/') ? abasDe('executivo').map(([a]) => `executivo/${a}`) : [chave]);
const digitando = (e: KeyboardEvent) => e.target instanceof HTMLElement && e.target.matches('input, select, textarea, [contenteditable]');

export default function App() {
  const [endereco, setEndereco] = useState(() => lerEndereco(location.hash));
  const { visao, aba, item } = endereco;
  const chave = chaveDe(endereco);
  // Cada tela visitada continua montada, para não perder o que foi digitado.
  const [vistas, setVistas] = useState<string[]>([chave]);
  /** O que está aberto em cada tela, para voltar ao mesmo lugar. */
  const [itens, setItens] = useState<Record<string, string>>(item ? { [chave]: item } : {});
  /** A última aba usada em cada visão. */
  const [ultimas, setUltimas] = useState<Partial<Record<VisaoId, string>>>({ [visao]: aba });
  const [tema, setTema] = useState<Tema>(temaInicial);
  const [buscando, setBuscando] = useState(false);
  const conteudo = useRef<HTMLElement>(null);

  if (!vistas.includes(chave)) setVistas([...vistas, chave]);
  if (ultimas[visao] !== aba) setUltimas({ ...ultimas, [visao]: aba });
  if (item && itens[chave] !== item) setItens({ ...itens, ...Object.fromEntries(mesmoItem(chave).map((k) => [k, item])) });

  useEffect(() => {
    const aoVoltar = () => {
      const e = lerEndereco(location.hash);
      if (!e.item) setItens(({ [chaveDe(e)]: _, ...resto }) => resto);
      setEndereco(e);
      setBuscando(false);
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if ((e.key === '/' && !digitando(e)) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        setBuscando(true);
      }
    };
    addEventListener('popstate', aoVoltar);
    addEventListener('keydown', aoTeclar);
    return () => {
      removeEventListener('popstate', aoVoltar);
      removeEventListener('keydown', aoTeclar);
    };
  }, []);
  useEffect(() => {
    // O papel não abre dobra: o que está fechado na tela sai aberto e volta a fechar depois.
    let fechadas: HTMLDetailsElement[] = [];
    const abrirTudo = () => {
      fechadas = [...document.querySelectorAll<HTMLDetailsElement>('.tela:not([hidden]) details:not([open])')];
      for (const d of fechadas) d.open = true;
    };
    const fechar = () => {
      for (const d of fechadas) d.open = false;
    };
    addEventListener('beforeprint', abrirTudo);
    addEventListener('afterprint', fechar);
    return () => {
      removeEventListener('beforeprint', abrirTudo);
      removeEventListener('afterprint', fechar);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = tema;
    // A barra do navegador no celular acompanha a cor do topo.
    const topo = document.querySelector('.topo');
    if (topo) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(topo).backgroundColor);
  }, [tema]);
  useEffect(() => {
    const secao = abasDe(visao).find(([id]) => id === aba)![1];
    document.title = `${secao}, ${visaoDe(visao)!.nome} | GCalculadora Reforma Tributária`;
  }, [visao, aba]);

  const ir = (destino: Endereco) => {
    setEndereco(destino);
    const novo = escreverEndereco(destino);
    if (location.hash !== novo) history.pushState(null, '', novo);
  };
  const lembrar = (v: VisaoId, a: string): Endereco => ({ visao: v, aba: a, ...(itens[`${v}/${a}`] && { item: itens[`${v}/${a}`] }) });
  /** Vai para outra tela, volta ao topo e põe o foco no conteúdo, como um link comum. */
  const abrir = (destino: Endereco) => {
    ir(destino.item ? destino : lembrar(destino.visao, destino.aba));
    scrollTo(0, 0);
    conteudo.current?.focus({ preventScroll: true });
  };
  const escolher = (v: VisaoId, a: string, novo?: string) => {
    if (!novo) setItens(({ [`${v}/${a}`]: _, ...resto }) => resto);
    ir({ visao: v, aba: a, ...(novo && { item: novo }) });
  };
  const trocarTema = () => {
    const novo = tema === 'dark' ? 'light' : 'dark';
    setTema(novo);
    guardar('tema', novo);
  };

  const dias = diasAte(ALIQUOTAS.vigencia.inicio);
  const secoes = (classe: string, v: VisaoId) => (
    <ul className={classe}>
      {abasDe(v).map(([a, nome]) => (
        <li key={a}><Ir para={lembrar(v, a)} abrir={abrir} atual={v === visao && a === aba}>{nome}</Ir></li>
      ))}
    </ul>
  );

  return (
    <div className="casca">
      <a className="pular" href="#conteudo" onClick={(e) => { e.preventDefault(); conteudo.current?.focus(); }}>Pular para o conteúdo</a>
      <nav className="trilho" aria-label="Visões">
        <Ir className="marca" para="newsletter/edicao" abrir={abrir}><Marca /><span><b>GCalculadora</b><small>Reforma Tributária</small></span></Ir>
        <ul className="principal">
          {VISOES.map(({ id, nome }) => (
            <li key={id}>
              <Ir para={lembrar(id, ultimas[id] ?? primeiraAba(id))} abrir={abrir} atual={id === visao}><Icone nome={id} />{nome}</Ir>
              {id === visao && secoes('nesta', id)}
            </li>
          ))}
        </ul>
        {dias > 0 && <p className="prazo"><b className="numero">{dias}</b><span>{dias === 1 ? 'dia' : 'dias'} até 1º de março de 2027</span></p>}
      </nav>
      <div className="folha">
        <header className="topo">
          <Ir className="marca" para="newsletter/edicao" abrir={abrir}><Marca /><span><b>GCalculadora</b><small>Reforma Tributária</small></span></Ir>
          <p className="trilha">{visaoDe(visao)!.nome}<span aria-hidden="true">/</span><b>{abasDe(visao).find(([id]) => id === aba)![1]}</b></p>
          <button type="button" className="icone abrir-busca" onClick={() => setBuscando(true)} aria-label="Buscar na página"><Icone nome="busca" /><span aria-hidden="true">Buscar</span><kbd aria-hidden="true">/</kbd></button>
          <button type="button" className="icone" onClick={trocarTema} aria-label={tema === 'dark' ? 'Usar o tema claro' : 'Usar o tema escuro'}><Icone nome={tema === 'dark' ? 'sol' : 'lua'} /><span aria-hidden="true">{tema === 'dark' ? 'Claro' : 'Escuro'}</span></button>
        </header>
        <nav className="secoes" aria-label={`Telas de ${visaoDe(visao)!.nome}`}>{secoes('', visao)}</nav>
        <main id="conteudo" tabIndex={-1} ref={conteudo}>
          {vistas.map((k) => {
            const e = lerEndereco(k);
            const Tela = TELAS[e.visao];
            return (
              <div key={k} id={`tela-${k.replace('/', '-')}`} className="tela" hidden={k !== chave}>
                <Protecao>
                  <Suspense fallback={<p className="carregando" role="status">Carregando.</p>}>
                    <Tela aba={e.aba} item={(a) => itens[`${e.visao}/${a}`]} escolher={(a, novo) => escolher(e.visao, a, novo)} abrir={abrir} />
                  </Suspense>
                </Protecao>
              </div>
            );
          })}
        </main>
        <p className="so-papel apoio">GCalculadora Reforma Tributária, atualizada em {__ATUALIZADO_EM__}. Regras, alíquotas e datas são reais. Pessoas e empresas GCS são fictícias. Não é parecer tributário nem contábil. {LINKS.pagina}</p>
        <footer className="rodape">
          <div className="como-ler">
            <h2>Como ler</h2>
            <p><span className="selo dado">Vem de fora</span> Lei, julgado, orientação oficial ou publicação, com o link da fonte.</p>
            <p><span className="selo nosso">É nosso</span> Interpretação, estimativa, projeção ou exemplo desta página.</p>
            <p>Palavra pontilhada abre a explicação. Pessoas, contratos e empresas GCS são fictícios. Regras, alíquotas e datas são reais.</p>
          </div>
          <div className="aviso-legal">
            <h2>Antes de decidir</h2>
            <p>Confira a fonte. Esta página não é parecer tributário nem contábil. Projeto independente de Gabriel Cardoso Saviolli, sem vínculo com órgão público. Atualizada em {__ATUALIZADO_EM__}.</p>
            <ul className="links">
              <li><a href={LINKS.apontar(endereco)}>Apontar um erro em {nomeDaTela(endereco)}</a></li>
              <li><a href={LINKS.metodologia} target="_blank" rel="noreferrer">Metodologia</a></li>
              <li><a href={LINKS.repositorio} target="_blank" rel="noreferrer">Código aberto no GitHub</a></li>
            </ul>
          </div>
        </footer>
      </div>
      <Balao abrir={abrir} />
      <Recado />
      {buscando && <Suspense><Busca fechar={() => setBuscando(false)} abrir={abrir} /></Suspense>}
    </div>
  );
}
