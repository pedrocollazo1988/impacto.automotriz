"use client";
// Exportación del panel a Excel y PDF. Las librerías se cargan solo al pulsar
// «Exportar»: quien solo mira la tabla no descarga ni un byte de ellas.

export type ColumnaExport = { titulo: string; ancho?: number; numero?: boolean; formato?: string };
export type HojaExport = { nombre: string; columnas: ColumnaExport[]; filas: (string | number | null)[][] };
export type ImagenExport = { titulo: string; dataUrl: string; ancho: number; alto: number; jpeg?: string };

const MARINO = "0B2A5B";
const MARINO_RGB: [number, number, number] = [11, 42, 91];

/** Nombre de archivo sin acentos ni espacios, con la fecha del día. */
export function nombreArchivo(base: string, ext: string) {
  const limpio = base.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  return `${limpio || "export"}-${new Date().toISOString().slice(0, 10)}.${ext}`;
}

function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Libro de Excel con una hoja por tabla y, si hay, una hoja «Gráficos». */
export async function exportarExcel(titulo: string, hojas: HojaExport[], imagenes: ImagenExport[] = []) {
  const ExcelJS = (await import("exceljs")).default;
  const libro = new ExcelJS.Workbook();
  libro.creator = "Impacto Automotriz";
  libro.created = new Date();
  const usados = new Set<string>();
  for (const h of hojas) {
    // Excel limita el nombre de hoja a 31 caracteres y no admite repetidos.
    let nombre = h.nombre.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Hoja";
    for (let i = 2; usados.has(nombre); i++) nombre = `${nombre.slice(0, 28)} ${i}`;
    usados.add(nombre);
    const ws = libro.addWorksheet(nombre, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = h.columnas.map((c, i) => ({
      header: c.titulo,
      key: `c${i}`,
      width: c.ancho ?? Math.min(48, Math.max(10, c.titulo.length + 2, ...h.filas.slice(0, 200).map((f) => String(f[i] ?? "").length + 2))),
      style: c.numero ? { numFmt: c.formato ?? "#,##0.00" } : {},
    }));
    for (const f of h.filas) ws.addRow(f);
    const cab = ws.getRow(1);
    cab.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cab.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${MARINO}` } };
    cab.alignment = { vertical: "middle" };
    cab.height = 20;
    if (h.filas.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: h.columnas.length } };
  }
  if (imagenes.length) {
    const ws = libro.addWorksheet("Gráficos");
    let fila = 1;
    for (const im of imagenes) {
      ws.getCell(fila, 1).value = im.titulo;
      ws.getCell(fila, 1).font = { bold: true, size: 12, color: { argb: `FF${MARINO}` } };
      const id = libro.addImage({ base64: im.dataUrl, extension: "png" });
      const ancho = 720;
      const alto = Math.round((im.alto / im.ancho) * ancho);
      ws.addImage(id, { tl: { col: 0, row: fila }, ext: { width: ancho, height: alto } });
      fila += Math.ceil(alto / 20) + 3;
    }
  }
  const buf = await libro.xlsx.writeBuffer();
  descargar(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), nombreArchivo(titulo, "xlsx"));
}

export type BloquePdf =
  | { tipo: "tabla"; titulo?: string; hoja: HojaExport }
  | { tipo: "imagen"; imagen: ImagenExport; mitad?: boolean }
  | { tipo: "cifras"; cifras: { etiqueta: string; valor: string; nota?: string }[] };

/** PDF apaisado con cabecera de la marca, cifras, gráficos y tablas. */
export async function exportarPdf(titulo: string, subtitulo: string, bloques: BloquePdf[]) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 36;

  const cabecera = () => {
    doc.setFillColor(...MARINO_RGB);
    doc.rect(0, 0, W, 54, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("IMPACTO AUTOMOTRIZ", M, 24);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(titulo, M, 40);
    doc.text(subtitulo, W - M, 40, { align: "right" });
    doc.setTextColor(30, 41, 59);
  };
  cabecera();
  let y = 72;
  const salto = (necesita: number) => {
    if (y + necesita > H - M) {
      doc.addPage();
      cabecera();
      y = 72;
    }
  };

  let columnaMitad = 0; // 0 = izquierda libre; 1 = ya hay una imagen a la izquierda
  let altoMitad = 0;
  for (const b of bloques) {
    if (b.tipo !== "imagen" || !b.mitad) {
      if (columnaMitad === 1) { y += altoMitad + 16; columnaMitad = 0; }
    }
    if (b.tipo === "cifras") {
      const n = b.cifras.length;
      const porFila = Math.min(4, n);
      const ancho = (W - 2 * M - (porFila - 1) * 10) / porFila;
      const alto = 52;
      b.cifras.forEach((c, i) => {
        const col = i % porFila;
        if (col === 0 && i) y += alto + 10;
        if (col === 0) salto(alto);
        const x = M + col * (ancho + 10);
        doc.setDrawColor(226, 232, 240);
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(x, y, ancho, alto, 6, 6, "FD");
        doc.setFontSize(8.5);
        doc.setTextColor(91, 96, 104);
        doc.text(c.etiqueta, x + 10, y + 15);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(15);
        doc.setTextColor(...MARINO_RGB);
        doc.text(c.valor, x + 10, y + 34);
        doc.setFont("helvetica", "normal");
        if (c.nota) {
          doc.setFontSize(7.5);
          doc.setTextColor(91, 96, 104);
          doc.text(c.nota, x + 10, y + 46);
        }
      });
      y += alto + 18;
    } else if (b.tipo === "imagen") {
      const disponible = b.mitad ? (W - 2 * M - 16) / 2 : W - 2 * M;
      let ancho = disponible;
      let alto = (b.imagen.alto / b.imagen.ancho) * ancho;
      const maxAlto = b.mitad ? 230 : 260;
      if (alto > maxAlto) { alto = maxAlto; ancho = (b.imagen.ancho / b.imagen.alto) * alto; }
      const x = b.mitad && columnaMitad === 1 ? M + disponible + 16 : M;
      if (!(b.mitad && columnaMitad === 1)) salto(alto + 18);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(...MARINO_RGB);
      doc.text(b.imagen.titulo, x, y + 8);
      doc.setFont("helvetica", "normal");
      // JPEG en el PDF: un PNG de gráfica pesa diez veces más sin verse mejor.
      if (b.imagen.jpeg) doc.addImage(b.imagen.jpeg, "JPEG", x, y + 14, ancho, alto, undefined, "FAST");
      else doc.addImage(b.imagen.dataUrl, "PNG", x, y + 14, ancho, alto, undefined, "FAST");
      if (b.mitad) {
        if (columnaMitad === 0) { columnaMitad = 1; altoMitad = alto + 14; }
        else { y += Math.max(altoMitad, alto + 14) + 16; columnaMitad = 0; }
      } else {
        y += alto + 30;
      }
    } else {
      salto(60);
      if (b.titulo) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.5);
        doc.setTextColor(...MARINO_RGB);
        doc.text(b.titulo, M, y + 8);
        doc.setFont("helvetica", "normal");
        y += 14;
      }
      autoTable(doc, {
        startY: y,
        margin: { left: M, right: M, top: 72 },
        head: [b.hoja.columnas.map((c) => c.titulo)],
        body: b.hoja.filas.map((f) => f.map((v, i) => (v == null ? "" : typeof v === "number" && b.hoja.columnas[i]?.numero ? v.toLocaleString("es-ES", { minimumFractionDigits: b.hoja.columnas[i]?.formato === "0" ? 0 : 2, maximumFractionDigits: b.hoja.columnas[i]?.formato === "0" ? 0 : 2 }) : String(v)))),
        styles: { fontSize: 8, cellPadding: 4, textColor: [30, 41, 59], overflow: "linebreak" },
        headStyles: { fillColor: MARINO_RGB, textColor: 255, fontStyle: "bold" },
        alternateRowStyles: { fillColor: [244, 247, 252] },
        columnStyles: Object.fromEntries(b.hoja.columnas.map((c, i) => [i, c.numero ? { halign: "right" as const } : {}])),
        didDrawPage: () => cabecera(),
      });
      y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 22;
    }
  }

  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.setTextColor(120, 128, 140);
    doc.text(`${p} / ${paginas}`, W - M, H - 16, { align: "right" });
  }
  doc.save(nombreArchivo(titulo, "pdf"));
}

function base64ABytes(dataUrl: string): Uint8Array {
  const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function textoCelda(v: string | number | null, col?: ColumnaExport) {
  if (v == null) return "";
  if (typeof v === "number" && col?.numero) {
    const dec = col.formato === "0" ? 0 : 2;
    return v.toLocaleString("es-ES", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }
  return String(v);
}

/**
 * Documento de Word (.docx) con la misma estructura que el PDF: cabecera de la
 * marca, cifras, gráficos y tablas. Se abre y se edita en Word, LibreOffice o
 * Google Docs. Página apaisada para que las tablas anchas quepan.
 */
export async function exportarWord(titulo: string, subtitulo: string, bloques: BloquePdf[]) {
  const d = await import("docx");
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ImageRun, AlignmentType, ShadingType, BorderStyle, PageOrientation, Header, Footer, PageNumber, HeadingLevel } = d;
  const borde = { style: BorderStyle.SINGLE, size: 4, color: "D8DEE8" };
  const bordes = { top: borde, bottom: borde, left: borde, right: borde };
  const hijos: (InstanceType<typeof Paragraph> | InstanceType<typeof Table>)[] = [];
  const ANCHO_UTIL = 900; // px aprox. de una A4 apaisada con márgenes de 2 cm

  hijos.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: titulo, bold: true, size: 36, color: MARINO })] }));
  hijos.push(new Paragraph({ spacing: { after: 240 }, children: [new TextRun({ text: subtitulo, size: 20, color: "5B6068" })] }));

  const tabla = (hoja: HojaExport) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: hoja.columnas.map((c) => new TableCell({
            borders: bordes,
            shading: { type: ShadingType.CLEAR, color: "auto", fill: MARINO },
            margins: { top: 60, bottom: 60, left: 80, right: 80 },
            children: [new Paragraph({ alignment: c.numero ? AlignmentType.RIGHT : AlignmentType.LEFT, children: [new TextRun({ text: c.titulo, bold: true, color: "FFFFFF", size: 17 })] })],
          })),
        }),
        ...hoja.filas.map((f, n) => new TableRow({
          children: hoja.columnas.map((c, i) => new TableCell({
            borders: bordes,
            shading: n % 2 ? { type: ShadingType.CLEAR, color: "auto", fill: "F4F7FC" } : undefined,
            margins: { top: 40, bottom: 40, left: 80, right: 80 },
            children: [new Paragraph({ alignment: c.numero ? AlignmentType.RIGHT : AlignmentType.LEFT, children: [new TextRun({ text: textoCelda(f[i], c), size: 17 })] })],
          })),
        })),
      ],
    });

  for (const b of bloques) {
    if (b.tipo === "cifras") {
      const porFila = Math.min(4, b.cifras.length) || 1;
      const filas: (typeof b.cifras)[] = [];
      for (let i = 0; i < b.cifras.length; i += porFila) filas.push(b.cifras.slice(i, i + porFila));
      hijos.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: filas.map((fila) => new TableRow({
          children: Array.from({ length: porFila }, (_, i) => {
            const c = fila[i];
            return new TableCell({
              borders: bordes,
              shading: { type: ShadingType.CLEAR, color: "auto", fill: "F8FAFC" },
              margins: { top: 100, bottom: 100, left: 140, right: 140 },
              children: c ? [
                new Paragraph({ children: [new TextRun({ text: c.etiqueta, size: 16, color: "5B6068" })] }),
                new Paragraph({ children: [new TextRun({ text: c.valor, bold: true, size: 28, color: MARINO })] }),
                ...(c.nota ? [new Paragraph({ children: [new TextRun({ text: c.nota, size: 14, color: "5B6068" })] })] : []),
              ] : [new Paragraph("")],
            });
          }),
        })),
      }));
      hijos.push(new Paragraph({ spacing: { after: 200 }, children: [] }));
    } else if (b.tipo === "imagen") {
      // Alto máximo para que quepan dos gráficas pequeñas por página.
      let ancho = b.mitad ? Math.round(ANCHO_UTIL * 0.62) : ANCHO_UTIL;
      let alto = Math.round((b.imagen.alto / b.imagen.ancho) * ancho);
      const maxAlto = b.mitad ? 250 : 330;
      if (alto > maxAlto) { ancho = Math.round((maxAlto / alto) * ancho); alto = maxAlto; }
      hijos.push(new Paragraph({ keepNext: true, spacing: { before: 200, after: 80 }, children: [new TextRun({ text: b.imagen.titulo, bold: true, size: 22, color: MARINO })] }));
      hijos.push(new Paragraph({
        children: [new ImageRun({ type: "png", data: base64ABytes(b.imagen.dataUrl), transformation: { width: ancho, height: alto } })],
      }));
    } else {
      if (b.titulo) hijos.push(new Paragraph({ keepNext: true, spacing: { before: 240, after: 80 }, children: [new TextRun({ text: b.titulo, bold: true, size: 22, color: MARINO })] }));
      hijos.push(tabla(b.hoja));
      hijos.push(new Paragraph({ spacing: { after: 160 }, children: [] }));
    }
  }

  const doc = new Document({
    creator: "Impacto Automotriz",
    title: titulo,
    styles: { default: { document: { run: { font: "Calibri", size: 20 } } } },
    sections: [{
      properties: { page: { size: { orientation: PageOrientation.LANDSCAPE }, margin: { top: 1000, bottom: 900, left: 1000, right: 1000 } } },
      headers: { default: new Header({ children: [new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: MARINO, space: 4 } }, children: [new TextRun({ text: "IMPACTO AUTOMOTRIZ", bold: true, color: MARINO, size: 20 }), new TextRun({ text: `   ·   ${titulo}`, color: "5B6068", size: 18 })] })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ children: [PageNumber.CURRENT, " / ", PageNumber.TOTAL_PAGES], size: 16, color: "78808C" })] })] }) },
      children: hijos,
    }],
  });
  const blob = await Packer.toBlob(doc);
  descargar(blob, nombreArchivo(titulo, "docx"));
}
