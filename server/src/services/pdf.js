// import puppeteer from 'puppeteer'; // Stripped for AI Studio (no Chromium binary in container)
import { PDFDocument } from 'pdf-lib';
import { renderCoverHtml, renderBodyHtml, renderOverlayHtml, headerTemplate, footerTemplate } from '../templates/specTemplate.js';

export async function renderSpecPdf(_spec, _lang) {
  throw new Error('Server-side PDF export requires headless Chrome (Puppeteer), which is unavailable in this environment. Use Live preview or print from your browser.');
}

// Keep references so unused imports/helpers don't break if inspected
void PDFDocument;
void renderCoverHtml;
void renderBodyHtml;
void renderOverlayHtml;
void headerTemplate;
void footerTemplate;

