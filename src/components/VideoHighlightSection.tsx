import { useCallback, useEffect, useRef, useState } from 'react';
import type { HighlightVideo, SpreadsheetMetaInfo, VideoCommentsMap, VideoStatsMap } from '../types/nightlife';
import { buildEmbedUrl } from '../utils/sheets';
import { ResilientImage } from './ResilientImage';

interface VideoHighlightSectionProps {
  videos: HighlightVideo[];
  videoStats: VideoStatsMap;
  commentsByVideo: VideoCommentsMap;
  inlinePlayingId: string | null;
  isAutoplayMuted: boolean;
  isGoogleAuthenticated: boolean;
  isGoogleLoggingIn: boolean;
  autoSyncEnabled: boolean;
  spreadsheetMeta: SpreadsheetMetaInfo | null;
  spreadsheetId: string;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onOpenSyncModal: () => void;
  onUnmuteInline: () => void;
  onPlayInline: (video: HighlightVideo) => void;
  onOpenModal: (video: HighlightVideo, options?: { focusComment?: boolean }) => void;
  onOpenAllVideos: () => void;
  onToggleLike: (videoId: string) => void;
  onPlayingChange: (playing: boolean) => void;
}

function sendYouTubeCommand(iframe: HTMLIFrameElement | null, func: string, args: unknown[] = []) {
  if (!iframe || !iframe.contentWindow) return;
  try {
    iframe.contentWindow.postMessage(
      JSON.stringify({
        event: 'command',
        func,
        args,
      }),
      '*'
    );
  } catch {
    // ignore postMessage errors
  }
}

function sendYouTubeInlineHandshake(iframe: HTMLIFrameElement | null) {
  if (!iframe || !iframe.contentWindow) return;
  try {
    iframe.contentWindow.postMessage(
      JSON.stringify({ event: 'listening', id: 2, channel: 'widget' }),
      '*'
    );
    iframe.contentWindow.postMessage(
      JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'] }),
      '*'
    );
  } catch {
    // ignore postMessage errors
  }
}

export function VideoHighlightSection({
  videos,
  videoStats,
  commentsByVideo,
  inlinePlayingId,
  isAutoplayMuted,
  isGoogleAuthenticated,
  isGoogleLoggingIn,
  autoSyncEnabled,
  spreadsheetMeta,
  spreadsheetId,
  onGoogleSignIn,
  onGoogleSignOut,
  onOpenSyncModal,
  onUnmuteInline,
  onPlayInline,
  onOpenModal,
  onOpenAllVideos,
  onToggleLike,
  onPlayingChange,
}: VideoHighlightSectionProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const activeIframeRef = useRef<HTMLIFrameElement | null>(null);
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const targetScrollRef = useRef(0);
  const currentScrollRef = useRef(0);
  const dragStateRef = useRef({ isDown: false, startX: 0, scrollStart: 0, wasDragged: false });

  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [activeDot, setActiveDot] = useState(0);
  const [startedMutedIds, setStartedMutedIds] = useState<Record<string, boolean>>(() =>
    inlinePlayingId && isAutoplayMuted ? { [inlinePlayingId]: true } : {}
  );

  const getStep = useCallback(() => {
    const track = trackRef.current;
    if (!track) return 560;
    const firstCard = track.querySelector<HTMLElement>('[data-highlight-card="true"]');
    if (!firstCard) return 560;
    return firstCard.getBoundingClientRect().width + 24;
  }, []);

  const updateCarouselUI = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const atStart = track.scrollLeft <= 6;
    const atEnd = track.scrollLeft >= maxScroll - 6;
    setCanPrev(!atStart && maxScroll > 6);
    setCanNext(!atEnd && maxScroll > 6);

    const step = getStep();
    const dotCount = Math.min(videos.length, 5);
    if (dotCount > 0 && step > 0) {
      const idx = Math.min(dotCount - 1, Math.max(0, Math.round(track.scrollLeft / step)));
      setActiveDot(idx);
    }
  }, [getStep, videos.length]);

  const startGlide = useCallback(() => {
    if (rafRef.current !== null) return;
    const track = trackRef.current;
    if (!track) return;

    let lastTime = performance.now();
    const stepFrame = (now: number) => {
      const dt = Math.min(32, now - lastTime) / 16.667;
      lastTime = now;
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      targetScrollRef.current = Math.max(0, Math.min(maxScroll, targetScrollRef.current));

      const diff = targetScrollRef.current - currentScrollRef.current;
      if (Math.abs(diff) < 0.4) {
        currentScrollRef.current = targetScrollRef.current;
        track.scrollLeft = currentScrollRef.current;
        rafRef.current = null;
        return;
      }

      const ease = 1 - Math.pow(1 - 0.16, dt);
      currentScrollRef.current += diff * ease;
      track.scrollLeft = currentScrollRef.current;
      rafRef.current = requestAnimationFrame(stepFrame);
    };
    rafRef.current = requestAnimationFrame(stepFrame);
  }, []);

  const glideTo = useCallback(
    (nextTarget: number) => {
      const track = trackRef.current;
      if (!track) return;
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      if (rafRef.current === null) {
        currentScrollRef.current = track.scrollLeft;
      }
      targetScrollRef.current = Math.max(0, Math.min(maxScroll, nextTarget));
      startGlide();
    },
    [startGlide]
  );

  const scrollByDir = (dir: number) => {
    const track = trackRef.current;
    if (!track) return;
    const base = rafRef.current !== null ? targetScrollRef.current : track.scrollLeft;
    glideTo(base + dir * getStep());
  };

  const goToSlide = (index: number) => {
    glideTo(index * getStep());
  };

  useEffect(() => {
    updateCarouselUI();
    window.addEventListener('resize', updateCarouselUI);
    return () => {
      window.removeEventListener('resize', updateCarouselUI);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [updateCarouselUI]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const handleWheel = (e: WheelEvent) => {
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      if (maxScroll <= 0) return;
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta === 0) return;
      e.preventDefault();
      e.stopPropagation();
      const base = rafRef.current !== null ? targetScrollRef.current : track.scrollLeft;
      glideTo(base + delta * 1.15);
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!dragStateRef.current.isDown) return;
      const dx = e.pageX - dragStateRef.current.startX;
      if (Math.abs(dx) > 6) {
        dragStateRef.current.wasDragged = true;
        const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
        const next = Math.max(0, Math.min(maxScroll, dragStateRef.current.scrollStart - dx));
        currentScrollRef.current = next;
        targetScrollRef.current = next;
        track.scrollLeft = next;
      }
    };

    const handleMouseUp = () => {
      if (!dragStateRef.current.isDown) return;
      dragStateRef.current.isDown = false;
      window.setTimeout(() => {
        dragStateRef.current.wasDragged = false;
      }, 50);
    };

    track.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      track.removeEventListener('wheel', handleWheel);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [glideTo]);

  useEffect(() => {
    if (inlinePlayingId && isAutoplayMuted) {
      setStartedMutedIds((prev) => (prev[inlinePlayingId] ? prev : { ...prev, [inlinePlayingId]: true }));
    }
  }, [inlinePlayingId, isAutoplayMuted]);

  useEffect(() => {
    if (!inlinePlayingId) {
      onPlayingChange(false);
      return;
    }

    let gotState = false;
    const handleMessage = (event: MessageEvent) => {
      if (
        event.origin !== 'https://www.youtube.com' &&
        event.origin !== 'https://www.youtube-nocookie.com'
      ) {
        return;
      }
      if (activeIframeRef.current?.contentWindow && event.source !== activeIframeRef.current.contentWindow) {
        return;
      }
      try {
        const parsed = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (!parsed || typeof parsed !== 'object') return;
        if (parsed.event === 'onReady') {
          sendYouTubeInlineHandshake(activeIframeRef.current);
          return;
        }
        if (parsed.event === 'onStateChange' && typeof parsed.info === 'number') {
          gotState = true;
          onPlayingChange(parsed.info === 1);
          return;
        }
        if (
          (parsed.event === 'infoDelivery' || parsed.event === 'initialDelivery') &&
          parsed.info &&
          typeof parsed.info.playerState === 'number'
        ) {
          gotState = true;
          onPlayingChange(parsed.info.playerState === 1);
        }
      } catch {
        // ignore postMessage parse errors
      }
    };

    window.addEventListener('message', handleMessage);
    let attempts = 0;
    const handshakeTimer = window.setInterval(() => {
      attempts += 1;
      if (gotState || attempts > 20) {
        window.clearInterval(handshakeTimer);
        return;
      }
      sendYouTubeInlineHandshake(activeIframeRef.current);
    }, 350);

    const el = activeVideoRef.current;
    if (el && !isAutoplayMuted) {
      el.muted = false;
      el.volume = 1;
      el.play().catch(() => {
        // Browser blocked unmuted autoplay before first gesture: play muted and unlock on first gesture
        el.muted = true;
        el.play().catch(() => {});
      });
    }

    const unlockAudioOnFirstGesture = () => {
      if (activeVideoRef.current) {
        activeVideoRef.current.muted = false;
        activeVideoRef.current.volume = 1;
        activeVideoRef.current.play().catch(() => {});
      }
      if (activeIframeRef.current) {
        sendYouTubeCommand(activeIframeRef.current, 'unMute');
        sendYouTubeCommand(activeIframeRef.current, 'setVolume', [100]);
        sendYouTubeCommand(activeIframeRef.current, 'playVideo');
      }
      if (isAutoplayMuted) {
        onUnmuteInline();
      }
    };

    window.addEventListener('pointerdown', unlockAudioOnFirstGesture, { once: true, passive: true });
    window.addEventListener('keydown', unlockAudioOnFirstGesture, { once: true, passive: true });
    window.addEventListener('touchstart', unlockAudioOnFirstGesture, { once: true, passive: true });

    return () => {
      window.removeEventListener('message', handleMessage);
      window.clearInterval(handshakeTimer);
      window.removeEventListener('pointerdown', unlockAudioOnFirstGesture);
      window.removeEventListener('keydown', unlockAudioOnFirstGesture);
      window.removeEventListener('touchstart', unlockAudioOnFirstGesture);
    };
  }, [inlinePlayingId, isAutoplayMuted, onUnmuteInline, onPlayingChange]);

  const dotCount = Math.min(videos.length, 5);

  return (
    <section id="highlight" className="max-w-6xl mx-auto w-full px-page-margin flex flex-col gap-gutter-lg">
      <div className="flex flex-row items-end justify-between gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-headline-lg text-night-on-surface uppercase">
            VIDEO HIGHLIGHT
          </h2>
          <p className="font-body text-body-md text-night-on-surface-variant">
            Không khí thực tế tại các đêm diễn của DJ TUZEN.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-md">
          {isGoogleAuthenticated && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenSyncModal}
                aria-label="Cấu hình Google Sheets"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-night-surface-container border border-night-outline font-mono text-mono-sm text-night-secondary hover:border-night-secondary transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  table_view
                </span>
                <span>Google Sheets</span>
              </button>

              {autoSyncEnabled && (
                <a
                  href={`https://docs.google.com/spreadsheets/d/${encodeURIComponent(
                    spreadsheetMeta?.spreadsheetId || spreadsheetId
                  )}/edit`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Mở Google Sheets"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-night-surface-container border border-night-outline text-night-secondary hover:border-night-secondary transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    open_in_new
                  </span>
                </a>
              )}

              <button
                type="button"
                onClick={onGoogleSignOut}
                aria-label="Đăng xuất Google"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-night-surface-container border border-night-outline text-night-on-surface-variant hover:border-night-primary-bright hover:text-night-primary-bright transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  logout
                </span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenAllVideos}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-night-surface-container border border-night-outline font-mono text-mono-sm text-night-secondary uppercase hover:border-night-secondary hover:bg-night-surface-high transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Xem tất cả -&gt;</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="highlight-prev"
              onClick={() => scrollByDir(-1)}
              disabled={!canPrev}
              aria-label="Video trước"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-night-surface-container border border-night-outline text-night-on-surface hover:border-night-secondary hover:text-night-secondary transition-all duration-200 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                chevron_left
              </span>
            </button>
            <button
              type="button"
              id="highlight-next"
              onClick={() => scrollByDir(1)}
              disabled={!canNext}
              aria-label="Video tiếp theo"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-night-surface-container border border-night-outline text-night-on-surface hover:border-night-secondary hover:text-night-secondary transition-all duration-200 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                chevron_right
              </span>
            </button>
          </div>
        </div>
      </div>

      <div className="relative">
        <div
          className={`pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-night-surface to-transparent z-10 transition-opacity duration-300 ${
            canPrev ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <div
          className={`pointer-events-none absolute inset-y-0 right-0 w-14 bg-gradient-to-l from-night-surface to-transparent z-10 transition-opacity duration-300 ${
            canNext ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {videos.length === 0 ? (
          <div className="w-full py-12 px-gutter-lg rounded-lg bg-night-surface-container border border-night-outline text-center font-body text-body-md text-night-on-surface-variant">
            Chưa có video nào được hiển thị.
          </div>
        ) : (
          <div
            ref={trackRef}
            id="highlight-carousel"
            onScroll={() => {
              if (rafRef.current === null && trackRef.current) {
                currentScrollRef.current = trackRef.current.scrollLeft;
                targetScrollRef.current = trackRef.current.scrollLeft;
              }
              updateCarouselUI();
            }}
            onMouseDown={(e) => {
              const track = trackRef.current;
              if (!track) return;
              dragStateRef.current.isDown = true;
              dragStateRef.current.wasDragged = false;
              if (rafRef.current !== null) {
                cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
              }
              dragStateRef.current.startX = e.pageX;
              dragStateRef.current.scrollStart = track.scrollLeft;
              currentScrollRef.current = track.scrollLeft;
              targetScrollRef.current = track.scrollLeft;
            }}
            className="flex gap-gutter-lg overflow-x-auto overscroll-x-contain pb-3 comment-scroll cursor-grab active:cursor-grabbing"
          >
            {videos.map((video, idx) => {
              const entry = videoStats[video.id] || { views: 0, liked: false };
              const totalViews = video.baseViews + entry.views;
              const likeDelta = entry.likeOffset ?? (entry.liked ? 1 : 0);
              const totalLikes = Math.max(0, video.baseLikes + likeDelta);
              const commentCount = (commentsByVideo[video.id] || []).length;
              const isCyan = idx % 2 === 1;
              const isPlayingInline = inlinePlayingId === video.id;
              const embedMuted = Boolean(startedMutedIds[video.id] && isAutoplayMuted);
              const resolved = isPlayingInline
                ? buildEmbedUrl(video.link, startedMutedIds[video.id] ?? isAutoplayMuted)
                : null;

              const hoverBorder = isCyan
                ? 'hover:border-night-secondary hover:shadow-[0_14px_30px_-12px_rgba(0,210,255,0.40)]'
                : 'hover:border-night-primary-bright hover:shadow-[0_14px_30px_-12px_rgba(217,27,82,0.45)]';
              const playBg = isCyan
                ? 'bg-night-secondary text-night-on-secondary'
                : 'bg-night-primary text-night-on-primary';

              return (
                <article
                  key={video.id}
                  data-highlight-card="true"
                  className={`group snap-start shrink-0 w-[calc(40%-19px)] bg-night-surface-container border border-night-outline rounded-lg overflow-hidden flex flex-col justify-between ${hoverBorder} hover:-translate-y-1 transition-all duration-300 ease-out`}
                >
                  {/* Media Box */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (dragStateRef.current.wasDragged) {
                        dragStateRef.current.wasDragged = false;
                        return;
                      }
                      if (isPlayingInline) {
                        onOpenModal(video);
                      } else {
                        setStartedMutedIds((prev) => ({ ...prev, [video.id]: false }));
                        onPlayInline(video);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (isPlayingInline) {
                          onOpenModal(video);
                        } else {
                          setStartedMutedIds((prev) => ({ ...prev, [video.id]: false }));
                          onPlayInline(video);
                        }
                      }
                    }}
                    className="relative h-60 overflow-hidden cursor-pointer bg-black"
                  >
                    {isPlayingInline && resolved ? (
                      <>
                        {resolved.type === 'video' ? (
                          <video
                            ref={activeVideoRef}
                            src={resolved.src}
                            controls
                            autoPlay
                            muted={embedMuted}
                            playsInline
                            onPlay={() => onPlayingChange(true)}
                            onPause={() => onPlayingChange(false)}
                            onEnded={() => onPlayingChange(false)}
                            className="w-full h-full object-cover bg-black"
                          />
                        ) : (
                          <iframe
                            ref={activeIframeRef}
                            src={resolved.src}
                            title={video.title}
                            onLoad={() => {
                              sendYouTubeInlineHandshake(activeIframeRef.current);
                              sendYouTubeCommand(activeIframeRef.current, 'unMute');
                              sendYouTubeCommand(activeIframeRef.current, 'setVolume', [100]);
                              sendYouTubeCommand(activeIframeRef.current, 'playVideo');
                            }}
                            className="w-full h-full border-0 bg-black"
                            referrerPolicy="strict-origin-when-cross-origin"
                            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                            allowFullScreen
                          />
                        )}
                        <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenModal(video);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-night-surface-low/90 border border-night-outline text-night-on-surface hover:border-night-secondary hover:text-night-secondary font-mono text-[11px] transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                              open_in_full
                            </span>
                            <span>Mở lớn</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <ResilientImage
                          src={video.cover}
                          alt={video.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                          fallbackLabel={video.title}
                        />
                        <div className="absolute inset-0 bg-night-surface/45 group-hover:bg-night-surface/30 transition-colors duration-300 flex items-center justify-center">
                          <span
                            className={`inline-flex items-center justify-center w-14 h-14 rounded-full ${playBg} shadow-lg group-hover:scale-110 transition-transform duration-300 ease-out`}
                          >
                            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                              play_arrow
                            </span>
                          </span>
                        </div>
                        <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-night-surface-low/90 border border-night-outline font-mono text-mono-sm text-night-secondary">
                          {video.tag}
                        </span>
                        <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-night-surface-low/90 font-mono text-mono-sm text-night-on-surface tabular-nums">
                          {video.duration}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Card Footer & Stats */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (dragStateRef.current.wasDragged) {
                        dragStateRef.current.wasDragged = false;
                        return;
                      }
                      onOpenModal(video);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenModal(video);
                      }
                    }}
                    className="p-gutter-lg flex flex-col gap-gutter-md flex-1 justify-between cursor-pointer"
                  >
                    <div className="flex flex-col gap-gutter-xs">
                      <h3 className="font-title text-title-lg text-night-on-surface">
                        {video.title}
                      </h3>
                      <p className="font-body text-body-md text-night-on-surface-variant text-pretty">
                        {video.desc}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-night-outline/70 flex items-center justify-between gap-gutter-sm">
                      <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm text-night-on-surface-variant tabular-nums">
                        <span className="material-symbols-outlined text-[16px] text-night-secondary" aria-hidden="true">
                          visibility
                        </span>
                        <span>{totalViews} lượt xem</span>
                      </span>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenModal(video, { focusComment: true });
                          }}
                          aria-label={`Bình luận video (${commentCount})`}
                          title="Bình luận"
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-night-surface-low border border-night-outline text-night-on-surface-variant hover:border-night-secondary hover:text-night-secondary transition-colors font-mono text-mono-sm tabular-nums cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            chat_bubble
                          </span>
                          <span>{commentCount}</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleLike(video.id);
                          }}
                          aria-pressed={entry.liked}
                          aria-label={entry.liked ? 'Bỏ tim video' : 'Thả tim video'}
                          title={entry.liked ? 'Bỏ tim' : 'Thả tim'}
                          className={
                            entry.liked
                              ? 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-night-primary/20 border border-night-primary-bright text-night-primary-bright shadow-[0_0_16px_-4px_rgba(255,77,121,0.55)] transition-colors font-mono text-mono-sm tabular-nums cursor-pointer'
                              : 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-night-surface-low border border-night-outline text-night-on-surface-variant hover:border-night-primary-bright hover:text-night-primary-bright transition-colors font-mono text-mono-sm tabular-nums cursor-pointer'
                          }
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            favorite
                          </span>
                          <span>{totalLikes}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination Dots */}
      {dotCount > 1 && (
        <div id="highlight-dots" className="flex items-center justify-center gap-2" aria-label="Chọn trang video highlight">
          {Array.from({ length: dotCount }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => goToSlide(i)}
              aria-label={`Video ${i + 1}`}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                i === activeDot
                  ? 'w-7 bg-night-secondary'
                  : 'w-2 bg-night-outline hover:bg-night-on-surface-variant'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
