import type { Produto } from '../comum/vidas';
import { reais } from '../comum/formato';

export interface Resumo {
  hoje: number;
  nova: number;
  piora: boolean;
}

/** Grade com um botão por produto. O valor já mostra a mudança, antes de abrir. */
export function Escolha({ produtos, atual, resumo, mudar, alvo, titulo }: { produtos: Produto[]; atual: string; resumo: (p: Produto) => Resumo; mudar: (id: string) => void; alvo: string; titulo: string }) {
  return (
    <div className="escolha" role="group" aria-label={titulo}>
      {produtos.map((p) => {
        const r = resumo(p);
        return (
          <button
            key={p.id}
            type="button"
            className="produto"
            aria-pressed={p.id === atual}
            onClick={() => {
              mudar(p.id);
              const historia = document.getElementById(alvo);
              // No celular a lista ocupa a tela. Só rola quando a história ficaria fora da vista.
              if (historia && historia.getBoundingClientRect().top > innerHeight * 0.6) historia.scrollIntoView();
            }}
          >
            <b>{p.nome}</b>
            {r.hoje === r.nova ? <span>{reais(r.hoje, 0)}, sem mudança</span> : <span>{reais(r.hoje, 0)} para <strong className={r.piora ? 'piora' : undefined}>{reais(r.nova, 0)}</strong></span>}
          </button>
        );
      })}
    </div>
  );
}
