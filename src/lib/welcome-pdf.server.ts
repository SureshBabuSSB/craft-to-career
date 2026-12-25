import { PDFDocument, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { SITE_ORIGIN } from './safe-values';
import type { Receipt } from './receipt';
import { receiptDate, receiptDateTime, receiptLines, receiptNotice, receiptRupees, receiptStatutory, receiptTitles } from './receipt-format';

export type ReceiptPdfAssets = { regular: Uint8Array; bold: Uint8Array; logo: Uint8Array };
/** Wording for receipts that are not a course enrollment, such as a webinar ticket. */
export type ReceiptPdfText = { party: string; heading: string; item: string; line: string; feeLabel: string; notice: { title: string; text: string } };

const RECEIPT_ASSETS = {
  regular: '/receipt/receipt-font.ttf',
  bold: '/receipt/receipt-font-bold.ttf',
  logo: '/receipt/receipt-logo.png',
} as const;

export async function welcomeReceiptPdf(r: Receipt, issuedAt = new Date().toISOString(), wording?: ReceiptPdfText): Promise<Uint8Array> {
  const asset = async (path: string) => {
    try {
      const { readFile } = await import('node:fs/promises');
      const { join } = await import('node:path');
      return new Uint8Array(await readFile(join(process.cwd(), 'public', path.replace(/^\/+/, ''))));
    } catch {
      const res = await fetch(`${SITE_ORIGIN}${path}`);
      if (!res.ok) throw new Error(`Receipt asset failed [${res.status}]`);
      return new Uint8Array(await res.arrayBuffer());
    }
  };
  const [regular, bold, logo] = await Promise.all([
    asset(RECEIPT_ASSETS.regular),
    asset(RECEIPT_ASSETS.bold),
    asset(RECEIPT_ASSETS.logo),
  ]);
  return renderReceiptPdf(r, { regular, bold, logo }, issuedAt, wording);
}

const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
// Matches the on-screen receipt colours (ink, muted text, borders, orange accent).
const C = { ink: hex('#111827'), text: hex('#18202f'), muted: hex('#4b5563'), border: hex('#e5e7eb'), soft: hex('#f6f7f9'), accent: hex('#e2580f'), accentSoft: hex('#fff1e8'), accentLine: hex('#f8c9a8'), white: rgb(1, 1, 1) };
const PAGE_W = 595.28, PAGE_H = 841.89, M = 40, W = PAGE_W - M * 2;

/** Draws the same receipt the student sees on the website, as an A4 PDF. */
export async function renderReceiptPdf(r: Receipt, assets: ReceiptPdfAssets, issuedAt: string, wording?: ReceiptPdfText) {
  const party = wording?.party ?? 'Student details';
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  doc.setTitle(`${receiptTitles[r.kind]} ${r.receiptNo}`); doc.setAuthor('Crafttocareer');
  const font = await doc.embedFont(assets.regular, { subset: true });
  const bold = await doc.embedFont(assets.bold, { subset: true });
  const logo = await doc.embedPng(assets.logo);
  const page = doc.addPage([PAGE_W, PAGE_H]);
  const d = new Draw(page, font, bold);

  // Header
  const logoH = 26, logoW = logo.width / logo.height * logoH;
  page.drawImage(logo, { x: M, y: PAGE_H - M - logoH, width: logoW, height: logoH });
  const tx = M + logoW + 12;
  let ly = d.text('Crafttocareer', tx, M + 2, 13, { bold: true, color: C.ink });
  ly = d.text('1-46-5/7, Thirukumaran Nagar 1st Street,', tx, ly + 4, 8.5, { color: C.muted });
  ly = d.text('Palayampatti - 626 112, Aruppukottai, Tamil Nadu, India', tx, ly + 3, 8.5, { color: C.muted });
  ly = d.text('Email: support.crafttocareer@gmail.com', tx, ly + 6, 8.5, { color: C.muted });
  ly = d.text(`Website: ${SITE_ORIGIN}`, tx, ly + 3, 8.5, { color: C.muted });
  const right = M + W;
  let ry = d.textRight(receiptTitles[r.kind], right, M + 2, 11, { bold: true, color: C.ink });
  ry = d.textRight(r.receiptNo, right, ry + 5, 9, { bold: true, color: C.accent });
  ry = d.pairRight('Payment Date: ', receiptDate(r.paidAt), right, ry + 10, 8.5);
  ry = d.pairRight('Receipt Issued At: ', receiptDateTime(issuedAt), right, ry + 3, 8.5);
  let y = Math.max(ly, ry) + 16;
  d.hline(M, right, y); y += 18;

  // Student and payment boxes
  const gap = 12, bw = (W - gap) / 2;
  const boxH = Math.max(
    d.box(M, y, bw, party, [['Name', r.name], ['Email', r.email], ['WhatsApp', r.whatsapp]], true),
    d.box(M + bw + gap, y, bw, 'Payment information', [['Payment ID', r.paymentId], ['Reference ID', r.reference], ['Payment Method', 'Razorpay Online']], true),
  );
  d.box(M, y, bw, party, [['Name', r.name], ['Email', r.email], ['WhatsApp', r.whatsapp]], false, boxH);
  d.box(M + bw + gap, y, bw, 'Payment information', [['Payment ID', r.paymentId], ['Reference ID', r.reference], ['Payment Method', 'Razorpay Online']], false, boxH);
  y += boxH + 18;

  // Program table
  const programLines = d.wrap(wording?.item ?? `Craft to Career - ${r.courseTitle}`, W - 140, 9.5, true);
  const rowH = 22 + programLines.length * 13 + 12;
  d.round(M, y, W, 26 + rowH, 6, { stroke: C.border });
  d.round(M, y, W, 26, 6, { fill: C.ink, bottomSquare: true });
  d.text(wording?.heading ?? 'PROGRAM', M + 14, y + 9, 7.5, { bold: true, color: C.white });
  d.textRight('AMOUNT PAID', right - 14, y + 9, 7.5, { bold: true, color: C.white });
  let py = y + 26 + 12;
  for (const l of programLines) py = d.text(l, M + 14, py, 9.5, { bold: true, color: C.ink }) + 2;
  d.text(wording?.line ?? receiptLines[r.kind], M + 14, py + 1, 9, { color: C.muted });
  d.textRight(receiptRupees(r.current), right - 14, y + 26 + rowH / 2 - 6, 11.5, { bold: true, color: C.ink });
  y += 26 + rowH + 18;

  // Totals
  const sx = right - 245;
  const sumLine = (label: string, value: string) => { d.text(label, sx + 10, y, 9, { color: C.muted }); d.textRight(value, right - 10, y, 9, { bold: true, color: C.ink }); y += 20; };
  sumLine(wording?.feeLabel ?? 'Total Program Fee:', receiptRupees(r.total));
  sumLine('Previous Amount Paid:', receiptRupees(r.previousPaid));
  d.round(sx, y - 6, 245, 22, 4, { fill: C.accentSoft });
  d.text('Current Payment Received', sx + 10, y, 9, { bold: true, color: C.accent });
  d.textRight(receiptRupees(r.current), right - 10, y, 9, { bold: true, color: C.accent }); y += 26;
  sumLine('Total Amount Paid:', receiptRupees(r.totalPaid));
  d.hline(sx, right, y - 4); y += 8;
  d.text('Remaining Balance Due', sx + 10, y, 11, { bold: true, color: C.ink });
  d.textRight(receiptRupees(r.balance), right - 10, y, 11, { bold: true, color: C.ink }); y += 32;

  // Payment notice
  const notice = wording?.notice ?? receiptNotice(r);
  const noticeLines = d.wrap(notice.text, W - 28, 9, false);
  const nh = 34 + noticeLines.length * 13;
  d.round(M, y, W, nh, 6, { fill: C.accentSoft, stroke: C.accentLine });
  let ny = d.text(notice.title.toUpperCase(), M + 14, y + 12, 7.5, { bold: true, color: C.accent }) + 6;
  for (const l of noticeLines) ny = d.text(l, M + 14, ny, 9, { color: C.text }) + 4;
  y += nh + 18;

  // Statutory clarification
  const statLines = d.wrap(`Statutory Clarification: ${receiptStatutory}`, W - 30, 8, false);
  const sh = 20 + statLines.length * 12;
  page.drawRectangle({ x: M, y: PAGE_H - y - sh, width: W, height: sh, color: C.soft });
  page.drawRectangle({ x: M, y: PAGE_H - y - sh, width: 3, height: sh, color: C.border });
  let sy = y + 10;
  statLines.forEach((l, i) => {
    if (i === 0) { const label = 'Statutory Clarification:'; d.text(label, M + 16, sy, 8, { bold: true, color: C.ink }); d.text(l.slice(label.length), M + 16 + bold.widthOfTextAtSize(label, 8), sy, 8, { color: C.muted }); }
    else d.text(l, M + 16, sy, 8, { color: C.muted });
    sy += 12;
  });
  y += sh + 22;

  // Footer
  d.hline(M, right, y); y += 14;
  d.textCenter('Crafttocareer • Palayampatti - 626 112, Aruppukottai, Tamil Nadu, India', PAGE_W / 2, y, 7.5, C.muted); y += 12;
  d.textCenter(`For onboarding and cohort queries: support.crafttocareer@gmail.com • ${SITE_ORIGIN}`, PAGE_W / 2, y, 7.5, C.muted);
  return doc.save();
}

type TextOpts = { bold?: boolean; color?: RGB };

/** Small layout helper working in top-down coordinates like the web page. */
class Draw {
  constructor(private page: PDFPage, private font: PDFFont, private boldFont: PDFFont) {}
  private f(b?: boolean) { return b ? this.boldFont : this.font; }
  /** Draws text whose top sits at `top`; returns the bottom of the line. */
  text(s: string, x: number, top: number, size: number, o: TextOpts = {}) {
    this.page.drawText(s, { x, y: PAGE_H - top - size * 0.8, size, font: this.f(o.bold), color: o.color ?? C.text });
    return top + size * 1.15;
  }
  textRight(s: string, right: number, top: number, size: number, o: TextOpts = {}) {
    return this.text(s, right - this.f(o.bold).widthOfTextAtSize(s, size), top, size, o);
  }
  textCenter(s: string, cx: number, top: number, size: number, color: RGB) {
    return this.text(s, cx - this.font.widthOfTextAtSize(s, size) / 2, top, size, { color });
  }
  pairRight(label: string, value: string, right: number, top: number, size: number) {
    const vw = this.boldFont.widthOfTextAtSize(value, size);
    this.text(value, right - vw, top, size, { bold: true, color: C.ink });
    return this.text(label, right - vw - this.font.widthOfTextAtSize(label, size), top, size, { color: C.muted });
  }
  hline(x1: number, x2: number, top: number) {
    this.page.drawLine({ start: { x: x1, y: PAGE_H - top }, end: { x: x2, y: PAGE_H - top }, thickness: 0.75, color: C.border });
  }
  /** Wraps on spaces, and inside long words such as emails or IDs. */
  wrap(s: string, width: number, size: number, b: boolean) {
    const font = this.f(b); const out: string[] = []; let cur = '';
    const fits = (t: string) => font.widthOfTextAtSize(t, size) <= width;
    for (const word of s.split(' ')) {
      const next = cur ? `${cur} ${word}` : word;
      if (fits(next)) { cur = next; continue; }
      if (cur) out.push(cur);
      cur = '';
      let rest = word;
      while (!fits(rest)) { let i = rest.length; while (i > 1 && !fits(rest.slice(0, i))) i--; out.push(rest.slice(0, i)); rest = rest.slice(i); }
      cur = rest;
    }
    if (cur) out.push(cur);
    return out;
  }
  round(x: number, top: number, w: number, h: number, rad: number, o: { fill?: RGB; stroke?: RGB; bottomSquare?: boolean }) {
    const b = o.bottomSquare ? 0 : rad;
    const path = `M ${rad} 0 H ${w - rad} Q ${w} 0 ${w} ${rad} V ${h - b} Q ${w} ${h} ${w - b} ${h} H ${b} Q 0 ${h} 0 ${h - b} V ${rad} Q 0 0 ${rad} 0 Z`;
    this.page.drawSvgPath(path, { x, y: PAGE_H - top, ...(o.fill ? { color: o.fill } : {}), ...(o.stroke ? { borderColor: o.stroke, borderWidth: 0.75 } : {}) });
  }
  /** Measures (measure=true) or draws a details box; returns its height. */
  box(x: number, top: number, w: number, title: string, rows: [string, string][], measure: boolean, height?: number) {
    const labelW = 88, vw = w - 24 - labelW;
    const wrapped = rows.map(([k, v]) => [k, this.wrap(v, vw, 8.5, true)] as const);
    const h = 40 + wrapped.reduce((sum, [, ls]) => sum + ls.length * 12 + 5, 0) + 6;
    if (measure) return h;
    this.round(x, top, w, height ?? h, 6, { fill: C.soft, stroke: C.border });
    this.text(title.toUpperCase(), x + 12, top + 12, 7.5, { bold: true, color: C.muted });
    this.hline(x + 12, x + w - 12, top + 28);
    let y = top + 38;
    for (const [k, ls] of wrapped) {
      this.text(`${k}:`, x + 12, y, 8.5, { color: C.muted });
      for (const l of ls) y = this.text(l, x + 12 + labelW, y, 8.5, { bold: true, color: C.ink }) + 2;
      y += 5;
    }
    return h;
  }
}
