import { useState } from 'react';
import { Abas } from '../../componentes/Abas';
import { AntesDepois } from '../../componentes/graficos';
import { CampoProduto } from '../../componentes/Produtos';
import { produto, ramo } from '../../comum/catalogos';
import { compararRamo, PADRAO } from '../../comum/ramos';
import type { Endereco } from '../../comum/rotas';
import { diasAte } from '../../comum/formato';
import { ALIQUOTAS } from '../../motor/regras';
import { Glossario } from './Glossario';
import { LinhaDoTempo } from './LinhaDoTempo';
import { Panorama } from './Panorama';
import { PassoAPassoGuiado } from './PassoAPassoGuiado';

function Contagem() {
  const dias = diasAte(ALIQUOTAS.vigencia.inicio);
  if (dias > 1) return <><b>Faltam {dias} dias.</b> A cobrança de IBS e CBS no seguro começa em 1º de março de 2027.</>;
  if (dias === 1) return <><b>Começa amanhã.</b> A cobrança de IBS e CBS no seguro inicia em 1º de março de 2027.</>;
  return <><b>Já em vigor.</b> IBS e CBS são cobrados no seguro desde 1º de março de 2027.</>;
}

export function Inicio({ aba, ir, abrir }: { aba: string; ir: (id: string) => void; abrir: (destino: Endereco) => void }) {
  const [codigo, setCodigo] = useState('0531');
  const r = ramo(codigo);
  const empresa = r.publico === 'pj';
  const x = compararRamo(r, { ...PADRAO, credito: empresa });
  return (
    <>
      <header className="faixa abertura">
        <div className="miolo">
          <div>
            <h1>O que muda no seguro, com a conta aberta</h1>
            <p>IOF, PIS e Cofins saem. IBS e CBS entram, sobre outra base. Aqui cada número mostra a conta, a lei de onde veio e o que ainda é dúvida.</p>
            <p className="contagem"><Contagem /></p>
          </div>
          <div className="experimente">
            <CampoProduto rotulo="Experimente com um produto" dica={`${produto(codigo).contexto}.`} valor={codigo} mudar={setCodigo} />
            <AntesDepois
              itens={[{ nome: r.nome, antes: Math.round(x.hoje.total * 1000), depois: Math.round(x.novo.total * 1000), piora: x.diferenca > 0 }]}
              nota={empresa ? 'Tributo a cada R$ 1.000 de prêmio. O segurado é empresa e recupera o valor de 2027 como crédito. Índices inventados.' : 'Tributo a cada R$ 1.000 de prêmio, para quem não toma crédito. Índices inventados.'}
            />
          </div>
        </div>
      </header>
      <Abas
        visao="inicio"
        ativa={aba}
        ir={ir}
        conteudo={{
          panorama: <Panorama codigo={codigo} mudar={setCodigo} abrir={abrir} />,
          'passo-a-passo': <PassoAPassoGuiado abrir={abrir} />,
          'linha-do-tempo': <LinhaDoTempo />,
          glossario: <Glossario abrir={abrir} />,
        }}
      />
    </>
  );
}
