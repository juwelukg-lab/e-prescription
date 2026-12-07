import "server-only";
import { JWT } from "google-auth-library";

/**
 * Google Sheets as a small database.
 * Each table is a tab; row 1 holds column names. Columns are matched by name, so
 * extra columns added by staff are ignored and column order doesn't matter.
 * Values are written RAW so entries like "1+0+1" are never turned into formulas.
 */

const API = "https://sheets.googleapis.com/v4/spreadsheets";

let jwt: JWT | null = null;
function auth() {
  if (!jwt) {
    const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
    const key = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, "\n");
    if (!email || !key || !process.env.GOOGLE_SHEET_ID) {
      throw new Error(
        "Google Sheets is not configured. Set GOOGLE_SHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY.",
      );
    }
    jwt = new JWT({ email, key, scopes: ["https://www.googleapis.com/auth/spreadsheets"] });
  }
  return jwt;
}

async function call<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const { token } = await auth().getAccessToken();
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${API}/${process.env.GOOGLE_SHEET_ID}${path}`, {
      method: init?.method ?? "GET",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: init?.body ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
    if (res.ok) return (await res.json()) as T;
    // Back off on rate limits / transient errors.
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      await new Promise((r) => setTimeout(r, 400 * 2 ** attempt));
      continue;
    }
    throw new Error(`Google Sheets ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
}

const quote = (tab: string) => `'${tab.replace(/'/g, "''")}'`;

function colLetter(i: number) {
  let s = "";
  let n = i + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/* ---------------- spreadsheet metadata / schema ---------------- */

type Meta = { sheets: { properties: { sheetId: number; title: string } }[] };
let metaCache: Promise<Map<string, number>> | null = null;

async function sheetIds(): Promise<Map<string, number>> {
  if (!metaCache) {
    metaCache = call<Meta>("?fields=sheets.properties(sheetId,title)")
      .then((m) => new Map(m.sheets.map((s) => [s.properties.title, s.properties.sheetId])))
      .catch((e) => {
        metaCache = null;
        throw e;
      });
  }
  return metaCache;
}

/* ---------------- column types ---------------- */

export type ColType = "string" | "number" | "bool" | "json" | "date";
export type Schema<T> = { [K in keyof T]: ColType };

function decode(type: ColType, raw: unknown): unknown {
  if (raw === undefined || raw === null || raw === "") {
    if (type === "bool") return false;
    if (type === "json") return null;
    return null;
  }
  switch (type) {
    case "number": {
      const n = typeof raw === "number" ? raw : parseFloat(String(raw));
      return Number.isFinite(n) ? n : null;
    }
    case "bool":
      return raw === true || String(raw).toUpperCase() === "TRUE";
    case "json":
      try {
        return JSON.parse(String(raw));
      } catch {
        return null;
      }
    case "date": {
      const d = new Date(String(raw));
      return Number.isNaN(d.getTime()) ? null : d;
    }
    default:
      return String(raw);
  }
}

function encode(type: ColType, v: unknown): string | number | boolean {
  if (v === undefined || v === null) return "";
  switch (type) {
    case "number":
      return typeof v === "number" && Number.isFinite(v) ? v : "";
    case "bool":
      return v ? "TRUE" : "FALSE";
    case "json":
      return JSON.stringify(v);
    case "date":
      return v instanceof Date ? v.toISOString() : String(v);
    default: {
      const s = String(v);
      // Sheets caps a cell at 50k characters.
      return s.length > 49000 ? s.slice(0, 49000) : s;
    }
  }
}

/* ---------------- Table ---------------- */

type Cached<T> = { at: number; rows: T[] };
const CACHE_MS = 4000;

export class Table<T extends { id: string }> {
  private cache: Cached<T> | null = null;
  private inflight: Promise<T[]> | null = null;
  private headerPromise: Promise<string[]> | null = null;
  private readonly cols: (keyof T & string)[];

  constructor(
    readonly name: string,
    private readonly schema: Schema<T>,
  ) {
    this.cols = Object.keys(schema) as (keyof T & string)[];
  }

  /** Ensures the tab exists and has every schema column in row 1; returns the header row. */
  private headers(): Promise<string[]> {
    if (!this.headerPromise) {
      this.headerPromise = (async () => {
        const ids = await sheetIds();
        if (!ids.has(this.name)) {
          await call(":batchUpdate", {
            method: "POST",
            body: { requests: [{ addSheet: { properties: { title: this.name, gridProperties: { frozenRowCount: 1 } } } }] },
          });
          metaCache = null;
        }
        const res = await call<{ values?: string[][] }>(`/values/${encodeURIComponent(`${quote(this.name)}!1:1`)}`);
        const header = (res.values?.[0] ?? []).map((h) => String(h).trim());
        const missing = this.cols.filter((c) => !header.includes(c));
        if (missing.length) {
          const next = [...header, ...missing];
          await call(`/values/${encodeURIComponent(`${quote(this.name)}!A1`)}?valueInputOption=RAW`, {
            method: "PUT",
            body: { values: [next] },
          });
          return next;
        }
        return header;
      })().catch((e) => {
        this.headerPromise = null;
        throw e;
      });
    }
    return this.headerPromise;
  }

  private toRow(header: string[], obj: Partial<T>, base?: unknown[]): unknown[] {
    const row = base ? [...base] : header.map(() => "");
    while (row.length < header.length) row.push("");
    header.forEach((h, i) => {
      if (h in this.schema && h in obj) row[i] = encode(this.schema[h as keyof T], obj[h as keyof T]);
    });
    return row;
  }

  private invalidate() {
    this.cache = null;
  }

  /** All rows (short in-memory cache; writes on this instance invalidate it). */
  async all(): Promise<T[]> {
    if (this.cache && Date.now() - this.cache.at < CACHE_MS) return this.cache.rows;
    if (this.inflight) return this.inflight;
    this.inflight = (async () => {
      const header = await this.headers();
      const res = await call<{ values?: unknown[][] }>(
        `/values/${encodeURIComponent(quote(this.name))}?valueRenderOption=UNFORMATTED_VALUE`,
      );
      const rows = (res.values ?? []).slice(1);
      const out: T[] = [];
      for (const r of rows) {
        const obj: Record<string, unknown> = {};
        header.forEach((h, i) => {
          if (h in this.schema) obj[h] = decode(this.schema[h as keyof T], r[i]);
        });
        if (obj.id) out.push(obj as T);
      }
      this.cache = { at: Date.now(), rows: out };
      return out;
    })().finally(() => {
      this.inflight = null;
    });
    return this.inflight;
  }

  async get(id: string): Promise<T | null> {
    return (await this.all()).find((r) => r.id === id) ?? null;
  }

  async insert(...items: T[]): Promise<void> {
    if (!items.length) return;
    const header = await this.headers();
    await call(
      `/values/${encodeURIComponent(quote(this.name))}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      { method: "POST", body: { values: items.map((it) => this.toRow(header, it)) } },
    );
    this.invalidate();
  }

  /** Finds the sheet row (1-based) of each id by reading the id column fresh. */
  private async rowNumbers(): Promise<Map<string, number>> {
    const header = await this.headers();
    const col = colLetter(header.indexOf("id"));
    const res = await call<{ values?: unknown[][] }>(
      `/values/${encodeURIComponent(`${quote(this.name)}!${col}:${col}`)}?valueRenderOption=UNFORMATTED_VALUE`,
    );
    const map = new Map<string, number>();
    (res.values ?? []).forEach((r, i) => {
      if (i > 0 && r[0]) map.set(String(r[0]), i + 1);
    });
    return map;
  }

  /** Updates several rows in one call. Fields not in `patch` keep their stored value. */
  async updateMany(patches: { id: string; patch: Partial<T> }[]): Promise<void> {
    if (!patches.length) return;
    const header = await this.headers();
    const rows = await this.rowNumbers();
    const current = new Map((await this.all()).map((r) => [r.id, r]));
    const lastCol = colLetter(header.length - 1);
    const data = patches.flatMap(({ id, patch }) => {
      const rowNo = rows.get(id);
      const existing = current.get(id);
      if (!rowNo || !existing) return [];
      const merged = { ...existing, ...patch };
      return [{ range: `${quote(this.name)}!A${rowNo}:${lastCol}${rowNo}`, values: [this.toRow(header, merged)] }];
    });
    if (data.length) {
      await call("/values:batchUpdate", { method: "POST", body: { valueInputOption: "RAW", data } });
    }
    this.invalidate();
  }

  async update(id: string, patch: Partial<T>) {
    await this.updateMany([{ id, patch }]);
  }

  async remove(id: string): Promise<void> {
    const rowNo = (await this.rowNumbers()).get(id);
    if (!rowNo) return;
    const sheetId = (await sheetIds()).get(this.name);
    await call(":batchUpdate", {
      method: "POST",
      body: {
        requests: [{ deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: rowNo - 1, endIndex: rowNo } } }],
      },
    });
    this.invalidate();
  }

  async removeWhere(pred: (row: T) => boolean): Promise<void> {
    const ids = new Set((await this.all()).filter(pred).map((r) => r.id));
    if (!ids.size) return;
    const rows = await this.rowNumbers();
    const sheetId = (await sheetIds()).get(this.name);
    // Delete bottom-up so earlier deletions don't shift later row numbers.
    const nums = [...ids].map((id) => rows.get(id)).filter((n): n is number => !!n).sort((a, b) => b - a);
    await call(":batchUpdate", {
      method: "POST",
      body: {
        requests: nums.map((n) => ({ deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: n - 1, endIndex: n } } })),
      },
    });
    this.invalidate();
  }
}

export function newId() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 20);
}
