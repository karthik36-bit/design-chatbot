import type { Canvas } from "fabric";
import { jsPDF } from "jspdf";

export type ExportFormat = "png" | "jpg" | "pdf";

function triggerDownload(dataUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportFabricCanvas(
  canvas: Canvas,
  projectName: string,
  format: ExportFormat,
  logicalWidth: number,
  logicalHeight: number
) {
  const safeName = projectName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-") || "designai-export";

  // Temporarily reset viewport transform so export is always full-resolution 1:1
  const prevVpt = canvas.viewportTransform ? [...canvas.viewportTransform] : null;
  const prevWidth = canvas.getWidth();
  const prevHeight = canvas.getHeight();
  const prevZoom = canvas.getZoom();

  canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
  canvas.setDimensions({ width: logicalWidth, height: logicalHeight });
  canvas.renderAll();

  try {
    if (format === "png") {
      const dataUrl = canvas.toDataURL({
        format: "png",
        multiplier: 2,
      });
      triggerDownload(dataUrl, `${safeName}.png`);
    } else if (format === "jpg") {
      const dataUrl = canvas.toDataURL({
        format: "jpeg",
        quality: 0.94,
        multiplier: 2,
      });
      triggerDownload(dataUrl, `${safeName}.jpg`);
    } else {
      const dataUrl = canvas.toDataURL({
        format: "png",
        multiplier: 2,
      });
      const orientation = logicalWidth >= logicalHeight ? "landscape" : "portrait";
      const pdf = new jsPDF({
        orientation,
        unit: "px",
        format: [logicalWidth, logicalHeight],
      });
      pdf.addImage(dataUrl, "PNG", 0, 0, logicalWidth, logicalHeight);
      pdf.save(`${safeName}.pdf`);
    }
  } finally {
    canvas.setDimensions({ width: prevWidth, height: prevHeight });
    if (prevVpt) {
      canvas.setViewportTransform(prevVpt as [number, number, number, number, number, number]);
    } else {
      canvas.setZoom(prevZoom);
    }
    canvas.renderAll();
  }
}
