export function Footer() {
  return (
    <footer className="bg-night-surface-low border-t border-night-outline py-gutter-xl">
      <div className="max-w-6xl mx-auto px-page-margin flex flex-row items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-headline text-headline-md text-night-on-surface">DJ TUZEN</span>
          <span className="font-body text-body-md text-night-on-surface-variant">
            Booking DJ Sự Kiện · Cho Thuê Súng Khói LED &amp; Bàn XDJ-RX2
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-lg font-mono text-mono-sm text-night-on-surface-variant">
          <span>
            Facebook:{' '}
            <a
              href="https://www.facebook.com/DJ.Tuzen"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-night-secondary underline decoration-night-outline underline-offset-4 transition-colors"
            >
              https://www.facebook.com/DJ.Tuzen
            </a>
          </span>
          <span>
            Zalo:{' '}
            <a
              href="https://zalo.me/0969113083"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-night-secondary underline decoration-night-outline underline-offset-4 transition-colors"
            >
              0969113083
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
