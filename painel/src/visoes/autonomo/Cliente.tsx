import { Escolher } from '../../componentes/controles';
import { Icone } from '../../componentes/Icone';
import { Bloco, Pagina, Seguir } from '../../componentes/pagina';
import { BaseLegal } from '../../componentes/Regras';
import { CONTEUDO, type Mensagem } from '../../comum/autonomo';
import { copiar } from '../../comum/levar';
import { useMemoria } from '../../comum/memoria';
import type { Abrir } from '../../comum/rotas';
import { textoPuro } from '../../comum/tipografia';

const PARA = [['pessoa-fisica', 'Cliente pessoa física'], ['empresa', 'Cliente empresa'], ['companhia', 'Companhia']] as const;
type Para = (typeof PARA)[number][0];
const doGrupo: Record<Para, Mensagem['para']> = { 'pessoa-fisica': 'cliente pessoa física', empresa: 'cliente empresa', companhia: 'companhia' };
/** Trecho entre colchetes é o que a pessoa preenche. */
const LACUNA = /\[([^\]]+)\]/g;
const maiuscula = (s: string) => s[0].toUpperCase() + s.slice(1);

export function Cliente({ item, escolher, abrir }: { item?: string; escolher: (id?: string) => void; abrir: Abrir }) {
  const para = PARA.find(([p]) => p === item)?.[0] ?? 'pessoa-fisica';
  const mensagens = CONTEUDO.mensagens.filter((m) => m.para === doGrupo[para]);
  // Só na memória da visita: nome de cliente não fica guardado no aparelho nem vai para o endereço.
  const [lacunas, setLacunas] = useMemoria<Record<string, string>>('lacunas', {});
  const campos = [...new Set(mensagens.flatMap((m) => [...m.texto.matchAll(LACUNA)].map((x) => x[1])))];
  const pronto = (texto: string) => textoPuro(texto.replace(LACUNA, (tudo, nome: string) => lacunas[nome]?.trim() || tudo));
  return (
    <Pagina titulo="Mensagens prontas para copiar" guia="Escolha com quem é a conversa, preencha os campos uma vez e copie. Cada mensagem diz só o que a lei já define, sem prometer preço.">
      <div className="mesa das-mensagens">
        <div className="painel">
          <div><Escolher className="de-um" titulo="A conversa é com" valor={para} opcoes={PARA} mudar={(p) => escolher(p === 'pessoa-fisica' ? undefined : p)} /></div>
          <div className="pilha">
            {campos.map((nome) => (
              <label key={nome} className="campo"><b>{maiuscula(nome)}</b><input value={lacunas[nome] ?? ''} placeholder={`[${nome}]`} onChange={(e) => setLacunas({ ...lacunas, [nome]: e.target.value })} /></label>
            ))}
            <small>Fica só nesta tela. Some quando a página fecha.</small>
          </div>
        </div>
        <Bloco titulo={PARA.find(([p]) => p === para)![1]}>
          <ul className="mensagens">
            {mensagens.map((m) => (
              <li key={m.id}>
                <h3>{m.situacao}</h3>
                <p className="fala">
                  {m.texto.split(/(\[[^\]]+\])/).map((t, i) => {
                    const nome = /^\[(.+)\]$/.exec(t)?.[1];
                    return nome ? <mark key={i} className={lacunas[nome]?.trim() ? 'cheia' : undefined}>{lacunas[nome]?.trim() || t}</mark> : t;
                  })}
                </p>
                <div className="acoes">
                  <button type="button" className="botao" onClick={() => copiar(pronto(m.texto), 'Mensagem copiada')}><Icone nome="copiar" />Copiar</button>
                  <a className="botao leve" href={`https://wa.me/?text=${encodeURIComponent(pronto(m.texto))}`} target="_blank" rel="noreferrer">Abrir no WhatsApp</a>
                  <BaseLegal regras={m.regras} />
                </div>
              </li>
            ))}
          </ul>
        </Bloco>
      </div>
      <Seguir
        abrir={abrir}
        passos={[
          { para: 'geral/credito', texto: 'Quais clientes recuperam o tributo do seguro.' },
          { para: 'contratos/seguro', nome: 'Preço por produto', texto: 'Doze seguros, com o que o cliente paga hoje e em 2027.' },
          { para: 'autonomo/caso', texto: 'O que muda e o que fazer em cada forma de trabalho.' },
        ]}
      />
    </Pagina>
  );
}
