import { Curva } from '../../componentes/Curva';
import { Numeros, Tabela, tomDe } from '../../componentes/dados';
import { Aviso, Bloco, BotaoCompartilhar, Dobra, Pagina, Seguir } from '../../componentes/pagina';
import { BaseLegal, Regras } from '../../componentes/Regras';
import { CONTEUDO } from '../../comum/autonomo';
import { altaDoInss, compararMes, ESTIMADO_EM_2027, hojeDe, NOMES_CAMINHO, viradaDoMes } from '../../comum/mes';
import { num, reais } from '../../comum/formato';
import type { Abrir } from '../../comum/rotas';
import { CAMINHOS, type Caminho } from '../../motor/autonomo';
import { r2 } from '../../motor/base';
import { Hipoteses, hipotesesEmTexto, inteiro, useMes } from './Hipoteses';

const REGUA = Array.from({ length: 19 }, (_, i) => 2000 + i * 1000);
const COMISSOES = [2000, 3000, 5000, 8000, 12_000, 20_000, 40_000];

export function Regime({ abrir }: { abrir: Abrir }) {
  const cenario = useMes('regime');
  // O anexo do Simples muda com o serviço. A comparação com a empresa é só da corretagem.
  const m = { ...cenario.valores, servico: 0 };
  const virada = viradaDoMes(m);
  const caminhos = compararMes(m);
  const melhorDe = (r: Record<Caminho, { sobra: number } | null>) => CAMINHOS.reduce((a, b) => (r[b]!.sobra > r[a]!.sobra ? b : a));
  const melhor = melhorDe(caminhos);
  const linhas = COMISSOES.map((comissao) => ({ comissao, r: compararMes({ ...m, comissao }) }));
  const curva = REGUA.map((comissao) => compararMes({ ...m, comissao }));
  const sobraDe100 = (c: Caminho) => curva.map((r) => (r[c]!.sobra / r[c]!.comissao) * 100);
  const { pf, simples } = caminhos;
  const mudaNoSimples = r2(simples!.sobra - hojeDe(m, 'simples').sobra);

  return (
    <Pagina
      titulo={virada ? `Empresa compensa a partir de ${inteiro(virada)} por mês` : 'Nesta conta, a pessoa física deixa mais'}
      guia={`Abaixo disso, a pessoa física deixa mais dinheiro. Acima, o Simples. Conta com ${hipotesesEmTexto(m, true, true)}, e com a companhia ${m.dentro ? 'mantendo o total que paga hoje' : 'somando o tributo'}.`}
      acoes={<BotaoCompartilhar titulo="Pessoa física ou empresa: a conta do corretor" />}
    >
      <Numeros
        itens={[
          { rotulo: 'Sobra como pessoa física', antes: hojeDe(m, 'pf').sobra, depois: pf!.sobra, formato: inteiro, tom: tomDe(pf!.sobra - hojeDe(m, 'pf').sobra, false), nota: `Com comissão de ${inteiro(m.comissao)}.` },
          { rotulo: 'Sobra no Simples', antes: hojeDe(m, 'simples').sobra, depois: simples!.sobra, formato: inteiro, tom: tomDe(mudaNoSimples, false), nota: `Já pagos o DAS, o INSS e o contador.${mudaNoSimples && mudaNoSimples === -altaDoInss(m, 'simples') ? ' A diferença é do INSS, que sobe com o salário mínimo, e não da reforma.' : ''}` },
        ]}
      />
      <div className="mesa">
        <Hipoteses cenario={cenario} aoVivo={[['Pessoa física', inteiro(pf!.sobra)], ['Simples', inteiro(simples!.sobra)], ['Virada', virada ? inteiro(virada) : 'não há']]} escolheCaminho={false} sempreEmpresa abrir={abrir} />
        <Bloco titulo="Onde as duas linhas se cruzam">
          <Curva
            titulo={'Quanto sobra de cada R$\u00a0100 de comissão, conforme a comissão do mês'}
            xs={REGUA}
            series={[{ nome: 'Pessoa física', cor: 'texto', valores: sobraDe100('pf'), lado: 'baixo' }, { nome: 'Simples', cor: 'nova', valores: sobraDe100('simples'), lado: 'cima' }]}
            marca={virada ? { x: virada, nome: inteiro(virada) } : null}
            passoX={5000}
            formatoX={(x) => `${num(x / 1000)} mil`}
            formatoY={(y) => `R$ ${num(y)}`}
          />
          <p>Na pessoa física, o INSS e o IR crescem com a comissão. Na empresa, o contador e o INSS mínimo pesam muito quando a comissão é pequena e quase somem quando ela é grande.</p>
          <Regras regras={['conta-do-autonomo', 'simples-aliquota', 'inss-da-empresa-no-das', 'lucro-sem-ir', 'ir-mensal-2026']} />
        </Bloco>
        <Bloco titulo="Os quatro caminhos, em cada comissão" intro="Quanto sobra no mês desde março. O maior de cada linha está em destaque.">
          <Tabela
            empilha={false}
            linhas={linhas}
            chave={(l) => String(l.comissao)}
            colunas={[
              { nome: 'Comissão', valor: (l) => num(l.comissao) },
              ...CAMINHOS.map((c) => ({ nome: { pf: 'Pessoa física', simples: 'Simples', hibrido: 'Híbrido', presumido: 'Presumido' }[c], numero: true, valor: (l: (typeof linhas)[number]) => (melhorDe(l.r) === c ? <b className="melhor">{num(l.r[c]!.sobra)}</b> : num(l.r[c]!.sobra)) })),
            ]}
          />
          <p className="apoio">Valores em reais. No híbrido, CBS e IBS saem do DAS e vão em guia separada, o que dá crédito cheio ao cliente empresa e exige mais do contador.</p>
          <Regras regras={['janelas-do-hibrido', 'simples-nao-credita', 'presumido-ir-e-csll']} />
        </Bloco>
        <Bloco titulo="O que decidir em cada situação" intro={`Com a comissão de ${inteiro(m.comissao)}, o caminho que deixa mais é ${melhor === 'pf' ? 'a pessoa física' : `o ${NOMES_CAMINHO[melhor]}`}. Dinheiro no mês não é o único critério.`}>
          {CONTEUDO.decidir.map((d) => (
            <Dobra key={d.se} titulo={d.se} nota={d.entao}>
              <p>{d.por_que}</p>
              <BaseLegal regras={d.regras} />
            </Dobra>
          ))}
        </Bloco>
        <Aviso titulo="O que esta conta não mede">
          <p><b>Aposentadoria.</b> A pessoa física contribui sobre a comissão, até o teto. A empresa, só sobre o pró-labore.</p>
          <p><b>Declaração do ano.</b> Nela, o ISS e as despesas do trabalho podem devolver parte do IR da pessoa física. <BaseLegal regras={['ir-retido-da-comissao']} /></p>
          <p><b>Trabalho.</b> A empresa precisa de registro de corretora, contador e obrigações todo mês.</p>
          <p><b>Outro serviço.</b> Vistoria, regulação e perícia seguem outra tabela do Simples.</p>
          <p>{ESTIMADO_EM_2027}</p>
        </Aviso>
      </div>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'autonomo/quanto', texto: `A conta de ${reais(m.comissao, 0)}, linha por linha.` },
          { para: 'autonomo/caso', texto: 'O que muda e o que fazer, conforme a forma de trabalho.' },
          { para: 'executivo/impacto/corretora', nome: 'Corretora maior', texto: 'Até lucro presumido e real, com compras que dão crédito.' },
        ]}
      />
    </Pagina>
  );
}
