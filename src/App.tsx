import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BookingAndIntroSection } from './components/BookingAndIntroSection';
import { EquipmentSection } from './components/EquipmentSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { ScheduleSection } from './components/ScheduleSection';
import { SheetsSyncModal } from './components/SheetsSyncModal';
import { VideoHighlightSection } from './components/VideoHighlightSection';
import { AllVideosModal, VideoPreviewModal } from './components/VideoModals';
import {
  BOOKING_WEBHOOK_URL,
  GOOGLE_SHEET_ID,
  INITIAL_RENTALS,
  INITIAL_SHOWS,
  INITIAL_VIDEOS,
  SHEET_GIDS,
} from './data/seedData';
import type {
  HighlightVideo,
  IntroComment,
  RentalItem,
  ServiceSelection,
  ShowItem,
  SpreadsheetMetaInfo,
  VideoCommentsMap,
  VideoStatsMap,
} from './types/nightlife';
import { getAccessToken, googleSignIn, initAuth, logout } from './utils/googleAuth';
import {
  appendCommentToSheet,
  createNewTrackingSpreadsheet,
  deleteCommentFromSheet,
  ensureCommentsTab,
  fetchSpreadsheetMeta,
  formatVideoCommentsSummary,
  loadCommentsFromSheet,
  parseSheetCommentRows,
  SheetsApiError,
  syncVideoRowStatsToSheet,
  updateCommentLikesInSheet,
} from './utils/googleSheetsSync';
import {
  fetchSheetRows,
  fetchSheetRowsByName,
  findColIndex,
  isPastDateText,
  resolveCover,
} from './utils/sheets';

const VIDEO_STATS_STORAGE_KEY = 'dj_tuzen_video_stats_v1';
const INTRO_COMMENTS_STORAGE_KEY = 'dj_tuzen_intro_comments_v1';
const VIDEO_COMMENTS_STORAGE_KEY = 'dj_tuzen_video_comments_v1';
const SYNCED_COMMENT_IDS_STORAGE_KEY = 'dj_tuzen_synced_comment_ids_v1';
const OWNED_COMMENT_IDS_STORAGE_KEY = 'dj_tuzen_owned_comment_ids_v1';
const LIKED_COMMENT_IDS_STORAGE_KEY = 'dj_tuzen_liked_comment_ids_v1';
const DELETED_COMMENT_IDS_STORAGE_KEY = 'dj_tuzen_deleted_comment_ids_v1';
const TARGET_SHEET_ID_STORAGE_KEY = 'dj_tuzen_target_sheet_id_v1';

function loadIdSet(storageKey: string): Set<string> {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) || '[]');
    return Array.isArray(parsed) ? new Set(parsed.map((x) => String(x))) : new Set();
  } catch {
    return new Set();
  }
}

function saveIdSet(storageKey: string, ids: Set<string>) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore storage errors
  }
}

function loadVideoStats(): VideoStatsMap {
  try {
    const parsed = JSON.parse(localStorage.getItem(VIDEO_STATS_STORAGE_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object') return {};
    const normalized: VideoStatsMap = {};
    for (const [vid, entry] of Object.entries(parsed as Record<string, { liked?: boolean }>)) {
      if (entry && typeof entry === 'object' && entry.liked) {
        normalized[vid] = { views: 0, liked: true, likeOffset: 0 };
      }
    }
    return normalized;
  } catch {
    return {};
  }
}

function loadIntroComments(): IntroComment[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(INTRO_COMMENTS_STORAGE_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    const ownedIds = loadIdSet(OWNED_COMMENT_IDS_STORAGE_KEY);
    const likedIds = loadIdSet(LIKED_COMMENT_IDS_STORAGE_KEY);
    const deletedIds = loadIdSet(DELETED_COMMENT_IDS_STORAGE_KEY);
    return parsed
      .filter((c) => c && c.id && !deletedIds.has(c.id))
      .map((c) => ({
        ...c,
        liked: Boolean(c.liked || likedIds.has(c.id)),
        isOwn: Boolean(c.isOwn || ownedIds.has(c.id)),
      }));
  } catch {
    return [];
  }
}

function loadVideoComments(): VideoCommentsMap {
  try {
    const parsed = JSON.parse(localStorage.getItem(VIDEO_COMMENTS_STORAGE_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object') return {};
    const ownedIds = loadIdSet(OWNED_COMMENT_IDS_STORAGE_KEY);
    const likedIds = loadIdSet(LIKED_COMMENT_IDS_STORAGE_KEY);
    const deletedIds = loadIdSet(DELETED_COMMENT_IDS_STORAGE_KEY);
    const result: VideoCommentsMap = {};
    for (const [vid, list] of Object.entries(parsed as Record<string, IntroComment[]>)) {
      if (!Array.isArray(list)) continue;
      result[vid] = list
        .filter((c) => c && c.id && !deletedIds.has(c.id))
        .map((c) => ({
          ...c,
          liked: Boolean(c.liked || likedIds.has(c.id)),
          isOwn: Boolean(c.isOwn || ownedIds.has(c.id)),
        }));
    }
    return result;
  } catch {
    return {};
  }
}

function loadSyncedCommentIds(): Set<string> {
  return loadIdSet(SYNCED_COMMENT_IDS_STORAGE_KEY);
}

function saveSyncedCommentIds(ids: Set<string>) {
  saveIdSet(SYNCED_COMMENT_IDS_STORAGE_KEY, ids);
}

function loadTargetSheetId(): string {
  try {
    return localStorage.getItem(TARGET_SHEET_ID_STORAGE_KEY) || GOOGLE_SHEET_ID;
  } catch {
    return GOOGLE_SHEET_ID;
  }
}

function mergeCommentsLists(primary: IntroComment[], secondary: IntroComment[]): IntroComment[] {
  const seen = new Set<string>();
  const merged: IntroComment[] = [];
  for (const item of [...primary, ...secondary]) {
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  return merged.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

function reconcileCommentsWithSheet(
  prevList: IntroComment[],
  sheetList: IntroComment[],
  previouslySynced: Set<string>,
  ownedIds: Set<string>,
  likedIds: Set<string>,
  deletedIds: Set<string>
): IntroComment[] {
  const prevMap = new Map<string, IntroComment>();
  for (const item of prevList) {
    if (item?.id && !deletedIds.has(item.id)) prevMap.set(item.id, item);
  }

  const sheetIds = new Set<string>();
  const merged: IntroComment[] = [];

  for (const sItem of sheetList) {
    if (!sItem?.id || deletedIds.has(sItem.id)) continue;
    sheetIds.add(sItem.id);
    const prevItem = prevMap.get(sItem.id);
    merged.push({
      ...sItem,
      liked: Boolean(prevItem?.liked || likedIds.has(sItem.id)),
      isOwn: Boolean(prevItem?.isOwn || ownedIds.has(sItem.id)),
    });
  }

  const now = Date.now();
  for (const pItem of prevList) {
    if (!pItem?.id || deletedIds.has(pItem.id) || sheetIds.has(pItem.id)) continue;
    const ageMs = now - (Number(pItem.createdAt) || 0);
    if (!previouslySynced.has(pItem.id) && ageMs >= 0 && ageMs < 120000) {
      merged.push({
        ...pItem,
        liked: Boolean(pItem.liked || likedIds.has(pItem.id)),
        isOwn: Boolean(pItem.isOwn || ownedIds.has(pItem.id)),
      });
    }
  }

  return merged.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

function pushToSheetWebhook(payload: Record<string, unknown>) {
  try {
    fetch(BOOKING_WEBHOOK_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    }).catch(() => {});
  } catch {
    // ignore webhook errors
  }
}

function createCommentObject(name: string, text: string, prefix: string): IntroComment {
  const initials =
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => (w[0] ? w[0].toUpperCase() : ''))
      .join('') || 'KH';

  return {
    id: `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    initials,
    text,
    createdAt: Date.now(),
    likes: 0,
    liked: false,
    isOwn: true,
  };
}

export default function App() {
  const [shows, setShows] = useState<ShowItem[]>(INITIAL_SHOWS);
  const [rentals, setRentals] = useState<RentalItem[]>(INITIAL_RENTALS);
  const [videos, setVideos] = useState<HighlightVideo[]>(INITIAL_VIDEOS);

  const [videoStats, setVideoStats] = useState<VideoStatsMap>(() => loadVideoStats());
  const [introComments, setIntroComments] = useState<IntroComment[]>(() => loadIntroComments());
  const [videoComments, setVideoComments] = useState<VideoCommentsMap>(() => loadVideoComments());

  const [inlinePlayingId, setInlinePlayingId] = useState<string | null>(
    () => INITIAL_VIDEOS[0]?.id ?? null
  );
  const [isInlineMusicPlaying, setIsInlineMusicPlaying] = useState(false);
  const [isModalMusicPlaying, setIsModalMusicPlaying] = useState(false);
  const [isAutoplayMuted, setIsAutoplayMuted] = useState<boolean>(false);
  const userInteractedWithVideoRef = useRef(false);
  const [modalVideoId, setModalVideoId] = useState<string | null>(null);
  const [focusCommentTrigger, setFocusCommentTrigger] = useState(0);
  const [allVideosOpen, setAllVideosOpen] = useState(false);

  const [services, setServices] = useState<ServiceSelection>({
    dj: true,
    smoke: false,
    deck: false,
  });

  // Google Sheets OAuth & auto-sync state
  const [isGoogleAuthenticated, setIsGoogleAuthenticated] = useState(false);
  const [isGoogleLoggingIn, setIsGoogleLoggingIn] = useState(false);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(false);
  const [targetSheetId, setTargetSheetId] = useState<string>(() => loadTargetSheetId());
  const [spreadsheetMeta, setSpreadsheetMeta] = useState<SpreadsheetMetaInfo | null>(null);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncError, setSyncError] = useState('');

  // Latest state refs for serialized async Google Sheets operations
  const videosRef = useRef(videos);
  videosRef.current = videos;
  const videoStatsRef = useRef(videoStats);
  videoStatsRef.current = videoStats;
  const introCommentsRef = useRef(introComments);
  introCommentsRef.current = introComments;
  const videoCommentsRef = useRef(videoComments);
  videoCommentsRef.current = videoComments;
  const autoSyncRef = useRef(autoSyncEnabled);
  autoSyncRef.current = autoSyncEnabled;
  const metaRef = useRef(spreadsheetMeta);
  metaRef.current = spreadsheetMeta;
  const syncedCommentIdsRef = useRef<Set<string>>(loadSyncedCommentIds());
  const ownedCommentIdsRef = useRef<Set<string>>(loadIdSet(OWNED_COMMENT_IDS_STORAGE_KEY));
  const likedCommentIdsRef = useRef<Set<string>>(loadIdSet(LIKED_COMMENT_IDS_STORAGE_KEY));
  const deletedCommentIdsRef = useRef<Set<string>>(loadIdSet(DELETED_COMMENT_IDS_STORAGE_KEY));
  const syncQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    try {
      localStorage.setItem(VIDEO_STATS_STORAGE_KEY, JSON.stringify(videoStats));
    } catch {
      // ignore storage errors
    }
  }, [videoStats]);

  useEffect(() => {
    try {
      localStorage.setItem(INTRO_COMMENTS_STORAGE_KEY, JSON.stringify(introComments));
    } catch {
      // ignore storage errors
    }
  }, [introComments]);

  useEffect(() => {
    try {
      localStorage.setItem(VIDEO_COMMENTS_STORAGE_KEY, JSON.stringify(videoComments));
    } catch {
      // ignore storage errors
    }
  }, [videoComments]);

  useEffect(() => {
    try {
      localStorage.setItem(TARGET_SHEET_ID_STORAGE_KEY, targetSheetId);
    } catch {
      // ignore storage errors
    }
  }, [targetSheetId]);

  useLayoutEffect(() => {
    const DESKTOP_LAYOUT_WIDTH = 1200;

    const updateViewportScale = () => {
      const vw = window.innerWidth;
      if (vw > 0 && vw < DESKTOP_LAYOUT_WIDTH) {
        const scale = vw / DESKTOP_LAYOUT_WIDTH;
        document.documentElement.style.overflowX = 'hidden';
        document.body.style.width = `${DESKTOP_LAYOUT_WIDTH}px`;
        document.body.style.minWidth = `${DESKTOP_LAYOUT_WIDTH}px`;
        if (typeof CSS !== 'undefined' && CSS.supports?.('zoom', '0.5')) {
          document.body.style.zoom = String(scale);
          document.body.style.transform = '';
          document.body.style.transformOrigin = '';
        } else {
          document.body.style.zoom = '';
          document.body.style.transform = `scale(${scale})`;
          document.body.style.transformOrigin = 'top left';
        }
      } else {
        document.documentElement.style.overflowX = '';
        document.body.style.width = '';
        document.body.style.minWidth = '';
        document.body.style.zoom = '';
        document.body.style.transform = '';
        document.body.style.transformOrigin = '';
      }
    };

    updateViewportScale();
    window.addEventListener('resize', updateViewportScale);
    window.addEventListener('orientationchange', updateViewportScale);
    return () => {
      window.removeEventListener('resize', updateViewportScale);
      window.removeEventListener('orientationchange', updateViewportScale);
      document.documentElement.style.overflowX = '';
      document.body.style.width = '';
      document.body.style.minWidth = '';
      document.body.style.zoom = '';
      document.body.style.transform = '';
      document.body.style.transformOrigin = '';
    };
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      () => {
        setIsGoogleAuthenticated(true);
      },
      () => {
        setIsGoogleAuthenticated(false);
        setAutoSyncEnabled(false);
      }
    );
    return () => unsubscribe();
  }, []);

  // Sync live public data from Google Sheets
  useEffect(() => {
    let cancelled = false;

    fetchSheetRows(SHEET_GIDS.shows)
      .then((result) => {
        if (cancelled) return;
        const headers = result.headers || [];
        const iDate = findColIndex(headers, ['thời gian', 'ngày'], 0);
        const iSession = findColIndex(headers, ['buổi'], -1);
        const iEvent = findColIndex(headers, ['sự kiện'], iSession !== -1 ? 2 : 1);
        const iPlace = findColIndex(headers, ['địa điểm'], iSession !== -1 ? 3 : 2);
        const iStatus = findColIndex(headers, ['trạng thái'], -1);

        const dataRows = (result.rows || []).filter(
          (r) => (r[iDate] || '') && ((r[iEvent] || '') || (r[iPlace] || ''))
        );

        if (dataRows.length > 0) {
          setShows(
            dataRows.map((r, idx) => {
              const dateText = r[iDate] || '';
              const sessionText = iSession !== -1 ? r[iSession] || '' : '';
              const timeText = sessionText ? `${dateText} · ${sessionText}` : dateText;
              const eventText = r[iEvent] || 'Sự kiện';
              const placeText = r[iPlace] || 'Theo yêu cầu';
              const rawStatus = iStatus !== -1 ? r[iStatus] || '' : '';
              const statusText =
                rawStatus || (isPastDateText(dateText) ? 'Đã diễn' : 'Đã chốt lịch');
              const isDone = /đã diễn|hoàn thành/i.test(statusText);
              return {
                id: `sheet-show-${idx}`,
                timeText,
                eventText,
                placeText,
                statusText,
                isDone,
              };
            })
          );
        }
      })
      .catch(() => {
        // Retain seed data silently when offline
      });

    fetchSheetRows(SHEET_GIDS.rental)
      .then((result) => {
        if (cancelled) return;
        const headers = result.headers || [];
        const iDate = findColIndex(headers, ['thời gian', 'ngày'], 0);
        const iEquip = findColIndex(headers, ['thiết bị'], 1);
        const iStatus = findColIndex(headers, ['trạng thái'], -1);

        const dataRows = (result.rows || []).filter((r) => (r[iDate] || '') && (r[iEquip] || ''));
        if (dataRows.length > 0) {
          setRentals(
            dataRows.map((r, idx) => {
              const dateText = r[iDate] || '';
              const equipText = r[iEquip] || '';
              const rawStatus = iStatus !== -1 ? r[iStatus] || '' : '';
              const statusText =
                rawStatus || (isPastDateText(dateText) ? 'Đã hoàn thành' : 'Đã chốt lịch');
              const isDone = /đã hoàn thành|hoàn thành|đã diễn/i.test(statusText);
              return {
                id: `sheet-rental-${idx}`,
                dateText,
                equipText,
                statusText,
                isDone,
              };
            })
          );
        }
      })
      .catch(() => {
        // Retain seed data silently when offline
      });

    Promise.allSettled([fetchSheetRows(SHEET_GIDS.videos), fetchSheetRowsByName('Bình luận')]).then(
      ([videosSettled, commentsSettled]) => {
        if (cancelled) return;

        let currentVideosList = videosRef.current;
        const summaryCommentsMap: VideoCommentsMap = {};

        if (videosSettled.status === 'fulfilled') {
          const result = videosSettled.value;
          const headers = result.headers || [];
          const iTitle = findColIndex(headers, ['tiêu đề', 'tên', 'title'], 0);
          const iDesc = findColIndex(headers, ['mô tả', 'desc'], 1);
          const iLink = findColIndex(headers, ['link', 'url', 'đường dẫn'], 2);
          const iTag = findColIndex(headers, ['tag', 'thể loại'], -1);
          const iDuration = findColIndex(headers, ['thời lượng', 'duration'], -1);
          const iViews = findColIndex(headers, ['lượt xem', 'view'], 3);
          const iLikes = findColIndex(headers, ['số tim', 'lượt thích', 'tim', 'like', 'thích'], 4);
          const iCover = findColIndex(headers, ['ảnh', 'cover'], -1);
          const iComments = findColIndex(headers, ['bình luận', 'nhận xét', 'comment'], -1);

          const dataRows = (result.rows || []).filter((r) => (r[iTitle] || '') || (r[iLink] || ''));
          if (dataRows.length > 0) {
            const mappedVideos = dataRows.map((r, idx) => {
              const title = r[iTitle] || `Video Highlight #${idx + 1}`;
              const desc = r[iDesc] || 'Highlight thực tế tại đêm diễn của DJ TUZEN.';
              const link = r[iLink] || '';
              const tag = (iTag !== -1 ? r[iTag] : '') || 'LIVE SET';
              const duration = (iDuration !== -1 ? r[iDuration] : '') || '03:00';
              const baseViews = parseInt(String(r[iViews] || '').replace(/[^\d]/g, ''), 10) || 0;
              const baseLikes = parseInt(String(r[iLikes] || '').replace(/[^\d]/g, ''), 10) || 0;
              const videoKey = link || `video-${idx}`;
              const cover = resolveCover(link, iCover !== -1 ? r[iCover] : undefined, idx);

              if (iComments !== -1 && r[iComments]) {
                const lines = String(r[iComments])
                  .split(/\r?\n/)
                  .map((l) => l.trim())
                  .filter(Boolean);
                if (lines.length > 0) {
                  summaryCommentsMap[videoKey] = lines.map((line, lineIdx) => {
                    const colonIdx = line.indexOf(':');
                    const cName = colonIdx > 0 ? line.slice(0, colonIdx).trim() : 'Khách hàng';
                    const cText = colonIdx > 0 ? line.slice(colonIdx + 1).trim() : line;
                    const initials =
                      cName
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((w) => (w[0] ? w[0].toUpperCase() : ''))
                        .join('') || 'KH';
                    return {
                      id: `vrow_${idx}_${lineIdx}`,
                      name: cName || 'Khách hàng',
                      initials,
                      text: cText,
                      createdAt: Date.now() - (lineIdx + 1) * 60000,
                      likes: 0,
                      liked: false,
                    };
                  });
                }
              }

              return {
                id: videoKey,
                title,
                desc,
                link,
                tag,
                duration,
                baseViews,
                baseLikes,
                cover,
              };
            });

            currentVideosList = mappedVideos;
            setVideos(mappedVideos);
            setVideoStats((prev) => {
              const next: VideoStatsMap = {};
              for (const [vid, cur] of Object.entries(prev)) {
                if (cur?.liked) {
                  next[vid] = { views: 0, liked: true, likeOffset: 0 };
                }
              }
              return next;
            });
            if (!userInteractedWithVideoRef.current && mappedVideos[0]?.link) {
              setInlinePlayingId(mappedVideos[0].id);
            }
          }
        }

        let hasValidCommentsTab = false;
        if (commentsSettled.status === 'fulfilled') {
          const result = commentsSettled.value;
          const headers = (result.headers || []).map((h) => h.trim().toLowerCase());
          hasValidCommentsTab = headers.some(
            (h) =>
              h === 'id' ||
              h.includes('người gửi') ||
              h.includes('nội dung') ||
              h.includes('video id')
          );

          if (hasValidCommentsTab) {
            const parsed = parseSheetCommentRows(
              result.rows || [],
              currentVideosList,
              result.headers || []
            );
            const prevSynced = new Set(syncedCommentIdsRef.current);
            const nextSynced = new Set<string>();
            parsed.introComments.forEach((c) => nextSynced.add(c.id));
            Object.values(parsed.videoComments).forEach((list) =>
              list.forEach((c) => nextSynced.add(c.id))
            );
            syncedCommentIdsRef.current = nextSynced;
            saveSyncedCommentIds(nextSynced);

            setIntroComments((prev) =>
              reconcileCommentsWithSheet(
                prev,
                parsed.introComments,
                prevSynced,
                ownedCommentIdsRef.current,
                likedCommentIdsRef.current,
                deletedCommentIdsRef.current
              )
            );
            setVideoComments((prev) => {
              const next: VideoCommentsMap = {};
              const allVideoIds = new Set([
                ...Object.keys(prev),
                ...Object.keys(parsed.videoComments),
              ]);
              for (const vid of allVideoIds) {
                const reconciled = reconcileCommentsWithSheet(
                  prev[vid] || [],
                  parsed.videoComments[vid] || [],
                  prevSynced,
                  ownedCommentIdsRef.current,
                  likedCommentIdsRef.current,
                  deletedCommentIdsRef.current
                );
                if (reconciled.length > 0) {
                  next[vid] = reconciled;
                }
              }
              return next;
            });
          }
        }

        if (!hasValidCommentsTab && Object.keys(summaryCommentsMap).length > 0) {
          setVideoComments((prev) => {
            const next: VideoCommentsMap = { ...prev };
            for (const [vid, summaryList] of Object.entries(summaryCommentsMap)) {
              const existing = next[vid] || [];
              const seenSignatures = new Set(
                existing.map((c) => `${c.name.trim().toLowerCase()}:${c.text.trim().toLowerCase()}`)
              );
              const missing = summaryList.filter(
                (c) =>
                  c.text &&
                  !deletedCommentIdsRef.current.has(c.id) &&
                  !seenSignatures.has(
                    `${c.name.trim().toLowerCase()}:${c.text.trim().toLowerCase()}`
                  )
              );
              if (missing.length > 0) {
                missing.forEach((c) => syncedCommentIdsRef.current.add(c.id));
                next[vid] = mergeCommentsLists(existing, missing);
              }
            }
            saveSyncedCommentIds(syncedCommentIdsRef.current);
            return next;
          });
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSheetsTaskError = useCallback(async (err: unknown) => {
    if (err instanceof SheetsApiError) {
      if (err.status === 401) {
        setAutoSyncEnabled(false);
        setIsGoogleAuthenticated(false);
        await logout().catch(() => {});
        setSyncError('Phiên đăng nhập Google đã hết hạn, vui lòng đăng nhập lại để tiếp tục tự động lưu.');
      } else {
        setSyncError(
          err.status === 403
            ? 'Tài khoản Google này chưa có quyền chỉnh sửa Trang tính đang chọn. Hãy cấp quyền hoặc tạo Trang tính mới.'
            : err.message
        );
        setConfirmModalOpen(true);
      }
    }
  }, []);

  const enqueueSheetsTask = useCallback(
    (task: (token: string, meta: SpreadsheetMetaInfo) => Promise<void>) => {
      syncQueueRef.current = syncQueueRef.current
        .then(async () => {
          if (!autoSyncRef.current) return;
          const token = await getAccessToken();
          const meta = metaRef.current;
          if (!token || !meta) return;
          await task(token, meta);
        })
        .catch((err) => {
          void handleSheetsTaskError(err);
        });
    },
    [handleSheetsTaskError]
  );

  const flushVideoStatsToSheet = useCallback(
    async (
      token: string,
      meta: SpreadsheetMetaInfo,
      videoId: string,
      forceCommentsSummary?: string
    ) => {
      if (!meta.videoTabTitle) return;
      const targetVideo = videosRef.current.find((v) => v.id === videoId);
      if (!targetVideo) return;

      const entry = videoStatsRef.current[videoId] || { views: 0, liked: false };
      const pendingViews = Number(entry.views) || 0;
      const likeDelta = entry.likeOffset ?? (entry.liked ? 1 : 0);

      const summary =
        forceCommentsSummary !== undefined
          ? forceCommentsSummary
          : formatVideoCommentsSummary(videoCommentsRef.current[videoId] || []);

      if (pendingViews === 0 && likeDelta === 0 && forceCommentsSummary === undefined && !summary) {
        return;
      }

      const totalViews = targetVideo.baseViews + pendingViews;
      const totalLikes = Math.max(0, targetVideo.baseLikes + likeDelta);

      await syncVideoRowStatsToSheet(
        token,
        meta.spreadsheetId,
        meta.videoTabTitle,
        targetVideo,
        totalViews,
        totalLikes,
        summary || undefined
      );

      if (pendingViews !== 0 || likeDelta !== 0) {
        setVideos((prev) =>
          prev.map((v) =>
            v.id === videoId ? { ...v, baseViews: totalViews, baseLikes: totalLikes } : v
          )
        );
        setVideoStats((prev) => {
          const cur = prev[videoId] || { views: 0, liked: false };
          return {
            ...prev,
            [videoId]: {
              ...cur,
              views: Math.max(0, (Number(cur.views) || 0) - pendingViews),
              likeOffset: (cur.likeOffset ?? (cur.liked ? 1 : 0)) - likeDelta,
            },
          };
        });
      }
    },
    []
  );

  const handleGoogleSignIn = async () => {
    setIsGoogleLoggingIn(true);
    setSyncError('');
    try {
      const result = await googleSignIn();
      setIsGoogleAuthenticated(true);
      try {
        const meta = await fetchSpreadsheetMeta(result.accessToken, targetSheetId);
        setSpreadsheetMeta(meta);
        if (meta.commentsTabTitle) {
          const loaded = await loadCommentsFromSheet(
            result.accessToken,
            meta.spreadsheetId,
            meta.commentsTabTitle,
            videosRef.current
          );
          const prevSynced = new Set(syncedCommentIdsRef.current);
          const nextSynced = new Set<string>();
          loaded.introComments.forEach((c) => nextSynced.add(c.id));
          Object.values(loaded.videoComments).forEach((list) =>
            list.forEach((c) => nextSynced.add(c.id))
          );
          syncedCommentIdsRef.current = nextSynced;
          saveSyncedCommentIds(nextSynced);

          setIntroComments((prev) =>
            reconcileCommentsWithSheet(
              prev,
              loaded.introComments,
              prevSynced,
              ownedCommentIdsRef.current,
              likedCommentIdsRef.current,
              deletedCommentIdsRef.current
            )
          );
          setVideoComments((prev) => {
            const next: VideoCommentsMap = {};
            const allVideoIds = new Set([
              ...Object.keys(prev),
              ...Object.keys(loaded.videoComments),
            ]);
            for (const vid of allVideoIds) {
              const reconciled = reconcileCommentsWithSheet(
                prev[vid] || [],
                loaded.videoComments[vid] || [],
                prevSynced,
                ownedCommentIdsRef.current,
                likedCommentIdsRef.current,
                deletedCommentIdsRef.current
              );
              if (reconciled.length > 0) {
                next[vid] = reconciled;
              }
            }
            return next;
          });
        }
      } catch (metaErr) {
        if (metaErr instanceof SheetsApiError) {
          setSyncError(
            metaErr.status === 403 || metaErr.status === 404
              ? 'Tài khoản này chưa có quyền chỉnh sửa Trang tính mặc định. Bạn có thể dán link Trang tính của bạn hoặc tạo mới bên dưới.'
              : metaErr.message
          );
        }
      }
      setConfirmModalOpen(true);
    } catch (err: unknown) {
      const code = (err as { code?: string } | null)?.code || '';
      if (code && code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setSyncError(
          code === 'auth/popup-blocked'
            ? 'Trình duyệt đang chặn cửa sổ đăng nhập Google. Vui lòng cho phép popup rồi thử lại.'
            : `Không thể đăng nhập Google (${code}). Vui lòng thử lại.`
        );
        setConfirmModalOpen(true);
      }
    } finally {
      setIsGoogleLoggingIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await logout().catch(() => {});
    setIsGoogleAuthenticated(false);
    setAutoSyncEnabled(false);
    setSpreadsheetMeta(null);
    setConfirmModalOpen(false);
  };

  const handleConfirmEnableSync = async (selectedSheetId: string) => {
    const token = await getAccessToken();
    if (!token) {
      setConfirmModalOpen(false);
      await handleGoogleSignIn();
      return;
    }

    setSyncBusy(true);
    setSyncError('');
    try {
      const meta = await fetchSpreadsheetMeta(token, selectedSheetId);
      const commentsTabTitle = await ensureCommentsTab(token, meta);
      const updatedMeta: SpreadsheetMetaInfo = {
        ...meta,
        commentsTabTitle,
      };
      setTargetSheetId(selectedSheetId);
      setSpreadsheetMeta(updatedMeta);

      // Read existing sheet comments so we respect owner edits/deletions and don't duplicate
      const prevSynced = new Set(syncedCommentIdsRef.current);
      const existing = await loadCommentsFromSheet(
        token,
        updatedMeta.spreadsheetId,
        commentsTabTitle,
        videosRef.current
      );
      const existingIds = new Set<string>();
      existing.introComments.forEach((c) => existingIds.add(c.id));
      Object.values(existing.videoComments).forEach((list) =>
        list.forEach((c) => existingIds.add(c.id))
      );

      // Append only brand-new local intro comments that were never synced/deleted
      for (const c of [...introCommentsRef.current].reverse()) {
        if (!existingIds.has(c.id) && !prevSynced.has(c.id)) {
          await appendCommentToSheet(
            token,
            updatedMeta.spreadsheetId,
            commentsTabTitle,
            c,
            'Nhận xét nhanh',
            ''
          );
          existingIds.add(c.id);
        }
      }

      // Append only brand-new local video comments that were never synced/deleted
      for (const [vid, list] of Object.entries(videoCommentsRef.current)) {
        const videoTitle = videosRef.current.find((v) => v.id === vid)?.title || vid;
        for (const c of [...list].reverse()) {
          if (!existingIds.has(c.id) && !prevSynced.has(c.id)) {
            await appendCommentToSheet(
              token,
              updatedMeta.spreadsheetId,
              commentsTabTitle,
              c,
              videoTitle,
              vid
            );
            existingIds.add(c.id);
          }
        }
      }

      syncedCommentIdsRef.current = existingIds;
      saveSyncedCommentIds(existingIds);

      // Reconcile remote sheet comments back into UI (respecting edits, hides, and deletions)
      setIntroComments((prev) =>
        reconcileCommentsWithSheet(
          prev,
          existing.introComments,
          prevSynced,
          ownedCommentIdsRef.current,
          likedCommentIdsRef.current,
          deletedCommentIdsRef.current
        )
      );
      setVideoComments((prev) => {
        const next: VideoCommentsMap = {};
        const allVideoIds = new Set([
          ...Object.keys(prev),
          ...Object.keys(existing.videoComments),
        ]);
        for (const vid of allVideoIds) {
          const reconciled = reconcileCommentsWithSheet(
            prev[vid] || [],
            existing.videoComments[vid] || [],
            prevSynced,
            ownedCommentIdsRef.current,
            likedCommentIdsRef.current,
            deletedCommentIdsRef.current
          );
          if (reconciled.length > 0) {
            next[vid] = reconciled;
          }
        }
        return next;
      });

      // Flush pending video views, likes, and comments summary to Video tab
      for (const v of videosRef.current) {
        const summary = formatVideoCommentsSummary(videoCommentsRef.current[v.id] || []);
        await flushVideoStatsToSheet(token, updatedMeta, v.id, summary || undefined);
      }

      setAutoSyncEnabled(true);
      setConfirmModalOpen(false);
    } catch (err) {
      if (err instanceof SheetsApiError) {
        if (err.status === 401) {
          await handleSheetsTaskError(err);
          setSyncError('Phiên đăng nhập Google đã hết hạn, vui lòng đăng nhập lại.');
        } else if (err.status === 403) {
          setSyncError(
            'Tài khoản Google này chưa có quyền chỉnh sửa Trang tính này. Hãy cấp quyền Chỉnh sửa hoặc tạo Trang tính mới bên dưới.'
          );
        } else {
          setSyncError(err.message);
        }
      } else {
        setSyncError('Không thể đồng bộ Google Trang tính lúc này. Vui lòng thử lại.');
      }
    } finally {
      setSyncBusy(false);
    }
  };

  const handleCreateNewSpreadsheet = async () => {
    const token = await getAccessToken();
    if (!token) return;
    setSyncBusy(true);
    setSyncError('');
    try {
      const preparedVideos = videosRef.current.map((v) => {
        const entry = videoStatsRef.current[v.id] || { views: 0, liked: false };
        const likeDelta = entry.likeOffset ?? (entry.liked ? 1 : 0);
        return {
          ...v,
          baseViews: v.baseViews + (Number(entry.views) || 0),
          baseLikes: Math.max(0, v.baseLikes + likeDelta),
        };
      });

      const createdMeta = await createNewTrackingSpreadsheet(
        token,
        preparedVideos,
        videoCommentsRef.current
      );
      const commentsTab = createdMeta.commentsTabTitle || 'Bình luận';

      // Reset unsynced deltas since they were written into the new spreadsheet
      setVideos(preparedVideos);
      setVideoStats((prev) => {
        const next: VideoStatsMap = {};
        for (const [vid, entry] of Object.entries(prev)) {
          next[vid] = { ...entry, views: 0, likeOffset: 0 };
        }
        return next;
      });

      const existingIds = new Set<string>();
      for (const c of [...introCommentsRef.current].reverse()) {
        await appendCommentToSheet(
          token,
          createdMeta.spreadsheetId,
          commentsTab,
          c,
          'Nhận xét nhanh',
          ''
        );
        existingIds.add(c.id);
      }
      for (const [vid, list] of Object.entries(videoCommentsRef.current)) {
        const videoTitle = videosRef.current.find((v) => v.id === vid)?.title || vid;
        for (const c of [...list].reverse()) {
          await appendCommentToSheet(token, createdMeta.spreadsheetId, commentsTab, c, videoTitle, vid);
          existingIds.add(c.id);
        }
      }
      syncedCommentIdsRef.current = existingIds;
      saveSyncedCommentIds(existingIds);

      setTargetSheetId(createdMeta.spreadsheetId);
      setSpreadsheetMeta(createdMeta);
      setAutoSyncEnabled(true);
      setConfirmModalOpen(false);
    } catch (err) {
      if (err instanceof SheetsApiError) {
        setSyncError(err.message);
      } else {
        setSyncError('Không thể tạo Google Trang tính mới lúc này.');
      }
    } finally {
      setSyncBusy(false);
    }
  };

  const recordVideoView = (videoId: string) => {
    const targetVideo = videosRef.current.find((v) => v.id === videoId);
    const current = videoStatsRef.current[videoId] || { views: 0, liked: false };
    const nextViews = (Number(current.views) || 0) + 1;
    const likeDelta = current.likeOffset ?? (current.liked ? 1 : 0);

    setVideoStats((prev) => {
      const cur = prev[videoId] || { views: 0, liked: false };
      return {
        ...prev,
        [videoId]: {
          ...cur,
          views: (Number(cur.views) || 0) + 1,
        },
      };
    });

    if (targetVideo) {
      pushToSheetWebhook({
        action: 'video_stats',
        type: 'video_stats',
        videoId: targetVideo.id,
        videoTitle: targetVideo.title,
        videoLink: targetVideo.link,
        views: targetVideo.baseViews + nextViews,
        likes: Math.max(0, targetVideo.baseLikes + likeDelta),
        updatedAt: new Date().toISOString(),
      });
    }

    enqueueSheetsTask(async (token, meta) => {
      await flushVideoStatsToSheet(token, meta, videoId);
    });
  };

  const handlePlayInline = (video: HighlightVideo) => {
    userInteractedWithVideoRef.current = true;
    setIsAutoplayMuted(false);
    recordVideoView(video.id);
    if (!video.link) {
      setModalVideoId(video.id);
      return;
    }
    setInlinePlayingId(video.id);
  };

  const handleOpenVideoModal = (video: HighlightVideo, options?: { focusComment?: boolean }) => {
    userInteractedWithVideoRef.current = true;
    setIsAutoplayMuted(false);
    setInlinePlayingId(null);
    recordVideoView(video.id);
    setFocusCommentTrigger(options?.focusComment ? (n) => n + 1 : 0);
    setModalVideoId(video.id);
  };

  const handleToggleVideoLike = (videoId: string) => {
    const targetVideo = videosRef.current.find((v) => v.id === videoId);
    const current = videoStatsRef.current[videoId] || { views: 0, liked: false };
    const nextLiked = !current.liked;
    const currentOffset = current.likeOffset ?? (current.liked ? 1 : 0);
    const nextOffset = currentOffset + (nextLiked ? 1 : -1);

    setVideoStats((prev) => {
      const cur = prev[videoId] || { views: 0, liked: false };
      const curLiked = !cur.liked;
      const curOffset = cur.likeOffset ?? (cur.liked ? 1 : 0);
      return {
        ...prev,
        [videoId]: {
          ...cur,
          liked: curLiked,
          likeOffset: curOffset + (curLiked ? 1 : -1),
        },
      };
    });

    if (targetVideo) {
      pushToSheetWebhook({
        action: 'video_stats',
        type: 'video_stats',
        videoId: targetVideo.id,
        videoTitle: targetVideo.title,
        videoLink: targetVideo.link,
        views: targetVideo.baseViews + (Number(current.views) || 0),
        likes: Math.max(0, targetVideo.baseLikes + nextOffset),
        updatedAt: new Date().toISOString(),
      });
    }

    enqueueSheetsTask(async (token, meta) => {
      await flushVideoStatsToSheet(token, meta, videoId);
    });
  };

  const handleAddIntroComment = (name: string, text: string) => {
    const newComment = createCommentObject(name, text, 'cmt');
    ownedCommentIdsRef.current.add(newComment.id);
    saveIdSet(OWNED_COMMENT_IDS_STORAGE_KEY, ownedCommentIdsRef.current);
    setIntroComments((prev) => [newComment, ...prev]);

    pushToSheetWebhook({
      action: 'comment',
      type: 'comment',
      id: newComment.id,
      source: 'Nhận xét nhanh',
      videoId: '',
      videoTitle: 'Nhận xét nhanh',
      name: newComment.name,
      comment: newComment.text,
      text: newComment.text,
      likes: 0,
      createdAt: new Date(newComment.createdAt).toISOString(),
    });

    enqueueSheetsTask(async (token, meta) => {
      const tabTitle = await ensureCommentsTab(token, meta);
      await appendCommentToSheet(
        token,
        meta.spreadsheetId,
        tabTitle,
        newComment,
        'Nhận xét nhanh',
        ''
      );
      syncedCommentIdsRef.current.add(newComment.id);
      saveSyncedCommentIds(syncedCommentIdsRef.current);
    });
  };

  const handleToggleIntroCommentLike = (commentId: string) => {
    const target = introCommentsRef.current.find((c) => c.id === commentId);
    const nextLiked = target ? !target.liked : true;
    const nextLikes = Math.max(0, (Number(target?.likes) || 0) + (nextLiked ? 1 : -1));

    if (nextLiked) {
      likedCommentIdsRef.current.add(commentId);
    } else {
      likedCommentIdsRef.current.delete(commentId);
    }
    saveIdSet(LIKED_COMMENT_IDS_STORAGE_KEY, likedCommentIdsRef.current);

    setIntroComments((prev) =>
      prev.map((c) => {
        if (c.id !== commentId) return c;
        const toggledLiked = !c.liked;
        return {
          ...c,
          liked: toggledLiked,
          likes: Math.max(0, (Number(c.likes) || 0) + (toggledLiked ? 1 : -1)),
        };
      })
    );

    pushToSheetWebhook({
      action: 'comment_like',
      type: 'comment_like',
      id: commentId,
      source: 'Nhận xét nhanh',
      videoId: '',
      likes: nextLikes,
      updatedAt: new Date().toISOString(),
    });

    enqueueSheetsTask(async (token, meta) => {
      const tabTitle = await ensureCommentsTab(token, meta);
      await updateCommentLikesInSheet(token, meta.spreadsheetId, tabTitle, commentId, nextLikes);
    });
  };

  const handleDeleteIntroComment = (commentId: string) => {
    const target = introCommentsRef.current.find((c) => c.id === commentId);
    const canDelete = Boolean(target?.isOwn || ownedCommentIdsRef.current.has(commentId));
    if (!canDelete) return;

    deletedCommentIdsRef.current.add(commentId);
    saveIdSet(DELETED_COMMENT_IDS_STORAGE_KEY, deletedCommentIdsRef.current);
    ownedCommentIdsRef.current.delete(commentId);
    saveIdSet(OWNED_COMMENT_IDS_STORAGE_KEY, ownedCommentIdsRef.current);
    likedCommentIdsRef.current.delete(commentId);
    saveIdSet(LIKED_COMMENT_IDS_STORAGE_KEY, likedCommentIdsRef.current);

    setIntroComments((prev) => prev.filter((c) => c.id !== commentId));

    pushToSheetWebhook({
      action: 'comment_delete',
      type: 'comment_delete',
      id: commentId,
      source: 'Nhận xét nhanh',
      videoId: '',
      deletedAt: new Date().toISOString(),
    });

    enqueueSheetsTask(async (token, meta) => {
      const tabTitle = await ensureCommentsTab(token, meta);
      const sheetId = meta.tabs.find((t) => t.title === tabTitle)?.sheetId;
      await deleteCommentFromSheet(token, meta.spreadsheetId, tabTitle, commentId, sheetId);
    });
  };

  const handleAddVideoComment = (video: HighlightVideo, name: string, text: string) => {
    const newComment = createCommentObject(name, text, 'vcmt');
    ownedCommentIdsRef.current.add(newComment.id);
    saveIdSet(OWNED_COMMENT_IDS_STORAGE_KEY, ownedCommentIdsRef.current);

    const nextList = [newComment, ...(videoCommentsRef.current[video.id] || [])];
    setVideoComments((prev) => ({
      ...prev,
      [video.id]: nextList,
    }));

    const summary = formatVideoCommentsSummary(nextList);

    pushToSheetWebhook({
      action: 'comment',
      type: 'comment',
      id: newComment.id,
      source: video.title,
      videoId: video.id,
      videoTitle: video.title,
      videoLink: video.link,
      name: newComment.name,
      comment: newComment.text,
      text: newComment.text,
      commentsSummary: summary,
      likes: 0,
      createdAt: new Date(newComment.createdAt).toISOString(),
    });

    enqueueSheetsTask(async (token, meta) => {
      const tabTitle = await ensureCommentsTab(token, meta);
      await appendCommentToSheet(
        token,
        meta.spreadsheetId,
        tabTitle,
        newComment,
        video.title,
        video.id
      );
      syncedCommentIdsRef.current.add(newComment.id);
      saveSyncedCommentIds(syncedCommentIdsRef.current);
      await flushVideoStatsToSheet(token, meta, video.id, summary);
    });
  };

  const handleToggleVideoCommentLike = (videoId: string, commentId: string) => {
    const target = (videoCommentsRef.current[videoId] || []).find((c) => c.id === commentId);
    const nextLiked = target ? !target.liked : true;
    const nextLikes = Math.max(0, (Number(target?.likes) || 0) + (nextLiked ? 1 : -1));

    if (nextLiked) {
      likedCommentIdsRef.current.add(commentId);
    } else {
      likedCommentIdsRef.current.delete(commentId);
    }
    saveIdSet(LIKED_COMMENT_IDS_STORAGE_KEY, likedCommentIdsRef.current);

    setVideoComments((prev) => {
      const list = prev[videoId] || [];
      return {
        ...prev,
        [videoId]: list.map((c) => {
          if (c.id !== commentId) return c;
          const toggledLiked = !c.liked;
          return {
            ...c,
            liked: toggledLiked,
            likes: Math.max(0, (Number(c.likes) || 0) + (toggledLiked ? 1 : -1)),
          };
        }),
      };
    });

    const videoTitle = videosRef.current.find((v) => v.id === videoId)?.title || videoId;
    pushToSheetWebhook({
      action: 'comment_like',
      type: 'comment_like',
      id: commentId,
      source: videoTitle,
      videoId,
      likes: nextLikes,
      updatedAt: new Date().toISOString(),
    });

    enqueueSheetsTask(async (token, meta) => {
      const tabTitle = await ensureCommentsTab(token, meta);
      await updateCommentLikesInSheet(token, meta.spreadsheetId, tabTitle, commentId, nextLikes);
    });
  };

  const handleDeleteVideoComment = (videoId: string, commentId: string) => {
    const target = (videoCommentsRef.current[videoId] || []).find((c) => c.id === commentId);
    const canDelete = Boolean(target?.isOwn || ownedCommentIdsRef.current.has(commentId));
    if (!canDelete) return;

    deletedCommentIdsRef.current.add(commentId);
    saveIdSet(DELETED_COMMENT_IDS_STORAGE_KEY, deletedCommentIdsRef.current);
    ownedCommentIdsRef.current.delete(commentId);
    saveIdSet(OWNED_COMMENT_IDS_STORAGE_KEY, ownedCommentIdsRef.current);
    likedCommentIdsRef.current.delete(commentId);
    saveIdSet(LIKED_COMMENT_IDS_STORAGE_KEY, likedCommentIdsRef.current);

    const nextList = (videoCommentsRef.current[videoId] || []).filter((c) => c.id !== commentId);
    setVideoComments((prev) => ({
      ...prev,
      [videoId]: nextList,
    }));

    const targetVideo = videosRef.current.find((v) => v.id === videoId);
    const videoTitle = targetVideo?.title || videoId;
    const summary = formatVideoCommentsSummary(nextList);

    pushToSheetWebhook({
      action: 'comment_delete',
      type: 'comment_delete',
      id: commentId,
      source: videoTitle,
      videoId,
      videoTitle,
      videoLink: targetVideo?.link || '',
      commentsSummary: summary,
      deletedAt: new Date().toISOString(),
    });

    enqueueSheetsTask(async (token, meta) => {
      const tabTitle = await ensureCommentsTab(token, meta);
      const sheetId = meta.tabs.find((t) => t.title === tabTitle)?.sheetId;
      await deleteCommentFromSheet(token, meta.spreadsheetId, tabTitle, commentId, sheetId);
      await flushVideoStatsToSheet(token, meta, videoId, summary);
    });
  };

  const handleSelectEquipment = (type: 'smoke-gun' | 'dj-deck') => {
    if (type === 'smoke-gun') {
      setServices((prev) => ({ ...prev, dj: false, smoke: true }));
    } else {
      setServices((prev) => ({ ...prev, dj: false, deck: true }));
    }
  };

  const activeModalVideo = modalVideoId
    ? videos.find((v) => v.id === modalVideoId) || null
    : null;

  const pendingVideoCount = videos.filter((v) => {
    const entry = videoStats[v.id];
    if (!entry) return false;
    const likeDelta = entry.likeOffset ?? (entry.liked ? 1 : 0);
    return (Number(entry.views) || 0) > 0 || likeDelta !== 0;
  }).length;

  const pendingCommentCount =
    introComments.filter((c) => !syncedCommentIdsRef.current.has(c.id)).length +
    Object.values(videoComments).reduce(
      (sum, list) => sum + list.filter((c) => !syncedCommentIdsRef.current.has(c.id)).length,
      0
    );

  const isMusicPlaying = isInlineMusicPlaying || isModalMusicPlaying;

  return (
    <div className="min-h-screen flex flex-col bg-night-surface text-night-on-surface">
      <Header isMusicPlaying={isMusicPlaying} />

      <main className="flex-1 flex flex-col gap-section pb-section">
        <HeroSection showCount={shows.length} />

        <VideoHighlightSection
          videos={videos}
          videoStats={videoStats}
          commentsByVideo={videoComments}
          inlinePlayingId={inlinePlayingId}
          isAutoplayMuted={isAutoplayMuted}
          isGoogleAuthenticated={isGoogleAuthenticated}
          isGoogleLoggingIn={isGoogleLoggingIn}
          autoSyncEnabled={autoSyncEnabled}
          spreadsheetMeta={spreadsheetMeta}
          spreadsheetId={targetSheetId}
          onGoogleSignIn={() => void handleGoogleSignIn()}
          onGoogleSignOut={() => void handleGoogleSignOut()}
          onOpenSyncModal={() => {
            setSyncError('');
            setConfirmModalOpen(true);
          }}
          onUnmuteInline={() => setIsAutoplayMuted(false)}
          onPlayInline={handlePlayInline}
          onOpenModal={handleOpenVideoModal}
          onOpenAllVideos={() => setAllVideosOpen(true)}
          onToggleLike={handleToggleVideoLike}
          onPlayingChange={setIsInlineMusicPlaying}
        />

        <ScheduleSection shows={shows} rentals={rentals} />

        <EquipmentSection onSelectEquipment={handleSelectEquipment} />

        <BookingAndIntroSection
          services={services}
          onServicesChange={setServices}
          comments={introComments}
          onAddComment={handleAddIntroComment}
          onToggleCommentLike={handleToggleIntroCommentLike}
          onDeleteComment={handleDeleteIntroComment}
        />
      </main>

      <Footer />

      <a
        href="tel:0969113083"
        aria-label="Gọi ngay 0969113083"
        title="Gọi ngay: 0969 113 083"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center justify-center w-14 h-14 rounded-full bg-night-primary text-night-on-primary border border-night-primary-bright/70 shadow-[0_0_26px_-4px_rgba(255,77,121,0.75)] hover:bg-night-primary-bright hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer"
      >
        <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
          call
        </span>
      </a>

      <VideoPreviewModal
        video={activeModalVideo}
        videos={videos}
        videoStats={videoStats}
        commentsByVideo={videoComments}
        onClose={() => {
          setModalVideoId(null);
          setFocusCommentTrigger(0);
        }}
        onSelectVideo={handleOpenVideoModal}
        onToggleLike={handleToggleVideoLike}
        onAddComment={handleAddVideoComment}
        onToggleCommentLike={handleToggleVideoCommentLike}
        onDeleteComment={handleDeleteVideoComment}
        onPlayingChange={setIsModalMusicPlaying}
        focusCommentTrigger={focusCommentTrigger}
      />

      <AllVideosModal
        isOpen={allVideosOpen}
        videos={videos}
        videoStats={videoStats}
        onClose={() => setAllVideosOpen(false)}
        onSelectVideo={handleOpenVideoModal}
        onToggleLike={handleToggleVideoLike}
      />

      <SheetsSyncModal
        isOpen={confirmModalOpen}
        spreadsheetId={targetSheetId}
        spreadsheetMeta={spreadsheetMeta}
        pendingVideoCount={pendingVideoCount}
        pendingCommentCount={pendingCommentCount}
        isBusy={syncBusy}
        errorMsg={syncError}
        onClose={() => setConfirmModalOpen(false)}
        onConfirmEnableSync={(sheetId) => void handleConfirmEnableSync(sheetId)}
        onCreateNewSpreadsheet={() => void handleCreateNewSpreadsheet()}
      />
    </div>
  );
}
