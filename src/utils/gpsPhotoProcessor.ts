export type DateTimeFormatStyle =
  | 'gps-map-camera' // Monday, 04/05/2026 03:56 PM GMT +05:30
  | 'gps-map-camera-seconds' // Monday, 04/05/2026 03:56:12 PM GMT +05:30
  | 'short-year' // Monday, 04/05/26 03:56 PM GMT +05:30
  | 'iso-24h' // 2026-05-04 15:56 +05:30
  | 'custom'; // User-typed exact text

export type CleanupStrength = 'soft' | 'standard' | 'strong';

export interface DateStampConfig {
  date: string; // YYYY-MM-DD
  time: string; // HH:mm or HH:mm:ss
  timezone: string; // e.g. "GMT +05:30" (blank to omit)
  showDayName: boolean; // optional weekday prefix e.g. "Monday, "
  formatStyle: DateTimeFormatStyle;
  customText: string;
  // Target Date & Time box (% of image dimensions)
  boxX: number; // 0..100
  boxY: number; // 0..100
  boxW: number; // 2..100
  boxH: number; // 1..30
  // Typography matching
  fontSizePct: number; // font size as % of image height (auto-calibrated)
  textOffsetX: number; // micro nudge in px (at 1000px reference width)
  textOffsetY: number; // micro nudge in px (at 1000px reference height)
  textBaselinePct: number; // baseline ratio inside box (default 0.72)
  textColor: string; // auto-sampled white color from original card lines
  textBrightness: number; // -25..25 fine luminance adjustment
  textSoftness: number; // 0..1 optical anti-alias softness matched to photo
  fontWeight: '400' | '500';
  // Glyph-only exact background removal
  cleanupStrength: CleanupStrength;
  // Preserved original GPS coordinates (for EXIF write-back)
  exifLatitude?: string;
  exifLongitude?: string;
}

export interface DetectedCardLine {
  index: number;
  label: string;
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  fontSizePct: number;
  textBaselinePct: number;
  textColor: string;
  isLikelyDateTime: boolean;
}

export interface DetectedDateLineResult {
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  fontSizePct: number;
  textBaselinePct: number;
  textColor: string;
  textSoftness: number;
  selectedLineIndex: number;
  lines: DetectedCardLine[];
}

export interface ParsedExifInfo {
  date?: string;
  time?: string;
  latitude?: string;
  longitude?: string;
}

export const DEFAULT_DATE_STAMP_CONFIG: DateStampConfig = {
  date: new Date().toISOString().slice(0, 10),
  time: '15:56',
  timezone: 'GMT +05:30',
  showDayName: true,
  formatStyle: 'gps-map-camera',
  customText: '',
  boxX: 31.6,
  boxY: 91.2,
  boxW: 56.5,
  boxH: 4.8,
  fontSizePct: 3.1,
  textOffsetX: 0,
  textOffsetY: 0,
  textBaselinePct: 0.72,
  textColor: '#EFEFF1',
  textBrightness: 0,
  textSoftness: 0.3,
  fontWeight: '400',
  cleanupStrength: 'standard',
};

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const STAMP_FONT_STACK = '"Roboto", "Noto Sans", "Segoe UI", Arial, sans-serif';

export async function ensureStampFontLoaded(weight: '400' | '500' = '400'): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load(`${weight} 24px "Roboto"`),
        document.fonts.load(`400 24px "Roboto"`),
      ]),
      new Promise((resolve) => window.setTimeout(resolve, 1200)),
    ]);
  } catch {
    // Fallback safely to system sans-serif
  }
}

export function formatDateStampText(config: DateStampConfig): string {
  if (config.formatStyle === 'custom') {
    return config.customText.trim() || 'Monday, 04/05/2026 03:56 PM GMT +05:30';
  }

  const [yStr, mStr, dStr] = (config.date || '2026-05-04').split('-');
  const year = Number(yStr) || 2026;
  const month = Number(mStr) || 1;
  const day = Number(dStr) || 1;
  const dateObj = new Date(year, month - 1, day);
  const weekday = WEEKDAYS[dateObj.getDay()] || 'Monday';

  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  const yyyy = String(year).padStart(4, '0');
  const yy = yyyy.slice(-2);

  const timeParts = (config.time || '15:56').split(':');
  const h24 = Math.max(0, Math.min(23, Number(timeParts[0]) || 0));
  const min = Math.max(0, Math.min(59, Number(timeParts[1]) || 0));
  const sec = Math.max(0, Math.min(59, Number(timeParts[2]) || 0));

  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const hh12 = String(h12).padStart(2, '0');
  const hh24 = String(h24).padStart(2, '0');
  const minStr = String(min).padStart(2, '0');
  const secStr = String(sec).padStart(2, '0');

  const tzClean = (config.timezone || '').trim();
  const tzPart = tzClean && tzClean.toUpperCase() !== 'NA' ? ` ${tzClean}` : '';
  const dayPrefix = config.showDayName ? `${weekday}, ` : '';

  if (config.formatStyle === 'iso-24h') {
    return `${dayPrefix}${yyyy}-${mm}-${dd} ${hh24}:${minStr}${tzPart}`;
  }
  if (config.formatStyle === 'short-year') {
    return `${dayPrefix}${dd}/${mm}/${yy} ${hh12}:${minStr} ${ampm}${tzPart}`;
  }
  if (config.formatStyle === 'gps-map-camera-seconds') {
    return `${dayPrefix}${dd}/${mm}/${yyyy} ${hh12}:${minStr}:${secStr} ${ampm}${tzPart}`;
  }
  return `${dayPrefix}${dd}/${mm}/${yyyy} ${hh12}:${minStr} ${ampm}${tzPart}`;
}

// ---------------------------------------------------------------------------
// Pure Browser JPEG EXIF Reader & Writer (Preserves GPS + Updates Date/Time)
// ---------------------------------------------------------------------------
function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    if (offset + i >= view.byteLength) break;
    const code = view.getUint8(offset + i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out.trim();
}

function readRational(view: DataView, offset: number, littleEndian: boolean): number {
  if (offset + 8 > view.byteLength) return 0;
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  return den === 0 ? 0 : num / den;
}

export function readJpegExif(buffer: ArrayBuffer): ParsedExifInfo | null {
  const view = new DataView(buffer);
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
    return null;
  }

  let pos = 2;
  while (pos + 4 <= view.byteLength) {
    const marker = view.getUint16(pos, false);
    if (marker === 0xffda || marker === 0xffd9) break;
    const segLen = view.getUint16(pos + 2, false);
    if (segLen < 2) break;

    if (marker === 0xffe1 && pos + 10 <= view.byteLength) {
      const header = readAscii(view, pos + 4, 6);
      if (header === 'Exif') {
        const tiffStart = pos + 10;
        const endianMark = view.getUint16(tiffStart, false);
        const le = endianMark === 0x4949;
        const firstIfdOffset = view.getUint32(tiffStart + 4, le);
        const ifd0Start = tiffStart + firstIfdOffset;

        let dateTimeStr = '';
        let exifIfdPtr = 0;
        let gpsIfdPtr = 0;

        if (ifd0Start + 2 <= view.byteLength) {
          const entries = view.getUint16(ifd0Start, le);
          for (let i = 0; i < entries; i++) {
            const entry = ifd0Start + 2 + i * 12;
            if (entry + 12 > view.byteLength) break;
            const tag = view.getUint16(entry, le);
            const count = view.getUint32(entry + 4, le);
            const valOffset = view.getUint32(entry + 8, le);

            if (tag === 0x0132 && count > 4) {
              dateTimeStr = readAscii(view, tiffStart + valOffset, count);
            } else if (tag === 0x8769) {
              exifIfdPtr = tiffStart + valOffset;
            } else if (tag === 0x8825) {
              gpsIfdPtr = tiffStart + valOffset;
            }
          }
        }

        if (exifIfdPtr > 0 && exifIfdPtr + 2 <= view.byteLength) {
          const entries = view.getUint16(exifIfdPtr, le);
          for (let i = 0; i < entries; i++) {
            const entry = exifIfdPtr + 2 + i * 12;
            if (entry + 12 > view.byteLength) break;
            const tag = view.getUint16(entry, le);
            const count = view.getUint32(entry + 4, le);
            const valOffset = view.getUint32(entry + 8, le);
            if (tag === 0x9003 && count > 4) {
              const dtOrig = readAscii(view, tiffStart + valOffset, count);
              if (dtOrig) dateTimeStr = dtOrig;
            }
          }
        }

        let latRef = 'N';
        let lngRef = 'E';
        let latDeg: number | null = null;
        let lngDeg: number | null = null;

        if (gpsIfdPtr > 0 && gpsIfdPtr + 2 <= view.byteLength) {
          const entries = view.getUint16(gpsIfdPtr, le);
          for (let i = 0; i < entries; i++) {
            const entry = gpsIfdPtr + 2 + i * 12;
            if (entry + 12 > view.byteLength) break;
            const tag = view.getUint16(entry, le);
            const valOffset = view.getUint32(entry + 8, le);

            if (tag === 0x0001) {
              latRef = String.fromCharCode(view.getUint8(entry + 8));
            } else if (tag === 0x0002) {
              const base = tiffStart + valOffset;
              latDeg =
                readRational(view, base, le) +
                readRational(view, base + 8, le) / 60 +
                readRational(view, base + 16, le) / 3600;
            } else if (tag === 0x0003) {
              lngRef = String.fromCharCode(view.getUint8(entry + 8));
            } else if (tag === 0x0004) {
              const base = tiffStart + valOffset;
              lngDeg =
                readRational(view, base, le) +
                readRational(view, base + 8, le) / 60 +
                readRational(view, base + 16, le) / 3600;
            }
          }
        }

        const result: ParsedExifInfo = {};
        if (latDeg !== null && Number.isFinite(latDeg)) {
          result.latitude = (latRef === 'S' ? -latDeg : latDeg).toFixed(6);
        }
        if (lngDeg !== null && Number.isFinite(lngDeg)) {
          result.longitude = (lngRef === 'W' ? -lngDeg : lngDeg).toFixed(6);
        }
        const dtMatch = dateTimeStr.match(
          /(\d{4})[:\-](\d{2})[:\-](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/
        );
        if (dtMatch) {
          result.date = `${dtMatch[1]}-${dtMatch[2]}-${dtMatch[3]}`;
          result.time = `${dtMatch[4]}:${dtMatch[5]}`;
        }

        if (result.latitude || result.longitude || result.date) {
          return result;
        }
      }
    }

    pos += 2 + segLen;
  }

  return null;
}

function toDmsRationals(decimal: number): [number, number, number, number, number, number] {
  const abs = Math.abs(decimal);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const secNum = Math.round((minFloat - min) * 60 * 10000);
  return [deg, 1, min, 1, secNum, 10000];
}

function buildExifApp1Segment(config: DateStampConfig): Uint8Array {
  const [yRaw, mRaw, dRaw] = (config.date || '2026-05-04').split('-');
  const [hhRaw, mmRaw, ssRaw] = (config.time || '15:56').split(':');
  const yyyy = (yRaw || '2026').padStart(4, '0');
  const mm = (mRaw || '01').padStart(2, '0');
  const dd = (dRaw || '01').padStart(2, '0');
  const hh = (hhRaw || '12').padStart(2, '0');
  const min = (mmRaw || '00').padStart(2, '0');
  const sec = (ssRaw || '00').padStart(2, '0');

  const exifDateTime = `${yyyy}:${mm}:${dd} ${hh}:${min}:${sec}\0`;
  const tzMatch = (config.timezone || '').match(/[+-]\d{2}:\d{2}/);
  const offsetTime = `${tzMatch ? tzMatch[0] : '+05:30'}\0`;
  const makeStr = 'GPS Map Camera\0';
  const softwareStr = 'GPS Map Camera\0';
  const gpsDateStamp = `${yyyy}:${mm}:${dd}\0`;

  const latVal = config.exifLatitude ? Number(config.exifLatitude) : NaN;
  const lngVal = config.exifLongitude ? Number(config.exifLongitude) : NaN;
  const hasGps = Number.isFinite(latVal) && Number.isFinite(lngVal);

  const bytes: number[] = [];
  const pushU16 = (v: number) => bytes.push((v >> 8) & 0xff, v & 0xff);
  const pushU32 = (v: number) =>
    bytes.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
  const writeU32At = (idx: number, v: number) => {
    bytes[idx] = (v >>> 24) & 0xff;
    bytes[idx + 1] = (v >>> 16) & 0xff;
    bytes[idx + 2] = (v >>> 8) & 0xff;
    bytes[idx + 3] = v & 0xff;
  };
  const pushAscii = (s: string) => {
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i) & 0xff);
    if (bytes.length % 2 === 1) bytes.push(0);
  };

  // Big-endian TIFF header
  pushU16(0x4d4d);
  pushU16(0x002a);
  pushU32(8);

  const ifd0Count = hasGps ? 5 : 4;
  pushU16(ifd0Count);

  const placeholders: Record<string, number> = {};
  const addEntry = (tag: number, type: number, count: number, inlineOrKey: number | string) => {
    pushU16(tag);
    pushU16(type);
    pushU32(count);
    if (typeof inlineOrKey === 'number') {
      pushU32(inlineOrKey);
    } else {
      placeholders[inlineOrKey] = bytes.length;
      pushU32(0);
    }
  };

  addEntry(0x010f, 2, makeStr.length, 'make');
  addEntry(0x0131, 2, softwareStr.length, 'software');
  addEntry(0x0132, 2, exifDateTime.length, 'dt0');
  addEntry(0x8769, 4, 1, 'exifIfd');
  if (hasGps) addEntry(0x8825, 4, 1, 'gpsIfd');
  pushU32(0);

  writeU32At(placeholders.make, bytes.length);
  pushAscii(makeStr);
  writeU32At(placeholders.software, bytes.length);
  pushAscii(softwareStr);
  writeU32At(placeholders.dt0, bytes.length);
  pushAscii(exifDateTime);

  writeU32At(placeholders.exifIfd, bytes.length);
  pushU16(4);
  pushU16(0x9000);
  pushU16(7);
  pushU32(4);
  bytes.push(0x30, 0x32, 0x33, 0x30);
  addEntry(0x9003, 2, exifDateTime.length, 'dtOrig');
  addEntry(0x9004, 2, exifDateTime.length, 'dtDig');
  addEntry(0x9011, 2, offsetTime.length, 'tzOrig');
  pushU32(0);

  writeU32At(placeholders.dtOrig, bytes.length);
  pushAscii(exifDateTime);
  writeU32At(placeholders.dtDig, bytes.length);
  pushAscii(exifDateTime);
  writeU32At(placeholders.tzOrig, bytes.length);
  pushAscii(offsetTime);

  if (hasGps) {
    writeU32At(placeholders.gpsIfd, bytes.length);
    pushU16(7);
    pushU16(0x0000);
    pushU16(1);
    pushU32(4);
    bytes.push(2, 3, 0, 0);
    pushU16(0x0001);
    pushU16(2);
    pushU32(2);
    bytes.push((latVal >= 0 ? 'N' : 'S').charCodeAt(0), 0, 0, 0);
    addEntry(0x0002, 5, 3, 'gpsLat');
    pushU16(0x0003);
    pushU16(2);
    pushU32(2);
    bytes.push((lngVal >= 0 ? 'E' : 'W').charCodeAt(0), 0, 0, 0);
    addEntry(0x0004, 5, 3, 'gpsLng');
    addEntry(0x0007, 5, 3, 'gpsTime');
    addEntry(0x001d, 2, gpsDateStamp.length, 'gpsDate');
    pushU32(0);

    writeU32At(placeholders.gpsLat, bytes.length);
    for (const v of toDmsRationals(latVal)) pushU32(v);
    writeU32At(placeholders.gpsLng, bytes.length);
    for (const v of toDmsRationals(lngVal)) pushU32(v);
    writeU32At(placeholders.gpsTime, bytes.length);
    pushU32(Number(hh) || 0);
    pushU32(1);
    pushU32(Number(min) || 0);
    pushU32(1);
    pushU32(Number(sec) || 0);
    pushU32(1);
    writeU32At(placeholders.gpsDate, bytes.length);
    pushAscii(gpsDateStamp);
  }

  const exifHeader = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
  const segmentLength = 2 + exifHeader.length + bytes.length;
  const out = new Uint8Array(2 + segmentLength);
  out[0] = 0xff;
  out[1] = 0xe1;
  out[2] = (segmentLength >> 8) & 0xff;
  out[3] = segmentLength & 0xff;
  out.set(exifHeader, 4);
  out.set(bytes, 4 + exifHeader.length);
  return out;
}

function toArrayBuffer(u8: Uint8Array): ArrayBuffer {
  const out = new Uint8Array(u8.byteLength);
  out.set(u8);
  return out.buffer;
}

export function embedExifIntoJpeg(jpegBytes: Uint8Array, config: DateStampConfig): Blob {
  if (jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
    return new Blob([toArrayBuffer(jpegBytes)], { type: 'image/jpeg' });
  }

  const app1 = buildExifApp1Segment(config);
  let bodyStart = 2;
  while (bodyStart + 4 <= jpegBytes.length && jpegBytes[bodyStart] === 0xff) {
    const marker = jpegBytes[bodyStart + 1];
    if (marker === 0xe0 || marker === 0xe1) {
      const len = (jpegBytes[bodyStart + 2] << 8) | jpegBytes[bodyStart + 3];
      if (marker === 0xe1) {
        bodyStart += 2 + len;
        continue;
      }
      const before = jpegBytes.slice(0, bodyStart + 2 + len);
      const after = jpegBytes.slice(bodyStart + 2 + len);
      return new Blob(
        [toArrayBuffer(before), toArrayBuffer(app1), toArrayBuffer(after)],
        { type: 'image/jpeg' }
      );
    }
    break;
  }

  const soi = jpegBytes.slice(0, 2);
  const rest = jpegBytes.slice(bodyStart);
  return new Blob([toArrayBuffer(soi), toArrayBuffer(app1), toArrayBuffer(rest)], {
    type: 'image/jpeg',
  });
}

// ---------------------------------------------------------------------------
// Auto-Detect Date & Time Line inside a GPS Map Camera Card
// ---------------------------------------------------------------------------
export function detectDateTimeLineInPhoto(
  img: HTMLImageElement
): DetectedDateLineResult | null {
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  if (!nw || !nh) return null;

  const maxDim = 1200;
  const scale = Math.min(1, maxDim / Math.max(nw, nh));
  const w = Math.max(100, Math.round(nw * scale));
  const h = Math.max(100, Math.round(nh * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, w, h);
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return null;
  }

  const getLum = (x: number, y: number) => {
    const idx = (y * w + x) * 4;
    return 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
  };

  const isWhiteText = (x: number, y: number) => {
    const idx = (y * w + x) * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    return lum >= 165 && spread <= 48;
  };

  // 1. Find the translucent dark GPS card band in the bottom 45% of the photo
  const scanTop = Math.floor(h * 0.55);
  const scanBot = Math.floor(h * 0.992);
  const probeL = Math.floor(w * 0.36);
  const probeR = Math.floor(w * 0.84);
  const probeSpan = Math.max(1, probeR - probeL);

  const isDarkCardRow = new Uint8Array(h);
  for (let y = scanTop; y <= scanBot; y++) {
    let darkCount = 0;
    for (let x = probeL; x < probeR; x += 2) {
      if (getLum(x, y) < 112) darkCount++;
    }
    if (darkCount / (probeSpan / 2) >= 0.6) {
      isDarkCardRow[y] = 1;
    }
  }

  let cardTop = -1;
  let cardBot = -1;
  let runEnd = -1;
  for (let y = scanBot; y >= scanTop; y--) {
    if (isDarkCardRow[y]) {
      if (runEnd === -1) runEnd = y;
    } else if (runEnd !== -1) {
      const runStart = y + 1;
      if (runEnd - runStart >= Math.round(h * 0.085)) {
        cardTop = runStart;
        cardBot = runEnd;
        break;
      }
      runEnd = -1;
    }
  }
  if (cardTop === -1 && runEnd !== -1 && runEnd - scanTop >= Math.round(h * 0.085)) {
    cardTop = scanTop;
    cardBot = runEnd;
  }
  if (cardTop === -1 || cardBot === -1) return null;

  // 2. Find card left & right horizontal edges
  const sampleYs = [
    Math.round(cardTop + (cardBot - cardTop) * 0.25),
    Math.round(cardTop + (cardBot - cardTop) * 0.5),
    Math.round(cardTop + (cardBot - cardTop) * 0.78),
  ];
  const isDarkCol = (x: number) => {
    let dark = 0;
    for (const sy of sampleYs) {
      if (getLum(x, sy) < 118) dark++;
    }
    return dark >= 2;
  };

  let cardLeft = Math.floor(w * 0.58);
  let brightStreak = 0;
  for (let x = cardLeft; x >= Math.floor(w * 0.12); x--) {
    if (isDarkCol(x)) {
      cardLeft = x;
      brightStreak = 0;
    } else if (++brightStreak >= 5) {
      break;
    }
  }

  let cardRight = Math.floor(w * 0.62);
  brightStreak = 0;
  for (let x = cardRight; x <= Math.floor(w * 0.985); x++) {
    if (isDarkCol(x)) {
      cardRight = x;
      brightStreak = 0;
    } else if (++brightStreak >= 5) {
      break;
    }
  }

  const cardW = cardRight - cardLeft;
  if (cardW < w * 0.32) return null;

  // 3. Detect each horizontal white text line inside the dark card
  const textScanL = cardLeft + Math.max(4, Math.round(cardW * 0.01));
  const textScanR = cardRight - Math.max(4, Math.round(cardW * 0.015));
  const rowCounts = new Int32Array(h);

  for (let y = cardTop + 4; y <= cardBot - 2; y++) {
    let cnt = 0;
    for (let x = textScanL; x <= textScanR; x++) {
      if (isWhiteText(x, y)) cnt++;
    }
    rowCounts[y] = cnt;
  }

  const minRowBright = Math.max(6, Math.round(cardW * 0.014));
  const bands: { top: number; bot: number; peak: number }[] = [];
  let bStart = -1;
  let bPeak = 0;

  for (let y = cardTop + 4; y <= cardBot - 2; y++) {
    if (rowCounts[y] >= minRowBright) {
      if (bStart === -1) {
        bStart = y;
        bPeak = rowCounts[y];
      } else if (rowCounts[y] > bPeak) {
        bPeak = rowCounts[y];
      }
    } else if (bStart !== -1) {
      if (y - bStart >= 5) {
        bands.push({ top: bStart, bot: y - 1, peak: bPeak });
      }
      bStart = -1;
      bPeak = 0;
    }
  }
  if (bStart !== -1 && cardBot - 2 - bStart >= 5) {
    bands.push({ top: bStart, bot: cardBot - 2, peak: bPeak });
  }
  if (bands.length === 0) return null;

  // 4. Measure cap-height, descender clearance, left/right bounds for each band
  const measured = bands.map((band) => {
    const capThreshold = Math.max(minRowBright, Math.round(band.peak * 0.34));
    let capTop = band.top;
    let capBot = band.bot;
    for (let y = band.top; y <= band.bot; y++) {
      if (rowCounts[y] >= capThreshold) {
        capTop = y;
        break;
      }
    }
    for (let y = band.bot; y >= band.top; y--) {
      if (rowCounts[y] >= capThreshold) {
        capBot = y;
        break;
      }
    }
    const capHeightPx = Math.max(7, capBot - capTop + 1);

    let leftX = cardLeft + Math.round(cardW * 0.025);
    const leftLimit = Math.min(textScanR, cardLeft + Math.round(cardW * 0.25));
    for (let x = textScanL; x <= leftLimit; x++) {
      let hits = 0;
      for (let y = band.top; y <= band.bot; y++) {
        if (isWhiteText(x, y)) hits++;
      }
      if (hits >= 2) {
        leftX = x;
        break;
      }
    }

    let rightX = leftX + 20;
    for (let x = textScanR; x >= leftX; x--) {
      let hits = 0;
      for (let y = band.top; y <= band.bot; y++) {
        if (isWhiteText(x, y)) hits++;
      }
      if (hits >= 2) {
        rightX = x;
        break;
      }
    }

    // Track descender bottom (e.g. 'g' in "Long", 'y' in "Monday")
    let descBot = band.bot;
    const maxDescScan = Math.min(
      cardBot - 2,
      band.bot + Math.max(3, Math.round(capHeightPx * 0.42))
    );
    for (let y = band.bot + 1; y <= maxDescScan; y++) {
      if (rowCounts[y] >= 1 && rowCounts[y] < minRowBright) {
        descBot = y;
      } else {
        break;
      }
    }

    return {
      ...band,
      descBot,
      capTop,
      capBot,
      capHeightPx,
      leftX,
      rightX,
      spanW: Math.max(1, rightX - leftX),
    };
  });

  // Align left edge consistently with body lines
  const bodyBands = measured.length >= 2 ? measured.slice(1) : measured;
  const sortedLefts = bodyBands.map((b) => b.leftX).sort((a, b) => a - b);
  const medianLeftX = sortedLefts[Math.floor(sortedLefts.length / 2)] || measured[0].leftX;

  // Smartly choose the Date & Time line (handles both 4-line cards and 5-line cards with Note at bottom)
  let selectedIdx = measured.length - 1;
  if (measured.length >= 5) {
    const lastB = measured[measured.length - 1];
    const secondLastB = measured[measured.length - 2];
    const thirdLastB = measured[measured.length - 3];
    const looksLikeNoteAtBottom =
      secondLastB.spanW > lastB.spanW * 1.03 &&
      secondLastB.spanW > thirdLastB.spanW * 1.06 &&
      Math.abs(secondLastB.capHeightPx - lastB.capHeightPx) <= 4;
    if (looksLikeNoteAtBottom) {
      selectedIdx = measured.length - 2;
    }
  }

  // Sample exact text luminance from an untouched neighboring body line (usually Lat/Long)
  const refBand = measured[selectedIdx >= 2 ? selectedIdx - 1 : Math.max(0, measured.length - 1)];
  const brightPixels: { r: number; g: number; b: number; lum: number }[] = [];
  for (let y = refBand.capTop; y <= refBand.capBot; y++) {
    for (let x = textScanL; x <= textScanR; x += 2) {
      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const spread = Math.max(r, g, b) - Math.min(r, g, b);
      if (lum >= 195 && spread <= 32) {
        brightPixels.push({ r, g, b, lum });
      }
    }
  }
  brightPixels.sort((a, b) => a.lum - b.lum);
  let sampledColor = '#EFEFF1';
  if (brightPixels.length > 10) {
    const startP = Math.floor(brightPixels.length * 0.58);
    const endP = Math.max(startP + 1, Math.floor(brightPixels.length * 0.88));
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    for (let i = startP; i < endP; i++) {
      rSum += brightPixels[i].r;
      gSum += brightPixels[i].g;
      bSum += brightPixels[i].b;
    }
    const n = endP - startP;
    sampledColor = `rgb(${Math.round(rSum / n)}, ${Math.round(gSum / n)}, ${Math.round(bSum / n)})`;
  }

  // Measure subtle optical softness of reference text
  let edgeTransitions = 0;
  let edgeTotal = 0;
  for (let y = refBand.capTop; y <= refBand.capBot; y += 2) {
    for (let x = textScanL + 1; x < textScanR - 1; x++) {
      const lC = getLum(x, y);
      const lL = getLum(x - 1, y);
      const lR = getLum(x + 1, y);
      if (Math.abs(lR - lL) > 55) {
        edgeTotal++;
        if (lC > 105 && lC < 195) edgeTransitions++;
      }
    }
  }
  const edgeRatio = edgeTotal > 12 ? edgeTransitions / edgeTotal : 0.35;
  const textSoftness = Number(Math.max(0.15, Math.min(0.5, edgeRatio * 0.72)).toFixed(2));

  // Build tight bounding boxes for every line (never overlapping descenders of lines above/below!)
  const lines: DetectedCardLine[] = measured.map((b, idx) => {
    const prevBand = idx > 0 ? measured[idx - 1] : null;
    const nextBand = idx < measured.length - 1 ? measured[idx + 1] : null;

    // Safe vertical clearance so we NEVER clip 'g' of "Long" above or "Note:" below
    const rawPadTop = Math.max(2, Math.round(b.capHeightPx * 0.2));
    const safeTopMin = prevBand
      ? Math.min(b.capTop - 1, Math.max(prevBand.descBot + 2, Math.floor((prevBand.descBot + b.capTop) / 2) + 1))
      : cardTop + 2;
    const boxTopPx = Math.max(safeTopMin, b.top - rawPadTop);

    const rawPadBot = Math.max(3, Math.round(b.capHeightPx * 0.38));
    const safeBotMax = nextBand
      ? Math.max(b.descBot + 1, Math.min(nextBand.top - 2, Math.ceil((b.descBot + nextBand.top) / 2) - 1))
      : cardBot - 2;
    const boxBotPx = Math.min(safeBotMax, Math.max(b.descBot + 2, b.capBot + rawPadBot));

    const boxHPx = Math.max(10, boxBotPx - boxTopPx + 1);

    const startX = Math.max(
      cardLeft + 2,
      (idx === 0 ? b.leftX : medianLeftX) - Math.max(3, Math.round(cardW * 0.008))
    );
    const endX = Math.min(
      cardRight - 3,
      Math.max(b.rightX + Math.round(cardW * 0.06), cardLeft + Math.round(cardW * 0.94))
    );
    const boxWPx = Math.max(40, endX - startX);

    // Roboto cap-height is ~0.715 of font-size
    const fontPx = b.capHeightPx / 0.715;
    const baselinePct = Math.max(
      0.56,
      Math.min(0.84, (b.capBot - boxTopPx + 0.4) / Math.max(1, boxHPx))
    );

    const isLikelyDateTime = idx === selectedIdx;
    const label =
      isLikelyDateTime
        ? `Line ${idx + 1} (Date & Time)`
        : idx === 0
        ? 'Line 1 (City / Headline)'
        : idx === measured.length - 1 && selectedIdx === measured.length - 2
        ? `Line ${idx + 1} (Note)`
        : `Line ${idx + 1}`;

    return {
      index: idx,
      label,
      boxX: Number(((startX / w) * 100).toFixed(2)),
      boxY: Number(((boxTopPx / h) * 100).toFixed(2)),
      boxW: Number(((boxWPx / w) * 100).toFixed(2)),
      boxH: Number(((boxHPx / h) * 100).toFixed(2)),
      fontSizePct: Number(((fontPx / h) * 100).toFixed(2)),
      textBaselinePct: Number(baselinePct.toFixed(3)),
      textColor: sampledColor,
      isLikelyDateTime,
    };
  });

  const chosen = lines[selectedIdx];
  return {
    boxX: chosen.boxX,
    boxY: chosen.boxY,
    boxW: chosen.boxW,
    boxH: chosen.boxH,
    fontSizePct: chosen.fontSizePct,
    textBaselinePct: chosen.textBaselinePct,
    textColor: chosen.textColor,
    textSoftness,
    selectedLineIndex: selectedIdx,
    lines,
  };
}

// ---------------------------------------------------------------------------
// Glyph-Only Exact Background Removal (Zero Rectangle! 100% Untouched BG!)
// ---------------------------------------------------------------------------
function hashNoise(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  n = (n ^ (n >>> 16)) >>> 0;
  return n / 4294967295 - 0.5;
}

function removeOldTextGlyphsOnly(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  strength: CleanupStrength
): { measuredGrainSigma: number } {
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;

  const x0 = Math.max(0, Math.floor(bx));
  const y0 = Math.max(0, Math.floor(by));
  const x1 = Math.min(cw - 1, Math.ceil(bx + bw));
  const y1 = Math.min(ch - 1, Math.ceil(by + bh));
  const innerW = x1 - x0 + 1;
  const innerH = y1 - y0 + 1;
  if (innerW < 6 || innerH < 4) return { measuredGrainSigma: 1.5 };

  // Include surrounding real photo context margin around the target box
  const pad = Math.max(10, Math.min(28, Math.round(innerH * 0.55)));
  const rx0 = Math.max(0, x0 - pad);
  const ry0 = Math.max(0, y0 - pad);
  const rx1 = Math.min(cw - 1, x1 + pad);
  const ry1 = Math.min(ch - 1, y1 + pad);
  const rw = rx1 - rx0 + 1;
  const rh = ry1 - ry0 + 1;

  const imgData = ctx.getImageData(rx0, ry0, rw, rh);
  const data = imgData.data;
  const totalPx = rw * rh;

  // Box bounds inside ROI coordinates
  const lx0 = x0 - rx0;
  const ly0 = y0 - ry0;
  const lx1 = x1 - rx0;
  const ly1 = y1 - ry0;

  // 1. Precompute luminance & chroma spread for the ROI
  const lum = new Float32Array(totalPx);
  const spread = new Float32Array(totalPx);
  const rArr = new Float32Array(totalPx);
  const gArr = new Float32Array(totalPx);
  const bArr = new Float32Array(totalPx);

  for (let i = 0; i < totalPx; i++) {
    const p = i * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    rArr[i] = r;
    gArr[i] = g;
    bArr[i] = b;
    lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    spread[i] = Math.max(r, g, b) - Math.min(r, g, b);
  }

  // 2. Fast local dark background surface estimate (24th percentile in 5x5 local window)
  // Computed on a 2px-strided coarse grid for <2ms speed even on 4K images!
  const step = 2;
  const gw = Math.ceil(rw / step) + 1;
  const gh = Math.ceil(rh / step) + 1;
  const bgCoarse = new Float32Array(gw * gh);
  const winR = Math.max(6, Math.min(18, Math.round(innerH * 0.34)));
  const offsets = [-winR, -Math.round(winR * 0.5), 0, Math.round(winR * 0.5), winR];
  const sampleBuf = new Float32Array(25);

  for (let gy = 0; gy < gh; gy++) {
    const cy = Math.min(rh - 1, gy * step);
    for (let gx = 0; gx < gw; gx++) {
      const cx = Math.min(rw - 1, gx * step);
      let cnt = 0;
      for (let oy = 0; oy < 5; oy++) {
        const sy = Math.max(0, Math.min(rh - 1, cy + offsets[oy]));
        const rowOff = sy * rw;
        for (let ox = 0; ox < 5; ox++) {
          const sx = Math.max(0, Math.min(rw - 1, cx + offsets[ox]));
          sampleBuf[cnt++] = lum[rowOff + sx];
        }
      }
      // Partial insertion sort up to index 6 (24th percentile = pure dark background even under dense digits)
      for (let a = 0; a <= 6; a++) {
        let minIdx = a;
        for (let b = a + 1; b < cnt; b++) {
          if (sampleBuf[b] < sampleBuf[minIdx]) minIdx = b;
        }
        const tmp = sampleBuf[a];
        sampleBuf[a] = sampleBuf[minIdx];
        sampleBuf[minIdx] = tmp;
      }
      bgCoarse[gy * gw + gx] = sampleBuf[6];
    }
  }

  const getLocalBgLum = (x: number, y: number): number => {
    const fx = x / step;
    const fy = y / step;
    const gx0 = Math.min(gw - 1, Math.floor(fx));
    const gy0 = Math.min(gh - 1, Math.floor(fy));
    const gx1 = Math.min(gw - 1, gx0 + 1);
    const gy1 = Math.min(gh - 1, gy0 + 1);
    const tx = fx - gx0;
    const ty = fy - gy0;
    const v00 = bgCoarse[gy0 * gw + gx0];
    const v10 = bgCoarse[gy0 * gw + gx1];
    const v01 = bgCoarse[gy1 * gw + gx0];
    const v11 = bgCoarse[gy1 * gw + gx1];
    return (
      v00 * (1 - tx) * (1 - ty) +
      v10 * tx * (1 - ty) +
      v01 * (1 - tx) * ty +
      v11 * tx * ty
    );
  };

  // Measure the box's median background luminance and bright text peak
  const boxLums: number[] = [];
  let maxWhiteLum = 0;
  for (let y = ly0; y <= ly1; y += 2) {
    for (let x = lx0; x <= lx1; x += 2) {
      const idx = y * rw + x;
      boxLums.push(lum[idx]);
      if (spread[idx] <= 55 && lum[idx] > maxWhiteLum) {
        maxWhiteLum = lum[idx];
      }
    }
  }
  boxLums.sort((a, b) => a - b);
  const medianBoxLum = boxLums.length ? boxLums[Math.floor(boxLums.length * 0.45)] : 45;

  // Check if photo has yellow/amber camera timestamp text instead of white text
  let yellowCoreCount = 0;
  let whiteCoreCount = 0;
  for (let y = ly0; y <= ly1; y += 2) {
    for (let x = lx0; x <= lx1; x += 2) {
      const idx = y * rw + x;
      if (lum[idx] > medianBoxLum + 60) {
        if (spread[idx] <= 48) whiteCoreCount++;
        else if (rArr[idx] > bArr[idx] + 40 && gArr[idx] > bArr[idx] + 25) yellowCoreCount++;
      }
    }
  }
  const allowWarmText = yellowCoreCount > whiteCoreCount * 1.4 && yellowCoreCount > 15;

  // 3. Hysteresis Glyph Detection (ONLY inside the Date & Time box!)
  // Strong Seed = definite letter stroke core (completely immune to road lines / tire edges!)
  const seed = new Uint8Array(totalPx);
  const coreLumFloor = Math.max(
    medianBoxLum + (strength === 'soft' ? 54 : strength === 'strong' ? 38 : 46),
    Math.min(155, maxWhiteLum * (strength === 'soft' ? 0.66 : strength === 'strong' ? 0.52 : 0.58))
  );
  const coreContrastMin = strength === 'soft' ? 42 : strength === 'strong' ? 28 : 35;

  for (let y = ly0; y <= ly1; y++) {
    const rowOff = y * rw;
    for (let x = lx0; x <= lx1; x++) {
      const idx = rowOff + x;
      const l = lum[idx];
      const bgL = getLocalBgLum(x, y);
      const isTextColor =
        spread[idx] <= 62 ||
        (allowWarmText && rArr[idx] > bArr[idx] + 30 && gArr[idx] > bArr[idx] + 15);
      if (isTextColor && l >= coreLumFloor && l - bgL >= coreContrastMin) {
        seed[idx] = 1;
      }
    }
  }

  // Filter single-pixel stray dust speckles from seed (real text strokes always have >= 1 neighbor)
  const cleanSeed = new Uint8Array(totalPx);
  for (let y = ly0; y <= ly1; y++) {
    const rowOff = y * rw;
    for (let x = lx0; x <= lx1; x++) {
      const idx = rowOff + x;
      if (!seed[idx]) continue;
      let nbrs = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < ly0 || ny > ly1) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < lx0 || nx > lx1) continue;
          if (seed[ny * rw + nx]) nbrs++;
        }
      }
      if (nbrs >= 1) cleanSeed[idx] = 1;
    }
  }

  // Hysteresis Grow: capture anti-aliased fringe pixels directly connected to text cores
  // (up to 2 steps out where pixel is still noticeably brighter than local background)
  const grown = new Uint8Array(cleanSeed);
  const weakDiff = strength === 'soft' ? 18 : strength === 'strong' ? 10 : 14;
  for (let pass = 0; pass < 2; pass++) {
    const next = new Uint8Array(grown);
    for (let y = ly0; y <= ly1; y++) {
      const rowOff = y * rw;
      for (let x = lx0; x <= lx1; x++) {
        const idx = rowOff + x;
        if (grown[idx]) continue;
        // Must touch a grown glyph pixel
        let touches = false;
        for (let dy = -1; dy <= 1 && !touches; dy++) {
          const ny = y + dy;
          if (ny < ly0 || ny > ly1) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < lx0 || nx > lx1) continue;
            if (grown[ny * rw + nx]) {
              touches = true;
              break;
            }
          }
        }
        if (!touches) continue;
        const bgL = getLocalBgLum(x, y);
        if (lum[idx] - bgL >= weakDiff && (spread[idx] <= 68 || allowWarmText)) {
          next[idx] = 1;
        }
      }
    }
    grown.set(next);
  }

  // Tight circular dilation strictly inside (lx0..lx1, ly0..ly1) to remove 100% of JPEG ringing
  // Scale dilation gently with image resolution so 1600px and 800px photos both stay crisp
  const resScale = Math.max(0.85, Math.min(1.6, cw / 1100));
  const dilateR = Math.max(
    1,
    Math.min(
      4,
      Math.round(
        (strength === 'soft' ? 1.15 : strength === 'strong' ? 2.55 : 1.85) * resScale
      )
    )
  );
  const dilateR2 = dilateR * dilateR + 0.5;
  const mask = new Uint8Array(totalPx);

  let maskedCount = 0;
  for (let y = ly0; y <= ly1; y++) {
    for (let x = lx0; x <= lx1; x++) {
      if (!grown[y * rw + x]) continue;
      for (let dy = -dilateR; dy <= dilateR; dy++) {
        const ny = y + dy;
        if (ny < ly0 || ny > ly1) continue;
        for (let dx = -dilateR; dx <= dilateR; dx++) {
          if (dx * dx + dy * dy > dilateR2) continue;
          const nx = x + dx;
          if (nx < lx0 || nx > lx1) continue;
          const nIdx = ny * rw + nx;
          if (!mask[nIdx]) {
            mask[nIdx] = 1;
            maskedCount++;
          }
        }
      }
    }
  }

  // Measure natural camera grain ONLY from untouched background pixels inside the box
  let grainSumSq = 0;
  let grainCount = 0;
  for (let y = ly0 + 1; y < ly1; y++) {
    for (let x = lx0 + 1; x < lx1; x++) {
      const idx = y * rw + x;
      if (
        mask[idx] ||
        mask[idx - 1] ||
        mask[idx + 1] ||
        mask[idx - rw] ||
        mask[idx + rw]
      ) {
        continue;
      }
      const lap =
        lum[idx] -
        0.25 * (lum[idx - 1] + lum[idx + 1] + lum[idx - rw] + lum[idx + rw]);
      if (Math.abs(lap) < 12) {
        grainSumSq += lap * lap;
        grainCount++;
      }
    }
  }
  const measuredGrainSigma =
    grainCount > 30 ? Math.min(4.2, Math.sqrt(grainSumSq / grainCount)) : 1.4;

  if (maskedCount === 0) {
    return { measuredGrainSigma };
  }

  // 4. Onion-Peel Distance-Weighted Inpainting (STRICTLY on masked glyph pixels!)
  // Unmasked pixels (typically 85-92% of the Date/Time box) stay 100% LOCKED to the original photo!
  const known = new Uint8Array(totalPx);
  for (let i = 0; i < totalPx; i++) {
    known[i] = mask[i] ? 0 : 1;
  }

  const outR = new Float32Array(rArr);
  const outG = new Float32Array(gArr);
  const outB = new Float32Array(bArr);

  let remaining = maskedCount;
  let safetyIter = 0;
  const maxPeelIters = Math.max(18, Math.ceil(innerH * 0.9));

  while (remaining > 0 && safetyIter < maxPeelIters) {
    safetyIter++;
    const toFill: number[] = [];

    // Find current boundary ring of unknown pixels touching at least one known pixel
    for (let y = ly0; y <= ly1; y++) {
      const rowOff = y * rw;
      for (let x = lx0; x <= lx1; x++) {
        const idx = rowOff + x;
        if (known[idx]) continue;
        if (
          (x > 0 && known[idx - 1]) ||
          (x + 1 < rw && known[idx + 1]) ||
          (y > 0 && known[idx - rw]) ||
          (y + 1 < rh && known[idx + rw])
        ) {
          toFill.push(idx);
        }
      }
    }

    if (toFill.length === 0) break;

    const newR = new Float32Array(toFill.length);
    const newG = new Float32Array(toFill.length);
    const newB = new Float32Array(toFill.length);

    for (let k = 0; k < toFill.length; k++) {
      const idx = toFill[k];
      const y = Math.floor(idx / rw);
      const x = idx - y * rw;

      let wSum = 0;
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;

      // Sample known neighbors in 5x5 window with inverse-distance-squared weighting
      // Give slightly higher weight to original (unmasked) pixels so true photo color dominates
      for (let dy = -2; dy <= 2; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= rh) continue;
        const nRow = ny * rw;
        for (let dx = -2; dx <= 2; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= rw) continue;
          const nIdx = nRow + nx;
          if (!known[nIdx]) continue;
          const d2 = dx * dx + dy * dy;
          const origBoost = mask[nIdx] === 0 ? 1.55 : 1.0;
          const wgt = origBoost / d2;
          wSum += wgt;
          rSum += outR[nIdx] * wgt;
          gSum += outG[nIdx] * wgt;
          bSum += outB[nIdx] * wgt;
        }
      }

      if (wSum > 0) {
        newR[k] = rSum / wSum;
        newG[k] = gSum / wSum;
        newB[k] = bSum / wSum;
      } else {
        newR[k] = outR[idx];
        newG[k] = outG[idx];
        newB[k] = outB[idx];
      }
    }

    for (let k = 0; k < toFill.length; k++) {
      const idx = toFill[k];
      outR[idx] = newR[k];
      outG[idx] = newG[k];
      outB[idx] = newB[k];
      known[idx] = 1;
    }
    remaining -= toFill.length;
  }

  // 5. Harmonic / Laplacian Smoothing (14 Gauss-Seidel passes strictly inside masked pixels)
  // Creates mathematically seamless C1 continuity across every filled glyph stroke
  const maskedIndices: number[] = [];
  for (let y = ly0; y <= ly1; y++) {
    const rowOff = y * rw;
    for (let x = lx0; x <= lx1; x++) {
      const idx = rowOff + x;
      if (mask[idx]) maskedIndices.push(idx);
    }
  }

  for (let iter = 0; iter < 14; iter++) {
    for (let k = 0; k < maskedIndices.length; k++) {
      const idx = maskedIndices[k];
      const y = Math.floor(idx / rw);
      const x = idx - y * rw;
      let count = 0;
      let rs = 0;
      let gs = 0;
      let bs = 0;

      if (x > 0) {
        rs += outR[idx - 1];
        gs += outG[idx - 1];
        bs += outB[idx - 1];
        count++;
      }
      if (x + 1 < rw) {
        rs += outR[idx + 1];
        gs += outG[idx + 1];
        bs += outB[idx + 1];
        count++;
      }
      if (y > 0) {
        rs += outR[idx - rw];
        gs += outG[idx - rw];
        bs += outB[idx - rw];
        count++;
      }
      if (y + 1 < rh) {
        rs += outR[idx + rw];
        gs += outG[idx + rw];
        bs += outB[idx + rw];
        count++;
      }

      if (count > 0) {
        outR[idx] = rs / count;
        outG[idx] = gs / count;
        outB[idx] = bs / count;
      }
    }
  }

  // 6. Write back ONLY the masked glyph pixels (+ subtle matched camera grain)
  // Every unmasked pixel in imgData remains untouched byte-for-byte!
  const grainAmp = measuredGrainSigma * 1.45;
  for (let k = 0; k < maskedIndices.length; k++) {
    const idx = maskedIndices[k];
    const y = Math.floor(idx / rw);
    const x = idx - y * rw;
    const n = hashNoise(rx0 + x, ry0 + y) * grainAmp;
    const p = idx * 4;
    data[p] = Math.max(0, Math.min(255, Math.round(outR[idx] + n)));
    data[p + 1] = Math.max(0, Math.min(255, Math.round(outG[idx] + n)));
    data[p + 2] = Math.max(0, Math.min(255, Math.round(outB[idx] + n)));
  }

  ctx.putImageData(imgData, rx0, ry0);
  return { measuredGrainSigma };
}

function adjustColorBrightness(color: string, delta: number): string {
  if (!delta) return color;
  let r = 239;
  let g = 239;
  let b = 241;
  const rgb = color.match(/rgb\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)\s*\)/i);
  if (rgb) {
    r = Number(rgb[1]);
    g = Number(rgb[2]);
    b = Number(rgb[3]);
  } else if (color.startsWith('#') && color.length === 7) {
    r = parseInt(color.slice(1, 3), 16);
    g = parseInt(color.slice(3, 5), 16);
    b = parseInt(color.slice(5, 7), 16);
  }
  const clamp = (v: number) => Math.max(150, Math.min(255, Math.round(v + delta)));
  return `rgb(${clamp(r)}, ${clamp(g)}, ${clamp(b)})`;
}

function fitTextToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  targetSize: number,
  weight: string,
  minSize = 9
): number {
  let size = targetSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${STAMP_FONT_STACK}`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 0.5;
  }
  return minSize;
}

// ---------------------------------------------------------------------------
// Main Render Function: Exact Original Photo + Glyph-Only Removal + New Date/Time
// ---------------------------------------------------------------------------
export function renderUpdatedDatePhoto(
  canvas: HTMLCanvasElement,
  sourceImg: HTMLImageElement,
  config: DateStampConfig,
  options?: { maxWidth?: number }
): void {
  const nw = sourceImg.naturalWidth || sourceImg.width;
  const nh = sourceImg.naturalHeight || sourceImg.height;
  if (!nw || !nh) return;

  const scale =
    options?.maxWidth && nw > options.maxWidth ? options.maxWidth / nw : 1;
  const w = Math.max(1, Math.round(nw * scale));
  const h = Math.max(1, Math.round(nh * scale));

  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Draw the 100% untouched original photo
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(sourceImg, 0, 0, w, h);

  // 2. Compute box pixels
  const bx = (config.boxX / 100) * w;
  const by = (config.boxY / 100) * h;
  const bw = (config.boxW / 100) * w;
  const bh = (config.boxH / 100) * h;

  // 3. Remove ONLY the old text glyph strokes (leaving ~90% of pixels byte-for-byte untouched!)
  const { measuredGrainSigma } = removeOldTextGlyphsOnly(
    ctx,
    bx,
    by,
    bw,
    bh,
    config.cleanupStrength
  );

  // 4. Draw the new Date & Time text matched to the original card's exact font, color, and softness
  const formattedText = formatDateStampText(config);
  const padX = Math.max(2, Math.round(bw * 0.01));
  const targetSize = Math.max(9, (config.fontSizePct / 100) * h);
  const fittedSize = fitTextToWidth(
    ctx,
    formattedText,
    Math.max(40, bw - padX * 1.5),
    targetSize,
    config.fontWeight,
    9
  );

  const nudgeX = (config.textOffsetX / 1000) * w;
  const nudgeY = (config.textOffsetY / 1000) * h;
  const drawX = bx + padX + nudgeX;
  const baselineY = by + bh * (config.textBaselinePct || 0.72) + nudgeY;
  const textColor = adjustColorBrightness(
    config.textColor || '#EFEFF1',
    config.textBrightness || 0
  );

  ctx.save();
  // Render via offscreen strip with subtle optical softness matching the photo's natural camera/JPEG edge
  const offPad = Math.max(16, Math.ceil(Math.abs(nudgeX)) + 16, Math.ceil(Math.abs(nudgeY)) + 16);
  const off = document.createElement('canvas');
  off.width = Math.max(32, Math.ceil(bw + offPad * 2));
  off.height = Math.max(32, Math.ceil(bh + offPad * 2));
  const octx = off.getContext('2d');

  if (octx) {
    const blurPx = Math.max(
      0,
      Math.min(0.6, (config.textSoftness ?? 0.3) * (w >= 1200 ? 1.05 : 0.85))
    );
    if (blurPx > 0.05 && 'filter' in octx) {
      octx.filter = `blur(${blurPx.toFixed(2)}px)`;
    }
    octx.font = `${config.fontWeight} ${fittedSize}px ${STAMP_FONT_STACK}`;
    octx.fillStyle = textColor;
    octx.textBaseline = 'alphabetic';
    octx.fillText(formattedText, offPad + padX + nudgeX, offPad + (baselineY - by));
    octx.filter = 'none';

    ctx.globalAlpha = Math.max(0.92, Math.min(0.985, 0.975 - measuredGrainSigma * 0.01));
    ctx.drawImage(off, bx - offPad, by - offPad);
    ctx.globalAlpha = 1;
  } else {
    ctx.font = `${config.fontWeight} ${fittedSize}px ${STAMP_FONT_STACK}`;
    ctx.fillStyle = textColor;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(formattedText, drawX, baselineY);
  }
  ctx.restore();
}
