"use client";
// Chart.js registrado a mano (solo las piezas que usa el panel) y cargado bajo
// demanda: el resto del panel no paga sus ~60 KB.
import type { Chart, ChartConfiguration } from "chart.js";

// Paletas validadas (claro sobre #ffffff y oscuro sobre #101a2e) con el
// validador de color: azul de acción y naranja de énfasis de la marca primero.
export const SERIES_CLARO = ["#1f5fad", "#f47b20", "#0f9d8a", "#8b5cf6", "#e11d74", "#65a30d"];
export const SERIES_OSCURO = ["#5b9be6", "#e8701a", "#1fa08d", "#9b7ef0", "#e8508f", "#6fae12"];

export type Tema = { oscuro: boolean; series: string[]; texto: string; suave: string; rejilla: string; fondo: string; neutro: string };
export const temaDe = (oscuro: boolean): Tema => ({
  oscuro,
  series: oscuro ? SERIES_OSCURO : SERIES_CLARO,
  texto: oscuro ? "#e2e8f0" : "#1e293b",
  suave: oscuro ? "#94a3b8" : "#5b6068",
  rejilla: oscuro ? "rgba(148,163,184,0.14)" : "rgba(15,23,42,0.07)",
  fondo: oscuro ? "#101a2e" : "#ffffff",
  neutro: oscuro ? "#64748b" : "#94a3b8",
});

let cargado: Promise<typeof import("chart.js")> | null = null;
export function cargarChart() {
  cargado ??= import("chart.js").then((m) => {
    m.Chart.register(
      m.BarController, m.LineController, m.DoughnutController,
      m.BarElement, m.LineElement, m.PointElement, m.ArcElement,
      m.CategoryScale, m.LinearScale, m.Tooltip, m.Legend, m.Filler,
    );
    m.Chart.defaults.font.family = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
    return m;
  });
  return cargado;
}

/** Pinta el fondo del lienzo: sin esto, el PNG exportado sale transparente. */
export const fondoPlugin = (color: string) => ({
  id: "fondo",
  beforeDraw(chart: Chart) {
    const { ctx, width, height } = chart;
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  },
});

/** Renderiza la gráfica fuera de pantalla con el tema claro y devuelve un PNG. */
export async function aPng(construir: (t: Tema) => ChartConfiguration, ancho = 1200, alto = 560): Promise<{ dataUrl: string; jpeg: string; ancho: number; alto: number }> {
  const { Chart } = await cargarChart();
  const tema = temaDe(false);
  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  lienzo.style.width = `${ancho}px`;
  lienzo.style.height = `${alto}px`;
  const cfg = construir(tema);
  // En el PDF la imagen se reduce a la mitad: letra más grande para que se lea.
  const tamano = Chart.defaults.font.size;
  Chart.defaults.font.size = Math.round(ancho / 70);
  const chart = new Chart(lienzo, {
    ...cfg,
    options: { ...cfg.options, responsive: false, animation: false, devicePixelRatio: 1 },
    plugins: [...(cfg.plugins ?? []), fondoPlugin("#ffffff")],
  });
  const dataUrl = chart.toBase64Image("image/png");
  const jpeg = chart.toBase64Image("image/jpeg", 0.88);
  chart.destroy();
  Chart.defaults.font.size = tamano;
  return { dataUrl, jpeg, ancho, alto };
}
