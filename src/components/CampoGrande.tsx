"use client";

/** Campo grande, fácil de tocar (telas do motorista). */
export function CampoGrande({ id, rotulo, valor, mudar, modo = "decimal", dica }: {
  id: string; rotulo: string; valor: string; mudar: (v: string) => void; modo?: "numeric" | "decimal" | "text"; dica?: string;
}) {
  return (
    <div className="campo">
      <label htmlFor={id} style={{ fontSize: 15 }}>{rotulo}</label>
      <input id={id} name={id} className="input campo-grande" inputMode={modo} autoComplete="off" placeholder={dica} maxLength={modo === "text" ? 200 : 20}
        value={valor} onChange={(e) => mudar(e.target.value)} required />
    </div>
  );
}
