/**
 * Charts for detector results, rendered with Chart.js (loaded on demand).
 * Charts describe only the current batch of analysed images; they are not
 * accuracy claims.
 */
import { isHealthyLabel, type HistoryItem } from "@apissight/core";
import {
  getDetectorStrings,
  localizeStageLabel,
  type DetectorLang,
} from "./strings.ts";
import { classesAboveThreshold } from "./threshold.ts";

export interface ChartOptions {
  threshold?: number;
  /** "top" counts each image's top prediction; "above-threshold" counts
   * every Stage 2 class at or above the threshold. Outcomes and average
   * confidence always use the top prediction. */
  countMode?: "top" | "above-threshold";
}

type ChartInstance = import("chart.js").Chart;

let charts: ChartInstance[] = [];

const COLORS = {
  honey: "#f5a524",
  ink: "#8a5200",
  green: "#2e7d32",
  red: "#b3261e",
  grey: "#9e9e9e",
  amber: "#e65100",
};

/** Chart text/grid colours come from the design tokens so charts recolour
 * live when the theme toggles (layout dispatches "apissight:theme"). */
function themeColors(): { text: string; grid: string } {
  const styles = getComputedStyle(document.documentElement);
  return {
    text: styles.getPropertyValue("--chart-text").trim() || "#2a1d12",
    grid: styles.getPropertyValue("--chart-grid").trim() || "#e7d9bd",
  };
}

let themeListenerBound = false;
function bindThemeListener(Chart: typeof import("chart.js").Chart): void {
  if (themeListenerBound) return;
  themeListenerBound = true;
  document.addEventListener("apissight:theme", () => {
    const { text, grid } = themeColors();
    Chart.defaults.color = text;
    Chart.defaults.borderColor = grid;
    charts.forEach((chart) => chart.update());
  });
}

function destroyCharts(): void {
  charts.forEach((chart) => chart.destroy());
  charts = [];
}

export async function renderCharts(
  items: HistoryItem[],
  healthyKeyword: string,
  lang: DetectorLang | string = "en",
  options: ChartOptions = {},
): Promise<void> {
  const s = getDetectorStrings(lang);
  const { Chart, DoughnutController, BarController, ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend } =
    await import("chart.js");
  Chart.register(DoughnutController, BarController, ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);
  const { text, grid } = themeColors();
  Chart.defaults.color = text;
  Chart.defaults.borderColor = grid;
  bindThemeListener(Chart);
  destroyCharts();

  const outcomesCanvas = document.getElementById("chart-outcomes") as HTMLCanvasElement | null;
  const diseaseCanvas = document.getElementById("chart-disease") as HTMLCanvasElement | null;
  const confidenceCanvas = document.getElementById("chart-confidence") as HTMLCanvasElement | null;
  if (!outcomesCanvas || !diseaseCanvas || !confidenceCanvas) return;

  let healthy = 0;
  let diseased = 0;
  let invalid = 0;
  const diseaseCounts = new Map<string, number>();
  let stage1Sum = 0;
  let stage2Sum = 0;
  let stage2Count = 0;
  for (const item of items) {
    stage1Sum += item.stage1Confidence;
    if (!item.valid) {
      invalid += 1;
      continue;
    }
    if (item.stage2 !== null) {
      stage2Sum += item.stage2Confidence ?? 0;
      stage2Count += 1;
      if (options.countMode === "above-threshold") {
        for (const entry of classesAboveThreshold(item.stage2Probabilities, options.threshold ?? 0.2)) {
          diseaseCounts.set(entry.label, (diseaseCounts.get(entry.label) ?? 0) + 1);
        }
      } else {
        diseaseCounts.set(item.stage2, (diseaseCounts.get(item.stage2) ?? 0) + 1);
      }
      if (isHealthyLabel(item.stage2, healthyKeyword)) healthy += 1;
      else diseased += 1;
    }
  }
  const count = items.length || 1;

  charts.push(
    new Chart(outcomesCanvas, {
      type: "doughnut",
      data: {
        labels: [s.chartHealthy, s.chartDiseased, s.chartInvalidImage],
        datasets: [{ data: [healthy, diseased, invalid], backgroundColor: [COLORS.green, COLORS.red, COLORS.grey] }],
      },
      options: { plugins: { legend: { position: "bottom" } } },
    }),
  );
  charts.push(
    new Chart(diseaseCanvas, {
      type: "bar",
      data: {
        // Legend/axis names are localised; the underlying counts still
        // key on the raw stage 2 label.
        labels: [...diseaseCounts.keys()].map((label) =>
          localizeStageLabel(2, label, lang),
        ),
        datasets: [{ label: s.chartImages, data: [...diseaseCounts.values()], backgroundColor: COLORS.honey }],
      },
      options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } },
    }),
  );
  charts.push(
    new Chart(confidenceCanvas, {
      type: "bar",
      data: {
        labels: [s.chartStage1Avg, s.chartStage2Avg],
        datasets: [
          {
            label: s.chartAverageConfidence,
            data: [stage1Sum / count, stage2Count ? stage2Sum / stage2Count : 0],
            backgroundColor: [COLORS.ink, COLORS.amber],
          },
        ],
      },
      options: {
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, max: 1, ticks: { callback: (value) => `${Number(value) * 100}%` } } },
      },
    }),
  );
}

export function clearCharts(): void {
  destroyCharts();
}
