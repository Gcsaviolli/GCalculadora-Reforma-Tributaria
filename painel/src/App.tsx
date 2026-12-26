import { lazy, Suspense, useEffect, useState } from 'react';
import { aoTeclar } from './componentes/Abas';
import { Balao, explicar, type Explicacao } from './componentes/Balao';
import { guardado, guardar } from './comum/guardar';
import { publicoDe } from './comum/publicos';
import { escreverEndereco, lerEndereco, LINKS, primeiraAba, VISOES, visaoDe, type Endereco, type VisaoId } from './comum/rotas';
import { Newsletter } from './visoes/newsletter';

// Cada frente chega em um arquivo próprio, baixado na primeira visita.
const Geral = lazy(() => import('./visoes/geral').then((m) => ({ default: m.Geral })));
const Seguradora = lazy(() => import('./visoes/Seguradora').then((m) => ({ default: m.Seguradora })));
const Resseguradora = lazy(() => import('./visoes/Resseguradora').then((m) => ({ default: m.Resseguradora })));
const Corretor = lazy(() => import('./visoes/corretor').then((m) => ({ default: m.Corretor })));
const TELAS = { newsletter: Newsletter, geral: Geral, seguradora: Seguradora, resseguradora: Resseguradora, corretor: Corretor };

type Tema = 'light' | 'dark';

const CODIGO: Explicacao = {
  titulo: 'O código é aberto',
  paragrafos: ['As contas, as regras, os exemplos e as fontes desta página estão em um repositório público. Dá para ler e conferir sem ter conta.', `Endereço: ${LINKS.repositorio.replace('https://', '')}`],
  links: [
    { nome: 'Abrir o código no GitHub', url: LINKS.repositorio },
    { nome: 'Ler a metodologia', url: LINKS.metodologia },
  ],
};

function temaInicial(): Tema {
  const salvo = guardado('tema');
  if (salvo === 'light' || salvo === 'dark') return salvo;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const [endereco, setEndereco] = useState(() => {
    const e = lerEndereco(location.hash);
    // Quem já disse onde trabalha volta para a newsletter da sua área.
    const area = publicoDe(guardado('area') ?? undefined)?.id;
    return !location.hash && area ? { ...e, item: area } : e;
  });
  const { visao, aba, item } = endereco;
  const [abas, setAbas] = useState<Partial<Record<VisaoId, string>>>({ [visao]: aba });
  // Produto ou norma aberta em cada aba, para voltar ao mesmo lugar.
  const [itens, setItens] = useState<Record<string, string>>(item ? { [`${visao}/${aba}`]: item } : {});
  const [vistas, setVistas] = useState<VisaoId[]>([visao]);
  const [tema, setTema] = useState<Tema>(temaInicial);

  if (!vistas.includes(visao)) setVistas([...vistas, visao]);
  if (abas[visao] !== aba) setAbas({ ...abas, [visao]: aba });
  if (item && itens[`${visao}/${aba}`] !== item) setItens({ ...itens, [`${visao}/${aba}`]: item });

  useEffect(() => {
    const aoVoltar = () => {
      const e = lerEndereco(location.hash);
      if (!e.item) setItens(({ [`${e.visao}/${e.aba}`]: _, ...resto }) => resto);
      setEndereco(e);
    };
    addEventListener('popstate', aoVoltar);
    return () => removeEventListener('popstate', aoVoltar);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = tema;
    // A barra do navegador no celular acompanha a cor do topo.
    const topo = document.querySelector('.cabecalho');
    if (topo) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(topo).backgroundColor);
  }, [tema]);
  useEffect(() => {
    const nome = visaoDe(visao)!;
    const secao = nome.abas.find(([id]) => id === aba)?.[1];
    document.title = `${[secao, nome.nome].filter(Boolean).join(', ')} | GCalculadora Reforma Tributária`;
  }, [visao, aba]);

  const ir = (destino: Endereco) => {
    setEndereco(destino);
    const novo = escreverEndereco(destino);
    if (location.hash !== novo) history.pushState(null, '', novo);
  };
  const naAba = (v: VisaoId, a: string): Endereco => ({ visao: v, aba: a, ...(itens[`${v}/${a}`] && { item: itens[`${v}/${a}`] }) });
  const trocarVisao = (v: VisaoId) => ir(naAba(v, abas[v] ?? primeiraAba(v)));
  /** Vai para outra tela e volta ao começo da página, como um link comum. */
  const abrir = (destino: Endereco) => {
    ir(destino);
    scrollTo(0, 0);
  };
  const trocarTema = () => {
    const novo = tema === 'dark' ? 'light' : 'dark';
    setTema(novo);
    guardar('tema', novo);
  };

  /** Troca o produto, a norma ou a área aberta. Vazio volta a mostrar tudo. */
  const escolher = (v: VisaoId, a: string, novo?: string) => {
    if (!novo) setItens(({ [`${v}/${a}`]: _, ...resto }) => resto);
    ir({ visao: v, aba: a, ...(novo && { item: novo }) });
  };

  const conteudo = (v: VisaoId) => {
    const Tela = TELAS[v];
    return <Tela aba={abas[v] ?? primeiraAba(v)} ir={(a) => ir(naAba(v, a))} item={(a) => itens[`${v}/${a}`]} escolher={(a, novo) => escolher(v, a, novo)} abrir={abrir} />;
  };

  return (
    <>
      <a className="pular" href="#conteudo" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus(); }}>Pular para o conteúdo</a>
      <header className="cabecalho">
        <div className="marca">
          <div><strong>GCalculadora Reforma Tributária</strong><span>IBS e CBS no mercado de seguros. Atualizada em {__ATUALIZADO_EM__}.</span></div>
          <button type="button" aria-haspopup="dialog" onClick={(e) => explicar(e, CODIGO)}>Código aberto</button>
          <button type="button" onClick={trocarTema}>{tema === 'dark' ? 'Tema claro' : 'Tema escuro'}</button>
        </div>
        <div className="visoes" role="tablist" aria-label="Visão" onKeyDown={(e) => aoTeclar(e, VISOES.map((v) => v.id), visao, '', (v) => trocarVisao(v as VisaoId))}>
          {VISOES.map(({ id, nome }) => (
            <button key={id} type="button" role="tab" id={`t-${id}`} aria-controls={`v-${id}`} aria-selected={id === visao} tabIndex={id === visao ? 0 : -1} onClick={() => trocarVisao(id)}>{nome}</button>
          ))}
        </div>
      </header>
      <main id="conteudo" tabIndex={-1}>
        {VISOES.map(({ id }) => (
          <div key={id} id={`v-${id}`} role="tabpanel" aria-labelledby={`t-${id}`} hidden={id !== visao}>
            {vistas.includes(id) && <Suspense fallback={<p className="carregando" role="status">Carregando a visão.</p>}>{conteudo(id)}</Suspense>}
          </div>
        ))}
      </main>
      <aside className="avaliar" aria-label="Exemplos e apontamentos">
        <div className="miolo">
          <p><b>Exemplo inventado, regra real.</b> Pessoas, contratos e valores são fictícios. Regras, alíquotas e datas vêm das fontes citadas. Achou um erro ou lê a norma de outro jeito? O apontamento fica público e recebe resposta com a fonte.</p>
          <a className="botao" href={LINKS.apontar(endereco)}>Apontar algo nesta tela</a>
        </div>
      </aside>
      <Balao abrir={abrir} />
      <footer className="rodape">
        <div className="miolo">
          <p className="apoio">Entidades com o nome GCS são fictícias, sem relação com empresa existente, e nenhum número é de empresa real. Projeto independente de Gabriel Cardoso Saviolli, sem vínculo com órgão público. Não é parecer tributário nem contábil. Confira a fonte antes de decidir.</p>
          <p className="apoio"><a href={LINKS.metodologia} target="_blank" rel="noreferrer">Metodologia</a> <a href={LINKS.repositorio} target="_blank" rel="noreferrer">Código no GitHub</a></p>
        </div>
      </footer>
    </>
  );
}
