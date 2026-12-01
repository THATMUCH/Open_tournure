import { Lexer, type Token, type Tokens } from "marked";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { safeFetch } from "./safe-fetch";
import { safeHref } from "./markdown";
import type { Article } from "./types";

const PAGE = { w: 595.28, h: 841.89 };
const MARGIN = 56;
const WIDTH = PAGE.w - MARGIN * 2;
const INK = rgb(0.13, 0.13, 0.13);
const MUTED = rgb(0.38, 0.38, 0.38);
const LINK = rgb(0.17, 0.25, 0.65);
const RULE = rgb(0.8, 0.8, 0.8);

type Run = { text: string; bold?: boolean; italic?: boolean; link?: boolean };
type Fonts = { regular: PDFFont; bold: PDFFont; italic: PDFFont; boldItalic: PDFFont; heading: PDFFont };

/** Les polices standard du PDF ne contiennent que le jeu WinAnsi : on remplace ce qui s'en approche et on retire le reste. */
function clean(text: string, font: PDFFont) {
  const set = new Set(font.getCharacterSet());
  const mapped = text.replace(/[    ]/g, " ").replace(/‑/g, "-").replace(/−/g, "-").replace(/[​-‍﻿]/g, "").replace(/\t/g, " ");
  let out = "";
  for (const ch of mapped) out += set.has(ch.codePointAt(0)!) ? ch : "";
  return out;
}

function runsOf(tokens: Token[] | undefined, style: Omit<Run, "text"> = {}): (Run | { image: { href: string; alt: string } })[] {
  const out: (Run | { image: { href: string; alt: string } })[] = [];
  for (const t of tokens ?? []) {
    switch (t.type) {
      case "strong": out.push(...runsOf((t as Tokens.Strong).tokens, { ...style, bold: true })); break;
      case "em": out.push(...runsOf((t as Tokens.Em).tokens, { ...style, italic: true })); break;
      case "del": out.push(...runsOf((t as Tokens.Del).tokens, style)); break;
      case "link": out.push(...runsOf((t as Tokens.Link).tokens, { ...style, link: !!safeHref((t as Tokens.Link).href) })); break;
      case "image": out.push({ image: { href: (t as Tokens.Image).href, alt: (t as Tokens.Image).text } }); break;
      case "br": out.push({ ...style, text: "\n" }); break;
      case "codespan": out.push({ ...style, text: (t as Tokens.Codespan).text }); break;
      case "text": {
        const inner = (t as Tokens.Text).tokens;
        if (inner?.length) out.push(...runsOf(inner, style)); else out.push({ text: (t as Tokens.Text).text, bold: style.bold, italic: style.italic, link: style.link });
        break;
      }
      case "html": break;
      default: if ("text" in t && typeof t.text === "string") out.push({ text: t.text, bold: style.bold, italic: style.italic, link: style.link });
    }
  }
  return out;
}

/** Image distante (adresse contrôlée par safeFetch), convertie en PNG ou JPEG si besoin. Null si illisible. */
async function loadImage(pdf: PDFDocument, href: string): Promise<PDFImage | null> {
  const url = safeHref(href, { mail: false });
  if (!url || !/^https?:\/\//i.test(url)) return null;
  try {
    const res = await safeFetch(url, { timeoutMs: 8000, maxBytes: 6_000_000, headers: { Accept: "image/*" } });
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return await pdf.embedPng(bytes);
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return await pdf.embedJpg(bytes);
    try {
      const { default: sharp } = await import("sharp");
      return await pdf.embedPng(new Uint8Array(await sharp(bytes).png().toBuffer()));
    } catch { return null; }
  } catch { return null; }
}

class Writer {
  page: PDFPage;
  y = PAGE.h - MARGIN;
  constructor(public pdf: PDFDocument, public fonts: Fonts) { this.page = pdf.addPage([PAGE.w, PAGE.h]); }

  ensure(height: number) {
    if (this.y - height < MARGIN) { this.page = this.pdf.addPage([PAGE.w, PAGE.h]); this.y = PAGE.h - MARGIN; }
  }
  gap(h: number) { this.y -= h; }

  fontFor(r: Run) { return r.bold && r.italic ? this.fonts.boldItalic : r.bold ? this.fonts.bold : r.italic ? this.fonts.italic : this.fonts.regular; }

  /** Écrit des segments mis en forme avec retour à la ligne automatique. */
  text(runs: Run[], o: { size: number; x?: number; width?: number; leading?: number; font?: PDFFont; color?: ReturnType<typeof rgb>; prefix?: string }) {
    const x0 = o.x ?? MARGIN, width = o.width ?? WIDTH, leading = o.leading ?? o.size * 1.5;
    type W = { text: string; font: PDFFont; color: ReturnType<typeof rgb>; link: boolean; w: number };
    const words: (W | "\n")[] = [];
    for (const r of runs) {
      const font = o.font ?? this.fontFor(r);
      for (const piece of r.text.split(/(\n)/)) {
        if (piece === "\n") { words.push("\n"); continue; }
        for (const part of piece.split(/(?<=\s)(?=\S)/)) {
          const text = clean(part.replace(/\s+/g, " "), font);
          if (text) words.push({ text, font, color: o.color ?? (r.link ? LINK : INK), link: !!r.link, w: font.widthOfTextAtSize(text, o.size) });
        }
      }
    }
    let line: W[] = [], lineW = 0, prefixDone = false;
    const flush = () => {
      this.ensure(leading);
      if (o.prefix && !prefixDone) { prefixDone = true; this.prefixAt(o.prefix, x0, o.size, o.font ?? this.fonts.regular); }
      this.y -= o.size;
      let x = x0;
      for (const w of line) {
        this.page.drawText(w.text, { x, y: this.y, size: o.size, font: w.font, color: w.color });
        if (w.link) this.page.drawLine({ start: { x, y: this.y - 1.5 }, end: { x: x + w.w, y: this.y - 1.5 }, thickness: 0.5, color: w.color });
        x += w.w;
      }
      this.y -= leading - o.size;
      line = []; lineW = 0;
    };
    for (const w of words) {
      if (w === "\n") { flush(); continue; }
      const trimmedW = w.text.trimEnd() === w.text ? w.w : w.font.widthOfTextAtSize(w.text.trimEnd(), o.size);
      if (lineW + trimmedW > width && line.length) { flush(); const t = w.text.trimStart(); line.push({ ...w, text: t, w: w.font.widthOfTextAtSize(t, o.size) }); lineW = line[0].w; continue; }
      line.push(w); lineW += w.w;
    }
    if (line.length) flush();
  }

  prefixAt(prefix: string, x: number, size: number, font: PDFFont) {
    this.page.drawText(clean(prefix, font), { x: x - font.widthOfTextAtSize(clean(prefix, font), size) - 6, y: this.y - size, size, font, color: INK });
  }

  async image(href: string, alt: string) {
    const img = await loadImage(this.pdf, href);
    if (!img) return;
    const maxH = PAGE.h - MARGIN * 2 - 40;
    const scale = Math.min(WIDTH / img.width, maxH / img.height, 1);
    const w = img.width * scale, h = img.height * scale;
    this.ensure(h + 8);
    this.page.drawImage(img, { x: MARGIN, y: this.y - h, width: w, height: h });
    this.y -= h + 4;
    if (alt.trim()) { this.text([{ text: alt.trim(), italic: true }], { size: 9, color: MUTED, leading: 12 }); }
    this.gap(8);
  }
}

async function blocks(w: Writer, tokens: Token[], indent = 0) {
  for (const t of tokens) {
    switch (t.type) {
      case "heading": {
        const h = t as Tokens.Heading;
        const size = h.depth <= 2 ? 17 : 13.5;
        w.gap(h.depth <= 2 ? 12 : 8);
        w.ensure(size * 2.6);
        w.text(runsOf(h.tokens).filter((r): r is Run => "text" in r), { size, font: w.fonts.heading, leading: size * 1.3, x: MARGIN + indent, width: WIDTH - indent });
        w.gap(5);
        break;
      }
      case "paragraph": {
        const parts = runsOf((t as Tokens.Paragraph).tokens);
        let buffer: Run[] = [];
        const flushText = () => { if (buffer.some((r) => r.text.trim())) { w.text(buffer, { size: 11, leading: 17, x: MARGIN + indent, width: WIDTH - indent }); w.gap(7); } buffer = []; };
        for (const p of parts) {
          if ("image" in p) { flushText(); await w.image(p.image.href, p.image.alt); } else buffer.push(p);
        }
        flushText();
        break;
      }
      case "list": {
        const l = t as Tokens.List;
        let n = Number(l.start) || 1;
        for (const item of l.items) {
          const inline = item.tokens.filter((x) => x.type === "text" || x.type === "paragraph");
          const nested = item.tokens.filter((x) => x.type === "list");
          const runs = inline.flatMap((x) => runsOf((x as Tokens.Text).tokens)).filter((r): r is Run => "text" in r);
          w.text(runs, { size: 11, leading: 17, x: MARGIN + indent + 18, width: WIDTH - indent - 18, prefix: l.ordered ? `${n}.` : "•" });
          w.gap(3);
          if (nested.length) await blocks(w, nested, indent + 18);
          n++;
        }
        w.gap(5);
        break;
      }
      case "blockquote": {
        const startPage = w.page, startY = w.y;
        await blocks(w, (t as Tokens.Blockquote).tokens, indent + 14);
        if (w.page === startPage) w.page.drawLine({ start: { x: MARGIN + indent + 2, y: startY }, end: { x: MARGIN + indent + 2, y: w.y + 6 }, thickness: 2, color: RULE });
        break;
      }
      case "hr":
        w.ensure(16); w.page.drawLine({ start: { x: MARGIN, y: w.y - 6 }, end: { x: PAGE.w - MARGIN, y: w.y - 6 }, thickness: 0.7, color: RULE }); w.gap(16);
        break;
      case "code":
        w.text([{ text: (t as Tokens.Code).text }], { size: 9.5, font: w.fonts.regular, leading: 14, color: MUTED, x: MARGIN + indent });
        w.gap(7);
        break;
      default: break;
    }
  }
}

/** Article en PDF (A4) : titre, image à la une, titres, paragraphes, listes, citations et images. */
export async function toPdf(a: Article, cover?: { url: string; alt: string } | null, language: "fr" | "en" = "fr"): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(a.title); pdf.setCreator("Tournure"); pdf.setProducer("Tournure"); pdf.setLanguage(language === "en" ? "en-US" : "fr-FR");
  const fonts: Fonts = {
    regular: await pdf.embedFont(StandardFonts.TimesRoman), bold: await pdf.embedFont(StandardFonts.TimesRomanBold),
    italic: await pdf.embedFont(StandardFonts.TimesRomanItalic), boldItalic: await pdf.embedFont(StandardFonts.TimesRomanBoldItalic),
    heading: await pdf.embedFont(StandardFonts.HelveticaBold),
  };
  const w = new Writer(pdf, fonts);
  w.text([{ text: a.title }], { size: 24, font: fonts.heading, leading: 30 });
  w.gap(10);
  if (cover) await w.image(cover.url, "");
  await blocks(w, new Lexer({ gfm: true }).lex(a.content_md));

  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    const label = `${i + 1} / ${pages.length}`;
    p.drawText(label, { x: PAGE.w / 2 - fonts.regular.widthOfTextAtSize(label, 9) / 2, y: 28, size: 9, font: fonts.regular, color: MUTED });
  });
  return pdf.save();
}
