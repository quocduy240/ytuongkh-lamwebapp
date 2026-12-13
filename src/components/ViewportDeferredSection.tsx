import { ReactNode, useEffect, useRef, useState } from 'react';

interface ViewportDeferredSectionProps {
  children: ReactNode;
  minHeight?: number | string;
  rootMargin?: string;
  anchorIds?: string[];
  className?: string;
}

/**
 * Delays mounting heavy below-the-fold sections (and loading their lazy JS chunks)
 * until the visitor scrolls within `rootMargin` (default 400px), reserving a fixed
 * placeholder height to keep CLS < 0.1.
 */
export function ViewportDeferredSection({
  children,
  minHeight = 420,
  rootMargin = '400px 0px',
  anchorIds,
  className,
}: ViewportDeferredSectionProps) {
  const [shouldRender, setShouldRender] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    if (typeof IntersectionObserver === 'undefined') return true;
    const hash = window.location.hash.replace(/^#/, '').toLowerCase();
    if (hash && anchorIds?.some((id) => id.toLowerCase() === hash)) {
      return true;
    }
    return false;
  });

  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (shouldRender) return;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldRender(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldRender(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );

    observer.observe(el);

    const onHashChange = () => {
      const hash = window.location.hash.replace(/^#/, '').toLowerCase();
      if (hash && anchorIds?.some((id) => id.toLowerCase() === hash)) {
        setShouldRender(true);
        observer.disconnect();
      }
    };
    window.addEventListener('hashchange', onHashChange);

    return () => {
      observer.disconnect();
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [shouldRender, rootMargin, anchorIds]);

  if (shouldRender) {
    return <>{children}</>;
  }

  return (
    <div
      ref={sentinelRef}
      id={anchorIds?.[0]}
      className={className}
      style={{ minHeight: typeof minHeight === 'number' ? `${minHeight}px` : minHeight }}
      aria-hidden="true"
    />
  );
}
