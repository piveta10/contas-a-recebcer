"use client";

import { useState } from "react";
import { IcCompartilhar, IcX } from "./Icones";

export type DadosPedido = {
  numero: number;
  cliente: string;
  data: string; // "01/12/2026"
  vencimento: string; // "31/12/2026"
  itens: { qtd: number; codigo: string; nome: string; subtotal: string }[];
  total: string;
  /** pagamento parcial (só quando já teve pagamento e a conta está em aberto) */
  pago?: string | null;
  falta?: string | null;
  observacao: string | null;
  lancadoPor: string;
};

type Formato = "imagem" | "pdf";

// ---------------------------------------------------------------- imagem (PNG)

/** Quebra o texto em linhas que caibam na largura */
function quebrar(ctx: CanvasRenderingContext2D, texto: string, largura: number): string[] {
  const linhas: string[] = [];
  let atual = "";
  for (const palavra of texto.split(" ")) {
    const teste = atual ? `${atual} ${palavra}` : palavra;
    if (ctx.measureText(teste).width > largura && atual) {
      linhas.push(atual);
      atual = palavra;
    } else atual = teste;
  }
  if (atual) linhas.push(atual);
  return linhas;
}

async function gerarImagem(p: DadosPedido): Promise<Blob> {
  const L = 1080; // largura
  const M = 64; // margem
  const fonte = (peso: number, px: number) => `${peso} ${px}px Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const col = { qtd: M, cod: M + 80, nome: M + 270, valor: L - M };
  const largNome = col.valor - 200 - col.nome;

  // 1ª passada mede a altura; 2ª desenha
  const desenhar = (ctx: CanvasRenderingContext2D, pintar: boolean) => {
    let y = M;
    const texto = (t: string, x: number, yy: number, f: string, cor = "#18181b", alinha: CanvasTextAlign = "left") => {
      if (!pintar) return;
      ctx.font = f;
      ctx.fillStyle = cor;
      ctx.textAlign = alinha;
      ctx.fillText(t, x, yy);
    };
    const linha = (yy: number, cor = "#e4e4e7") => {
      if (!pintar) return;
      ctx.fillStyle = cor;
      ctx.fillRect(M, yy, L - 2 * M, 2);
    };

    // cliente (topo)
    ctx.font = fonte(700, 56);
    for (const l of quebrar(ctx, p.cliente, L - 2 * M - 260)) {
      y += 60;
      texto(l, M, y, fonte(700, 56));
    }
    texto(`Pedido nº ${p.numero}`, L - M, M + 50, fonte(700, 40), "#18181b", "right");
    y += 44;
    texto(`Data: ${p.data}`, M, y, fonte(400, 30), "#52525b");
    y += 36;
    linha(y);

    // cabeçalho da tabela
    y += 50;
    const cab = fonte(600, 26);
    texto("QTD", col.qtd, y, cab, "#52525b");
    texto("CÓD.", col.cod, y, cab, "#52525b");
    texto("TINTA", col.nome, y, cab, "#52525b");
    texto("VALOR", col.valor, y, cab, "#52525b", "right");
    y += 20;
    linha(y);

    // itens
    for (const i of p.itens) {
      ctx.font = fonte(400, 30);
      const linhasNome = quebrar(ctx, i.nome, largNome);
      y += 48;
      texto(String(i.qtd), col.qtd, y, fonte(700, 30));
      texto(i.codigo, col.cod, y, fonte(400, 30));
      texto(i.subtotal, col.valor, y, fonte(600, 30), "#18181b", "right");
      linhasNome.forEach((l, k) => texto(l, col.nome, y + k * 38, fonte(400, 30)));
      y += (linhasNome.length - 1) * 38 + 22;
      linha(y, "#f4f4f5");
    }

    // total
    y += 70;
    texto("TOTAL", M, y, fonte(700, 44));
    texto(p.total, L - M, y, fonte(700, 52), "#18181b", "right");
    if (p.pago && p.falta) {
      y += 52;
      texto("Já pago", M, y, fonte(400, 32), "#3f3f46");
      texto(p.pago, L - M, y, fonte(600, 32), "#3f3f46", "right");
      y += 50;
      texto("FALTA", M, y, fonte(700, 40), "#b42318");
      texto(p.falta, L - M, y, fonte(700, 44), "#b42318", "right");
    }

    // fiado / vencimento
    y += 40;
    if (pintar) {
      ctx.fillStyle = "#fffaeb";
      ctx.strokeStyle = "#fedf89";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(M, y, L - 2 * M, 84, 14);
      ctx.fill();
      ctx.stroke();
    }
    texto("FIADO", M + 28, y + 54, fonte(700, 32), "#93370d");
    texto(`Vencimento: ${p.vencimento}`, L - M - 28, y + 54, fonte(600, 32), "#93370d", "right");
    y += 84;

    // observação
    if (p.observacao) {
      ctx.font = fonte(400, 28);
      const linhasObs = quebrar(ctx, `Obs.: ${p.observacao}`, L - 2 * M);
      y += 20;
      for (const l of linhasObs) {
        y += 38;
        texto(l, M, y, fonte(400, 28), "#3f3f46");
      }
    }

    y += 56;
    texto(`Lançado por ${p.lancadoPor}`, M, y, fonte(400, 24), "#71717a");
    return y + M;
  };

  const medir = document.createElement("canvas").getContext("2d")!;
  const altura = Math.ceil(desenhar(medir, false));

  const canvas = document.createElement("canvas");
  canvas.width = L;
  canvas.height = altura;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, L, altura);
  desenhar(ctx, true);
  return new Promise((ok, erro) => canvas.toBlob((b) => (b ? ok(b) : erro(new Error("Falha ao gerar imagem"))), "image/png"));
}

// ---------------------------------------------------------------- PDF

async function gerarPdf(p: DadosPedido): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setFontSize(18);
  doc.text(p.cliente, 14, 18);
  doc.setFontSize(12);
  doc.text(`Pedido nº ${p.numero}`, 196, 18, { align: "right" });
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(`Data: ${p.data}`, 14, 25);
  autoTable(doc, {
    startY: 31,
    head: [["Qtd", "Cód.", "Tinta", "Valor"]],
    body: p.itens.map((i) => [String(i.qtd), i.codigo, i.nome, i.subtotal]),
    foot: [
      ["", "", "TOTAL", p.total],
      ...(p.pago && p.falta ? [["", "", "Já pago", p.pago], ["", "", "FALTA", p.falta]] : []),
    ],
    styles: { fontSize: 10, cellPadding: 2.5 },
    headStyles: { fillColor: [29, 78, 216] },
    footStyles: { fillColor: [244, 244, 245], textColor: 20, fontStyle: "bold" },
    columnStyles: { 0: { cellWidth: 14 }, 1: { cellWidth: 26 }, 3: { halign: "right", cellWidth: 34 } },
  });
  const fim = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  doc.setTextColor(147, 55, 13);
  doc.setFontSize(12);
  doc.text(`FIADO  ·  Vencimento: ${p.vencimento}`, 14, fim + 10);
  doc.setTextColor(60);
  doc.setFontSize(10);
  let y = fim + 18;
  if (p.observacao) {
    const linhas = doc.splitTextToSize(`Obs.: ${p.observacao}`, 182);
    doc.text(linhas, 14, y);
    y += linhas.length * 5 + 4;
  }
  doc.setTextColor(120);
  doc.setFontSize(9);
  doc.text(`Lançado por ${p.lancadoPor}`, 14, y);
  return doc.output("blob");
}

// ---------------------------------------------------------------- componente

export function EnviarPedido({ pedido }: { pedido: DadosPedido }) {
  const [formato, setFormato] = useState<Formato>("imagem");
  const [gerando, setGerando] = useState(false);
  const [msg, setMsg] = useState("");
  const [previa, setPrevia] = useState<string | null>(null);

  const nome = `pedido-${pedido.numero}.${formato === "imagem" ? "png" : "pdf"}`;
  const gerar = () => (formato === "imagem" ? gerarImagem(pedido) : gerarPdf(pedido));

  async function enviar() {
    setMsg("");
    setGerando(true);
    try {
      const blob = await gerar();
      const arquivo = new File([blob], nome, { type: blob.type });
      if (navigator.canShare?.({ files: [arquivo] })) {
        await navigator.share({ files: [arquivo] });
      } else {
        setMsg('Este navegador não envia arquivos direto. Use "Ver antes de enviar" e compartilhe por lá (no celular funciona direto).');
      }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setMsg("Não foi possível compartilhar.");
    } finally {
      setGerando(false);
    }
  }

  async function ver() {
    setMsg("");
    setGerando(true);
    try {
      const url = URL.createObjectURL(await gerar());
      if (formato === "imagem") setPrevia(url);
      else window.open(url, "_blank");
    } finally {
      setGerando(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <span className="rotulo">Enviar pedido como</span>
      <div className="linha">
        {(["imagem", "pdf"] as const).map((f) => (
          <button
            key={f}
            type="button"
            className="card"
            aria-pressed={formato === f}
            onClick={() => setFormato(f)}
            style={{
              textAlign: "left",
              cursor: "pointer",
              border: formato === f ? "2px solid var(--azul)" : undefined,
              background: formato === f ? "var(--azul-claro)" : undefined,
            }}
          >
            <b style={{ color: formato === f ? "var(--azul)" : undefined }}>{f === "imagem" ? "Imagem" : "PDF"}</b>
            <div className="dica">{f === "imagem" ? "Aparece direto na conversa" : "Para guardar ou imprimir"}</div>
          </button>
        ))}
      </div>
      <button type="button" className="btn largo" onClick={enviar} disabled={gerando}>
        <IcCompartilhar size={20} /> {gerando ? "Gerando..." : "Enviar pelo WhatsApp"}
      </button>
      <p className="dica" style={{ textAlign: "center", margin: 0 }}>Você escolhe a pessoa ou o grupo na hora</p>
      <button type="button" className="btn sec peq" onClick={ver} disabled={gerando}>
        Ver antes de enviar
      </button>
      {msg && <p className="dica" role="status">{msg}</p>}

      {previa && (
        <div className="folha-fundo" onClick={() => setPrevia(null)}>
          <div className="folha" role="dialog" aria-label="Prévia da imagem do pedido" onClick={(e) => e.stopPropagation()} style={{ maxHeight: "90dvh" }}>
            <div className="folha-topo" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <b>Prévia da imagem</b>
              <button type="button" className="icone-btn" aria-label="Fechar" onClick={() => setPrevia(null)}>
                <IcX />
              </button>
            </div>
            <div className="folha-lista" style={{ padding: 12, background: "#e4e4e7" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previa} alt={`Imagem do pedido nº ${pedido.numero}`} style={{ width: "100%", borderRadius: 8, display: "block" }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
