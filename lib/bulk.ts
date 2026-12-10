export const BULK_MAX = 100;

export type BulkRow = {
  line: number;
  keyword: string;
  title: string;
  extra: string;
  outline: string;
  length: number | null;
  publishDate: string;
  category: string;
  errors: string[];
};

export type BulkTemplate = {
  title?: string;
  outline?: string;
};

const HEADERS = ["keyword", "title", "extra", "outline", "length", "publish_date", "category"] as const;

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quote = false;
      else cur += ch;
    } else if (ch === '"') quote = true;
    else if (ch === "," || ch === ";" || ch === "\t") { out.push(cur.trim()); cur = ""; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

export function parseTable(text: string): string[][] {
  return text.replace(/^\uFEFF/, "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map(splitCsvLine);
}

function blank(line: number): BulkRow {
  return { line, keyword: "", title: "", extra: "", outline: "", length: null, publishDate: "", category: "", errors: [] };
}

export function rowsFromTable(text: string): BulkRow[] {
  const table = parseTable(text);
  if (!table.length) return [];
  const header = table[0].map((cell) => cell.toLowerCase().replace(/\s+/g, "_"));
  const known = HEADERS.some((name) => header.includes(name));
  const body = known ? table.slice(1) : table;
  const index = (name: string) => (known ? header.indexOf(name) : -1);
  return body.slice(0, BULK_MAX + 5).map((cells, i) => {
    const row = blank(i + 1);
    const at = (name: string, fallback: number) => {
      const pos = index(name);
      return (pos >= 0 ? cells[pos] : cells[fallback]) ?? "";
    };
    row.keyword = at("keyword", 0);
    row.title = at("title", 1);
    row.extra = at("extra", 2);
    row.outline = at("outline", 3);
    const length = Number(at("length", 4));
    row.length = Number.isFinite(length) && length > 0 ? length : null;
    row.publishDate = at("publish_date", 5);
    row.category = at("category", 6);
    return validateRow(row);
  });
}

export function rowsFromList(text: string): BulkRow[] {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(0, BULK_MAX + 5).map((keyword, i) => validateRow({ ...blank(i + 1), keyword }));
}

export function applyTemplate(template: string, row: BulkRow) {
  const vars: Record<string, string> = {
    keyword: row.keyword,
    title: row.title,
    extra: row.extra,
    outline: row.outline,
    length: row.length ? String(row.length) : "",
    publish_date: row.publishDate,
    category: row.category,
  };
  return template.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (_, key: string) => vars[key.toLowerCase()] ?? "");
}

function validateRow(row: BulkRow): BulkRow {
  const errors: string[] = [];
  if (!row.keyword.trim()) errors.push("keyword");
  if (row.length !== null && (row.length < 300 || row.length > 6000)) errors.push("length");
  if (row.publishDate && !/^\d{4}-\d{2}-\d{2}$/.test(row.publishDate)) errors.push("publish_date");
  return { ...row, errors };
}

export function reviewRows(rows: BulkRow[]) {
  const overflow = rows.length > BULK_MAX;
  const kept = rows.slice(0, BULK_MAX);
  const invalid = kept.filter((row) => row.errors.length);
  return { rows: kept, overflow, invalid: invalid.length, ready: !overflow && invalid.length === 0 && kept.length > 0 };
}

export function dryRun(rows: BulkRow[], template?: BulkTemplate) {
  return rows.slice(0, 2).map((row) => ({
    ...row,
    title: template?.title ? applyTemplate(template.title, row) : (row.title || row.keyword),
    outline: template?.outline ? applyTemplate(template.outline, row) : row.outline,
  }));
}

/** Rough estimate: one article is about 4,000 tokens. The price table can replace the default later. */
export function estimateUsd(rowCount: number, usdPer1k = 0.003) {
  return Math.round(rowCount * 4 * usdPer1k * 100) / 100;
}
