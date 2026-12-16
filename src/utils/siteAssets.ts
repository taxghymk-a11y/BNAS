import hoardingImg from '../assets/images/hoarding_guwahati_gsroad_1794554809033.jpg';
import unipoleImg from '../assets/images/unipole_highway_assam_1794554810064.jpg';
import rooftopImg from '../assets/images/rooftop_billboard_commercial_1794554809501.jpg';

export const GENERATED_SITE_ASSETS = {
  hoarding: hoardingImg,
  unipole: unipoleImg,
  rooftop: rooftopImg,
};

const ASSET_MAP: Record<string, string> = {
  '/src/assets/images/hoarding_guwahati_gsroad_1794554809033.jpg': hoardingImg,
  '/src/assets/images/unipole_highway_assam_1794554810064.jpg': unipoleImg,
  '/src/assets/images/rooftop_billboard_commercial_1794554809501.jpg': rooftopImg,
};

export function resolveSiteImage(src: string | undefined): string {
  if (!src) return hoardingImg;
  return ASSET_MAP[src] || src;
}
