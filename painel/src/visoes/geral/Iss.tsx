import { useState } from 'react';
import { Conta, Divisao } from '../../componentes/dados';
import { Aviso, Bloco, Ir, Pagina, Seguir } from '../../componentes/pagina';
import { Regras } from '../../componentes/Regras';
import { num, pct, reais } from '../../comum/formato';
import { ARQUIVO, CODIGO, contar, FAIXAS_ISS, issPorAno, MUNICIPIOS, municipioDe, procurar, UFS, type FaixaIss, type Municipio } from '../../comum/iss';
import type { Abrir } from '../../comum/rotas';
import { calcularCorretor } from '../../motor/corretor';
import { aliquotaCorretagem } from '../../motor/regras';

const POR_VEZ = 27;
const POUCAS = 6;
const COMISSAO = 1000;
const data = (iso: string) => iso.split('-').reverse().join('/');
const taxa = (a: number) => `${a.toLocaleString('pt-BR')}%`;

const deOnde = (m: Municipio) => (m.lei ? m.lei.norma : m.aliquota === null ? 'De 2% a 5%. Confira na prefeitura' : `Cadastro da NFS-e${m.desde ? `, desde ${data(m.desde)}` : ''}`);

/** A cidade escolhida: a alíquota, a conta de uma comissão e a queda até 2033. */
function Cidade({ m, fechar, abrir }: { m: Municipio; fechar: () => void; abrir: Abrir }) {
  const nome = `${m.nome}, ${m.uf}`;
  const botao = <button type="button" className="botao leve" onClick={fechar}>Escolher outra</button>;
  if (m.aliquota === null)
    return (
      <Bloco titulo={nome} acoes={botao} className="cidade">
        <Aviso titulo="A alíquota daqui não foi localizada">
          <p>A prefeitura não informou a corretagem ao cadastro nacional, e a lei dela ainda não foi lida aqui. A lei federal permite de 2% a 5%. Veja na sua nota de serviço ou na lei do município.</p>
        </Aviso>
      </Bloco>
    );
  const x = calcularCorretor({ comissao: COMISSAO, regime: 'presumido', aliquota_iss: m.aliquota / 100 })!;
  const anos = issPorAno(m.aliquota / 100);
  return (
    <Bloco titulo={nome} acoes={botao} className="cidade">
      <p className="frase-do-topo"><b className="numero">{taxa(m.aliquota)}</b> de ISS na corretagem de seguros. {m.lei?.nota} <small>{m.lei ? <>Fonte: <a href={m.lei.url} target="_blank" rel="noreferrer">{m.lei.norma}</a></> : deOnde(m)}</small></p>
      <div className="duas">
        <div>
          <h3>Em {reais(COMISSAO, 0)} de comissão, fora do DAS</h3>
          <Conta
            linhas={[
              { nome: 'ISS para o município', valor: reais(x.iss) },
              { nome: 'Base de IBS e CBS', valor: reais(COMISSAO - x.iss), nota: 'a comissão sem o ISS' },
              { nome: 'IBS e CBS', valor: reais(x.destaque), nota: `${pct(aliquotaCorretagem(2027), 2)} sobre a base, desde março` },
            ]}
          />
          <p className="mostrar-mais"><Ir para={`contratos/calcular/corretora.iss-${m.aliquota}`} abrir={abrir} className="elo">Calcular com a sua comissão</Ir></p>
        </div>
        <div>
          <h3>Quanto resta do ISS a cada ano</h3>
          <ol className="queda">
            {anos.map(({ ano, aliquota }) => (
              <li key={ano}><b>{aliquota ? taxa(Math.round(aliquota * 10_000) / 100) : 'Zero'}</b><i aria-hidden="true" style={{ height: `${(aliquota / 0.05) * 64}px` }} /><span>{ano}</span></li>
            ))}
          </ol>
        </div>
      </div>
      <Regras regras={['iss-do-municipio', 'iss-fora-da-base', 'iss-diminui']} />
    </Bloco>
  );
}

const CORES: Record<Exclude<FaixaIss, 'todas'>, string> = { '2': 'nova-suave', meio: 'nova', '5': 'texto', sem: 'hoje-suave' };

export function Iss({ item, escolher, abrir }: { item?: string; escolher: (id?: string) => void; abrir: Abrir }) {
  const [texto, setTexto] = useState('');
  const [uf, setUf] = useState('');
  const [faixa, setFaixa] = useState<FaixaIss>('todas');
  const [pedidas, setPedidas] = useState<number>();
  const m = municipioDe(item);
  const lista = procurar(texto, uf, faixa);
  const semFiltro = !texto && !uf && faixa === 'todas';
  // Quem já achou a cidade não precisa da lista inteira embaixo.
  const limite = pedidas ?? (m && semFiltro ? POUCAS : POR_VEZ);
  const trocar = <T,>(mudar: (v: T) => void) => (v: T) => { mudar(v); setPedidas(undefined); };
  return (
    <Pagina titulo="Quanto a sua cidade cobra na corretagem" guia="Seguro e resseguro não pagam ISS. Só a corretagem paga, e a alíquota é a do município onde fica o corretor. Não importa onde mora o segurado.">
      {m && <Cidade m={m} fechar={() => escolher()} abrir={abrir} />}
      <Bloco titulo={m ? 'Outras cidades' : 'Procure a cidade'}>
        <div className="filtros de-tres">
          <label className="campo"><span>Município</span><input type="search" autoComplete="off" placeholder="Pode escrever sem acento" value={texto} onChange={(e) => trocar(setTexto)(e.target.value)} /></label>
          <label className="campo"><span>Estado</span><select value={uf} onChange={(e) => trocar(setUf)(e.target.value)}><option value="">Todos</option>{UFS.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className="campo"><span>Alíquota</span><select value={faixa} onChange={(e) => trocar(setFaixa)(e.target.value as FaixaIss)}>{FAIXAS_ISS.map(([f, nome]) => <option key={f} value={f}>{nome}</option>)}</select></label>
        </div>
        <p className="apoio contagem" role="status">{lista.length === 0 ? 'Nenhum município com esse filtro. Confira o nome ou tire o estado.' : semFiltro ? `As capitais vêm primeiro. São ${num(MUNICIPIOS.length)} municípios na lista.` : `${num(lista.length)} ${lista.length === 1 ? 'município' : 'municípios'}`}</p>
        <ul className="cidades">
          {lista.slice(0, limite).map((x) => (
            <li key={x.id}>
              <Ir para={`geral/iss/${x.id}`} abrir={abrir} atual={x.id === m?.id}>
                <span><b>{x.nome}, {x.uf}</b><small>{deOnde(x)}</small></span>
                <b className={x.aliquota === null ? 'taxa falta' : 'taxa'}>{x.aliquota === null ? 'Sem dado' : taxa(x.aliquota)}</b>
              </Ir>
            </li>
          ))}
        </ul>
        {lista.length > limite && <p className="mostrar-mais"><button type="button" className="botao leve" onClick={() => setPedidas(limite + POR_VEZ)}>Mostrar mais {num(Math.min(POR_VEZ, lista.length - limite))}</button></p>}
      </Bloco>
      <Bloco titulo="A maioria cobra o máximo">
        <Divisao titulo="Municípios por alíquota da corretagem" formato={(v) => num(v)} fatias={FAIXAS_ISS.slice(1).map(([f, nome]) => ({ nome, valor: contar(f), cor: CORES[f as Exclude<FaixaIss, 'todas'>] }))} />
      </Bloco>
      <Bloco titulo="Antes de usar a alíquota">
        <ul className="pontos">
          <li><b>De onde vem a lista.</b> Do cadastro nacional da nota de serviço, arquivo de {data(ARQUIVO)}, código {CODIGO}. É o que cada prefeitura informou.</li>
          <li><b>A lei do município vale mais.</b> Se ela disser outra coisa, siga a lei. Onde a lei foi lida, o nome dela aparece na linha.</li>
          <li><b>No Simples é diferente.</b> O ISS está dentro do DAS e segue a tabela do Simples, e não esta lista.</li>
          <li><b>Pessoa física pode pagar valor fixo.</b> Em alguns municípios há isenção. Pergunte na prefeitura.</li>
        </ul>
        <Regras regras={['cadastro-de-iss', 'iss-do-municipio', 'simples-aliquota']} />
      </Bloco>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'autonomo/quanto', texto: 'Quanto sobra da comissão com o ISS da sua cidade.' },
          { para: 'autonomo/nota', texto: 'O campo do ISS e os outros campos da nota.' },
          { para: 'newsletter/calendario', texto: 'O ISS diminui de 2029 a 2032 e acaba em 2033.' },
        ]}
      />
    </Pagina>
  );
}
