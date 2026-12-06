export const TAROT_ARTWORK_PATH = '/cards/akaxi-v1';

export function getCardArtworkUrl(slug: string) {
  return `${TAROT_ARTWORK_PATH}/${slug}.webp`;
}

export function getCardArtworkSrcSet(slug: string) {
  const src = getCardArtworkUrl(slug);
  const thumb = `${TAROT_ARTWORK_PATH}/112/${slug}.webp 112w`;
  // The supplied Ten of Pentacles is already 224 px wide.
  if (slug === 'ten-of-pentacles') return `${thumb}, ${src} 224w`;
  return `${thumb}, ${TAROT_ARTWORK_PATH}/224/${slug}.webp 224w, ${src} 350w`;
}
