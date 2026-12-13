import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { PDFDocument } from 'pdf-lib';
import {
  renderCoverHtml,
  renderBodyHtml,
  renderOverlayHtml,
  headerTemplate,
  footerTemplate
} from '../templates/specTemplate.js';

function findChrome() {
  const candidates = [
    process.env.CHROME_BIN,
    process.env.PUPPETEER_EXECUTABLE_PATH,
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }

  const msRoot = process.env.PLAYWRIGHT_BROWSERS_PATH || '/ms-playwright';
  if (fs.existsSync(msRoot)) {
    for (const entry of fs.readdirSync(msRoot)) {
      const p1 = path.join(msRoot, entry, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
      if (fs.existsSync(p1)) return p1;
      const p2 = path.join(msRoot, entry, 'chrome-linux', 'chrome');
      if (fs.existsSync(p2)) return p2;
    }
  }
  return null;
}

let browserPromise = null;

async function getBrowser() {
  if (browserPromise) {
    try {
      const b = await browserPromise;
      if (b.connected) return b;
    } catch {}
    browserPromise = null;
  }

  const executablePath = findChrome();
  if (!executablePath) {
    throw new Error('No Chromium executable found for vector PDF generation.');
  }

  browserPromise = puppeteer.launch({
    executablePath,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--font-render-hinting=none'
    ]
  });

  try {
    return await browserPromise;
  } catch (err) {
    browserPromise = null;
    throw err;
  }
}

async function htmlToPdf(browser, html, pdfOpts) {
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'networkidle0', timeout: 25000 });
    await page.evaluate(() => document.fonts?.ready);
    return await page.pdf({
      format: 'A4',
      printBackground: true,
      ...pdfOpts
    });
  } finally {
    await page.close();
  }
}

export async function renderSpecPdf(spec, lang = 'both') {
  const browser = await getBrowser();

  const [coverBuf, bodyBuf, overlayBuf] = await Promise.all([
    htmlToPdf(browser, renderCoverHtml(spec, lang), {
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      preferCSSPageSize: true
    }),
    htmlToPdf(browser, renderBodyHtml(spec, lang), {
      displayHeaderFooter: true,
      headerTemplate: headerTemplate(),
      footerTemplate: footerTemplate(),
      margin: { top: '15mm', bottom: '14mm', left: 0, right: 0 }
    }),
    htmlToPdf(browser, renderOverlayHtml(spec, lang), {
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      preferCSSPageSize: true,
      omitBackground: true
    })
  ]);

  const outDoc = await PDFDocument.create();
  const coverDoc = await PDFDocument.load(coverBuf);
  const bodyDoc = await PDFDocument.load(bodyBuf);
  const overlayDoc = await PDFDocument.load(overlayBuf);

  const [coverPage] = await outDoc.copyPages(coverDoc, [0]);
  outDoc.addPage(coverPage);

  const bodyIndices = bodyDoc.getPageIndices().slice(1);
  if (bodyIndices.length > 0) {
    const bodyPages = await outDoc.copyPages(bodyDoc, bodyIndices);
    for (const p of bodyPages) outDoc.addPage(p);
  } else {
    outDoc.addPage([595.28, 841.89]);
  }

  const [ovEmbed] = await outDoc.embedPdf(overlayDoc, [0]);
  const lastPage = outDoc.getPage(outDoc.getPageCount() - 1);
  lastPage.drawPage(ovEmbed, { x: 0, y: 0 });

  return Buffer.from(await outDoc.save());
}
