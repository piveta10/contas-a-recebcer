// Ícones em SVG (traço), sem dependências
type P = { size?: number };
const base = (size = 22) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

export const IcMenu = ({ size }: P) => <svg {...base(size)}><path d="M4 6h16M4 12h16M4 18h16" /></svg>;
export const IcVoltar = ({ size }: P) => <svg {...base(size)}><path d="M15 5l-7 7 7 7" /></svg>;
export const IcAvancar = ({ size }: P) => <svg {...base(size)}><path d="M9 5l7 7-7 7" /></svg>;
export const IcFabrica = ({ size }: P) => <svg {...base(size)}><path d="M3 21V10l6 4v-4l6 4V4h6v17z" /><path d="M8 17h.01M13 17h.01M17 17h.01" /></svg>;
export const IcBusca = ({ size }: P) => <svg {...base(size)}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>;
export const IcMais = ({ size }: P) => <svg {...base(size)}><path d="M12 5v14M5 12h14" /></svg>;
export const IcCasa = ({ size }: P) => <svg {...base(size)}><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>;
export const IcPessoa = ({ size }: P) => <svg {...base(size)}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></svg>;
export const IcPessoas = ({ size }: P) => <svg {...base(size)}><circle cx="9" cy="8" r="3.5" /><path d="M2 20c0-3.5 3-5 7-5s7 1.5 7 5M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2.5.5 4 2 4 5" /></svg>;
export const IcLista = ({ size }: P) => <svg {...base(size)}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 7h6M9 11h6M9 15h4" /></svg>;
export const IcDoc = ({ size }: P) => <svg {...base(size)}><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5M10 13h6M10 17h6" /></svg>;
export const IcCheck = ({ size }: P) => <svg {...base(size)}><path d="M5 12l5 5 9-10" /></svg>;
export const IcRelogio = ({ size }: P) => <svg {...base(size)}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
export const IcDownload = ({ size }: P) => <svg {...base(size)}><path d="M12 3v12M7 10l5 5 5-5M4 19h16" /></svg>;
export const IcChave = ({ size }: P) => <svg {...base(size)}><circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M17 6l3 3" /></svg>;
export const IcSair = ({ size }: P) => <svg {...base(size)}><path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h11" /></svg>;
export const IcLixo = ({ size }: P) => <svg {...base(size)}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>;
export const IcCompartilhar = ({ size }: P) => <svg {...base(size)}><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4" /></svg>;
export const IcX = ({ size }: P) => <svg {...base(size)}><path d="M6 6l12 12M18 6L6 18" /></svg>;
export const IcCifrao = ({ size }: P) => <svg {...base(size)}><path d="M12 3v18M16.5 7.5C16 6 14.3 5 12 5c-2.8 0-4.5 1.4-4.5 3.3 0 4.4 9 2.6 9 7 0 2-1.8 3.7-4.5 3.7-2.4 0-4.2-1-4.8-2.8" /></svg>;
export const IcCarro = ({ size }: P) => <svg {...base(size)}><path d="M3 16v-5l3-5h7v10M13 9h4l4 4v3h-2M9 16h6M3 16h2" /><circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" /></svg>;
export const IcVolante = ({ size }: P) => <svg {...base(size)}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2.5" /><path d="M3.5 10.5l6 .8M20.5 10.5l-6 .8M12 14.5V21" /></svg>;
export const IcCarteira = ({ size }: P) => <svg {...base(size)}><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M15 15h3" /></svg>;
export const IcBomba = ({ size }: P) => <svg {...base(size)}><path d="M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h14M8 7h4v4H8zM15 12h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V9l-3-3" /></svg>;
export const IcFerramenta = ({ size }: P) => <svg {...base(size)}><path d="M14.5 6.5a4 4 0 0 1 5-5l-2.5 3 2 2 3-2.5a4 4 0 0 1-5 5L9 17a2.1 2.1 0 0 1-3-3z" /></svg>;
export const IcAlerta = ({ size }: P) => <svg {...base(size)}><path d="M12 4L2.5 20h19zM12 10v4M12 17h.01" /></svg>;
