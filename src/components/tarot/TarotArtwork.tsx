import { getCardArtworkSrcSet, getCardArtworkUrl } from '@/lib/tarot/artwork';

interface TarotArtworkProps {
  slug: string;
  alt: string;
  sizes: string;
  eager?: boolean;
  className?: string;
}

export function TarotArtwork({ slug, alt, sizes, eager = false, className }: TarotArtworkProps) {
  // Pre-sized WebP files can be served directly from the CDN.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt={alt}
      width={350}
      height={600}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
      sizes={sizes}
      srcSet={getCardArtworkSrcSet(slug)}
      src={getCardArtworkUrl(slug)}
    />
  );
}
