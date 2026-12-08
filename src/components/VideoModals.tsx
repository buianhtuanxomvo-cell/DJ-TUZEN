import { useCallback, useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import type {
  HighlightVideo,
  VideoCommentsMap,
  VideoStatsMap,
} from '../types/nightlife';
import { buildEmbedUrl, formatCommentTime } from '../utils/sheets';
import { HeaderArgbLed } from './HeaderArgbLed';
import { ResilientImage } from './ResilientImage';

function formatTimeSec(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function computeMobilePortraitViewport(): {
  isMobilePortrait: boolean;
  modalHeightPx: number | null;
} {
  if (typeof window === 'undefined') {
    return { isMobilePortrait: false, modalHeightPx: null };
  }
  const vw = window.innerWidth || 0;
  const vh = window.innerHeight || 0;
  const minScreen = Math.min(window.screen?.width || vw, window.screen?.height || vh);
  const isCoarse =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const isPortrait = vh > vw;
  const isMobilePortrait = isPortrait && (vw < 1000 || minScreen < 900 || isCoarse);
  if (!isMobilePortrait) {
    return { isMobilePortrait: false, modalHeightPx: null };
  }
  const rawZoom = Number(document.body.style.zoom);
  const zoomFactor =
    vw > 0 && vw < 1200 && Number.isFinite(rawZoom) && rawZoom > 0 && rawZoom < 1 ? rawZoom : 1;
  const modalHeightPx = Math.max(680, Math.round((vh * 0.94) / zoomFactor));
  return { isMobilePortrait: true, modalHeightPx };
}

interface VideoPreviewModalProps {
  video: HighlightVideo | null;
  videos: HighlightVideo[];
  videoStats: VideoStatsMap;
  commentsByVideo: VideoCommentsMap;
  onClose: () => void;
  onSelectVideo: (video: HighlightVideo) => void;
  onToggleLike: (videoId: string) => void;
  onAddComment: (video: HighlightVideo, name: string, text: string) => void;
  onToggleCommentLike: (videoId: string, commentId: string) => void;
  onDeleteComment: (videoId: string, commentId: string) => void;
  onPlayingChange: (playing: boolean) => void;
  focusCommentTrigger?: number;
}

const SWIPE_HINT_SEEN_KEY = 'dj_tuzen_swipe_hint_seen_v1';

export function VideoPreviewModal({
  video,
  videos,
  videoStats,
  commentsByVideo,
  onClose,
  onSelectVideo,
  onToggleLike,
  onAddComment,
  onToggleCommentLike,
  onDeleteComment,
  onPlayingChange,
  focusCommentTrigger = 0,
}: VideoPreviewModalProps) {
  const [commentName, setCommentName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [showSwipeHint, setShowSwipeHint] = useState(false);
  const [seekPreview, setSeekPreview] = useState<{
    time: number;
    delta: number;
    duration: number;
  } | null>(null);

  const [timeline, setTimeline] = useState<{ currentTime: number; duration: number }>({
    currentTime: 0,
    duration: 0,
  });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isModalPlaying, setIsModalPlaying] = useState(false);
  const [mobileViewport, setMobileViewport] = useState(() => computeMobilePortraitViewport());

  const stageRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scrubTrackRef = useRef<HTMLDivElement | null>(null);
  const isScrubbingBarRef = useRef(false);
  const hasForcedUnmuteRef = useRef(false);
  const ytStateRef = useRef<{
    playing: boolean;
    currentTime: number;
    duration: number;
    lastUpdatedAt: number;
    hasInfo: boolean;
    seekLockUntil: number;
  }>({
    playing: true,
    currentTime: 0,
    duration: 0,
    lastUpdatedAt: 0,
    hasInfo: false,
    seekLockUntil: 0,
  });
  const tapTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ time: number; zone: 'left' | 'center' | 'right' } | null>(null);
  const gestureRef = useRef<{
    startX: number;
    startY: number;
    pointerId: number;
    axis: 'vertical' | 'horizontal' | null;
    captured: boolean;
    baseTime: number;
    duration: number;
    surfaceWidth: number;
    allowHorizontal: boolean;
    pendingSeekTime: number | null;
  } | null>(null);
  const wheelCooldownRef = useRef<number>(0);
  const commentListRef = useRef<HTMLDivElement | null>(null);
  const commentNameInputRef = useRef<HTMLInputElement | null>(null);
  const commentTextInputRef = useRef<HTMLInputElement | null>(null);
  const hasCheckedHintOnOpenRef = useRef(false);

  useEffect(() => {
    setDragOffsetY(0);
    setIsDragging(false);
    setSeekPreview(null);
    setTimeline({ currentTime: 0, duration: 0 });
    setIsModalPlaying(false);
    isScrubbingBarRef.current = false;
    hasForcedUnmuteRef.current = false;
    gestureRef.current = null;
    ytStateRef.current = {
      playing: true,
      currentTime: 0,
      duration: 0,
      lastUpdatedAt: 0,
      hasInfo: false,
      seekLockUntil: 0,
    };
    if (tapTimerRef.current !== null) {
      window.clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
    }
    lastTapRef.current = null;
  }, [video?.id]);

  useEffect(() => {
    const syncViewport = () => setMobileViewport(computeMobilePortraitViewport());
    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
    };
  }, [video?.id]);

  useEffect(() => {
    if (!video) {
      hasCheckedHintOnOpenRef.current = false;
      setShowSwipeHint(false);
      return;
    }

    if (!hasCheckedHintOnOpenRef.current) {
      hasCheckedHintOnOpenRef.current = true;
      try {
        const seen = localStorage.getItem(SWIPE_HINT_SEEN_KEY) === '1';
        if (!seen && videos.length > 1) {
          setShowSwipeHint(true);
          localStorage.setItem(SWIPE_HINT_SEEN_KEY, '1');
        }
      } catch {
        // ignore storage errors
      }
    }
  }, [video, videos.length]);

  useEffect(() => {
    if (!showSwipeHint) return;
    const timer = window.setTimeout(() => {
      setShowSwipeHint(false);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [showSwipeHint]);

  const currentIndex = video ? videos.findIndex((v) => v.id === video.id) : -1;
  const hasMultiple = videos.length > 1;

  const goToRelativeVideo = useCallback(
    (delta: number) => {
      if (!video || videos.length <= 1) return;
      setShowSwipeHint(false);
      const baseIdx = currentIndex >= 0 ? currentIndex : 0;
      const nextIdx = (baseIdx + delta + videos.length) % videos.length;
      const nextVideo = videos[nextIdx];
      if (nextVideo && nextVideo.id !== video.id) {
        onSelectVideo(nextVideo);
      }
    },
    [video, videos, currentIndex, onSelectVideo]
  );

  const exitNativeFullscreen = useCallback(() => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    if (doc.fullscreenElement && doc.exitFullscreen) {
      doc.exitFullscreen().catch(() => {});
    } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
      try {
        doc.webkitExitFullscreen();
      } catch {
        // ignore
      }
    }
  }, []);

  const handleCloseModal = useCallback(() => {
    exitNativeFullscreen();
    setIsFullscreen(false);
    onClose();
  }, [exitNativeFullscreen, onClose]);

  const toggleFullscreen = useCallback(async () => {
    if (isFullscreen) {
      exitNativeFullscreen();
      setIsFullscreen(false);
      return;
    }

    setIsFullscreen(true);
    const target = stageRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    if (!target) return;

    try {
      if (target.requestFullscreen) {
        await target.requestFullscreen();
      } else if (target.webkitRequestFullscreen) {
        await target.webkitRequestFullscreen();
      }
    } catch {
      // Fallback to expanded viewport fullscreen inside restricted iframes
    }
  }, [isFullscreen, exitNativeFullscreen]);

  useEffect(() => {
    const handleFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const fsEl = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
      if (!fsEl) {
        setIsFullscreen(false);
      } else if (fsEl === stageRef.current) {
        setIsFullscreen(true);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  useEffect(() => {
    if (!video) {
      setIsFullscreen(false);
    }
  }, [video]);

  useEffect(() => {
    if (!video || !focusCommentTrigger) return;
    setIsFullscreen(false);
    const timer = window.setTimeout(() => {
      const target = commentNameInputRef.current?.value.trim()
        ? commentTextInputRef.current
        : commentNameInputRef.current;
      if (target) {
        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        target.focus();
      }
    }, 100);
    return () => window.clearTimeout(timer);
  }, [video, focusCommentTrigger]);

  useEffect(() => {
    if (!video) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (isFullscreen) {
          exitNativeFullscreen();
          setIsFullscreen(false);
          return;
        }
        handleCloseModal();
        return;
      }
      if (isTyping) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        goToRelativeVideo(1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        goToRelativeVideo(-1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [video, isFullscreen, exitNativeFullscreen, handleCloseModal, goToRelativeVideo]);

  const updateModalPlaying = useCallback(
    (next: boolean) => {
      setIsModalPlaying(next);
      onPlayingChange(next);
    },
    [onPlayingChange]
  );

  const sendYouTubeHandshake = useCallback(() => {
    try {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      win.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
      win.postMessage(
        JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'] }),
        '*'
      );
    } catch {
      // ignore postMessage errors
    }
  }, []);

  const sendYouTubeUnmuteOnce = useCallback(() => {
    if (hasForcedUnmuteRef.current) return;
    try {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      win.postMessage(JSON.stringify({ event: 'command', func: 'unMute', args: [] }), '*');
      win.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [100] }), '*');
      win.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), '*');
    } catch {
      // ignore postMessage errors
    }
  }, []);

  useEffect(() => {
    if (!video) {
      updateModalPlaying(false);
      return;
    }

    const activeEmbed = buildEmbedUrl(video.link, false);
    if (activeEmbed?.type === 'iframe' && !activeEmbed.isYouTube) {
      updateModalPlaying(true);
    } else if (!activeEmbed) {
      updateModalPlaying(false);
    }

    if (activeEmbed?.type === 'video' && videoRef.current) {
      videoRef.current.muted = false;
      videoRef.current.volume = 1;
      videoRef.current.play().catch(() => {});
    }

    const handleMessage = (event: MessageEvent) => {
      if (
        event.origin !== 'https://www.youtube.com' &&
        event.origin !== 'https://www.youtube-nocookie.com'
      ) {
        return;
      }
      if (iframeRef.current?.contentWindow && event.source !== iframeRef.current.contentWindow) {
        return;
      }
      try {
        const parsed = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (!parsed || typeof parsed !== 'object') return;

        if (parsed.event === 'onReady') {
          sendYouTubeHandshake();
          sendYouTubeUnmuteOnce();
          hasForcedUnmuteRef.current = true;
          return;
        }

        if (parsed.event === 'onStateChange' && typeof parsed.info === 'number') {
          const isPlaying = parsed.info === 1;
          ytStateRef.current.playing = isPlaying;
          ytStateRef.current.lastUpdatedAt = Date.now();
          updateModalPlaying(isPlaying);
          return;
        }

        if (
          (parsed.event === 'infoDelivery' || parsed.event === 'initialDelivery') &&
          parsed.info
        ) {
          if (!hasForcedUnmuteRef.current) {
            sendYouTubeUnmuteOnce();
            hasForcedUnmuteRef.current = true;
          }

          const info = parsed.info as {
            playerState?: number;
            currentTime?: number;
            duration?: number;
            progressState?: { current?: number; duration?: number };
          };

          ytStateRef.current.hasInfo = true;

          if (typeof info.playerState === 'number') {
            const isPlaying = info.playerState === 1;
            ytStateRef.current.playing = isPlaying;
            updateModalPlaying(isPlaying);
          }

          const rawDuration =
            typeof info.duration === 'number'
              ? info.duration
              : typeof info.progressState?.duration === 'number'
              ? info.progressState.duration
              : undefined;

          if (typeof rawDuration === 'number' && Number.isFinite(rawDuration) && rawDuration > 0) {
            ytStateRef.current.duration = rawDuration;
          }

          const rawCurrent =
            typeof info.currentTime === 'number'
              ? info.currentTime
              : typeof info.progressState?.current === 'number'
              ? info.progressState.current
              : undefined;

          if (typeof rawCurrent === 'number' && Number.isFinite(rawCurrent)) {
            const now = Date.now();
            const isLocked = now < ytStateRef.current.seekLockUntil;
            if (!isLocked || Math.abs(rawCurrent - ytStateRef.current.currentTime) <= 1.2) {
              ytStateRef.current.currentTime = rawCurrent;
              ytStateRef.current.lastUpdatedAt = now;
            }
          }

          if (!isScrubbingBarRef.current) {
            setTimeline({
              currentTime: ytStateRef.current.currentTime,
              duration: ytStateRef.current.duration,
            });
          }
        }
      } catch {
        // ignore unrelated postMessage payloads
      }
    };

    window.addEventListener('message', handleMessage);

    let attempts = 0;
    const handshakeTimer = window.setInterval(() => {
      attempts += 1;
      if (ytStateRef.current.hasInfo || attempts > 20) {
        window.clearInterval(handshakeTimer);
        return;
      }
      sendYouTubeHandshake();
    }, 350);

    const tickTimer = window.setInterval(() => {
      if (isScrubbingBarRef.current) return;
      if (videoRef.current) {
        const dur = Number.isFinite(videoRef.current.duration) ? videoRef.current.duration : 0;
        setTimeline({
          currentTime: videoRef.current.currentTime || 0,
          duration: dur,
        });
        return;
      }
      const yt = ytStateRef.current;
      if (yt.hasInfo || yt.duration > 0) {
        const elapsed =
          yt.playing && yt.lastUpdatedAt > 0 ? Math.max(0, (Date.now() - yt.lastUpdatedAt) / 1000) : 0;
        const liveTime =
          yt.duration > 0
            ? Math.min(yt.duration, yt.currentTime + elapsed)
            : yt.currentTime + elapsed;
        setTimeline({ currentTime: liveTime, duration: yt.duration });
      }
    }, 250);

    return () => {
      window.removeEventListener('message', handleMessage);
      window.clearInterval(handshakeTimer);
      window.clearInterval(tickTimer);
    };
  }, [video, sendYouTubeHandshake, sendYouTubeUnmuteOnce, updateModalPlaying]);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current);
      }
    };
  }, []);

  if (!video) return null;

  const resolved = buildEmbedUrl(video.link, false);
  const entry = videoStats[video.id] || { views: 0, liked: false };
  const totalViews = video.baseViews + entry.views;
  const likeDelta = entry.likeOffset ?? (entry.liked ? 1 : 0);
  const totalLikes = Math.max(0, video.baseLikes + likeDelta);
  const currentComments = commentsByVideo[video.id] || [];

  const sendYouTubeCommand = (func: string, args: unknown[] = []) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        '*'
      );
    } catch {
      // ignore iframe postMessage errors
    }
  };

  const getPlayerSnapshot = () => {
    if (resolved?.type === 'video' && videoRef.current) {
      return {
        currentTime: videoRef.current.currentTime || 0,
        duration: Number.isFinite(videoRef.current.duration) ? videoRef.current.duration : 0,
      };
    }
    const yt = ytStateRef.current;
    const elapsed =
      yt.playing && yt.lastUpdatedAt > 0 ? Math.max(0, (Date.now() - yt.lastUpdatedAt) / 1000) : 0;
    const liveTime =
      yt.duration > 0
        ? Math.min(yt.duration, yt.currentTime + elapsed)
        : yt.currentTime + elapsed;
    return {
      currentTime: liveTime,
      duration: yt.duration || 0,
    };
  };

  const seekPlayerTo = (targetTime: number) => {
    const dur =
      resolved?.type === 'video' && videoRef.current && Number.isFinite(videoRef.current.duration)
        ? videoRef.current.duration
        : ytStateRef.current.duration;
    const safeTarget = dur > 0 ? Math.max(0, Math.min(dur, targetTime)) : Math.max(0, targetTime);

    if (resolved?.type === 'video' && videoRef.current) {
      videoRef.current.currentTime = safeTarget;
      setTimeline({ currentTime: safeTarget, duration: dur || 0 });
      return;
    }
    if (resolved?.isYouTube) {
      ytStateRef.current.currentTime = safeTarget;
      ytStateRef.current.lastUpdatedAt = Date.now();
      ytStateRef.current.seekLockUntil = Date.now() + 550;
      setTimeline({ currentTime: safeTarget, duration: ytStateRef.current.duration });
      sendYouTubeCommand('seekTo', [safeTarget, true]);
    }
  };

  const togglePlayPause = () => {
    if (resolved?.type === 'video' && videoRef.current) {
      if (videoRef.current.paused) {
        void videoRef.current.play();
      } else {
        videoRef.current.pause();
      }
      return;
    }
    if (resolved?.isYouTube) {
      const nextPlaying = !ytStateRef.current.playing;
      ytStateRef.current.playing = nextPlaying;
      sendYouTubeCommand(nextPlaying ? 'playVideo' : 'pauseVideo');
    }
  };

  const handleViewportTap = (clientX: number, rect: DOMRect) => {
    const relX = rect.width > 0 ? (clientX - rect.left) / rect.width : 0.5;
    const zone: 'left' | 'center' | 'right' =
      relX < 0.32 ? 'left' : relX > 0.68 ? 'right' : 'center';

    const now = Date.now();
    const canDoubleTapSeek = resolved?.type === 'video' || resolved?.isYouTube;

    if (
      canDoubleTapSeek &&
      zone !== 'center' &&
      lastTapRef.current &&
      lastTapRef.current.zone === zone &&
      now - lastTapRef.current.time < 280
    ) {
      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
      lastTapRef.current = null;
      const delta = zone === 'left' ? -10 : 10;
      const snap = getPlayerSnapshot();
      const target =
        snap.duration > 0
          ? Math.max(0, Math.min(snap.duration, snap.currentTime + delta))
          : Math.max(0, snap.currentTime + delta);
      seekPlayerTo(target);
      setSeekPreview({ time: target, delta, duration: snap.duration });
      window.setTimeout(() => {
        setSeekPreview((prev) => (prev && prev.time === target ? null : prev));
      }, 700);
      return;
    }

    lastTapRef.current = { time: now, zone };

    if (!canDoubleTapSeek || zone === 'center') {
      togglePlayPause();
      return;
    }

    if (tapTimerRef.current !== null) {
      window.clearTimeout(tapTimerRef.current);
    }
    tapTimerRef.current = window.setTimeout(() => {
      tapTimerRef.current = null;
      togglePlayPause();
    }, 240);
  };

  const handleSwipePointerDown = (
    e: PointerEvent<HTMLElement>,
    options?: { allowHorizontal?: boolean }
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button, a, input, textarea, select, label')) return;

    const snap = getPlayerSnapshot();
    const rect = e.currentTarget.getBoundingClientRect();

    gestureRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      pointerId: e.pointerId,
      axis: null,
      captured: false,
      baseTime: snap.currentTime,
      duration: snap.duration,
      surfaceWidth: Math.max(260, rect.width),
      allowHorizontal: Boolean(options?.allowHorizontal),
      pendingSeekTime: null,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
      gestureRef.current.captured = true;
    } catch {
      // ignore pointer capture failures
    }
  };

  const handleSwipePointerMove = (e: PointerEvent<HTMLElement>) => {
    const active = gestureRef.current;
    if (!active || active.pointerId !== e.pointerId) return;

    const dx = e.clientX - active.startX;
    const dy = e.clientY - active.startY;

    if (!active.axis) {
      if (Math.hypot(dx, dy) <= 8) return;
      if (active.allowHorizontal && Math.abs(dx) > Math.abs(dy) * 1.15) {
        active.axis = 'horizontal';
      } else {
        active.axis = 'vertical';
      }
      setIsDragging(true);
    }

    if (active.axis === 'vertical' && hasMultiple) {
      const clamped = Math.max(-120, Math.min(120, dy * 0.55));
      setDragOffsetY(clamped);
    } else if (
      active.axis === 'horizontal' &&
      (resolved?.type === 'video' || resolved?.isYouTube)
    ) {
      const spanSec =
        active.duration > 0
          ? active.duration <= 120
            ? active.duration
            : Math.min(180, active.duration * 0.5)
          : 60;
      const deltaSec = (dx / active.surfaceWidth) * spanSec;
      const targetTime =
        active.duration > 0
          ? Math.max(0, Math.min(active.duration, active.baseTime + deltaSec))
          : Math.max(0, active.baseTime + deltaSec);
      active.pendingSeekTime = targetTime;
      setSeekPreview({
        time: targetTime,
        delta: Math.round(targetTime - active.baseTime),
        duration: active.duration,
      });
      setTimeline((prev) => ({
        currentTime: targetTime,
        duration: active.duration || prev.duration,
      }));
    }
  };

  const handleSwipePointerEnd = (
    e: PointerEvent<HTMLElement>,
    commitSwipe: boolean,
    options?: { allowTapControl?: boolean }
  ) => {
    const active = gestureRef.current;
    if (!active || active.pointerId !== e.pointerId) return;

    const { startY, axis, captured, pendingSeekTime } = active;
    gestureRef.current = null;
    setIsDragging(false);
    setDragOffsetY(0);

    if (captured) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore pointer release failures
      }
    }

    if (!commitSwipe) {
      setSeekPreview(null);
      return;
    }

    if (axis === 'vertical') {
      setSeekPreview(null);
      const swipeUpDelta = startY - e.clientY;
      if (Math.abs(swipeUpDelta) >= 40) {
        goToRelativeVideo(swipeUpDelta > 0 ? 1 : -1);
      }
      return;
    }

    if (axis === 'horizontal') {
      if (pendingSeekTime !== null) {
        seekPlayerTo(pendingSeekTime);
      }
      setSeekPreview(null);
      return;
    }

    if (options?.allowTapControl) {
      handleViewportTap(e.clientX, e.currentTarget.getBoundingClientRect());
    }
  };

  const handleWheelNavigate = (deltaX: number, deltaY: number) => {
    if (!hasMultiple || Math.abs(deltaY) < 30 || Math.abs(deltaY) <= Math.abs(deltaX)) return;
    const now = Date.now();
    if (now - wheelCooldownRef.current < 420) return;
    wheelCooldownRef.current = now;
    goToRelativeVideo(deltaY > 0 ? 1 : -1);
  };

  const handleSubmitComment = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = commentName.trim();
    const trimmedText = commentText.trim();
    if (!trimmedName || !trimmedText) return;

    onAddComment(video, trimmedName, trimmedText);
    setCommentName('');
    setCommentText('');
    if (commentListRef.current) {
      commentListRef.current.scrollTop = 0;
    }
  };

  const toggleCommentLike = (commentId: string) => {
    onToggleCommentLike(video.id, commentId);
  };

  const isMobilePortrait = mobileViewport.isMobilePortrait;
  const mobileModalStyle =
    !isFullscreen && isMobilePortrait && mobileViewport.modalHeightPx
      ? { height: `${mobileViewport.modalHeightPx}px` }
      : undefined;

  return (
    <div
      id="video-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleCloseModal();
      }}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-black flex items-center justify-center p-0'
          : isMobilePortrait
          ? 'fixed inset-0 z-50 bg-night-surface/90 backdrop-blur-sm flex items-center justify-center p-3'
          : 'fixed inset-0 z-50 bg-night-surface/85 backdrop-blur-sm flex items-center justify-center p-gutter-md'
      }
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
    >
      <div
        style={mobileModalStyle}
        className={
          isFullscreen
            ? 'bg-black w-full h-full max-w-none max-h-none flex flex-col overflow-hidden'
            : isMobilePortrait
            ? 'bg-night-surface-container border border-night-outline rounded-xl w-full max-h-none flex flex-col overflow-hidden shadow-2xl'
            : 'bg-night-surface-container border border-night-outline rounded-xl max-w-6xl w-full h-[82vh] max-h-[780px] flex flex-row overflow-hidden shadow-2xl'
        }
      >
        {/* Left / Top Column: Expanded Video Stage + Swipe Up to Watch More */}
        <div
          ref={stageRef}
          className={
            !isFullscreen && isMobilePortrait
              ? 'h-[55%] shrink-0 min-h-0 flex flex-col bg-black relative select-none overflow-hidden'
              : 'flex-1 min-h-0 flex flex-col bg-black relative select-none overflow-hidden'
          }
          onWheel={(e) => handleWheelNavigate(e.deltaX, e.deltaY)}
        >
          <HeaderArgbLed
            active={isModalPlaying}
            className="pointer-events-none absolute inset-x-0 top-0 h-8 overflow-hidden z-20"
          />

          {/* Floating Close Button (fullscreen & mobile portrait) */}
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Đóng video"
            className={`${isFullscreen || isMobilePortrait ? 'inline-flex' : 'hidden'} absolute top-3 right-3 z-30 items-center justify-center ${
              isMobilePortrait && !isFullscreen ? 'w-12 h-12' : 'w-9 h-9'
            } rounded-full bg-night-surface-low/85 border border-night-outline text-night-on-surface hover:bg-night-primary hover:text-night-on-primary transition-colors cursor-pointer`}
          >
            <span className={`material-symbols-outlined ${isMobilePortrait && !isFullscreen ? 'text-[26px]' : 'text-[20px]'}`}>
              close
            </span>
          </button>

          {/* Video Viewport */}
          <div
            key={video.id}
            style={{
              transform: dragOffsetY !== 0 ? `translateY(${dragOffsetY}px)` : undefined,
              transition: isDragging ? 'none' : 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-black"
          >
            {resolved && resolved.type === 'video' ? (
              <video
                ref={videoRef}
                src={resolved.src}
                className="w-full h-full object-contain bg-black"
                controls
                autoPlay
                playsInline
                onLoadedMetadata={(e) => {
                  if (!hasForcedUnmuteRef.current) {
                    hasForcedUnmuteRef.current = true;
                    e.currentTarget.muted = false;
                    e.currentTarget.volume = 1;
                    void e.currentTarget.play().catch(() => {});
                  }
                }}
                onPlay={() => updateModalPlaying(true)}
                onPause={() => updateModalPlaying(false)}
                onEnded={() => updateModalPlaying(false)}
              />
            ) : resolved && resolved.type === 'iframe' ? (
              <iframe
                ref={iframeRef}
                src={resolved.src}
                title={video.title}
                onLoad={() => {
                  sendYouTubeHandshake();
                  sendYouTubeUnmuteOnce();
                }}
                className="w-full h-full border-0"
                allowFullScreen
                allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-gutter-sm p-gutter-md text-center bg-night-surface-low">
                <span className="material-symbols-outlined text-headline-lg text-night-secondary">
                  play_circle
                </span>
                <span className="font-body text-body-md text-night-on-surface-variant">
                  Video này chưa được gắn đường dẫn phát trực tiếp.
                </span>
              </div>
            )}

            {/* Full-body swipe/scrub/tap gesture surface leaving bottom 64px free for native scrubbing & fullscreen controls */}
            {(hasMultiple || resolved?.type === 'video' || resolved?.isYouTube) && (
              <div
                aria-hidden="true"
                onPointerDown={(e) => handleSwipePointerDown(e, { allowHorizontal: true })}
                onPointerMove={handleSwipePointerMove}
                onPointerUp={(e) => handleSwipePointerEnd(e, true, { allowTapControl: true })}
                onPointerCancel={(e) => handleSwipePointerEnd(e, false)}
                className="absolute inset-x-0 top-0 bottom-16 z-10 touch-none cursor-grab active:cursor-grabbing"
              />
            )}

            {/* Horizontal Scrub Time Indicator */}
            {seekPreview && (
              <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 px-4 py-2 rounded-full bg-night-surface-low/85 backdrop-blur-sm border border-night-secondary/70 font-mono text-mono-sm text-night-on-surface tabular-nums shadow-lg whitespace-nowrap">
                {seekPreview.delta >= 0 ? `+${seekPreview.delta}s` : `${seekPreview.delta}s`}
                {seekPreview.duration > 0
                  ? ` · ${formatTimeSec(seekPreview.time)} / ${formatTimeSec(seekPreview.duration)}`
                  : ` · ${formatTimeSec(seekPreview.time)}`}
              </div>
            )}

            {/* Right-edge Up/Down Video Switcher Arrows */}
            {hasMultiple && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2 z-30 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => goToRelativeVideo(-1)}
                  aria-label="Video trước"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-night-surface-low/85 backdrop-blur-sm border border-night-outline text-night-on-surface hover:border-night-secondary hover:text-night-secondary transition-colors shadow-lg cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    keyboard_arrow_up
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => goToRelativeVideo(1)}
                  aria-label="Video tiếp theo"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-night-surface-low/85 backdrop-blur-sm border border-night-outline text-night-on-surface hover:border-night-secondary hover:text-night-secondary transition-colors shadow-lg cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    keyboard_arrow_down
                  </span>
                </button>
              </div>
            )}

            {/* First-time-only faint swipe suggestion */}
            {showSwipeHint && hasMultiple && (
              <div className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-night-surface-low/60 backdrop-blur-sm border border-night-outline/50 text-[11px] font-mono text-night-on-surface/65 whitespace-nowrap">
                Vuốt để xem thêm
              </div>
            )}
          </div>

          {/* Synced Interactive Timeline Bar */}
          {(resolved?.type === 'video' || resolved?.isYouTube) && timeline.duration > 0 && (
            <div
              ref={scrubTrackRef}
              role="slider"
              aria-label="Thanh tua thời gian video"
              aria-valuemin={0}
              aria-valuemax={Math.round(timeline.duration)}
              aria-valuenow={Math.round(timeline.currentTime)}
              tabIndex={0}
              onPointerDown={(e) => {
                e.stopPropagation();
                isScrubbingBarRef.current = true;
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore pointer capture failures
                }
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = rect.width > 0 ? Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) : 0;
                const target = ratio * timeline.duration;
                setTimeline({ currentTime: target, duration: timeline.duration });
              }}
              onPointerMove={(e) => {
                if (!isScrubbingBarRef.current) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = rect.width > 0 ? Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) : 0;
                const target = ratio * timeline.duration;
                setTimeline({ currentTime: target, duration: timeline.duration });
              }}
              onPointerUp={(e) => {
                if (!isScrubbingBarRef.current) return;
                isScrubbingBarRef.current = false;
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // ignore
                }
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = rect.width > 0 ? Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) : 0;
                seekPlayerTo(ratio * timeline.duration);
              }}
              onPointerCancel={() => {
                isScrubbingBarRef.current = false;
              }}
              className="group/bar relative h-2.5 w-full bg-night-surface-high/90 cursor-pointer touch-none shrink-0 flex items-center"
            >
              <div
                className="h-1 group-hover/bar:h-1.5 bg-night-secondary transition-[height] duration-150 relative"
                style={{
                  width: `${Math.max(0, Math.min(100, (timeline.currentTime / timeline.duration) * 100))}%`,
                }}
              >
                <span className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-2.5 h-2.5 rounded-full bg-night-on-surface shadow opacity-0 group-hover/bar:opacity-100 transition-opacity" />
              </div>
            </div>
          )}

          {/* Bottom Metadata + Views & Likes Bar */}
          <div
            onPointerDown={(e) => handleSwipePointerDown(e, { allowHorizontal: false })}
            onPointerMove={handleSwipePointerMove}
            onPointerUp={(e) => handleSwipePointerEnd(e, true)}
            onPointerCancel={(e) => handleSwipePointerEnd(e, false)}
            className={`bg-night-surface-low/95 border-t border-night-outline flex items-center justify-between gap-gutter-sm shrink-0 touch-none cursor-grab active:cursor-grabbing ${
              !isFullscreen && isMobilePortrait ? 'px-5 py-3.5' : 'px-gutter-md py-2.5'
            }`}
          >
            <div className="flex items-center gap-gutter-sm min-w-0">
              <span
                className={`font-mono text-night-secondary uppercase whitespace-nowrap ${
                  !isFullscreen && isMobilePortrait ? 'text-[18px]' : 'text-mono-sm'
                }`}
              >
                {video.tag}
              </span>
              <span className="text-night-outline" aria-hidden="true">
                ·
              </span>
              <span
                className={`font-mono text-night-on-surface-variant tabular-nums whitespace-nowrap ${
                  !isFullscreen && isMobilePortrait ? 'text-[18px]' : 'text-mono-sm'
                }`}
              >
                {timeline.duration > 0
                  ? `${formatTimeSec(timeline.currentTime)} / ${formatTimeSec(timeline.duration)}`
                  : video.duration}
              </span>
              {hasMultiple && currentIndex >= 0 && (
                <>
                  <span className="text-night-outline" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={`font-mono text-night-on-surface-variant tabular-nums whitespace-nowrap ${
                      !isFullscreen && isMobilePortrait ? 'text-[18px]' : 'text-mono-sm'
                    }`}
                  >
                    {currentIndex + 1}/{videos.length}
                  </span>
                </>
              )}
            </div>

            <div
              className="flex items-center gap-gutter-md shrink-0"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <span
                className={`inline-flex items-center gap-1.5 font-mono text-night-on-surface-variant tabular-nums whitespace-nowrap ${
                  !isFullscreen && isMobilePortrait ? 'text-[18px]' : 'text-mono-sm'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-night-secondary ${
                    !isFullscreen && isMobilePortrait ? 'text-[22px]' : 'text-[16px]'
                  }`}
                  aria-hidden="true"
                >
                  visibility
                </span>
                <span>{totalViews} lượt xem</span>
              </span>

              <button
                type="button"
                onClick={() => onToggleLike(video.id)}
                aria-pressed={entry.liked}
                aria-label={entry.liked ? 'Bỏ tim video' : 'Thả tim video'}
                title={entry.liked ? 'Bỏ tim' : 'Thả tim'}
                className={
                  entry.liked
                    ? `inline-flex items-center gap-1.5 rounded-full bg-night-primary/20 border border-night-primary-bright text-night-primary-bright shadow-[0_0_16px_-4px_rgba(255,77,121,0.55)] transition-colors font-mono tabular-nums cursor-pointer whitespace-nowrap shrink-0 ${
                        !isFullscreen && isMobilePortrait ? 'px-4 py-1.5 text-[18px]' : 'px-3 py-1 text-mono-sm'
                      }`
                    : `inline-flex items-center gap-1.5 rounded-full bg-night-surface-container border border-night-outline text-night-on-surface-variant hover:border-night-primary-bright hover:text-night-primary-bright transition-colors font-mono tabular-nums cursor-pointer whitespace-nowrap shrink-0 ${
                        !isFullscreen && isMobilePortrait ? 'px-4 py-1.5 text-[18px]' : 'px-3 py-1 text-mono-sm'
                      }`
                }
              >
                <span
                  className={`material-symbols-outlined ${
                    !isFullscreen && isMobilePortrait ? 'text-[20px]' : 'text-[15px]'
                  }`}
                  aria-hidden="true"
                >
                  favorite
                </span>
                <span>{totalLikes} thích</span>
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-pressed={isFullscreen}
                aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Mở toàn màn hình'}
                title={isFullscreen ? 'Thoát toàn màn hình' : 'Mở toàn màn hình'}
                className={
                  isFullscreen
                    ? 'inline-flex items-center justify-center w-8 h-8 rounded-full bg-night-secondary/20 border border-night-secondary text-night-secondary transition-colors cursor-pointer shrink-0'
                    : `inline-flex items-center justify-center rounded-full bg-night-surface-container border border-night-outline text-night-on-surface hover:border-night-secondary hover:text-night-secondary transition-colors cursor-pointer shrink-0 ${
                        isMobilePortrait ? 'w-11 h-11' : 'w-8 h-8'
                      }`
                }
              >
                <span
                  className={`material-symbols-outlined ${
                    !isFullscreen && isMobilePortrait ? 'text-[24px]' : 'text-[18px]'
                  }`}
                  aria-hidden="true"
                >
                  {isFullscreen ? 'fullscreen_exit' : 'fullscreen'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Right / Bottom Column: Title, Description, Comments List & Input */}
        <aside
          className={
            isFullscreen
              ? 'hidden'
              : isMobilePortrait
              ? 'w-full flex-1 min-h-0 border-t border-night-outline bg-night-surface-container flex flex-col'
              : 'w-[400px] shrink-0 border-l border-night-outline bg-night-surface-container flex flex-col min-h-0'
          }
        >
          {/* Top Title, Description + Desktop Close Button */}
          <div
            className={`border-b border-night-outline flex items-start justify-between gap-gutter-md shrink-0 ${
              isMobilePortrait ? 'px-6 py-4' : 'px-gutter-lg py-gutter-md'
            }`}
          >
            <div className="flex flex-col gap-1.5 min-w-0">
              <h3
                className={`font-title text-night-on-surface text-balance ${
                  isMobilePortrait ? 'text-[26px] leading-snug' : 'text-title-lg'
                }`}
              >
                {video.title}
              </h3>
              <p
                className={`font-body text-night-on-surface-variant text-pretty leading-relaxed ${
                  isMobilePortrait ? 'text-[20px]' : 'text-body-md'
                }`}
              >
                {video.desc}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCloseModal}
              aria-label="Đóng video"
              className={`${
                isMobilePortrait ? 'hidden' : 'inline-flex'
              } items-center justify-center w-9 h-9 rounded-full bg-night-surface-high text-night-on-surface hover:bg-night-primary hover:text-night-on-primary transition-colors cursor-pointer shrink-0`}
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          {/* Comments Sub-Header */}
          <div
            className={`border-b border-night-outline bg-night-surface-low/50 flex items-center justify-between gap-gutter-sm shrink-0 ${
              isMobilePortrait ? 'px-6 py-3' : 'px-gutter-lg py-2.5'
            }`}
          >
            <span
              className={`inline-flex items-center gap-2 font-mono text-night-secondary uppercase ${
                isMobilePortrait ? 'text-[18px]' : 'text-mono-sm'
              }`}
            >
              <span
                className={`material-symbols-outlined ${
                  isMobilePortrait ? 'text-[20px]' : 'text-[15px]'
                }`}
                aria-hidden="true"
              >
                chat_bubble
              </span>
              <span>Bình luận</span>
            </span>
            <span
              className={`font-mono text-night-on-surface-variant tabular-nums ${
                isMobilePortrait ? 'text-[18px]' : 'text-mono-sm'
              }`}
            >
              {currentComments.length}
            </span>
          </div>

          {/* Scrollable Comments Feed */}
          <div
            ref={commentListRef}
            className={`flex-1 min-h-0 overflow-y-auto overscroll-contain scroll-smooth comment-scroll flex flex-col ${
              isMobilePortrait ? 'px-6 py-4 gap-3.5' : 'p-gutter-lg gap-gutter-sm'
            }`}
          >
            {currentComments.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-8 text-center gap-2">
                <span className="material-symbols-outlined text-headline-md text-night-outline" aria-hidden="true">
                  forum
                </span>
                <p
                  className={`font-body text-night-on-surface-variant max-w-[30ch] ${
                    isMobilePortrait ? 'text-[19px]' : 'text-[13px]'
                  }`}
                >
                  Chưa có bình luận nào cho video này. Hãy là người đầu tiên chia sẻ cảm nhận!
                </p>
              </div>
            ) : (
              currentComments.map((item) => (
                <article
                  key={item.id}
                  className={`bg-night-surface-low border border-night-outline rounded-lg flex flex-col shrink-0 ${
                    isMobilePortrait ? 'p-4 gap-2' : 'p-3 gap-1.5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`inline-flex items-center justify-center rounded-full bg-night-primary/20 border border-night-primary-bright font-mono text-night-primary-bright shrink-0 ${
                          isMobilePortrait ? 'w-9 h-9 text-[14px]' : 'w-6 h-6 text-[10px]'
                        }`}
                      >
                        {item.initials || 'KH'}
                      </span>
                      <span
                        className={`font-label text-night-on-surface truncate ${
                          isMobilePortrait ? 'text-[19px]' : 'text-label-sm'
                        }`}
                      >
                        {item.name || 'Khách hàng'}
                      </span>
                      <span
                        className={`font-mono text-night-on-surface-variant whitespace-nowrap ${
                          isMobilePortrait ? 'text-[16px]' : 'text-[11px]'
                        }`}
                      >
                        · {formatCommentTime(item.createdAt)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleCommentLike(item.id)}
                        aria-pressed={item.liked}
                        aria-label={item.liked ? 'Bỏ thích bình luận' : 'Thích bình luận'}
                        title={item.liked ? 'Bỏ tim' : 'Thả tim'}
                        className={
                          item.liked
                            ? `inline-flex items-center gap-1 rounded-full bg-night-primary/20 border border-night-primary-bright text-night-primary-bright transition-colors font-mono tabular-nums cursor-pointer shrink-0 ${
                                isMobilePortrait ? 'px-3 py-1 text-[16px]' : 'px-2 py-0.5 text-[11px]'
                              }`
                            : `inline-flex items-center gap-1 rounded-full bg-night-surface border border-night-outline text-night-on-surface-variant hover:text-night-primary-bright hover:border-night-primary-bright transition-colors font-mono tabular-nums cursor-pointer shrink-0 ${
                                isMobilePortrait ? 'px-3 py-1 text-[16px]' : 'px-2 py-0.5 text-[11px]'
                              }`
                        }
                      >
                        <span
                          className={`material-symbols-outlined ${
                            isMobilePortrait ? 'text-[18px]' : 'text-[13px]'
                          }`}
                          aria-hidden="true"
                        >
                          favorite
                        </span>
                        <span>{item.likes || 0}</span>
                      </button>

                      {item.isOwn && (
                        <button
                          type="button"
                          onClick={() => onDeleteComment(video.id, item.id)}
                          aria-label="Xoá bình luận"
                          title="Xoá bình luận"
                          className={`inline-flex items-center justify-center rounded-full bg-night-surface border border-night-outline text-night-on-surface-variant hover:text-night-primary-bright hover:border-night-primary-bright transition-colors cursor-pointer shrink-0 ${
                            isMobilePortrait ? 'w-9 h-9' : 'w-6 h-6'
                          }`}
                        >
                          <span
                            className={`material-symbols-outlined ${
                              isMobilePortrait ? 'text-[20px]' : 'text-[14px]'
                            }`}
                            aria-hidden="true"
                          >
                            delete
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                  <p
                    className={`font-body leading-snug text-night-on-surface-variant ${
                      isMobilePortrait ? 'text-[19px]' : 'text-[13px]'
                    }`}
                  >
                    {item.text}
                  </p>
                </article>
              ))
            )}
          </div>

          {/* Write Comment Form */}
          <form
            onSubmit={handleSubmitComment}
            className={`border-t border-night-outline bg-night-surface-low/70 flex flex-col gap-2 shrink-0 ${
              isMobilePortrait ? 'px-6 py-4' : 'p-gutter-md'
            }`}
          >
            <div className={`flex items-center ${isMobilePortrait ? 'gap-3' : 'gap-2'}`}>
              <input
                ref={commentNameInputRef}
                type="text"
                required
                value={commentName}
                onChange={(e) => setCommentName(e.target.value)}
                placeholder="Tên bạn"
                aria-label="Tên bạn"
                className={`w-1/3 rounded-lg bg-night-surface border border-night-outline text-night-on-surface placeholder:text-night-on-surface-variant font-body focus:outline-none focus:border-night-secondary focus:ring-1 focus:ring-night-secondary ${
                  isMobilePortrait ? 'px-4 py-3 text-[19px]' : 'px-3 py-2 text-[13px]'
                }`}
              />
              <input
                ref={commentTextInputRef}
                type="text"
                required
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Viết bình luận..."
                aria-label="Viết bình luận"
                className={`flex-1 min-w-0 rounded-lg bg-night-surface border border-night-outline text-night-on-surface placeholder:text-night-on-surface-variant font-body focus:outline-none focus:border-night-secondary focus:ring-1 focus:ring-night-secondary ${
                  isMobilePortrait ? 'px-4 py-3 text-[19px]' : 'px-3 py-2 text-[13px]'
                }`}
              />
              <button
                type="submit"
                aria-label="Gửi bình luận"
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-night-secondary text-night-on-secondary font-label hover:opacity-90 transition-opacity shrink-0 cursor-pointer ${
                  isMobilePortrait ? 'px-5 py-3 text-[19px]' : 'px-3.5 py-2 text-label-sm'
                }`}
              >
                <span
                  className={`material-symbols-outlined ${
                    isMobilePortrait ? 'text-[20px]' : 'text-[15px]'
                  }`}
                  aria-hidden="true"
                >
                  send
                </span>
                <span>Gửi</span>
              </button>
            </div>
          </form>
        </aside>
      </div>
    </div>
  );
}

interface AllVideosModalProps {
  isOpen: boolean;
  videos: HighlightVideo[];
  videoStats: VideoStatsMap;
  onClose: () => void;
  onSelectVideo: (video: HighlightVideo) => void;
  onToggleLike: (videoId: string) => void;
}

export function AllVideosModal({
  isOpen,
  videos,
  videoStats,
  onClose,
  onSelectVideo,
  onToggleLike,
}: AllVideosModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      id="all-videos-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-night-surface/85 backdrop-blur-sm flex items-center justify-center p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="all-videos-title"
    >
      <div className="bg-night-surface-container border border-night-outline rounded-xl max-w-5xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-gutter-xl py-gutter-lg border-b border-night-outline flex items-center justify-between gap-gutter-md bg-night-surface-low/60 shrink-0">
          <div className="flex flex-col gap-0.5">
            <h3 id="all-videos-title" className="font-headline text-headline-md text-night-on-surface uppercase">
              TẤT CẢ VIDEO HIGHLIGHT
            </h3>
            <p className="font-body text-body-md text-night-on-surface-variant">
              Cuộn xuống để xem thêm các đêm diễn trước đây của DJ TUZEN
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng danh sách video"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-night-surface-high text-night-on-surface hover:bg-night-primary hover:text-night-on-primary transition-colors shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain scroll-smooth comment-scroll p-gutter-lg">
          <div className="grid grid-cols-3 gap-gutter-md">
            {videos.length === 0 ? (
              <div className="col-span-full py-10 px-gutter-lg rounded-lg bg-night-surface-low border border-night-outline text-center font-body text-body-md text-night-on-surface-variant">
                Chưa có video nào trong danh sách.
              </div>
            ) : (
              videos.map((video, idx) => {
                const entry = videoStats[video.id] || { views: 0, liked: false };
                const totalViews = video.baseViews + entry.views;
                const likeDelta = entry.likeOffset ?? (entry.liked ? 1 : 0);
                const totalLikes = Math.max(0, video.baseLikes + likeDelta);
                const isCyan = idx % 2 === 1;
                const playBg = isCyan
                  ? 'bg-night-secondary text-night-on-secondary'
                  : 'bg-night-primary text-night-on-primary';

                return (
                  <div
                    key={video.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      onClose();
                      onSelectVideo(video);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onClose();
                        onSelectVideo(video);
                      }
                    }}
                    className="group bg-night-surface-low border border-night-outline rounded-lg overflow-hidden cursor-pointer flex flex-col justify-between hover:border-night-primary-bright transition-colors"
                  >
                    <div className="relative h-40 overflow-hidden">
                      <ResilientImage
                        src={video.cover}
                        alt={video.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        fallbackLabel={video.title}
                      />
                      <div className="absolute inset-0 bg-night-surface/40 flex items-center justify-center">
                        <span
                          className={`inline-flex items-center justify-center w-11 h-11 rounded-full ${playBg} shadow-md`}
                        >
                          <span className="material-symbols-outlined" aria-hidden="true">
                            play_arrow
                          </span>
                        </span>
                      </div>
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-night-surface-low/90 border border-night-outline font-mono text-[11px] text-night-secondary">
                        {video.tag}
                      </span>
                      <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-night-surface-low/90 font-mono text-[11px] text-night-on-surface tabular-nums">
                        {video.duration}
                      </span>
                    </div>

                    <div className="p-3.5 flex flex-col gap-2 flex-1 justify-between">
                      <div className="flex flex-col gap-1">
                        <h4 className="font-title text-title-md text-night-on-surface">
                          {video.title}
                        </h4>
                      </div>
                      <div className="pt-2 border-t border-night-outline/70 flex items-center justify-between font-mono text-[11px] text-night-on-surface-variant tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px] text-night-secondary" aria-hidden="true">
                            visibility
                          </span>
                          <span>{totalViews}</span>
                        </span>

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
                              ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-night-primary/20 border border-night-primary-bright text-night-primary-bright transition-colors cursor-pointer'
                              : 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-night-surface border border-night-outline hover:border-night-primary-bright hover:text-night-primary-bright transition-colors cursor-pointer'
                          }
                        >
                          <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                            favorite
                          </span>
                          <span>{totalLikes}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
