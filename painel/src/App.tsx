import { lazy, Suspense, useEffect, useState } from 'react';
import { aoTeclar } from './componentes/Abas';
import { escreverEndereco, lerEndereco, LINKS, primeiraAba, VISOES, visaoDe, type Endereco, type VisaoId } from './comum/rotas';
import { Inicio } from './visoes/inicio';

// Cada visão chega em um arquivo próprio, baixado na primeira visita.
const Corretor = lazy(() => import('./visoes/corretor').then((m) => ({ default: m.Corretor })));
const Seguradora = lazy(() => import('./visoes/seguradora').then((m) => ({ default: m.Seguradora })));
const Resseguradora = lazy(() => import('./visoes/Resseguradora').then((m) => ({ default: m.Resseguradora })));
const Previdencia = lazy(() => import('./visoes/Previdencia').then((m) => ({ default: m.Previdencia })));
const Capitalizacao = lazy(() => import('./visoes/Capitalizacao').then((m) => ({ default: m.Capitalizacao })));
const Newsletter = lazy(() => import('./visoes/Newsletter').then((m) => ({ default: m.Newsletter })));

const CHAVE_TEMA = 'gcalculadora-tema';
type Tema = 'light' | 'dark';

function temaInicial(): Tema {
  try {
    const salvo = localStorage.getItem(CHAVE_TEMA);
    if (salvo === 'light' || salvo === 'dark') return salvo;
  } catch {
    // Navegador sem armazenamento: vale a preferência do sistema.
  }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const [endereco, setEndereco] = useState(() => lerEndereco(location.hash));
  const { visao, aba } = endereco;
  const [abas, setAbas] = useState<Partial<Record<VisaoId, string>>>({ [visao]: aba });
  const [vistas, setVistas] = useState<VisaoId[]>([visao]);
  const [tema, setTema] = useState<Tema>(temaInicial);

  if (!vistas.includes(visao)) setVistas([...vistas, visao]);
  if (abas[visao] !== aba) setAbas({ ...abas, [visao]: aba });

  useEffect(() => {
    const aoVoltar = () => setEndereco(lerEndereco(location.hash));
    addEventListener('popstate', aoVoltar);
    return () => removeEventListener('popstate', aoVoltar);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = tema;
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
  const trocarVisao = (v: VisaoId) => ir({ visao: v, aba: abas[v] ?? primeiraAba(v) });
  /** Vai para outra visão e volta ao começo da página, como um link comum. */
  const abrir = (destino: Endereco) => {
    ir(destino);
    scrollTo(0, 0);
  };
  const trocarTema = () => {
    const novo = tema === 'dark' ? 'light' : 'dark';
    setTema(novo);
    try {
      localStorage.setItem(CHAVE_TEMA, novo);
    } catch {
      // Sem armazenamento, o tema vale só nesta visita.
    }
  };

  const conteudo = (v: VisaoId) => {
    const props = { aba: abas[v] ?? primeiraAba(v), ir: (a: string) => ir({ visao: v, aba: a }) };
    switch (v) {
      case 'inicio':
        return <Inicio {...props} abrir={abrir} />;
      case 'corretor':
        return <Corretor {...props} />;
      case 'seguradora':
        return <Seguradora {...props} />;
      case 'resseguradora':
        return <Resseguradora {...props} />;
      case 'previdencia':
        return <Previdencia {...props} />;
      case 'capitalizacao':
        return <Capitalizacao {...props} />;
      case 'newsletter':
        return <Newsletter abrir={abrir} />;
    }
  };

  return (
    <>
      <a className="pular" href="#conteudo" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus(); }}>Pular para o conteúdo</a>
      <header className="cabecalho">
        <div className="marca">
          <div><strong>GCalculadora Reforma Tributária</strong><span>IBS e CBS no mercado de seguros. Atualizada em {__ATUALIZADO_EM__}.</span></div>
          <a className="botao-topo" href={LINKS.repositorio}>Código aberto</a>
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
      <aside className="beta" aria-label="Versão beta">
        <div className="miolo">
          <p><b>Beta aberto à avaliação.</b> Empresas, apólices e valores são inventados. Regras, alíquotas e datas vêm das fontes citadas. Achou um erro ou lê a norma de outro jeito? O apontamento fica público e recebe resposta com a fonte.</p>
          <a className="botao" href={LINKS.apontar(endereco)}>Apontar algo nesta tela</a>
        </div>
      </aside>
      <footer className="rodape">
        <div className="miolo">
          <p className="apoio">Entidades com o nome GCS são fictícias, sem relação com empresa existente, e seus números são inventados. Projeto independente de Gabriel Cardoso Saviolli, sem vínculo com órgão público. Não é parecer tributário nem contábil. Confira a fonte antes de decidir.</p>
          <p className="apoio"><a href={LINKS.metodologia}>Metodologia</a> <a href={LINKS.repositorio}>Código no GitHub</a></p>
        </div>
      </footer>
    </>
  );
}
