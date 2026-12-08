import { SHEET_GIDS } from '../data/seedData';
import type {
  HighlightVideo,
  IntroComment,
  SheetTabInfo,
  SpreadsheetMetaInfo,
  VideoCommentsMap,
} from '../types/nightlife';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const DEFAULT_COMMENTS_TAB_TITLE = 'Bình luận';

export class SheetsApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match) return match[1];
  return trimmed;
}

function columnIndexToLetter(colIndex: number): string {
  let n = colIndex + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result || 'A';
}

function quoteSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

async function sheetsFetch<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const text = await res.text();
  let json: unknown = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = {};
  }
  if (!res.ok) {
    const errObj = json as { error?: { message?: string } };
    const message = errObj?.error?.message || `Google Sheets API error (${res.status})`;
    throw new SheetsApiError(res.status, message);
  }
  return json as T;
}

export async function fetchSpreadsheetMeta(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetaInfo> {
  const data = await sheetsFetch<{
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string; index?: number } }>;
  }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(
      spreadsheetId
    )}?fields=properties.title,sheets.properties(sheetId,title,index)`,
    accessToken
  );

  const tabs: SheetTabInfo[] = (data.sheets || [])
    .map((s) => ({
      sheetId: Number(s.properties?.sheetId ?? 0),
      title: String(s.properties?.title || ''),
      index: Number(s.properties?.index ?? 0),
    }))
    .filter((t) => t.title.length > 0);

  const videosGidNum = Number(SHEET_GIDS.videos);
  const videoTab =
    tabs.find((t) => t.sheetId === videosGidNum) ||
    tabs.find((t) => /video|highlight/i.test(t.title)) ||
    tabs[0] ||
    null;

  const commentsTab =
    tabs.find((t) => /bình luận|binh luan|comment/i.test(t.title)) || null;

  return {
    spreadsheetId,
    title: String(data.properties?.title || 'Google Trang tính'),
    videoTabTitle: videoTab ? videoTab.title : null,
    commentsTabTitle: commentsTab ? commentsTab.title : null,
    tabs,
  };
}

export async function ensureCommentsTab(
  accessToken: string,
  meta: SpreadsheetMetaInfo
): Promise<string> {
  if (meta.commentsTabTitle) return meta.commentsTabTitle;

  const targetTitle = DEFAULT_COMMENTS_TAB_TITLE;
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(meta.spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            addSheet: {
              properties: {
                title: targetTitle,
              },
            },
          },
        ],
      }),
    }
  );

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(meta.spreadsheetId)}/values/${encodeURIComponent(
      `${quoteSheetTitle(targetTitle)}!A1:G1`
    )}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [['ID', 'Nguồn', 'Video ID', 'Người gửi', 'Nội dung', 'Lượt thích', 'Thời gian']],
      }),
    }
  );

  return targetTitle;
}

function findCommentCol(headers: string[], keywords: string[], fallbackIdx: number): number {
  for (let i = 0; i < headers.length; i++) {
    const h = String(headers[i] || '').trim().toLowerCase();
    if (!h) continue;
    for (let k = 0; k < keywords.length; k++) {
      if (h.includes(keywords[k])) return i;
    }
  }
  return fallbackIdx;
}

export function parseSheetCommentRows(
  rows: string[][],
  videos: HighlightVideo[] = [],
  headers: string[] = []
): { introComments: IntroComment[]; videoComments: VideoCommentsMap } {
  const introComments: IntroComment[] = [];
  const videoComments: VideoCommentsMap = {};

  const hasHeaders = headers.length > 0;
  const exactIdIdx = headers.findIndex((h) => String(h || '').trim().toLowerCase() === 'id');
  const idCol = exactIdIdx !== -1 ? exactIdIdx : 0;
  const rawSourceCol = hasHeaders ? findCommentCol(headers, ['nguồn', 'source'], 1) : 1;
  const sourceCol = rawSourceCol === idCol && headers.length > 1 ? 1 : rawSourceCol;
  const videoIdCol = hasHeaders ? findCommentCol(headers, ['video id', 'videoid'], 2) : 2;
  const nameCol = hasHeaders ? findCommentCol(headers, ['người gửi', 'tên', 'name'], 3) : 3;
  const textCol = hasHeaders ? findCommentCol(headers, ['nội dung', 'bình luận', 'comment', 'text'], 4) : 4;
  const likesCol = hasHeaders ? findCommentCol(headers, ['lượt thích', 'số tim', 'like', 'tim'], 5) : 5;
  const timeCol = hasHeaders ? findCommentCol(headers, ['thời gian', 'time', 'created'], 6) : 6;
  const statusCol = hasHeaders ? findCommentCol(headers, ['trạng thái', 'status', 'hiển thị'], 7) : 7;

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] || [];
    const statusText = String(r[statusCol] || '').trim();
    if (
      statusText &&
      /^(ẩn|hide|hidden|xóa|xoá|đã xóa|đã xoá|delete|deleted|off|spam|chờ duyệt|0)$/i.test(
        statusText
      )
    ) {
      continue;
    }

    const source = String(r[sourceCol] || '').trim();
    let videoId = String(r[videoIdCol] || '').trim();
    const name = String(r[nameCol] || '').trim() || 'Khách hàng';
    const text = String(r[textCol] || '').trim();
    const likes = parseInt(String(r[likesCol] || '0').replace(/[^\d]/g, ''), 10) || 0;
    const rawTime = String(r[timeCol] || '').trim();
    const parsedTime = rawTime ? Date.parse(rawTime) : NaN;
    const createdAt = Number.isFinite(parsedTime) ? parsedTime : Date.now() - i * 1000;
    const rawId = String(r[idCol] || '').trim();
    const id = rawId || `sheet_cmt_${i}_${name.slice(0, 6)}_${text.length}`;

    if (!text) continue;

    if (!videoId && source && !/nhận xét nhanh|intro/i.test(source) && videos.length > 0) {
      const normalizedSource = source.toLowerCase();
      const matched = videos.find(
        (v) =>
          v.title.trim().toLowerCase() === normalizedSource ||
          v.link.trim().toLowerCase() === normalizedSource ||
          v.id.trim().toLowerCase() === normalizedSource
      );
      if (matched) {
        videoId = matched.id;
      }
    }

    const initials =
      name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => (w[0] ? w[0].toUpperCase() : ''))
        .join('') || 'KH';

    const comment: IntroComment = {
      id,
      name,
      initials,
      text,
      createdAt,
      likes,
      liked: false,
    };

    if (videoId && !/nhận xét nhanh|intro/i.test(source)) {
      if (!videoComments[videoId]) videoComments[videoId] = [];
      videoComments[videoId].push(comment);
    } else {
      introComments.push(comment);
    }
  }

  introComments.reverse();
  Object.keys(videoComments).forEach((vid) => {
    videoComments[vid].reverse();
  });

  return { introComments, videoComments };
}

export async function loadCommentsFromSheet(
  accessToken: string,
  spreadsheetId: string,
  commentsTabTitle: string,
  videos: HighlightVideo[] = []
): Promise<{ introComments: IntroComment[]; videoComments: VideoCommentsMap }> {
  const data = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${quoteSheetTitle(commentsTabTitle)}!A1:H1000`
    )}`,
    accessToken
  );

  const values = data.values || [];
  const headers = values[0] || [];
  const bodyRows = values.slice(1);
  return parseSheetCommentRows(bodyRows, videos, headers);
}

export async function appendCommentToSheet(
  accessToken: string,
  spreadsheetId: string,
  commentsTabTitle: string,
  comment: IntroComment,
  sourceLabel: string,
  videoId: string
): Promise<void> {
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${quoteSheetTitle(commentsTabTitle)}!A:G`
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [
          [
            comment.id,
            sourceLabel,
            videoId,
            comment.name,
            comment.text,
            comment.likes || 0,
            new Date(comment.createdAt).toISOString(),
          ],
        ],
      }),
    }
  );
}

export async function updateCommentLikesInSheet(
  accessToken: string,
  spreadsheetId: string,
  commentsTabTitle: string,
  commentId: string,
  likes: number
): Promise<void> {
  const data = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${quoteSheetTitle(commentsTabTitle)}!A1:A1000`
    )}`,
    accessToken
  );

  const rows = data.values || [];
  let matchedRowNumber = -1;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i]?.[0] || '').trim() === commentId) {
      matchedRowNumber = i + 1;
      break;
    }
  }

  if (matchedRowNumber === -1) return;

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${quoteSheetTitle(commentsTabTitle)}!F${matchedRowNumber}`
    )}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [[likes]],
      }),
    }
  );
}

export async function deleteCommentFromSheet(
  accessToken: string,
  spreadsheetId: string,
  commentsTabTitle: string,
  commentId: string,
  knownSheetId?: number
): Promise<void> {
  const data = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${quoteSheetTitle(commentsTabTitle)}!A1:H1000`
    )}`,
    accessToken
  );

  const rows = data.values || [];
  let matchedRowIndex = -1;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i]?.[0] || '').trim() === commentId) {
      matchedRowIndex = i;
      break;
    }
  }

  if (matchedRowIndex === -1) return;

  let targetSheetId = knownSheetId;
  if (typeof targetSheetId !== 'number') {
    const freshMeta = await fetchSpreadsheetMeta(accessToken, spreadsheetId);
    targetSheetId = freshMeta.tabs.find((t) => t.title === commentsTabTitle)?.sheetId;
  }

  if (typeof targetSheetId === 'number') {
    await sheetsFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              deleteDimension: {
                range: {
                  sheetId: targetSheetId,
                  dimension: 'ROWS',
                  startIndex: matchedRowIndex,
                  endIndex: matchedRowIndex + 1,
                },
              },
            },
          ],
        }),
      }
    );
    return;
  }

  const matchedRowNumber = matchedRowIndex + 1;
  const batchData: Array<{ range: string; values: unknown[][] }> = [];
  if (!String(rows[0]?.[7] || '').trim()) {
    batchData.push({
      range: `${quoteSheetTitle(commentsTabTitle)}!H1`,
      values: [['Trạng thái']],
    });
  }
  batchData.push({
    range: `${quoteSheetTitle(commentsTabTitle)}!H${matchedRowNumber}`,
    values: [['Đã xoá']],
  });

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: batchData,
      }),
    }
  );
}

export function formatVideoCommentsSummary(comments: IntroComment[]): string {
  if (!comments || comments.length === 0) return '';
  return comments
    .slice(0, 15)
    .map((c) => `${c.name}: ${c.text}`)
    .join('\n');
}

export async function syncVideoRowStatsToSheet(
  accessToken: string,
  spreadsheetId: string,
  videoTabTitle: string,
  video: HighlightVideo,
  totalViews: number,
  totalLikes: number,
  commentsSummary?: string
): Promise<boolean> {
  const data = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${quoteSheetTitle(videoTabTitle)}!A1:I300`
    )}`,
    accessToken
  );

  const rows = data.values || [];
  if (rows.length === 0) return false;

  const headers = (rows[0] || []).map((h) => String(h || '').toLowerCase());
  const findCol = (keywords: string[], fallbackIdx: number) => {
    for (let i = 0; i < headers.length; i++) {
      if (keywords.some((k) => headers[i].includes(k))) return i;
    }
    return fallbackIdx;
  };

  const titleCol = findCol(['tiêu đề', 'tên', 'title'], 0);
  const linkCol = findCol(['link', 'url', 'đường dẫn'], 2);
  const viewsCol = findCol(['lượt xem', 'view'], 3);
  const likesCol = findCol(['số tim', 'lượt thích', 'tim', 'like', 'thích'], 4);
  const existingCommentsCol = findCol(['bình luận', 'nhận xét', 'comment'], -1);
  const lastHeaderCol = rows[0].reduce((maxIdx, cell, idx) => {
    return String(cell || '').trim() ? idx : maxIdx;
  }, 4);
  const commentsCol = existingCommentsCol !== -1 ? existingCommentsCol : lastHeaderCol + 1;

  let matchedRowNumber = -1;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const rowLink = String(r[linkCol] || '').trim();
    const rowTitle = String(r[titleCol] || '').trim();
    if ((video.link && rowLink === video.link) || (video.title && rowTitle === video.title)) {
      matchedRowNumber = i + 1;
      break;
    }
  }

  const viewsColLetter = columnIndexToLetter(viewsCol);
  const likesColLetter = columnIndexToLetter(likesCol);
  const commentsColLetter = columnIndexToLetter(commentsCol);

  if (matchedRowNumber === -1) {
    const rowLen = Math.max(6, commentsCol + 1);
    const newRow = Array.from({ length: rowLen }, () => '');
    newRow[titleCol] = video.title;
    newRow[1] = video.desc;
    newRow[linkCol] = video.link;
    newRow[viewsCol] = String(totalViews);
    newRow[likesCol] = String(totalLikes);
    if (commentsSummary !== undefined) {
      newRow[commentsCol] = commentsSummary;
    }

    const endColLetter = columnIndexToLetter(rowLen - 1);
    await sheetsFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
        `${quoteSheetTitle(videoTabTitle)}!A:${endColLetter}`
      )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ values: [newRow] }),
      }
    );
    return true;
  }

  const batchData: Array<{ range: string; values: unknown[][] }> = [
    {
      range: `${quoteSheetTitle(videoTabTitle)}!${viewsColLetter}${matchedRowNumber}`,
      values: [[totalViews]],
    },
    {
      range: `${quoteSheetTitle(videoTabTitle)}!${likesColLetter}${matchedRowNumber}`,
      values: [[totalLikes]],
    },
  ];

  if (commentsSummary !== undefined) {
    if (!rows[0]?.[commentsCol]) {
      batchData.push({
        range: `${quoteSheetTitle(videoTabTitle)}!${commentsColLetter}1`,
        values: [['Bình luận']],
      });
    }
    batchData.push({
      range: `${quoteSheetTitle(videoTabTitle)}!${commentsColLetter}${matchedRowNumber}`,
      values: [[commentsSummary]],
    });
  }

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: batchData,
      }),
    }
  );
  return true;
}

export async function createNewTrackingSpreadsheet(
  accessToken: string,
  initialVideos: HighlightVideo[],
  videoComments: VideoCommentsMap = {}
): Promise<SpreadsheetMetaInfo> {
  const created = await sheetsFetch<{ spreadsheetId: string; properties?: { title?: string } }>(
    SHEETS_API_BASE,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        properties: { title: 'DJ TUZEN - Thống kê Video & Bình luận' },
        sheets: [
          { properties: { title: 'Video Highlight', index: 0 } },
          { properties: { title: DEFAULT_COMMENTS_TAB_TITLE, index: 1 } },
        ],
      }),
    }
  );

  const videoRows = [
    ['Tên video', 'Mô tả', 'Link', 'Tag', 'Thời lượng', 'Lượt xem', 'Lượt thích', 'Ảnh bìa', 'Bình luận'],
    ...initialVideos.map((v) => [
      v.title,
      v.desc,
      v.link,
      v.tag,
      v.duration,
      v.baseViews,
      v.baseLikes,
      v.cover,
      formatVideoCommentsSummary(videoComments[v.id] || []),
    ]),
  ];

  const commentHeader = [['ID', 'Nguồn', 'Video ID', 'Người gửi', 'Nội dung', 'Lượt thích', 'Thời gian']];

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(created.spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: `${quoteSheetTitle('Video Highlight')}!A1:I${videoRows.length}`, values: videoRows },
          { range: `${quoteSheetTitle(DEFAULT_COMMENTS_TAB_TITLE)}!A1:G1`, values: commentHeader },
        ],
      }),
    }
  );

  return fetchSpreadsheetMeta(accessToken, created.spreadsheetId);
}
