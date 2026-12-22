import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export interface LoadedPdf {
  doc: pdfjsLib.PDFDocumentProxy;
  title: string;
  fileName: string;
  totalPages: number;
  projectId: string;
}

export interface RenderedPage {
  dataUrl: string;
  width: number;
  height: number;
}

export async function loadPdfFile(file: File): Promise<LoadedPdf> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const doc = await loadingTask.promise;

  const cleanTitle = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
  const rawId = `${file.name}_${file.size}_${doc.numPages}`;
  let hash = 0;
  for (let i = 0; i < rawId.length; i++) {
    hash = (hash * 31 + rawId.charCodeAt(i)) | 0;
  }
  const projectId = `hq_${Math.abs(hash).toString(36)}_${doc.numPages}p`;

  return {
    doc,
    title: cleanTitle || 'HQ Sem Título',
    fileName: file.name,
    totalPages: doc.numPages,
    projectId,
  };
}

export async function renderPdfPage(
  doc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  options: { maxDimension?: number; quality?: number } = {},
): Promise<RenderedPage> {
  const { maxDimension = 1800, quality = 0.88 } = options;
  const page = await doc.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });

  const longest = Math.max(baseViewport.width, baseViewport.height);
  const scale = Math.min(2.4, Math.max(0.5, maxDimension / longest));
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível inicializar o canvas para renderizar a página.');
  }

  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvasContext: ctx,
    viewport,
    canvas,
  }).promise;

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  return {
    dataUrl,
    width: canvas.width,
    height: canvas.height,
  };
}
