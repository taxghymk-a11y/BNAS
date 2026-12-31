import hoardingImg from '../assets/images/hoarding_guwahati_gsroad_1794554809033.jpg';
import unipoleImg from '../assets/images/unipole_highway_assam_1794554810064.jpg';
import rooftopImg from '../assets/images/rooftop_billboard_commercial_1794554809501.jpg';

export const GENERATED_SITE_ASSETS = {
  hoarding: hoardingImg,
  unipole: unipoleImg,
  rooftop: rooftopImg,
};

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpe?g|gif|webp|bmp);base64,/i;
const SAFE_DATA_DOWNLOAD_RE =
  /^data:(image\/(png|jpe?g|gif|webp|bmp)|application\/pdf|application\/vnd\.openxmlformats-officedocument\.|application\/vnd\.ms-excel|text\/csv|text\/plain);base64,/i;

export function sanitizeImageSrc(src: string | undefined): string | undefined {
  if (!src || typeof src !== 'string') return undefined;
  const trimmed = src.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (SAFE_DATA_IMAGE_RE.test(trimmed)) return trimmed;
  if (/^blob:/i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
  } catch {
    return undefined;
  }
  return undefined;
}

export function sanitizeDownloadHref(href: string | undefined): string {
  if (!href || typeof href !== 'string') return '#';
  const trimmed = href.trim();
  if (!trimmed) return '#';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (SAFE_DATA_DOWNLOAD_RE.test(trimmed)) return trimmed;
  if (/^blob:/i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
  } catch {
    return '#';
  }
  return '#';
}

export function isSampleSiteAsset(src: string | undefined): boolean {
  if (!src || typeof src !== 'string') return false;
  return src.trim().startsWith('/src/assets/images/');
}

export function resolveSiteImage(src: string | undefined): string {
  if (!src || isSampleSiteAsset(src)) return '';
  return sanitizeImageSrc(src) || '';
}
