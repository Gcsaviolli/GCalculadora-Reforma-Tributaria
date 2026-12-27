import { useEffect, useState } from 'react';
import { aoAvisar } from '../comum/levar';

/** Recado curto que some sozinho. Um só para a página inteira. */
export function Recado() {
  const [texto, setTexto] = useState('');
  useEffect(() => {
    let fim = 0;
    const parar = aoAvisar((t) => {
      setTexto(t);
      clearTimeout(fim);
      fim = window.setTimeout(() => setTexto(''), 3500);
    });
    return () => {
      parar();
      clearTimeout(fim);
    };
  }, []);
  return <div className="recado" role="status">{texto}</div>;
}
