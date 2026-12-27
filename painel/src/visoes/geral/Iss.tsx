import { useState } from 'react';
import { Barras } from '../../componentes/graficos';
import { Campo, CampoLista, DeOndeVem, Destaques, Linha, Secao, Selo } from '../../componentes/ui';
import { num, reais } from '../../comum/formato';
import { ARQUIVO, CODIGO, contar, FAIXAS_ISS, issPorAno, MUNICIPIOS, municipioDe, procurar, UFS, type FaixaIss, type Municipio } from '../../comum/iss';
import type { Abrir } from '../../comum/rotas';
import { calcularCorretor } from '../../motor/corretor';

const POR_VEZ = 27;
const COMISSAO = 1000;
const data = (iso: string) => iso.split('-').reverse().join('/');
const taxa = (m: Municipio) => (m.aliquota === null ? 'Fora do cadastro' : `${m.aliquota.toLocaleString('pt-BR')}%`);

function Fonte({ m }: { m: Municipio }) {
  if (m.lei) return <><a href={m.lei.url} target="_blank" rel="noreferrer">{m.lei.norma}</a>{m.lei.nota && <small className="apoio">{m.lei.nota}</small>}</>;
  if (m.aliquota === null) return <>De 2% a 5%. Confira na prefeitura.</>;
  return <>Cadastro da NFS-e{m.desde && `, desde ${data(m.desde)}`}</>;
}

/** O município escolhido, com a conta de uma comissão e a queda até 2033. */
function Escolhido({ m, fechar, abrir }: { m: Municipio; fechar: () => void; abrir: Abrir }) {
  if (m.aliquota === null)
    return (
      <div className="resposta municipio" aria-live="polite">
        <h3>{m.nome}, {m.uf}</h3>
        <p>A prefeitura não informou a alíquota da corretagem ao cadastro nacional, e a lei dela ainda não foi lida aqui. A lei federal permite de 2% a 5%. Veja na sua nota de serviço ou na lei do município.</p>
        <button type="button" onClick={fechar}>Fechar</button>
      </div>
    );
  const x = calcularCorretor({ comissao: COMISSAO, regime: 'presumido', aliquota_iss: m.aliquota / 100 })!;
  return (
    <div className="resposta municipio" aria-live="polite">
      <div>
        <h3>{m.nome}, {m.uf}</h3>
        <p className="taxa">{taxa(m)}</p>
        <p>de ISS na corretagem de seguros.</p>
        <p className="apoio"><Fonte m={m} /></p>
        <button type="button" onClick={() => abrir({ visao: 'contratos', aba: 'calcular', item: `corretora.iss-${m.aliquota}` })}>Usar na conta da corretora</button>{' '}
        <button type="button" className="fechar" onClick={fechar}>Fechar</button>
      </div>
      <div>
        <h4>Em {reais(COMISSAO, 0)} de comissão, fora do DAS</h4>
        <dl>
          <Linha nome="ISS para o município" valor={reais(x.iss)} />
          <Linha nome="Base de IBS e CBS" valor={reais(COMISSAO - x.iss)} nota="a comissão sem o ISS" />
          <Linha nome="IBS e CBS, 8,85%" valor={reais(x.destaque)} />
        </dl>
        <h4>Quanto resta do ISS a cada ano</h4>
        <ol className="queda">{issPorAno(m.aliquota / 100).map(({ ano, aliquota }) => <li key={ano}><b>{aliquota ? `${num(aliquota * 100, 2)}%` : 'Zero'}</b><span>{ano}</span></li>)}</ol>
      </div>
    </div>
  );
}

export function Iss({ item, escolher, abrir }: { item?: string; escolher: (id?: string) => void; abrir: Abrir }) {
  const [texto, setTexto] = useState('');
  const [uf, setUf] = useState('');
  const [faixa, setFaixa] = useState<FaixaIss>('todas');
  const [limite, setLimite] = useState(POR_VEZ);
  const m = municipioDe(item);
  const lista = procurar(texto, uf, faixa);
  const trocar = <T,>(mudar: (v: T) => void) => (v: T) => { mudar(v); setLimite(POR_VEZ); };
  const abrirMunicipio = (id: string) => {
    escolher(id);
    document.getElementById('busca-iss')?.scrollIntoView();
  };
  const comAliquota = MUNICIPIOS.length - contar('sem');
  return (
    <>
      <h2>O ISS da corretagem, município por município</h2>
      <p>Seguro e resseguro não pagam ISS. Só a corretagem paga, e quem escolhe a alíquota é o município onde fica o corretor. Não importa onde mora o segurado.</p>
      <Destaques
        itens={[
          { valor: num(comAliquota, 0), texto: `de ${num(MUNICIPIOS.length, 0)} municípios têm alíquota nesta lista`, grau: 'publicado' },
          { valor: `${num((contar('5') / comAliquota) * 100, 0)}%`, texto: 'deles cobram 5%, o máximo da lei' },
          { valor: num(contar('2'), 0), texto: 'cobram 2%, o mínimo da lei' },
        ]}
      />
      <div className="secao" id="busca-iss">
        <h3>Procure a sua cidade</h3>
        <div className="controles">
          <Campo rotulo="Município" dica="Pode escrever sem acento." largo>
            {(ids) => <input {...ids} type="text" autoComplete="off" value={texto} onChange={(e) => trocar(setTexto)(e.target.value)} />}
          </Campo>
          <CampoLista rotulo="Estado" valor={uf} mudar={trocar(setUf)} opcoes={[['', 'Todos'], ...UFS.map((x) => [x, x] as const)]} />
          <CampoLista rotulo="Alíquota" valor={faixa} mudar={trocar(setFaixa)} opcoes={FAIXAS_ISS} />
        </div>
        {m && <Escolhido m={m} fechar={() => escolher()} abrir={abrir} />}
        <p className="apoio" role="status">{lista.length === 1 ? '1 município' : `${num(lista.length, 0)} municípios`}. Capitais primeiro. Toque em um nome para ver a conta.</p>
        {lista.length === 0 ? <p>Nenhum município com esse filtro. Confira o nome ou tire o estado.</p> : (
          <table className="quadro lista-iss">
            <thead><tr><th scope="col">Município</th><th scope="col">Alíquota</th><th scope="col">De onde vem</th></tr></thead>
            <tbody>
              {lista.slice(0, limite).map((x) => (
                <tr key={x.id} aria-current={x.id === m?.id || undefined}>
                  <th scope="row"><button type="button" className="elo" onClick={() => abrirMunicipio(x.id)}>{x.nome}, {x.uf}</button></th>
                  <td className="taxa">{taxa(x)}</td>
                  <td className="fonte"><Fonte m={x} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {lista.length > limite && <button type="button" className="claro ver-todos" onClick={() => setLimite(limite + POR_VEZ)}>Mostrar mais {num(Math.min(POR_VEZ, lista.length - limite), 0)}</button>}
      </div>
      <Secao titulo="Quantos municípios cobram cada alíquota">
        <Barras formato={(v) => num(v, 0)} itens={FAIXAS_ISS.slice(1).map(([f, nome]) => ({ nome, valor: contar(f), destaque: f === '5' }))} />
      </Secao>
      <Secao titulo="Como ler esta lista">
        <ul className="leitura-iss">
          <li><Selo grau="publicado" />A lista vem do cadastro nacional da nota de serviço, arquivo de {data(ARQUIVO)}, código {CODIGO}. É o que cada prefeitura informou.</li>
          <li><Selo grau="norma" />Se a lei do município disser outra coisa, vale a lei. Onde a lei foi lida, o link está na linha.</li>
          <li><Selo grau="norma" />No Simples, o ISS está dentro do DAS e segue a tabela do Simples, e não esta lista.</li>
          <li><Selo grau="norma" />O corretor pessoa física pode ter valor fixo ou isenção, conforme o município.</li>
        </ul>
      </Secao>
      <DeOndeVem ids={['iss-do-municipio', 'cadastro-de-iss', 'iss-diminui', 'iss-fora-da-base', 'simples-aliquota', 'pessoa-fisica-hoje', 'aliquota-da-corretagem', 'exemplos-ficticios']} />
    </>
  );
}
