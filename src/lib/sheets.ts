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
    if ((res.status === 429 || res.status >= 500) && attempt < 5) {
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt + Math.random() * 300));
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

/* ---------------- Snapshot of every table ----------------
 * Google allows ~60 read requests per minute. Instead of one read per tab, all tabs are
 * fetched in a single batchGet and shared by every request for SNAPSHOT_MS. Writes made
 * by this server clear the snapshot immediately.
 * Large, rarely edited tabs (the medicine formulary) pass `cacheMs` and are kept out of
 * that batch: they are read on their own and cached for longer.
 */

const SNAPSHOT_MS = 5000;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const registry: Table<any>[] = [];

type TabData = { header: string[]; rows: unknown[][] };
type Snapshot = { at: number; tabs: Map<string, TabData> };

let snapshot: Snapshot | null = null;
let loading: Promise<Snapshot> | null = null;
let tabsReady: Promise<void> | null = null;

/** Once per server instance: create missing tabs and add missing header columns. */
function ensureTabs(): Promise<void> {
  if (!tabsReady) {
    tabsReady = (async () => {
      const ids = await sheetIds();
      const missingTabs = registry.filter((t) => !ids.has(t.name));
      if (missingTabs.length) {
        await call(":batchUpdate", {
          method: "POST",
          body: {
            requests: missingTabs.map((t) => ({
              addSheet: { properties: { title: t.name, gridProperties: { frozenRowCount: 1 } } },
            })),
          },
        });
        metaCache = null;
      }
      const ranges = registry.map((t) => `ranges=${encodeURIComponent(`${quote(t.name)}!1:1`)}`).join("&");
      const res = await call<{ valueRanges: { values?: unknown[][] }[] }>(`/values:batchGet?${ranges}`);
      const data: { range: string; values: unknown[][] }[] = [];
      registry.forEach((t, i) => {
        const header = (res.valueRanges[i]?.values?.[0] ?? []).map((h) => String(h).trim());
        const missing = t.columns.filter((c) => !header.includes(c));
        if (missing.length) data.push({ range: `${quote(t.name)}!A1`, values: [[...header, ...missing]] });
      });
      if (data.length) await call("/values:batchUpdate", { method: "POST", body: { valueInputOption: "RAW", data } });
    })().catch((e) => {
      tabsReady = null;
      throw e;
    });
  }
  return tabsReady;
}

async function load(fresh = false): Promise<Snapshot> {
  if (!fresh && snapshot && Date.now() - snapshot.at < SNAPSHOT_MS) return snapshot;
  if (loading) return loading;
  loading = (async () => {
    await ensureTabs();
    const shared = registry.filter((t) => !t.cacheMs);
    const ranges = shared.map((t) => `ranges=${encodeURIComponent(quote(t.name))}`).join("&");
    const res = await call<{ valueRanges: { values?: unknown[][] }[] }>(
      `/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&${ranges}`,
    );
    const tabs = new Map<string, TabData>();
    shared.forEach((t, i) => {
      const values = res.valueRanges[i]?.values ?? [];
      tabs.set(t.name, { header: (values[0] ?? []).map((h) => String(h).trim()), rows: values.slice(1) });
    });
    snapshot = { at: Date.now(), tabs };
    return snapshot;
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function invalidate() {
  snapshot = null;
}

/* ---------------- Table ---------------- */

export class Table<T extends { id: string }> {
  readonly columns: (keyof T & string)[];
  private decoded: { from: TabData; rows: T[] } | null = null;
  private own: { at: number; data: TabData } | null = null;
  private ownLoading: Promise<TabData> | null = null;

  constructor(
    readonly name: string,
    private readonly schema: Schema<T>,
    /** When set, this tab is read separately from the shared snapshot and cached this long. */
    readonly cacheMs?: number,
  ) {
    this.columns = Object.keys(schema) as (keyof T & string)[];
    registry.push(this);
  }

  private async tab(fresh = false): Promise<TabData> {
    if (!this.cacheMs) return (await load(fresh)).tabs.get(this.name) ?? { header: [], rows: [] };
    if (!fresh && this.own && Date.now() - this.own.at < this.cacheMs) return this.own.data;
    if (this.ownLoading) return this.ownLoading;
    this.ownLoading = (async () => {
      await ensureTabs();
      const res = await call<{ values?: unknown[][] }>(
        `/values/${encodeURIComponent(quote(this.name))}?valueRenderOption=UNFORMATTED_VALUE`,
      );
      const values = res.values ?? [];
      const data = { header: (values[0] ?? []).map((h) => String(h).trim()), rows: values.slice(1) };
      this.own = { at: Date.now(), data };
      return data;
    })().finally(() => {
      this.ownLoading = null;
    });
    return this.ownLoading;
  }

  private invalidate() {
    if (this.cacheMs) this.own = null;
    else invalidate();
  }

  private toRow(header: string[], obj: Partial<T>): unknown[] {
    return header.map((h) =>
      h in this.schema && h in obj ? encode(this.schema[h as keyof T], obj[h as keyof T]) : "",
    );
  }

  /** All rows from the shared snapshot (at most a few seconds old). */
  async all(fresh = false): Promise<T[]> {
    const data = await this.tab(fresh);
    if (this.decoded?.from === data) return this.decoded.rows;
    const out: T[] = [];
    for (const r of data.rows) {
      const obj: Record<string, unknown> = {};
      data.header.forEach((h, i) => {
        if (h in this.schema) obj[h] = decode(this.schema[h as keyof T], r[i]);
      });
      if (obj.id) out.push(obj as T);
    }
    this.decoded = { from: data, rows: out };
    return out;
  }

  /** One row by id. On a miss, re-reads once in case another server just wrote it. */
  async get(id: string): Promise<T | null> {
    const hit = (await this.all()).find((r) => r.id === id);
    if (hit) return hit;
    return (await this.all(true)).find((r) => r.id === id) ?? null;
  }

  private async header(): Promise<string[]> {
    const data = await this.tab();
    return data.header.length ? data.header : this.columns;
  }

  async insert(...items: T[]): Promise<void> {
    if (!items.length) return;
    const header = await this.header();
    await call(
      `/values/${encodeURIComponent(quote(this.name))}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      { method: "POST", body: { values: items.map((it) => this.toRow(header, it)) } },
    );
    this.invalidate();
  }

  /** Current sheet row number (1-based) of each id, read fresh so concurrent edits can't shift rows. */
  private async rowNumbers(header: string[]): Promise<Map<string, number>> {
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
    const header = await this.header();
    const [rows, current] = await Promise.all([this.rowNumbers(header), this.all(true)]);
    const byId = new Map(current.map((r) => [r.id, r]));
    const lastCol = colLetter(header.length - 1);
    const data = patches.flatMap(({ id, patch }) => {
      const rowNo = rows.get(id);
      const existing = byId.get(id);
      if (!rowNo || !existing) return [];
      return [{ range: `${quote(this.name)}!A${rowNo}:${lastCol}${rowNo}`, values: [this.toRow(header, { ...existing, ...patch })] }];
    });
    if (data.length) await call("/values:batchUpdate", { method: "POST", body: { valueInputOption: "RAW", data } });
    this.invalidate();
  }

  async update(id: string, patch: Partial<T>) {
    await this.updateMany([{ id, patch }]);
  }

  async remove(id: string): Promise<void> {
    await this.removeWhere((r) => r.id === id);
  }

  async removeWhere(pred: (row: T) => boolean): Promise<void> {
    const ids = new Set((await this.all(true)).filter(pred).map((r) => r.id));
    if (!ids.size) return;
    const rows = await this.rowNumbers(await this.header());
    const sheetId = (await sheetIds()).get(this.name);
    // Delete bottom-up so earlier deletions don't shift later row numbers.
    const nums = [...ids].map((id) => rows.get(id)).filter((n): n is number => !!n).sort((a, b) => b - a);
    if (!nums.length) return;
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
