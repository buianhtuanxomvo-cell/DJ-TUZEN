import { FALLBACK_COVERS, GOOGLE_SHEET_ID } from '../data/seedData';

export interface SheetFetchResult {
  headers: string[];
  rows: string[][];
}

export function fetchSheetRows(gid: string): Promise<SheetFetchResult> {
  return fetchSheetRowsWithQuery(`gid=${encodeURIComponent(gid)}`);
}

export function fetchSheetRowsByName(sheetName: string): Promise<SheetFetchResult> {
  return fetchSheetRowsWithQuery(`sheet=${encodeURIComponent(sheetName)}`);
}

interface GvizResponse {
  status?: string;
  table?: {
    cols?: Array<{ label?: string }>;
    rows?: Array<{ c?: Array<{ f?: string | null; v?: unknown } | null> }>;
  };
}

function extractSheetResult(data: GvizResponse | null): SheetFetchResult {
  if (!data || data.status === 'error' || !data.table) {
    throw new Error('Invalid sheet response');
  }

  const cols = Array.isArray(data.table.cols) ? data.table.cols : [];
  const rows = Array.isArray(data.table.rows) ? data.table.rows : [];

  const colLabels = cols.map((c) => (c?.label || '').trim());
  const hasColLabels = colLabels.some((l) => l.length > 0);
  const bodyRows = rows.map((r) => {
    const cells = Array.isArray(r?.c) ? r.c : [];
    return cells.map((cell) => {
      if (!cell) return '';
      const val = cell.f != null ? cell.f : cell.v;
      return val == null ? '' : String(val).trim();
    });
  });

  if (hasColLabels) {
    return { headers: colLabels, rows: bodyRows };
  }
  return { headers: bodyRows[0] || [], rows: bodyRows.slice(1) };
}

async function fetchSheetRowsViaFetch(sheetParam: string): Promise<SheetFetchResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10000);
  try {
    const url = `https://docs.google.com/spreadsheets/d/${GOOGLE_SHEET_ID}/gviz/tq?tqx=out:json&headers=1&${sheetParam}&_=${Date.now()}`;
    const res = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Sheet HTTP ${res.status}`);
    }
    const text = await res.text();
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start === -1 || end <= start) {
      throw new Error('Invalid sheet payload');
    }
    const parsed = JSON.parse(text.slice(start, end + 1)) as GvizResponse;
    return extractSheetResult(parsed);
  } finally {
    window.clearTimeout(timer);
  }
}

function fetchSheetRowsViaJsonp(sheetParam: string): Promise<SheetFetchResult> {
  return new Promise((resolve, reject) => {
    const cbName = `__gsheetCb_${Math.random().toString(36).slice(2, 10)}`;
    const script = document.createElement('script');
    let settled = false;

    const cleanup = () => {
      const win = window as unknown as Record<string, unknown>;
      // Replace with noop first so late-arriving cross-origin scripts never throw
      win[cbName] = () => {};
      window.setTimeout(() => {
        try {
          delete win[cbName];
        } catch {
          win[cbName] = undefined;
        }
      }, 60000);
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Timeout'));
    }, 10000);

    (window as unknown as Record<string, (resp: unknown) => void>)[cbName] = (resp: unknown) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        const result = extractSheetResult((resp as GvizResponse) || null);
        cleanup();
        resolve(result);
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    script.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      reject(new Error('Script load error'));
    };

    script.src = `https://docs.google.com/spreadsheets/d/${GOOGLE_SHEET_ID}/gviz/tq?tqx=${encodeURIComponent(
      `out:json;responseHandler:${cbName}`
    )}&headers=1&${sheetParam}&_=${Date.now()}`;

    document.head.appendChild(script);
  });
}

async function fetchSheetRowsWithQuery(sheetParam: string): Promise<SheetFetchResult> {
  try {
    return await fetchSheetRowsViaFetch(sheetParam);
  } catch (err) {
    // Only fall back to JSONP if fetch failed due to network/CORS restriction
    if (err instanceof TypeError) {
      return fetchSheetRowsViaJsonp(sheetParam);
    }
    throw err;
  }
}

export function findColIndex(headers: string[], keywords: string[], fallbackIdx: number): number {
  for (let i = 0; i < headers.length; i++) {
    const h = String(headers[i] || '').toLowerCase();
    for (let k = 0; k < keywords.length; k++) {
      if (h.includes(keywords[k])) return i;
    }
  }
  return fallbackIdx;
}

export function isPastDateText(dateText: string): boolean {
  const m = String(dateText || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return false;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d < today;
}

export function resolveCover(linkUrl: string, customCover: string | undefined, idx: number): string {
  if (customCover) return customCover;
  const ytMatch = String(linkUrl || '').match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
  );
  if (ytMatch) return `https://img.youtube.com/vi/${ytMatch[1]}/hqdefault.jpg`;
  return FALLBACK_COVERS[idx % FALLBACK_COVERS.length];
}

export interface ResolvedEmbed {
  type: 'iframe' | 'video';
  src: string;
  isYouTube?: boolean;
  muted?: boolean;
}

export function buildEmbedUrl(rawUrl: string, isAutoplayMuted = false): ResolvedEmbed | null {
  if (!rawUrl) return null;
  const url = rawUrl.trim();
  if (/facebook\.com|fb\.watch/i.test(url)) {
    return {
      type: 'iframe',
      src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
        url
      )}&show_text=false&width=720&autoplay=true${isAutoplayMuted ? '&mute=true' : '&mute=false'}`,
    };
  }
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
  );
  if (ytMatch) {
    const originParam =
      typeof window !== 'undefined' && window.location?.origin
        ? `&origin=${encodeURIComponent(window.location.origin)}`
        : '';
    return {
      type: 'iframe',
      isYouTube: true,
      src: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0&playsinline=1&enablejsapi=1${originParam}${
        isAutoplayMuted ? '&mute=1' : '&mute=0'
      }`,
    };
  }
  const ttMatch = url.match(/tiktok\.com\/.*\/video\/(\d+)/);
  if (ttMatch) {
    return {
      type: 'iframe',
      src: `https://www.tiktok.com/embed/v2/${ttMatch[1]}${
        isAutoplayMuted ? '?autoplay=1&muted=1' : '?autoplay=1&muted=0'
      }`,
    };
  }
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
    return { type: 'video', src: url, muted: Boolean(isAutoplayMuted) };
  }
  return { type: 'iframe', src: url };
}

export function formatCommentTime(ts: number): string {
  if (!ts) return 'Vừa xong';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(
    2,
    '0'
  )}/${d.getFullYear()}`;
}
