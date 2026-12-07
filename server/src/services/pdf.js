import puppeteer from 'puppeteer';
import { PDFDocument } from 'pdf-lib';
import { renderCoverHtml, renderBodyHtml, renderOverlayHtml, headerTemplate, footerTemplate } from '../templates/specTemplate.js';

let browser;
async function getBrowser() {
  if (!browser || !browser.connected) {
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined
    });
  }
  return browser;
}

async function print(html, opts) {
  const b = await getBrowser();
  const page = await b.newPage();
  try {
    await page.setContent(html, { waitUntil: 'networkidle0', timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
    return Buffer.from(await page.pdf({ format: 'A4', printBackground: true, ...opts }));
  } finally {
    await page.close();
  }
}

/**
 * Builds the final A4 PDF the way the master template is laid out:
 *   page 1  full-bleed cover (margin 0, own bars + side strips)
 *   page 2+ content with repeating header/footer bars and page numbers
 *   last    contact footer + disclaimer strips drawn over the last page
 */
export async function renderSpecPdf(spec, lang) {
  const zero = { top: '0', bottom: '0', left: '0', right: '0' };
  const [coverBuf, bodyBuf, overBuf] = await Promise.all([
    print(renderCoverHtml(spec, lang), { margin: zero, preferCSSPageSize: true }),
    print(renderBodyHtml(spec, lang), {
      displayHeaderFooter: true,
      headerTemplate: headerTemplate(),
      footerTemplate: footerTemplate(),
      margin: { top: '14mm', bottom: '12mm', left: '0', right: '0' }
    }),
    print(renderOverlayHtml(spec, lang), { margin: zero, preferCSSPageSize: true, omitBackground: true })
  ]);

  const [coverDoc, bodyDoc, overDoc] = await Promise.all([
    PDFDocument.load(coverBuf),
    PDFDocument.load(bodyBuf),
    PDFDocument.load(overBuf)
  ]);

  const out = await PDFDocument.create();
  out.addPage((await out.copyPages(coverDoc, [0]))[0]);

  const idx = bodyDoc.getPageIndices().slice(1); // drop the placeholder page
  if (idx.length) (await out.copyPages(bodyDoc, idx)).forEach((p) => out.addPage(p));
  else out.addPage([595.28, 841.89]);

  const [ov] = await out.embedPdf(overDoc, [0]);
  const last = out.getPage(out.getPageCount() - 1);
  last.drawPage(ov, { x: 0, y: 0, width: last.getWidth(), height: last.getHeight() });

  return Buffer.from(await out.save());
}
