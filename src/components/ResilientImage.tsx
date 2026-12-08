import { useState, type ReactNode } from 'react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallback?: ReactNode;
  fallbackLabel?: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallback,
  fallbackLabel,
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    if (fallback) return <>{fallback}</>;
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-night-surface-container via-night-surface-low to-night-primary/15 text-night-on-surface-variant ${className}`}
        role="img"
        aria-label={alt || fallbackLabel || 'DJ TUZEN'}
      >
        <span className="material-symbols-outlined text-headline-lg text-night-secondary/80" aria-hidden="true">
          album
        </span>
        {fallbackLabel && (
          <span className="font-mono text-mono-sm uppercase tracking-wider text-night-on-surface-variant px-3 text-center">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => setHasError(true)}
    />
  );
}
