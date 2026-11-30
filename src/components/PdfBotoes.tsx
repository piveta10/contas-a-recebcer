"use client";

import { useState } from "react";
import { IcCompartilhar, IcDoc } from "./Icones";

export type LinhaPdf = { cliente: string; itens: string; vencimento: string; situacao: string; valor: string };

/** Gera o PDF no próprio aparelho. "Compartilhar" abre o menu do celular (WhatsApp, e-mail...) sem baixar. */
export function PdfBotoes({
  titulo,
  filtros,
  linhas,
  total,
  emitidoPor,
}: {
  titulo: string;
  filtros: string;
  linhas: LinhaPdf[];
  total: string;
  emitidoPor: string;
}) {
  const [msg, setMsg] = useState("");
  const [gerando, setGerando] = useState(false);
  const nomeArquivo = `fiado-${new Date().toISOString().slice(0, 10)}.pdf`;

  async function gerar(): Promise<Blob> {
    const { jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFontSize(16);
    doc.text(titulo, 14, 16);
    doc.setFontSize(9);
    doc.setTextColor(90);
    doc.text(filtros, 14, 22);
    doc.text(`Emitido em ${new Date().toLocaleString("pt-BR")} por ${emitidoPor}`, 14, 27);
    autoTable(doc, {
      startY: 32,
      head: [["Cliente", "Tintas", "Vencimento", "Situação", "Valor"]],
      body: linhas.map((l) => [l.cliente, l.itens, l.vencimento, l.situacao, l.valor]),
      foot: [["", "", "", `${linhas.length} conta(s)`, total]],
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: [29, 78, 216] },
      footStyles: { fillColor: [244, 244, 245], textColor: 20, fontStyle: "bold" },
      columnStyles: { 4: { halign: "right" }, 2: { cellWidth: 22 } },
    });
    return doc.output("blob");
  }

  async function ver() {
    setMsg("");
    setGerando(true);
    try {
      const url = URL.createObjectURL(await gerar());
      window.open(url, "_blank");
    } finally {
      setGerando(false);
    }
  }

  async function compartilhar() {
    setMsg("");
    setGerando(true);
    try {
      const arquivo = new File([await gerar()], nomeArquivo, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [arquivo] })) {
        await navigator.share({ files: [arquivo], title: titulo });
      } else {
        setMsg("Este navegador não compartilha arquivos. Use \"Ver PDF\" e compartilhe por lá (no celular funciona direto).");
      }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setMsg("Não foi possível compartilhar.");
    } finally {
      setGerando(false);
    }
  }

  return (
    <>
      <div style={{ display: "flex", gap: 10, width: "100%" }}>
        <button type="button" className="btn sec" style={{ flex: 1 }} onClick={ver} disabled={gerando || !linhas.length}>
          <IcDoc size={18} /> Ver PDF
        </button>
        <button type="button" className="btn" style={{ flex: 1.4 }} onClick={compartilhar} disabled={gerando || !linhas.length}>
          <IcCompartilhar size={18} /> {gerando ? "Gerando..." : "Compartilhar"}
        </button>
      </div>
      {msg && <p className="dica" role="status" style={{ position: "absolute", bottom: "100%", left: 16, right: 16, background: "#fff", padding: 8, borderRadius: 8, border: "1px solid var(--borda)" }}>{msg}</p>}
    </>
  );
}
