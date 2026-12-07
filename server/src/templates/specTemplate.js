import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { company } from '../config/company.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.resolve(__dirname, '../../assets');

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const { blue, red, divider } = company.colors;
const M = '10.5mm'; // side margin measured from the master template
const BAR = 12; // top / bottom bar height in mm
const langOf = (l) => (['en', 'ar', 'both'].includes(l) ? l : 'both');

// Height (mm) of the contact band drawn above the bottom bar on the LAST page
export const bandHeight = (lang) => (lang === 'both' ? 29 : 16);

function logoHtml() {
  const file = path.join(ASSETS, company.logoFile);
  if (fs.existsSync(file)) {
    const ext = path.extname(file).slice(1).replace('jpg', 'jpeg');
    return `<img class="logo" src="data:image/${ext};base64,${fs.readFileSync(file).toString('base64')}" alt="logo"/>`;
  }
  return `<div class="logo-text"><div class="lt-ar">${esc(company.name.ar)}</div><div class="lt-en">${esc(company.name.en)}</div></div>`;
}

/* ---------- bars: blue with the red wedge, exactly as in the master template ---------- */
// bottomX = x (mm) where the wedge meets the bottom edge of the shape, topX = where it meets the top edge
const wedgeSvg = (h, topX, bottomX) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 ${h}" preserveAspectRatio="none" style="position:absolute;left:0;top:0;width:100%;height:100%"><rect width="210" height="${h}" fill="${blue}"/><polygon points="${topX},0 210,0 210,${h} ${bottomX},${h}" fill="${red}"/></svg>`;
const barSvg = wedgeSvg(BAR, 93.6, 125);

export function headerTemplate() {
  return `<div style="width:100%;height:14mm;margin:0;padding:0;display:flex;align-items:flex-start;-webkit-print-color-adjust:exact;print-color-adjust:exact;"><div style="position:relative;width:100%;height:${BAR}mm;">${barSvg}</div></div>`;
}

export function footerTemplate() {
  return `<div style="width:100%;height:${BAR}mm;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;"><div style="position:relative;width:100%;height:${BAR}mm;">${barSvg}<div style="position:absolute;top:0;right:${M};height:100%;display:flex;align-items:center;color:#fff;font:600 8px Arial,sans-serif;"><span class="pageNumber"></span></div></div></div>`;
}

/* ---------- content blocks ---------- */
function sectionHeader(title, lang) {
  if (lang === 'both') {
    return `<div class="sh"><span class="en">${esc((title.en || '').toUpperCase())}</span><span class="ar">${esc(title.ar)}</span></div>`;
  }
  const t = lang === 'ar' ? title.ar : (title.en || '').toUpperCase();
  return `<div class="sh ${lang === 'ar' ? 'sh-ar' : ''}"><span class="${lang}">${esc(t)}</span></div>`;
}

function rows(list, lang) {
  if (lang === 'both') {
    return list
      .map((i) => `<div class="row"><div class="c en">${esc(i.en)}</div><div class="c ar">${esc(i.ar)}</div></div>`)
      .join('');
  }
  return list.map((i) => `<div class="row one"><div class="c ${lang}">${esc(i[lang])}</div></div>`).join('');
}

const section = (title, items, lang) =>
  `<section class="sec">${sectionHeader(title, lang)}<div class="rows">${rows(items || [], lang)}</div></section>`;

function keySpecsBlock(keySpecs, lang) {
  if (!keySpecs?.length) return '';
  const body =
    lang === 'both'
      ? keySpecs
          .map(
            (k) =>
              `<tr><td class="k en">${esc(k.label.en)}</td><td class="v en">${esc(k.value.en)}</td><td class="v ar">${esc(k.value.ar)}</td><td class="k ar">${esc(k.label.ar)}</td></tr>`
          )
          .join('')
      : keySpecs
          .map((k) => `<tr><td class="k ${lang}">${esc(k.label[lang])}</td><td class="v ${lang}">${esc(k.value[lang])}</td></tr>`)
          .join('');
  return `<section class="sec">${sectionHeader(company.labels.techData, lang)}<table class="kt">${body}</table></section>`;
}

function galleryBlock(gallery, lang) {
  const items = (gallery || []).filter((g) => g.src);
  if (!items.length) return '';
  const cap = (c) =>
    lang === 'both'
      ? `<div class="cap"><span>${esc(c.en)}</span><span class="ar">${esc(c.ar)}</span></div>`
      : `<div class="cap ${lang}">${esc(c[lang])}</div>`;
  const figs = items.map((g) => `<figure><img src="${g.src}"/>${cap(g.caption || {})}</figure>`).join('');
  return `<section class="sec">${sectionHeader(company.labels.gallery, lang)}<div class="gal">${figs}</div></section>`;
}

const contentHtml = (spec, lang) =>
  keySpecsBlock(spec.keySpecs, lang) +
  (spec.sections || []).map((s) => section(s.title || {}, s.items, lang)).join('') +
  galleryBlock(spec.gallery, lang);

/* ---------- cover (page 1, full bleed, own bars) ---------- */
function stripsHtml(lang, bottomMm) {
  const st = `bottom:${bottomMm}mm`;
  return (
    (lang !== 'en' ? `<div class="strip ar-s" style="${st}">${esc(company.disclaimer.ar)}</div>` : '') +
    (lang !== 'ar' ? `<div class="strip en-s" style="${st}">${esc(company.disclaimer.en)}</div>` : '')
  );
}

function coverInner(spec, lang) {
  const m = company.labels.model;
  const model = spec.model || {};
  const enLines = [`${m.en} : ${model.en || ''}`, ...(spec.headline || []).map((h) => h.en)];
  const arLines = [`${m.ar} : ${model.ar || model.en || ''}`, ...(spec.headline || []).map((h) => h.ar)];
  const col = (k, lines) =>
    `<div class="hc ${k}"><div class="ttl">${esc(k === 'en' ? (spec.title?.en || '').toUpperCase() : spec.title?.ar)}</div>${lines
      .map((l) => `<div class="ln">${esc(k === 'en' ? l.toUpperCase() : l)}</div>`)
      .join('')}</div>`;
  const head =
    lang === 'both'
      ? `<div class="hd both">${col('en', enLines)}${col('ar', arLines)}</div>`
      : `<div class="hd one">${col(lang, lang === 'en' ? enLines : arLines)}</div>`;
  const photo = `<div class="cphoto">${spec.coverImage ? `<img src="${spec.coverImage}"/>` : ''}<i class="fade"></i></div>`;
  const bottomBar = `<div class="bar bottom">${barSvg}<span class="pn">1</span></div>`;
  return `<div class="cover"><div class="bar top">${barSvg}</div>${logoHtml()}${head}${photo}${stripsHtml(lang, BAR + 1.5)}${bottomBar}</div>`;
}

/* ---------- contact band (last page) ---------- */
function bandCards(lang) {
  const L = company.labels;
  const langs = lang === 'both' ? ['en', 'ar'] : [lang];
  return company.branches
    .map((b) => {
      const blocks = langs
        .map(
          (k) =>
            `<div class="bl ${k}"><b>${esc(b.name[k])}</b><br/>${esc(L.pobox[k])}: <bdi>${esc(b.pobox)}</bdi> &nbsp; ${esc(L.postal[k])}: <bdi>${esc(b.postal)}</bdi><br/>${esc(L.tel[k])}: <bdi>${esc(b.tel)}</bdi> &nbsp; ${esc(L.fax[k])}: <bdi>${esc(b.fax)}</bdi></div>`
        )
        .join('');
      return `<div class="bcard">${blocks}</div>`;
    })
    .join('');
}

const bandInner = (lang) =>
  `<div class="bcards">${bandCards(lang)}</div><div class="web"><span>${esc(company.email)}</span><span>${esc(company.website)}</span></div>`;

/* ---------- styles ---------- */
const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@600;700&family=Cairo:wght@400;600;700&family=Open+Sans:wght@400;600;700&display=swap" rel="stylesheet"/>`;

const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#fff}
body{font-family:'Open Sans','Segoe UI',Arial,sans-serif;font-size:9.4pt;color:#222;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.ar{direction:rtl;text-align:right;font-family:'Cairo','Noto Sans Arabic','Segoe UI',Tahoma,Arial,sans-serif}
.en{direction:ltr;text-align:left}

/* cover */
.cover{position:relative;width:210mm;height:297mm;overflow:hidden;background:#fff;page-break-after:always;break-after:page}
.bar{position:absolute;left:0;right:0;height:${BAR}mm}
.bar.top{top:0}.bar.bottom{bottom:0}
.bar .pn{position:absolute;right:${M};top:0;height:100%;display:flex;align-items:center;color:#fff;font:600 8px Arial,sans-serif}
.logo{display:block;margin:14mm auto 0;height:46mm;object-fit:contain}
.logo-text{text-align:center;margin:14mm auto 0;height:46mm;display:flex;flex-direction:column;justify-content:center}
.lt-ar{font:700 24pt 'Cairo',Arial,sans-serif;color:${red}}
.lt-en{font:700 17pt 'Barlow Semi Condensed',Arial,sans-serif;color:${blue}}
.hd{margin:8mm ${M} 0;font-family:'Barlow Semi Condensed','DIN Alternate','Arial Narrow',Arial,sans-serif;min-height:47mm}
.hd.both{display:grid;grid-template-columns:1fr 1fr;align-items:start}
.hd.both .hc.ar{border-left:.3mm solid ${divider};padding-left:6mm;min-height:47mm}
.hd.both .hc.en{padding-right:6mm;padding-top:8mm}
.hc .ttl{font-size:21pt;font-weight:600;color:${blue};line-height:1.25;letter-spacing:.5mm;margin-bottom:1.5mm}
.hc .ln{font-size:14.5pt;font-weight:700;color:${red};line-height:1.45;letter-spacing:.45mm}
.hc.ar .ttl,.hc.ar .ln{font-family:'Cairo','Noto Sans Arabic',Arial,sans-serif;letter-spacing:0}
.hc.ar .ttl{font-weight:400;font-size:17pt}
.hc.ar .ln{font-size:15pt}
.cphoto{position:absolute;left:0;right:0;top:144mm;bottom:${BAR}mm;background:#fff}
.cphoto img{width:100%;height:100%;object-fit:cover;object-position:center bottom;display:block}
.cphoto .fade{position:absolute;left:0;right:0;top:0;height:34mm;background:linear-gradient(#fff,rgba(255,255,255,0))}
.strip{position:absolute;background:${blue};color:#fff;font-size:5.4pt;line-height:1.35;padding:1.4mm 1.2mm;writing-mode:vertical-rl;transform:rotate(180deg);height:72mm}
.strip.ar-s{left:2.5mm;font-family:'Cairo',Arial,sans-serif}
.strip.en-s{right:2.5mm}

/* body */
.wrap{padding:0 ${M}}
.sec{margin-bottom:6mm}
.sh{display:flex;justify-content:space-between;align-items:center;background:${red};color:#fff;font-weight:700;font-size:9.6pt;letter-spacing:.5mm;padding:1.6mm 3.5mm;margin-bottom:2mm;break-after:avoid;page-break-after:avoid}
.sh .ar{font-size:11pt;letter-spacing:0}
.sh.sh-ar{justify-content:flex-start}
.row{display:grid;grid-template-columns:1fr 1fr;break-inside:avoid;page-break-inside:avoid}
.row.one{grid-template-columns:1fr}
.c{position:relative;padding:1.1mm 4mm;line-height:1.55}
.c.en{padding-left:8mm}
.c.en::before{content:'-';position:absolute;left:3mm}
.c.ar{padding-right:8mm}
.c.ar::before{content:'\\2022';position:absolute;right:3mm}
.row:not(.one) .c.ar{border-left:.3mm solid ${divider}}
.kt{width:100%;border-collapse:collapse}
.kt td{padding:1.3mm 3mm;border-bottom:.2mm solid #d5dbe4;vertical-align:top;line-height:1.45}
.kt tr:nth-child(odd) td{background:#f3f6fa}
.kt .k{font-weight:700;color:${blue};width:25%}
.kt .v{width:25%}
.kt tr{break-inside:avoid}
.gal{display:grid;grid-template-columns:1fr 1fr;gap:4mm}
.gal figure{break-inside:avoid;border:.2mm solid #cfd6e0}
.gal img{display:block;width:100%;max-height:75mm;object-fit:contain;background:#fff}
.cap{display:flex;justify-content:space-between;gap:3mm;padding:1.2mm 2mm;font-size:8.5pt;background:#f3f6fa}
.cap.en{justify-content:flex-start}.cap.ar{justify-content:flex-end}

/* contact band */
.bcards{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm;direction:ltr}
.bcard{font-size:7.2pt;line-height:1.45;color:#fff}
.bcard .bl+.bl{margin-top:1mm;padding-top:1mm;border-top:.2mm solid rgba(255,255,255,.35)}
.bcard b{font-size:7.8pt}
.bcard bdi{white-space:nowrap}
.web{display:flex;justify-content:center;gap:12mm;font-weight:700;font-size:10.5pt;color:#fff;margin-top:2mm;direction:ltr}
`;

const PAGE_FULL = '@page{size:A4;margin:0}html,body{width:210mm}';

/* ---------- public renderers ---------- */

// Page 1 — printed with margin 0
export function renderCoverHtml(spec, lang) {
  lang = langOf(lang);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"/>${FONTS}<style>${CSS}${PAGE_FULL}.cover{page-break-after:avoid;break-after:avoid}</style></head><body>${coverInner(spec, lang)}</body></html>`;
}

// Pages 2+ — printed with header/footer bars. The first (empty) page is a placeholder so the
// footer page numbers continue after the cover; pdf.js drops it.
export function renderBodyHtml(spec, lang) {
  lang = langOf(lang);
  const space = bandHeight(lang) + 3; // keep the last page's bottom free for the contact band
  return `<!doctype html><html lang="${lang === 'ar' ? 'ar' : 'en'}"><head><meta charset="utf-8"/>${FONTS}<style>${CSS}</style></head><body>
<div style="height:268mm;page-break-after:always;break-after:page"></div>
<div class="wrap">${contentHtml(spec, lang)}<div style="height:${space}mm;break-inside:avoid;page-break-inside:avoid"></div></div></body></html>`;
}

// Transparent full-page layer drawn over the LAST page: contact band, revision/year, disclaimer strips
export function renderOverlayHtml(spec, lang) {
  lang = langOf(lang);
  const H = bandHeight(lang);
  const topX = +(93.6 - (31.4 / BAR) * H).toFixed(2);
  const rev = esc(spec.revision || 'R.1');
  const year = esc(spec.year || new Date().getFullYear());
  return `<!doctype html><html><head><meta charset="utf-8"/>${FONTS}<style>${CSS}${PAGE_FULL}
html,body{background:transparent}
.ov{position:relative;width:210mm;height:297mm;overflow:hidden}
.band{position:absolute;left:0;right:0;bottom:${BAR}mm;height:${H}mm;padding:3mm ${M} 0}
.rev{position:absolute;left:${M};bottom:0;height:${BAR}mm;display:flex;align-items:center;color:#fff;font:600 8px/1.15 Arial,sans-serif}
</style></head><body><div class="ov">
<div class="band">${wedgeSvg(H, topX, 93.6)}<div style="position:relative">${bandInner(lang)}</div></div>
<div class="rev">${rev}<br/>${year}</div>
${stripsHtml(lang, BAR + H + 1.5)}
</div></body></html>`;
}

// Single scrollable page for the live preview in the editor (approximation of the PDF)
export function renderSpecHtml(spec, lang = 'both') {
  lang = langOf(lang);
  const H = bandHeight(lang);
  const topX = +(93.6 - (31.4 / BAR) * H).toFixed(2);
  const bar = `<div style="position:relative;height:${BAR}mm">${barSvg}</div>`;
  return `<!doctype html><html lang="${lang === 'ar' ? 'ar' : 'en'}"><head><meta charset="utf-8"/>${FONTS}<style>${CSS}
body{background:#cfd4dc;padding:10px 0}
.page-sheet{width:210mm;margin:0 auto;background:#fff;box-shadow:0 2px 14px rgba(0,0,0,.25)}
.cover{page-break-after:avoid}
.pv-band{position:relative;margin-top:6mm;height:${H}mm;padding:3mm ${M} 0}
</style></head><body><div class="page-sheet">
${coverInner(spec, lang)}
${bar}
<div class="wrap" style="padding-top:2mm">${contentHtml(spec, lang)}</div>
<div class="pv-band">${wedgeSvg(H, topX, 93.6)}<div style="position:relative">${bandInner(lang)}</div></div>
${bar}
</div></body></html>`;
}
