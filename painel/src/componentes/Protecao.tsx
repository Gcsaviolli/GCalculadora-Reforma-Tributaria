import { Component, type ReactNode } from 'react';
import { Pagina } from './pagina';

/** Abre a mesma tela com os valores de começo e com a versão publicada agora. */
function recomecar() {
  history.replaceState(null, '', location.hash.split('?')[0] || location.pathname);
  location.reload();
}

/**
 * Uma tela que quebra não leva o resto da página junto. O caso comum é o de quem deixou a página aberta
 * enquanto uma versão nova foi publicada: o arquivo da tela seguinte já não existe com o nome antigo.
 */
export class Protecao extends Component<{ children: ReactNode }, { quebrou: boolean }> {
  state = { quebrou: false };
  static getDerivedStateFromError = () => ({ quebrou: true });
  render() {
    if (!this.state.quebrou) return this.props.children;
    return (
      <Pagina
        titulo="Esta tela não abriu"
        guia="A conexão pode ter caído, ou a página foi atualizada enquanto estava aberta. Abrir de novo resolve os dois casos. As outras telas continuam no menu, e o rodapé tem o link para apontar o erro."
        acoes={<button type="button" className="botao" onClick={recomecar}>Abrir de novo</button>}
      >
        {null}
      </Pagina>
    );
  }
}
