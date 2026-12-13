import { useState } from 'react';
import { ImageOff } from 'lucide-react';

interface DemoSafeImageProps {
  src?: string;
  alt: string;
  width: number;
  height: number;
  eager?: boolean;
  className?: string;
  fallbackLabel?: string;
}

export function DemoSafeImage({
  src,
  alt,
  width,
  height,
  eager = false,
  className = 'h-full w-full object-cover',
  fallbackLabel,
}: DemoSafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--demo-surface)] px-4 text-center text-xs text-[var(--demo-muted)]"
      >
        <ImageOff className="h-5 w-5 opacity-60" aria-hidden="true" />
        <span className="max-w-[18rem] leading-snug">{fallbackLabel || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
