import type { ReactNode } from 'react';
import { explicar } from '../../componentes/Balao';
import { Digitar } from '../../componentes/controles';
import { Conta } from '../../componentes/dados';
import { Icone } from '../../componentes/Icone';
import { Lancamentos, ResultadoDoMes } from '../../componentes/Lancamentos';
import { Bloco, Dobra } from '../../componentes/pagina';
import { PassoAPasso } from '../../componentes/PassoAPasso';
import { BaseLegal } from '../../componentes/Regras';
import type { Contas, LinhaDoMes } from '../../comum/calculo';
import { GUIAS, type GuiaId } from '../../comum/catalogos';
import type { ContaDoPlano } from '../../comum/contabil';
import { reais } from '../../comum/formato';
import type { Passo } from '../../comum/passos';
import type { Abrir } from '../../comum/rotas';
import type { Lancamento } from '../../motor/base';

/** O que as três telas de cálculo recebem. */
export interface PropsDoMes {
  /** Exemplo que preenche os campos: um contrato, o ISS de uma cidade ou nada. */
  exemplo?: string;
  comecarPor: (exemplo?: string) => void;
  troca: ReactNode;
  abrir: Abrir;
}

/** Um campo da apuração, descrito uma vez para a tela e para a planilha. */
export interface CampoDoMes<K extends string> {
  id: K;
  nome: string;
  dica: string;
  /** Guia e título do item em regras/guias.json, com o lugar onde a companhia encontra o valor. */
  onde?: readonly [guia: GuiaId, titulo: string];
  unidade?: '%';
}

/** Abre a explicação do campo: o que é e em que relatório está. */
export function OndeAchar({ de: [guia, titulo] }: { de: readonly [GuiaId, string] }) {
  const c = GUIAS[guia].campos.find((x) => x.titulo === titulo);
  if (!c) throw new Error(`Falta "${titulo}" em regras/guias.json, ${guia}`);
  return <button type="button" className="elo" aria-label={`Onde achar: ${titulo}`} onClick={(e) => explicar(e, { titulo, paragrafos: [c.o_que_e, `Onde achar: ${c.como_decidir}`], fontes: c.fontes })}>Onde achar</button>;
}

export function Campos<K extends string>({ lista, valores, mudar }: { lista: readonly CampoDoMes<K>[]; valores: Record<K, number>; mudar: (parte: Partial<Record<K, number>>) => void }) {
  return (
    <div className="campos">
      {lista.map((c) => (
        <Digitar
          key={c.id}
          rotulo={c.nome}
          dica={<>{c.dica} {c.onde && <OndeAchar de={c.onde} />}</>}
          unidade={c.unidade}
          max={c.unidade ? 100 : undefined}
          valor={valores[c.id]}
          mudar={(v) => mudar({ [c.id]: v } as Partial<Record<K, number>>)}
        />
      ))}
    </div>
  );
}

const paraTela = (linhas: LinhaDoMes[]) => linhas.map((l) => ({ ...l, valor: reais(l.valor) }));

/** As duas contas do mês, uma embaixo da outra, para a origem de cada valor caber ao lado do nome. */
export function DuasContas({ contas: [hoje, nova], tituloNovo }: { contas: Contas; tituloNovo: string }) {
  return (
    <div className="pilha">
      <div><h3>Pela regra de hoje</h3><Conta linhas={paraTela(hoje)} /></div>
      <div><h3>{tituloNovo}</h3><Conta linhas={paraTela(nova)} /></div>
    </div>
  );
}

/** Para quem confere e lança: a conta aberta, os lançamentos e o efeito no resultado. */
export function ParaConferir({ passos, lancamentos, notaDosLancamentos, plano, regras, baixar }: { passos: Passo[]; lancamentos: Lancamento[]; notaDosLancamentos?: string; plano: Record<string, ContaDoPlano>; regras: string[]; baixar: () => void }) {
  return (
    <Bloco titulo={lancamentos.length ? 'Para conferir e lançar' : 'Para conferir'} acoes={<button type="button" className="botao leve" onClick={baixar}><Icone nome="baixar" />Baixar a conta</button>}>
      <Dobra titulo="A conta passo a passo" nota="Cada número, o motivo e a regra"><PassoAPasso passos={passos} /></Dobra>
      {lancamentos.length > 0 && (
        <>
          <Dobra titulo="Os lançamentos na regra nova" nota={notaDosLancamentos}><Lancamentos itens={lancamentos} plano={plano} /></Dobra>
          <Dobra titulo="O resultado e o balanço do mês" nota="Tirados dos lançamentos"><ResultadoDoMes itens={lancamentos} plano={plano} /></Dobra>
        </>
      )}
      <div className="leva-a"><BaseLegal regras={regras} /></div>
    </Bloco>
  );
}
