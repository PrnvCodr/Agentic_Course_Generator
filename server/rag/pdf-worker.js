const { parentPort, workerData } = require('node:worker_threads');

async function read() {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({
    data: workerData.bytes,
    disableFontFace: true,
    useSystemFonts: false,
    stopAtErrors: true,
    maxImageSize: 4_000_000,
    verbosity: 0,
  });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > workerData.maxPages) return { code: 'limit' };
    const pages = [];
    let total = 0;
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      const text = content.items.map((item) => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('').trim();
      total += text.length;
      if (total > workerData.maxText) return { code: 'limit' };
      if (text) pages.push({ page: n, text });
      page.cleanup();
    }
    return { pages };
  } finally {
    await task.destroy().catch(() => {});
  }
}
read().then((result) => parentPort.postMessage(result)).catch(() => parentPort.postMessage({ code: 'parse' }));
