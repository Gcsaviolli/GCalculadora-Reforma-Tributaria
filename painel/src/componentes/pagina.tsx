import { type ReactNode } from 'react';
import { diasAte } from '../comum/formato';
import { baixarAgenda, compartilhar, type Compromisso } from '../comum/levar';
import { escreverEndereco, FRENTES_DO_MERCADO, lerEndereco, nomeDaTela, type Abrir, type Endereco, type FrenteId } from '../comum/rotas';
import { Texto } from './Balao';
import { Icone } from './Icone';

/** Link para outra tela. Funciona como link comum: abre em outra guia, copia o endereço. */
export function Ir({ para, abrir, className, atual, children }: { para: string | Endereco; abrir: Abrir; className?: string; atual?: boolean; children: ReactNode }) {
  const destino = typeof para === 'string' ? lerEndereco(para) : para;
  return (
    <a
      className={className}
      aria-current={atual ? 'page' : undefined}
      href={escreverEndereco(destino)}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        abrir(destino);
      }}
    >
      {children}
    </a>
  );
}

/** Uma tela: o título responde à pergunta de quem chegou, a guia diz como usar. */
export function Pagina({ titulo, guia, acoes, troca, children }: { titulo: string; guia?: string; acoes?: ReactNode; troca?: ReactNode; children: ReactNode }) {
  return (
    <article className="pagina">
      <header className="abre">
        {troca}
        <h1 tabIndex={-1}>{titulo}</h1>
        {guia && <p className="guia"><Texto>{guia}</Texto></p>}
        {acoes && <div className="acoes">{acoes}</div>}
      </header>
      {children}
    </article>
  );
}

/** Bloco da tela, com título de segundo nível. "acoes" fica à direita no computador. */
export function Bloco({ titulo, intro, id, acoes, className, children }: { titulo: string; intro?: string; id?: string; acoes?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={className ? `bloco ${className}` : 'bloco'} id={id}>
      <header>
        <h2>{titulo}</h2>
        {intro && <p><Texto>{intro}</Texto></p>}
        {acoes && <div className="acoes">{acoes}</div>}
      </header>
      {children}
    </section>
  );
}

/** Seguradora, resseguradora ou corretora. Muda o endereço, para o link abrir na frente certa. */
export function TrocaDeFrente({ atual, mudar, frentes = FRENTES_DO_MERCADO }: { atual: FrenteId; mudar: (f: FrenteId) => void; frentes?: readonly (readonly [FrenteId, string])[] }) {
  return (
    <div className="troca" role="group" aria-label="Frente do mercado">
      {frentes.map(([id, nome]) => <button key={id} type="button" aria-pressed={id === atual} onClick={() => mudar(id)}>{nome}</button>)}
    </div>
  );
}

export const BotaoCompartilhar = ({ titulo, texto }: { titulo: string; texto?: string }) => (
  <button type="button" className="botao leve" onClick={() => compartilhar(titulo, texto)}><Icone nome="compartilhar" />Compartilhar</button>
);
export const BotaoImprimir = ({ nome = 'Imprimir' }: { nome?: string }) => (
  <button type="button" className="botao leve" onClick={() => print()}><Icone nome="imprimir" />{nome}</button>
);

/** Leva para a agenda só o que ainda vai chegar. Some quando não resta prazo. */
export function BotaoAgenda({ arquivo, prazos, nome = 'Pôr os prazos na agenda', leve = true }: { arquivo: string; prazos: readonly Compromisso[]; nome?: string; leve?: boolean }) {
  const adiante = prazos.filter((p) => diasAte(p.data) >= 0);
  return adiante.length > 0 && <button type="button" className={leve ? 'botao leve' : 'botao'} onClick={() => baixarAgenda(arquivo, adiante)}><Icone nome="calendario" />{nome}</button>;
}

export interface Passo {
  para: string | Endereco;
  /** Vazio usa o nome da tela. */
  nome?: string;
  texto: string;
}
/** A seta anda junto com a última palavra e nunca fica sozinha na linha de baixo. */
function ComSeta({ texto }: { texto: string }) {
  const corte = texto.lastIndexOf(' ') + 1;
  return <>{texto.slice(0, corte)}<span className="com-seta">{texto.slice(corte)}<Icone nome="seta" /></span></>;
}

/** Fim de toda tela: para onde ir em seguida. Nenhuma tela termina em beco. */
export function Seguir({ passos, abrir }: { passos: readonly Passo[]; abrir: Abrir }) {
  return (
    <nav className="seguir" aria-label="Continue por aqui">
      <h2>Continue por aqui</h2>
      <ul>
        {passos.map((p) => {
          const destino = typeof p.para === 'string' ? lerEndereco(p.para) : p.para;
          return (
            <li key={p.texto}>
              <Ir para={destino} abrir={abrir} className="rumo"><b><ComSeta texto={p.nome ?? nomeDaTela(destino)} /></b><span>{p.texto}</span></Ir>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Abre e fecha. O título diz o que tem dentro. */
export function Dobra({ titulo, nota, aberta, className, children }: { titulo: ReactNode; nota?: ReactNode; aberta?: boolean; className?: string; children: ReactNode }) {
  return (
    <details className={className ? `dobra ${className}` : 'dobra'} open={aberta}>
      <summary><span>{titulo}{nota && <small>{nota}</small>}</span></summary>
      <div className="dentro">{children}</div>
    </details>
  );
}

/** Ponto em aberto ou cuidado. O tom "alerta" é para erro caro. */
export function Aviso({ titulo, tom = 'nosso', children }: { titulo?: string; tom?: 'nosso' | 'alerta'; children: ReactNode }) {
  return <div className={`aviso ${tom}`}>{titulo && <b>{titulo}</b>}<div>{children}</div></div>;
}
