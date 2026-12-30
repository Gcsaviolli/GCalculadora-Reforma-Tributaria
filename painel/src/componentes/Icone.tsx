const TRACOS = {
  newsletter: 'M4 5h13v12.5a1.5 1.5 0 0 0 3 0V9h-3M4 5v12.5A1.5 1.5 0 0 0 5.5 19h13M7.5 9h6M7.5 12h6M7.5 15h4',
  geral: 'M4 4h7v9H4zM14 4h6v5h-6zM14 12h6v8h-6zM4 16h7v4H4z',
  executivo: 'M4 20h16M7 20v-6M12 20V9M17 20V4',
  colaborador: 'M4 6l1.6 1.6L8.5 4.5M4 12.5l1.6 1.6 2.9-3.1M4 19l1.6 1.6 2.9-3.1M12 6h8M12 12.5h8M12 19h8',
  autonomo: 'M12 11.5a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5zM4.5 20c0-3.6 3.4-5.5 7.5-5.5s7.5 1.9 7.5 5.5',
  contratos: 'M6 3h8.5L18 6.5V21H6zM14 3v4h4M9 11h6M9 14h6M9 17h3',
  dere: 'M4 4h16v16H4zM4 9h16M12 9v11M7 6.5h4M6.5 12.5H10M6.5 16H9M14.5 12.5H18M14.5 16H17',
  busca: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.4 15.4 20.5 20.5',
  lua: 'M19.5 14.6A8 8 0 1 1 9.4 4.5a6.6 6.6 0 0 0 10.1 10.1z',
  sol: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1',
  imprimir: 'M7 9V3.5h10V9M7 17H4V9h16v8h-3M7 14h10v6.5H7z',
  compartilhar: 'M12 15V3.5M8 7.5l4-4 4 4M5 12v8.5h14V12',
  copiar: 'M9 9h11v11H9zM5.5 15H4V4h11v1.5',
  calendario: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8',
  baixar: 'M12 3.5V15M8 11l4 4 4-4M5 20.5h14',
  fora: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  certo: 'M4.5 12.5l5 5L19.5 7',
  seta: 'M5 12h14M13 6l6 6-6 6',
  fechar: 'M5.5 5.5l13 13M18.5 5.5l-13 13',
  voltar: 'M19 12H5M11 6l-6 6 6 6',
  info: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 11v5M12 7.6v.1',
} as const;
export type NomeIcone = keyof typeof TRACOS;

/** Desenho de linha. Quem dá o nome é o texto ao lado, por isso o leitor de tela pula. */
export const Icone = ({ nome }: { nome: NomeIcone }) => <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d={TRACOS[nome]} /></svg>;

/** A marca: a linha de hoje em cima, a da regra nova embaixo. */
export const Marca = () => (
  <svg className="simbolo" viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="6" fill="#1b1130" />
    <path d="M7 11h18" stroke="#aaa2bf" strokeWidth="3" strokeLinecap="round" />
    <path d="M7 21h11" stroke="#e2bb4a" strokeWidth="3" strokeLinecap="round" />
    <circle cx="25" cy="21" r="2.6" fill="#a98bff" />
  </svg>
);
