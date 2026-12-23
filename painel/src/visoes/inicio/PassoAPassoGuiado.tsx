import { useState } from 'react';
import { PassoAPasso } from '../../componentes/PassoAPasso';
import { CampoProduto } from '../../componentes/Produtos';
import { CampoLista, CampoNumero, Segmento, useNumero } from '../../componentes/ui';
import { produto, ramo } from '../../comum/catalogos';
import { NOMES_REGIME } from '../../comum/comissao';
import { PLANOS, RESSEGUROS, TITULOS } from '../../comum/exemplos';
import { passosDaCapitalizacao, passosDaPrevidencia, passosDaResseguradora, passosDaSeguradora, passosDoCorretor } from '../../comum/passos';
import { mesDoProduto } from '../../comum/ramos';
import type { Endereco, VisaoId } from '../../comum/rotas';
import { seis } from '../../motor/regras';
import type { Regime } from '../../motor/corretor';

type Frente = Exclude<VisaoId, 'inicio' | 'newsletter'>;
const FRENTES: [Frente, string][] = [['seguradora', 'Seguro'], ['corretor', 'Corretagem'], ['previdencia', 'Previdência'], ['capitalizacao', 'Capitalização'], ['resseguradora', 'Resseguro']];
const EXEMPLOS = { previdencia: PLANOS, capitalizacao: TITULOS, resseguradora: RESSEGUROS };
const REGIMES = Object.entries(NOMES_REGIME) as [Regime, string][];
const PADRAO = { fracao_regular: 0.8, ano: 2027 };

export function PassoAPassoGuiado({ abrir }: { abrir: (destino: Endereco) => void }) {
  const [frente, setFrente] = useState<Frente>('seguradora');
  const [codigo, setCodigo] = useState('0531');
  const [regime, setRegime] = useState<Regime>('presumido');
  const [exemplos, setExemplos] = useState({ previdencia: PLANOS[0].id, capitalizacao: TITULOS[0].id, resseguradora: RESSEGUROS[0].id });
  const comissao = useNumero(10000);
  const deExemplo = frente === 'seguradora' || frente === 'corretor' ? null : frente;

  const passos = () => {
    switch (frente) {
      case 'seguradora':
        return passosDaSeguradora({ ...mesDoProduto(codigo), sinistros_sem_credito: mesDoProduto(codigo).sinistros_sem_credito, cosseguro_cedido: 0, base_negativa_anterior: 0, iof: seis(ramo(codigo).iof / 100), ...PADRAO });
      case 'corretor':
        return comissao.valor > 0 ? passosDoCorretor({ comissao: comissao.valor, regime, ano: 2027, aliquota_iss: 0.05, modo: 'fora', credito_compras: 0, credito_pis_cofins: 0 }) : [];
      case 'previdencia':
        return passosDaPrevidencia({ ...PLANOS.find((p) => p.id === exemplos.previdencia)!, ...PADRAO });
      case 'capitalizacao':
        return passosDaCapitalizacao({ ...TITULOS.find((t) => t.id === exemplos.capitalizacao)!, ...PADRAO });
      case 'resseguradora':
        return passosDaResseguradora({ ...RESSEGUROS.find((r) => r.id === exemplos.resseguradora)!, fracao_regular: 0.8 });
    }
  };
  const lista = passos();
  return (
    <>
      <h2>A conta inteira, sem pular etapa</h2>
      <p>Escolha a frente e um exemplo. Cada passo diz o que fazer, mostra a conta com os números no lugar e aponta a fonte. Dá para refazer tudo em uma calculadora comum.</p>
      <div className="controles">
        <Segmento titulo="O que calcular" quebra valor={frente} mudar={setFrente} opcoes={FRENTES} />
        {frente === 'seguradora' && <CampoProduto dica={`${produto(codigo).contexto}.`} valor={codigo} mudar={setCodigo} />}
        {frente === 'corretor' && (
          <>
            <CampoLista rotulo="Regime" dica="Define que tributos entram na conta." largo valor={regime} mudar={setRegime} opcoes={REGIMES} />
            <CampoNumero rotulo="Comissão do mês (R$)" dica="Valor bruto, com ISS de 5%." campo={comissao} min={1} />
          </>
        )}
        {deExemplo && <CampoLista rotulo="Exemplo" dica={`${EXEMPLOS[deExemplo].find((e) => e.id === exemplos[deExemplo])!.contexto}.`} largo valor={exemplos[deExemplo]} mudar={(id) => setExemplos({ ...exemplos, [deExemplo]: id })} opcoes={EXEMPLOS[deExemplo].map((e) => [e.id, e.nome] as const)} />}
      </div>
      {lista.length ? <PassoAPasso passos={lista} aberto /> : <p className="erro">{comissao.valor > 0 ? 'Acima de R$ 4,8 milhões por ano não cabe no Simples. Escolha outro regime ou diminua a comissão.' : 'Digite a comissão do mês.'}</p>}
      <p><button type="button" className="elo" onClick={() => abrir({ visao: frente, aba: frente === 'corretor' ? 'regime' : 'apuracao' })}>Fazer a conta com os seus números</button></p>
    </>
  );
}
