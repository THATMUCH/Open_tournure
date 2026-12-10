import { Parser } from "htmlparser2";
import type { SerpHeading } from "./serp";

/** H2 and H3 texts from an HTML page, in document order. */
export function extractHeadings(html: string, limit = 24): SerpHeading[] {
  const headings: SerpHeading[] = [];
  let current: 2 | 3 | null = null;
  let buf = "";
  const flush = () => {
    const text = buf.replace(/\s+/g, " ").trim();
    if (current && text) headings.push({ level: current, text: text.slice(0, 180) });
    buf = "";
    current = null;
  };
  const parser = new Parser({
    onopentag(name) {
      if (name === "h2" || name === "h3") {
        flush();
        current = name === "h2" ? 2 : 3;
      }
    },
    ontext(text) {
      if (current) buf += text;
    },
    onclosetag(name) {
      if ((name === "h2" || name === "h3") && current) flush();
    },
  });
  parser.write(html.slice(0, 400_000));
  parser.end();
  flush();
  return headings.slice(0, limit);
}

export function wordCountFromText(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length;
}
