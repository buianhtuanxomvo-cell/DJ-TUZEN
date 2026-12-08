import { ASSETS } from '../data/seedData';
import { HeroLaserCanvas } from './HeroLaserCanvas';
import { ResilientImage } from './ResilientImage';

interface HeroSectionProps {
  showCount: number;
}

export function HeroSection({ showCount }: HeroSectionProps) {
  return (
    <section className="relative bg-night-surface-low border-b border-night-outline overflow-hidden">
      {/* Blurred Flashing Club Stage-Light & Laser Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <ResilientImage
          src={ASSETS.heroBackdrop}
          alt=""
          className="w-full h-full object-cover opacity-15 blur-md scale-105"
          fallback={<div className="w-full h-full bg-night-surface-low" />}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-night-surface-low/95 via-night-surface-low/75 to-night-surface-low/85" />
        <div className="absolute -top-24 -left-20 w-96 h-96 rounded-full bg-night-primary/25 blur-3xl animate-stage-flash-1" />
        <div className="absolute -bottom-24 right-1/4 w-[28rem] h-[28rem] rounded-full bg-night-secondary/20 blur-3xl animate-stage-flash-2" />
        <div className="absolute top-1/4 -right-16 w-80 h-80 rounded-full bg-night-amber/15 blur-3xl animate-stage-flash-3" />
        <HeroLaserCanvas />
      </div>

      {/* Main Hero Grid */}
      <div className="relative z-10 max-w-6xl mx-auto px-page-margin py-gutter-xl grid grid-cols-12 gap-gutter-xl items-center">
        <div className="col-span-6 flex flex-col gap-gutter-lg z-10">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="px-3 py-1 rounded-full bg-night-surface-container border border-night-outline font-mono text-mono-sm text-night-primary-bright uppercase">
              Vinahouse
            </span>
            <span className="px-3 py-1 rounded-full bg-night-surface-container border border-night-outline font-mono text-mono-sm text-night-secondary uppercase">
              Houselak
            </span>
            <span className="px-3 py-1 rounded-full bg-night-surface-container border border-night-outline font-mono text-mono-sm text-night-amber uppercase">
              vinapsy .v.v.
            </span>
          </div>

          <h1 className="font-display text-display-lg text-night-on-surface text-balance uppercase">
            DJ TUZEN
          </h1>

          <p className="font-body text-body-lg text-night-on-surface-variant text-pretty max-w-prose">
            với chất nhạc căng xung tươi và cuốn hút — sẵn sàng khuấy đảo mọi không khí tiệc tùng từ
            phút đầu tiên, giúp bạn và khách mời cháy hết mình trong một đêm tiệc bùng nổ.
          </p>

          <div className="flex flex-wrap items-center gap-gutter-md">
            <a
              href="#dat-lich"
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-3 rounded-full bg-night-primary text-night-on-primary font-label text-label-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <span>Đặt lịch DJ ngay</span>
            </a>

            <a
              href="#lich-trinh"
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-night-secondary text-night-on-secondary font-label text-label-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                celebration
              </span>
              <span>Xem lịch diễn</span>
            </a>
          </div>
        </div>

        <div className="col-span-6">
          <div className="relative max-w-[460px] mx-auto rounded-xl overflow-hidden border border-night-outline bg-night-surface-container">
            <ResilientImage
              src={ASSETS.heroPoster}
              alt="Poster DJ TUZEN bên bàn Pioneer DJ"
              className="w-full aspect-square object-cover object-top"
              fallbackLabel="DJ TUZEN · PIONEER XDJ-RX2"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-night-surface via-transparent to-transparent pointer-events-none" />
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-gutter-md bg-night-surface-low/90 border border-night-outline rounded-md px-gutter-md py-3">
              <div className="flex flex-col">
                <span className="font-mono text-mono-sm text-night-secondary uppercase">
                  BOOKING DJ
                </span>
                <span className="font-title text-title-md text-night-on-surface">
                  Căng - Xung - Tươi
                </span>
              </div>
              <span
                id="hero-show-count"
                className="px-3 py-1 rounded-full bg-night-primary text-night-on-primary font-mono text-mono-sm tabular-nums whitespace-nowrap shrink-0"
              >
                {showCount}+ SHOWS
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Club Spec Ticker Strip */}
      <div className="relative z-10 border-t border-night-outline bg-night-surface">
        <div className="max-w-6xl mx-auto px-page-margin py-gutter-md grid grid-cols-4 gap-gutter-lg">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-title-lg text-night-primary-bright" aria-hidden="true">
              nightlife
            </span>
            <div className="flex flex-col">
              <span id="ticker-show-count" className="font-mono text-mono-md text-night-on-surface tabular-nums">
                {showCount}+ Show
              </span>
              <span className="font-body text-body-md text-night-on-surface-variant">
                Club, Wedding, VIP
              </span>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-title-lg text-night-secondary" aria-hidden="true">
              graphic_eq
            </span>
            <div className="flex flex-col">
              <span className="font-mono text-mono-md text-night-on-surface tabular-nums">
                135–145 BPM
              </span>
              <span className="font-body text-body-md text-night-on-surface-variant">
                Vinahouse &amp; Houselak
              </span>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-title-lg text-night-amber" aria-hidden="true">
              flare
            </span>
            <div className="flex flex-col">
              <span className="font-mono text-mono-md text-night-on-surface tabular-nums">
                Súng khói LED
              </span>
              <span className="font-body text-body-md text-night-on-surface-variant">
                Khói dày đẹp
              </span>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-title-lg text-night-secondary" aria-hidden="true">
              support_agent
            </span>
            <div className="flex flex-col">
              <span className="font-mono text-mono-md text-night-on-surface tabular-nums">
                0969 113 083
              </span>
              <span className="font-body text-body-md text-night-on-surface-variant">
                giữ lịch 24/7
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
