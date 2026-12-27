import type { ReactNode } from 'react';
import { Controle, Escolher } from '../../componentes/controles';
import { Ir } from '../../componentes/pagina';
import { Painel } from '../../componentes/Painel';
import { useCenario } from '../../comum/cenario';
import { caminhoDe, LIMITES_MES, MES, NOMES_CAMINHO, usaMinimo, type Mes } from '../../comum/autonomo';
import { pct, reais } from '../../comum/formato';
import type { Abrir } from '../../comum/rotas';
import { CAMINHOS, salarioMinimo } from '../../motor/autonomo';

export const inteiro = (x: number) => reais(x, 0);

/** O mês de comissão vale em todas as telas do Autônomo. */
export const useMes = (aba: string) => useCenario('autonomo', { visao: 'autonomo', aba }, MES, LIMITES_MES);

/** Frase das hipóteses que não estão no título. */
export function hipotesesEmTexto(m: Mes, comEmpresa = caminhoDe(m) !== 'pf'): string {
  return [`ISS de ${pct(m.iss / 100, m.iss % 1 ? 1 : 0)}`, comEmpresa && `contador de ${inteiro(m.contador)}`, comEmpresa && `pró-labore de ${usaMinimo(m) ? 'um salário mínimo' : inteiro(m.retirada)}`]
    .filter(Boolean)
    .join(', ')
    .replace(/, ([^,]*)$/, ' e $1');
}

export function Hipoteses({ cenario: { valores: m, mudar, mudou, voltar }, aoVivo, escolheCaminho = true, sempreEmpresa, abrir, children }: { cenario: ReturnType<typeof useMes>; aoVivo: readonly (readonly [string, string])[]; escolheCaminho?: boolean; sempreEmpresa?: boolean; abrir: Abrir; children?: ReactNode }) {
  const caminho = caminhoDe(m);
  return (
    <Painel mudou={mudou} voltar={voltar} aoVivo={aoVivo}>
      <div><Controle rotulo="Comissão do mês" valor={m.comissao} min={500} max={60_000} passo={500} formato={inteiro} mudar={(comissao) => mudar({ comissao })} /></div>
      {escolheCaminho && <div><Escolher className="de-dois" titulo="Como recebe" valor={m.como} opcoes={CAMINHOS.map((c, i) => [i, NOMES_CAMINHO[c]] as const)} mudar={(como) => mudar({ como })} /></div>}
      {(caminho !== 'simples' || !escolheCaminho) && <div><Escolher titulo="A companhia" valor={m.dentro} opcoes={[[0, 'Soma o tributo'], [1, 'Mantém o total']]} mudar={(dentro) => mudar({ dentro })} /></div>}
      {(caminho === 'pf' || caminho === 'presumido' || !escolheCaminho) && (
        <div>
          <Controle rotulo="ISS da cidade" valor={m.iss} min={2} max={5} passo={0.5} formato={(v) => pct(v / 100, 1)} mudar={(iss) => mudar({ iss })} dica={<Ir para="geral/iss" abrir={abrir}>Procurar a alíquota da cidade</Ir>} />
        </div>
      )}
      {(caminho !== 'pf' || sempreEmpresa) && (
        <div>
          <Controle rotulo="Contador por mês" valor={m.contador} max={1500} passo={50} formato={inteiro} mudar={(contador) => mudar({ contador })} />
          <Controle rotulo="Pró-labore" valor={m.retirada} min={1700} max={8500} passo={100} formato={(v) => inteiro(Math.max(v, salarioMinimo(2027)))} mudar={(retirada) => mudar({ retirada })} dica="O mínimo é de um salário mínimo. O INSS do dono é calculado sobre ele." />
        </div>
      )}
      {children}
    </Painel>
  );
}
