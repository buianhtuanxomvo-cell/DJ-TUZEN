import { ASSETS } from '../data/seedData';
import { HeaderArgbLed } from './HeaderArgbLed';
import { ResilientImage } from './ResilientImage';

interface HeaderProps {
  isMusicPlaying: boolean;
}

export function Header({ isMusicPlaying }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-night-surface-low/95 backdrop-blur-md border-b border-night-outline">
      <div className="max-w-6xl mx-auto px-page-margin py-gutter-md flex items-center justify-between gap-gutter-lg">
        {/* Zone 1: Brand Wordmark / Logo */}
        <a
          href="#"
          className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-night-secondary rounded-md"
          aria-label="DJ TUZEN Trang chủ"
        >
          <ResilientImage
            src={ASSETS.logo}
            alt="DJ TUZEN Logo"
            className="w-36 h-10 object-cover object-center"
            fallback={
              <span className="font-display text-headline-md text-night-on-surface tracking-tight uppercase whitespace-nowrap shrink-0">
                DJ TUZEN
              </span>
            }
          />
        </a>

        {/* Zone 2: Single-line Navigation Links */}
        <nav aria-label="Điều hướng chính" className="flex items-center gap-gutter-lg">
          <a
            href="#highlight"
            className="font-label text-label-lg text-night-on-surface-variant hover:text-night-secondary transition-colors whitespace-nowrap shrink-0"
          >
            Video Highlight
          </a>
          <a
            href="#lich-trinh"
            className="font-label text-label-lg text-night-on-surface-variant hover:text-night-secondary transition-colors whitespace-nowrap shrink-0"
          >
            Lịch diễn &amp; Thuê
          </a>
          <a
            href="#dich-vu"
            className="font-label text-label-lg text-night-on-surface-variant hover:text-night-secondary transition-colors whitespace-nowrap shrink-0"
          >
            Dịch vụ &amp; Thiết bị
          </a>
          <a
            href="#gioi-thieu"
            className="font-label text-label-lg text-night-on-surface-variant hover:text-night-secondary transition-colors whitespace-nowrap shrink-0"
          >
            Giới thiệu
          </a>
        </nav>

        {/* Zone 3: Primary Action CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <a
            href="#dat-lich"
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-night-primary text-night-on-primary font-label text-label-lg shadow-[0_0_20px_-4px_rgba(217,27,82,0.65)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
              event_available
            </span>
            <span>Đặt lịch ngay</span>
          </a>
        </div>
      </div>

      <HeaderArgbLed active={isMusicPlaying} />
    </header>
  );
}
