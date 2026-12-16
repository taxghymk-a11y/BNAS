import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Calendar,
  Columns2,
  Download,
  Eye,
  Image as ImageIcon,
  Minus,
  MoveHorizontal,
  Plus,
  RotateCcw,
  ScanSearch,
  SlidersHorizontal,
  Sparkles,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CleanupStrength,
  DateStampConfig,
  DateTimeFormatStyle,
  DEFAULT_DATE_STAMP_CONFIG,
  DetectedCardLine,
  detectDateTimeLineInPhoto,
  embedExifIntoJpeg,
  ensureStampFontLoaded,
  formatDateStampText,
  readJpegExif,
  renderUpdatedDatePhoto,
} from '../utils/gpsPhotoProcessor';

interface GpsPhotoToolProps {
  onNotice?: (message: string) => void;
}

type ViewerMode = 'split' | 'side-by-side' | 'updated' | 'original';
type BoxDragHandle = 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'e' | 'w' | 'n' | 's';

export const GpsPhotoTool: React.FC<GpsPhotoToolProps> = ({ onNotice }) => {
  const [config, setConfig] = useState<DateStampConfig>(DEFAULT_DATE_STAMP_CONFIG);
  const [photoName, setPhotoName] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [detectedLines, setDetectedLines] = useState<DetectedCardLine[]>([]);
  const [selectedLineIndex, setSelectedLineIndex] = useState<number | null>(null);
  const [autoDetectedOk, setAutoDetectedOk] = useState<boolean>(false);

  // Image Viewer & Split Comparison State
  const [viewerMode, setViewerMode] = useState<ViewerMode>('split');
  const [splitPct, setSplitPct] = useState<number>(50);
  const [zoomStamp, setZoomStamp] = useState<boolean>(false);
  const [isAdjustingBox, setIsAdjustingBox] = useState<boolean>(false);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [fontReadyTick, setFontReadyTick] = useState<number>(0);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const isDraggingSplitRef = useRef<boolean>(false);

  // Interactive box drag/resize refs
  const boxDragRef = useRef<{
    handle: BoxDragHandle;
    startClientX: number;
    startClientY: number;
    origBoxX: number;
    origBoxY: number;
    origBoxW: number;
    origBoxH: number;
  } | null>(null);

  // Ensure Roboto font loads cleanly before rendering
  useEffect(() => {
    let active = true;
    void ensureStampFontLoaded(config.fontWeight).then(() => {
      if (active) setFontReadyTick((t) => t + 1);
    });
    return () => {
      active = false;
    };
  }, [config.fontWeight]);

  // Clean up object URL on unmount or photo change
  useEffect(() => {
    return () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    };
  }, [photoUrl]);

  const formattedPreview = useMemo(() => formatDateStampText(config), [config]);

  const applyDetectedLine = useCallback(
    (line: DetectedCardLine, textSoftness?: number) => {
      setSelectedLineIndex(line.index);
      setConfig((prev) => ({
        ...prev,
        boxX: line.boxX,
        boxY: line.boxY,
        boxW: line.boxW,
        boxH: line.boxH,
        fontSizePct: line.fontSizePct,
        textBaselinePct: line.textBaselinePct,
        textColor: line.textColor,
        textOffsetX: 0,
        textOffsetY: 0,
        ...(typeof textSoftness === 'number' ? { textSoftness } : {}),
      }));
    },
    []
  );

  const runAutoDetect = useCallback(
    (img: HTMLImageElement, showFeedback = false) => {
      const detected = detectDateTimeLineInPhoto(img);
      if (detected) {
        setDetectedLines(detected.lines);
        setSelectedLineIndex(detected.selectedLineIndex);
        setAutoDetectedOk(true);
        setConfig((prev) => ({
          ...prev,
          boxX: detected.boxX,
          boxY: detected.boxY,
          boxW: detected.boxW,
          boxH: detected.boxH,
          fontSizePct: detected.fontSizePct,
          textBaselinePct: detected.textBaselinePct,
          textColor: detected.textColor,
          textSoftness: detected.textSoftness,
          textOffsetX: 0,
          textOffsetY: 0,
        }));
        if (showFeedback) {
          onNotice?.('Auto-detected the Date & Time line on your photo.');
        }
        return true;
      }
      setDetectedLines([]);
      setSelectedLineIndex(null);
      setAutoDetectedOk(false);
      if (showFeedback) {
        onNotice?.('Could not auto-detect a GPS card — use "Adjust Box" to drag over the date & time.');
      }
      return false;
    },
    [onNotice]
  );

  const handlePhotoFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('image/')) {
        onNotice?.('Please upload a JPG or PNG photo.');
        return;
      }

      const nextUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = async () => {
        setSourceImg(img);
        setPhotoName(file.name);
        setPhotoUrl(nextUrl);
        setIsAdjustingBox(false);

        // Read existing EXIF date/time + GPS coordinates so download preserves GPS
        let exifDate: string | undefined;
        let exifTime: string | undefined;
        let exifLat: string | undefined;
        let exifLng: string | undefined;
        try {
          const buf = await file.arrayBuffer();
          const exif = readJpegExif(buf);
          if (exif) {
            exifDate = exif.date;
            exifTime = exif.time;
            exifLat = exif.latitude;
            exifLng = exif.longitude;
          }
        } catch {
          // Non-JPEG or stripped EXIF (e.g. WhatsApp photo) — ignore safely
        }

        const detected = detectDateTimeLineInPhoto(img);
        if (detected) {
          setDetectedLines(detected.lines);
          setSelectedLineIndex(detected.selectedLineIndex);
          setAutoDetectedOk(true);
          setConfig((prev) => ({
            ...prev,
            date: exifDate || prev.date,
            time: exifTime || prev.time,
            exifLatitude: exifLat,
            exifLongitude: exifLng,
            boxX: detected.boxX,
            boxY: detected.boxY,
            boxW: detected.boxW,
            boxH: detected.boxH,
            fontSizePct: detected.fontSizePct,
            textBaselinePct: detected.textBaselinePct,
            textColor: detected.textColor,
            textSoftness: detected.textSoftness,
            textOffsetX: 0,
            textOffsetY: 0,
            textBrightness: 0,
          }));
          onNotice?.(
            `Loaded ${file.name} (${img.naturalWidth}×${img.naturalHeight}) and auto-aligned the Date & Time area.`
          );
        } else {
          setDetectedLines([]);
          setSelectedLineIndex(null);
          setAutoDetectedOk(false);
          setConfig((prev) => ({
            ...prev,
            date: exifDate || prev.date,
            time: exifTime || prev.time,
            exifLatitude: exifLat,
            exifLongitude: exifLng,
          }));
          onNotice?.(
            `Loaded ${file.name}. Click "Adjust Box" to place the selection over the Date & Time text.`
          );
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(nextUrl);
        onNotice?.('Could not read that image file.');
      };
      img.src = nextUrl;
    },
    [onNotice]
  );

  // Live preview render whenever photo, config, viewerMode, or font changes
  useEffect(() => {
    if (!sourceImg || !mainCanvasRef.current) return;
    if (viewerMode === 'original') return;
    renderUpdatedDatePhoto(mainCanvasRef.current, sourceImg, config, {
      maxWidth: 1600,
    });
  }, [sourceImg, config, viewerMode, fontReadyTick]);

  // Split Slider Drag Logic
  const updateSplitFromClientX = useCallback((clientX: number) => {
    const el = splitContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(0, Math.min(100, pct)));
  }, []);

  const handleSplitPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isAdjustingBox || viewerMode !== 'split') return;
    isDraggingSplitRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSplitFromClientX(e.clientX);
  };

  const handleSplitPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSplitRef.current) return;
    updateSplitFromClientX(e.clientX);
  };

  const handleSplitPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSplitRef.current) return;
    isDraggingSplitRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
  };

  // Interactive Area Box Drag / Resize Logic
  const handleBoxHandleDown = (
    e: React.PointerEvent<HTMLDivElement>,
    handle: BoxDragHandle
  ) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    boxDragRef.current = {
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origBoxX: config.boxX,
      origBoxY: config.boxY,
      origBoxW: config.boxW,
      origBoxH: config.boxH,
    };
  };

  const handleBoxHandleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = boxDragRef.current;
    const canvas = mainCanvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dxPct = ((e.clientX - drag.startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / rect.height) * 100;

    let x = drag.origBoxX;
    let y = drag.origBoxY;
    let w = drag.origBoxW;
    let h = drag.origBoxH;

    if (drag.handle === 'move') {
      x = Math.max(0, Math.min(100 - w, x + dxPct));
      y = Math.max(0, Math.min(100 - h, y + dyPct));
    } else {
      if (drag.handle.includes('e')) {
        w = Math.max(8, Math.min(100 - x, w + dxPct));
      }
      if (drag.handle.includes('s')) {
        h = Math.max(1.8, Math.min(25, Math.min(100 - y, h + dyPct)));
      }
      if (drag.handle.includes('w')) {
        const nextX = Math.max(0, Math.min(x + w - 8, x + dxPct));
        w = w + (x - nextX);
        x = nextX;
      }
      if (drag.handle.includes('n')) {
        const nextY = Math.max(0, Math.min(y + h - 1.8, y + dyPct));
        h = Math.min(25, h + (y - nextY));
        y = nextY;
      }
    }

    setConfig((prev) => ({
      ...prev,
      boxX: Number(x.toFixed(2)),
      boxY: Number(y.toFixed(2)),
      boxW: Number(w.toFixed(2)),
      boxH: Number(h.toFixed(2)),
    }));
  };

  const handleBoxHandleUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!boxDragRef.current) return;
    boxDragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleSetNow = () => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    setConfig((prev) => ({
      ...prev,
      date: `${yyyy}-${mm}-${dd}`,
      time: `${hh}:${min}`,
    }));
  };

  const handleDownloadJpg = async () => {
    if (!sourceImg) return;
    setIsExporting(true);
    try {
      await ensureStampFontLoaded(config.fontWeight);
      const exportCanvas = document.createElement('canvas');
      renderUpdatedDatePhoto(exportCanvas, sourceImg, config);

      const blob = await new Promise<Blob | null>((resolve) =>
        exportCanvas.toBlob(resolve, 'image/jpeg', 0.95)
      );
      if (!blob) throw new Error('Could not encode JPEG image.');

      const rawBytes = new Uint8Array(await blob.arrayBuffer());
      const exifBlob = embedExifIntoJpeg(rawBytes, config);

      const baseName = (photoName || 'site_photo')
        .replace(/\.[^.]+$/, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_');
      const dateTag = config.date.replace(/-/g, '');
      const timeTag = config.time.replace(/:/g, '');
      const downloadName = `${baseName}_${dateTag}_${timeTag}.jpg`;

      const url = URL.createObjectURL(exifBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = downloadName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      onNotice?.(
        `Downloaded ${downloadName} (${sourceImg.naturalWidth}×${sourceImg.naturalHeight}) with updated EXIF Date & Time.`
      );
    } catch (err) {
      onNotice?.(
        err instanceof Error ? err.message : 'Failed to download updated photo.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  // Zoom origin centered right on the Date & Time stamp area
  const zoomOriginX = Math.max(8, Math.min(92, config.boxX + config.boxW * 0.5));
  const zoomOriginY = Math.max(8, Math.min(96, config.boxY + config.boxH * 0.5));
  const zoomTransformStyle: React.CSSProperties = {
    transformOrigin: `${zoomOriginX}% ${zoomOriginY}%`,
    transform: zoomStamp ? 'scale(2.2)' : 'scale(1)',
    transition: 'transform 200ms ease-out',
  };

  const nudgeText = (dx: number, dy: number) => {
    setConfig((prev) => ({
      ...prev,
      textOffsetX: Math.max(-60, Math.min(60, prev.textOffsetX + dx)),
      textOffsetY: Math.max(-40, Math.min(40, prev.textOffsetY + dy)),
    }));
  };

  return (
    <div className="space-y-4">
      {/* Compact Header Bar */}
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Photo Date &amp; Time Changer
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Replaces only the old Date &amp; Time text strokes while keeping the exact original photo background untouched.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handlePhotoFile(f);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-blue-700" />
              {sourceImg ? 'Change Photo' : 'Upload Photo'}
            </button>

            <button
              type="button"
              disabled={!sourceImg || isExporting}
              onClick={() => void handleDownloadJpg()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              {isExporting ? 'Saving JPG...' : 'Download Photo (JPG)'}
            </button>
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        {/* Left Column: Simple Date & Time Controls */}
        <div className="lg:col-span-4 space-y-4">
          {/* Card 1: New Date & Time */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Calendar className="h-3.5 w-3.5 text-blue-700" />
                1. New Date &amp; Time
              </span>
              <button
                type="button"
                onClick={handleSetNow}
                className="text-[11px] font-semibold text-blue-700 hover:underline"
              >
                Use Current Time
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Date
                </label>
                <input
                  type="date"
                  value={config.date}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, date: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Time
                </label>
                <input
                  type="time"
                  step={config.formatStyle === 'gps-map-camera-seconds' ? 1 : 60}
                  value={config.time}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, time: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Format
                </label>
                <select
                  value={config.formatStyle}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      formatStyle: e.target.value as DateTimeFormatStyle,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                >
                  <option value="gps-map-camera">DD/MM/YYYY 12h</option>
                  <option value="gps-map-camera-seconds">DD/MM/YYYY 12h + Sec</option>
                  <option value="short-year">DD/MM/YY 12h</option>
                  <option value="iso-24h">YYYY-MM-DD 24h</option>
                  <option value="custom">Custom Text</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Timezone (optional)
                </label>
                <input
                  type="text"
                  value={config.timezone}
                  placeholder="GMT +05:30"
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, timezone: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            {config.formatStyle === 'custom' ? (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Exact Text to Stamp
                </label>
                <input
                  type="text"
                  value={config.customText}
                  placeholder="Monday, 04/05/2026 03:56 PM GMT +05:30"
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, customText: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            ) : (
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.showDayName}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, showDayName: e.target.checked }))
                  }
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
                />
                Include day name (e.g. Monday,)
              </label>
            )}

            {/* Live Text Preview Strip */}
            <div className="rounded-lg bg-slate-900 px-3 py-2">
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Stamp Text Preview
              </div>
              <div className="mt-0.5 truncate font-sans text-xs text-slate-100">
                {formattedPreview}
              </div>
            </div>
          </div>

          {/* Card 2: Simple Alignment & Match Controls */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <SlidersHorizontal className="h-3.5 w-3.5 text-blue-700" />
                2. Position &amp; Exact Match
              </span>
              <div className="flex items-center gap-2">
                {sourceImg && (
                  <button
                    type="button"
                    onClick={() => runAutoDetect(sourceImg, true)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                  >
                    <ScanSearch className="h-3 w-3" />
                    Auto-Detect
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (sourceImg) {
                      runAutoDetect(sourceImg, false);
                      setConfig((prev) => ({
                        ...prev,
                        textOffsetX: 0,
                        textOffsetY: 0,
                        textBrightness: 0,
                        cleanupStrength: 'standard',
                      }));
                    } else {
                      setConfig(DEFAULT_DATE_STAMP_CONFIG);
                    }
                    setIsAdjustingBox(false);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </div>
            </div>

            {/* Detected Line Switcher (when photo has multiple lines in GPS card) */}
            {detectedLines.length > 1 && (
              <div>
                <div className="mb-1.5 text-[11px] font-medium text-slate-600">
                  Target Line on Card
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {detectedLines.map((line) => (
                    <button
                      key={line.index}
                      type="button"
                      onClick={() => applyDetectedLine(line)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                        selectedLineIndex === line.index
                          ? 'border-blue-600 bg-blue-50 text-blue-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {line.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Toggle Direct Box Adjuster on Photo */}
            {sourceImg && (
              <button
                type="button"
                onClick={() => {
                  const next = !isAdjustingBox;
                  setIsAdjustingBox(next);
                  if (next) {
                    setViewerMode('updated');
                  }
                }}
                className={`w-full flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                  isAdjustingBox
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {isAdjustingBox
                  ? 'Done Adjusting Area Box'
                  : 'Adjust Area Box on Photo'}
              </button>
            )}

            {/* Font Size Control */}
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-600">Font Size</span>
                <span className="font-mono text-slate-500">
                  {config.fontSizePct.toFixed(2)}%
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      fontSizePct: Number(
                        Math.max(1.2, prev.fontSizePct - 0.1).toFixed(2)
                      ),
                    }))
                  }
                  className="rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50"
                  aria-label="Decrease font size"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <input
                  type="range"
                  min={1.4}
                  max={6.0}
                  step={0.05}
                  value={config.fontSizePct}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      fontSizePct: Number(e.target.value),
                    }))
                  }
                  className="flex-1 accent-blue-700"
                />
                <button
                  type="button"
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      fontSizePct: Number(
                        Math.min(6.0, prev.fontSizePct + 0.1).toFixed(2)
                      ),
                    }))
                  }
                  className="rounded-md border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50"
                  aria-label="Increase font size"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Text Brightness Control */}
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-600">Text Brightness</span>
                <span className="font-mono text-slate-500">
                  {config.textBrightness > 0
                    ? `+${config.textBrightness}`
                    : config.textBrightness}
                </span>
              </div>
              <input
                type="range"
                min={-25}
                max={25}
                step={1}
                value={config.textBrightness}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    textBrightness: Number(e.target.value),
                  }))
                }
                className="w-full accent-blue-700"
              />
            </div>

            {/* 4-Way Micro Nudge + Cleanup Strength */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-600">Nudge Text</span>
                  {(config.textOffsetX !== 0 || config.textOffsetY !== 0) && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          textOffsetX: 0,
                          textOffsetY: 0,
                        }))
                      }
                      className="text-[10px] font-semibold text-blue-700 hover:underline"
                    >
                      Center
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-1 w-24">
                  <div />
                  <button
                    type="button"
                    onClick={() => nudgeText(0, -1)}
                    className="flex h-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    title="Move text up"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <div />
                  <button
                    type="button"
                    onClick={() => nudgeText(-1, 0)}
                    className="flex h-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    title="Move text left"
                  >
                    <ArrowLeft className="h-3 w-3" />
                  </button>
                  <div className="flex h-7 items-center justify-center rounded bg-slate-50 font-mono text-[9px] text-slate-500">
                    {config.textOffsetX},{config.textOffsetY}
                  </div>
                  <button
                    type="button"
                    onClick={() => nudgeText(1, 0)}
                    className="flex h-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    title="Move text right"
                  >
                    <ArrowRight className="h-3 w-3" />
                  </button>
                  <div />
                  <button
                    type="button"
                    onClick={() => nudgeText(0, 1)}
                    className="flex h-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    title="Move text down"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <div />
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-medium text-slate-600">
                  Old Text Cleanup
                </div>
                <div className="flex flex-col gap-1">
                  {(
                    [
                      { id: 'soft', label: 'Soft (Tight)' },
                      { id: 'standard', label: 'Standard (Exact)' },
                      { id: 'strong', label: 'Strong (Deep)' },
                    ] as { id: CleanupStrength; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({ ...prev, cleanupStrength: opt.id }))
                      }
                      className={`rounded-md border px-2 py-1 text-left text-[11px] font-medium transition-colors ${
                        config.cleanupStrength === opt.id
                          ? 'border-blue-600 bg-blue-50 text-blue-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Image Viewer with Split Slider & Side-by-Side Verification */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
          {/* Viewer Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
            <div className="flex items-center gap-1 rounded-lg bg-slate-200/75 p-0.5">
              {(
                [
                  { id: 'split', label: 'Split Slider', icon: MoveHorizontal },
                  { id: 'side-by-side', label: 'Side by Side', icon: Columns2 },
                  { id: 'updated', label: 'Updated', icon: Eye },
                  { id: 'original', label: 'Original', icon: ImageIcon },
                ] as {
                  id: ViewerMode;
                  label: string;
                  icon: React.ComponentType<{ className?: string }>;
                }[]
              ).map((tab) => {
                const Icon = tab.icon;
                const active = viewerMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    disabled={!sourceImg}
                    onClick={() => {
                      setViewerMode(tab.id);
                      if (tab.id !== 'updated') setIsAdjustingBox(false);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-45 ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {sourceImg && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoomStamp((z) => !z)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    zoomStamp
                      ? 'border-blue-600 bg-blue-50 text-blue-800'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {zoomStamp ? (
                    <>
                      <ZoomOut className="h-3.5 w-3.5" />
                      Full View
                    </>
                  ) : (
                    <>
                      <ZoomIn className="h-3.5 w-3.5" />
                      Zoom Stamp (2.2×)
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Adjust Box Instruction Strip */}
          {sourceImg && isAdjustingBox && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200 bg-blue-50 px-4 py-2 text-xs text-blue-900">
              <span>
                Drag inside the dashed blue box to move it, or drag its corners/edges so it tightly frames only the old Date &amp; Time text.
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsAdjustingBox(false);
                  setViewerMode('split');
                }}
                className="rounded-md bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
              >
                Done &amp; Compare
              </button>
            </div>
          )}

          {/* Photo Viewport */}
          <div className="p-4 bg-slate-950/95">
            {!sourceImg ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handlePhotoFile(f);
                }}
                onClick={() => photoInputRef.current?.click()}
                className={`flex min-h-[380px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 text-center transition-colors ${
                  isDragOver
                    ? 'border-blue-400 bg-blue-950/40'
                    : 'border-slate-700 bg-slate-900/70 hover:border-slate-500'
                }`}
              >
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-800 text-blue-400">
                  <Upload className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-slate-100">
                  Drop a site photo here or click to upload
                </p>
                <p className="mt-1 max-w-md text-xs text-slate-400">
                  The tool automatically finds the Date &amp; Time line, removes only the old text strokes while keeping the exact original background pixels intact, and lets you verify with the Split Slider before downloading.
                </p>
              </div>
            ) : viewerMode === 'side-by-side' ? (
              /* Side-by-Side Comparison View */
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
                    <span>Original Photo</span>
                    <span className="font-normal text-slate-400">Untouched</span>
                  </div>
                  <div className="relative overflow-hidden rounded-lg border border-slate-700 bg-black">
                    <div className="w-full" style={zoomTransformStyle}>
                      <img
                        src={photoUrl}
                        alt="Original site photo"
                        draggable={false}
                        className="block w-full h-auto select-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-blue-300">
                    <span>Updated Photo</span>
                    <span className="font-normal text-slate-400">Exact Background</span>
                  </div>
                  <div className="relative overflow-hidden rounded-lg border border-blue-500/60 bg-black">
                    <div className="w-full" style={zoomTransformStyle}>
                      <canvas
                        ref={mainCanvasRef}
                        className="block w-full h-auto select-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : viewerMode === 'original' ? (
              /* Original Only View */
              <div className="relative mx-auto max-w-3xl overflow-hidden rounded-lg border border-slate-700 bg-black">
                <span className="pointer-events-none absolute left-3 top-3 z-10 rounded-md bg-slate-950/80 px-2.5 py-1 text-[11px] font-semibold text-slate-100 backdrop-blur-sm">
                  Original
                </span>
                <div className="w-full" style={zoomTransformStyle}>
                  <img
                    src={photoUrl}
                    alt="Original site photo"
                    draggable={false}
                    className="block w-full h-auto select-none"
                  />
                </div>
              </div>
            ) : (
              /* Split Slider View OR Updated View (with optional interactive Area Box overlay) */
              <div
                ref={splitContainerRef}
                onPointerDown={handleSplitPointerDown}
                onPointerMove={handleSplitPointerMove}
                onPointerUp={handleSplitPointerUp}
                onPointerCancel={handleSplitPointerUp}
                className={`relative mx-auto max-w-3xl overflow-hidden rounded-lg border border-slate-700 bg-black select-none ${
                  viewerMode === 'split' && !isAdjustingBox
                    ? 'cursor-ew-resize touch-none'
                    : ''
                }`}
              >
                {/* Base Layer: Updated Photo Canvas */}
                <div className="relative w-full" style={zoomTransformStyle}>
                  <canvas
                    ref={mainCanvasRef}
                    className="block w-full h-auto select-none"
                  />

                  {/* Interactive Area Box Overlay (inside zoomed coordinate space so handles stay 100% aligned) */}
                  {isAdjustingBox && (
                    <div
                      onPointerDown={(e) => handleBoxHandleDown(e, 'move')}
                      onPointerMove={handleBoxHandleMove}
                      onPointerUp={handleBoxHandleUp}
                      onPointerCancel={handleBoxHandleUp}
                      style={{
                        left: `${config.boxX}%`,
                        top: `${config.boxY}%`,
                        width: `${config.boxW}%`,
                        height: `${config.boxH}%`,
                      }}
                      className="absolute z-30 cursor-move border-2 border-dashed border-sky-400 bg-sky-400/15 touch-none"
                    >
                      {/* Corner & Edge Resize Handles */}
                      {(
                        [
                          { id: 'nw', cls: '-left-1.5 -top-1.5 cursor-nwse-resize' },
                          { id: 'ne', cls: '-right-1.5 -top-1.5 cursor-nesw-resize' },
                          { id: 'sw', cls: '-left-1.5 -bottom-1.5 cursor-nesw-resize' },
                          { id: 'se', cls: '-right-1.5 -bottom-1.5 cursor-nwse-resize' },
                          { id: 'w', cls: '-left-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize' },
                          { id: 'e', cls: '-right-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize' },
                          { id: 'n', cls: 'left-1/2 -top-1.5 -translate-x-1/2 cursor-ns-resize' },
                          { id: 's', cls: 'left-1/2 -bottom-1.5 -translate-x-1/2 cursor-ns-resize' },
                        ] as { id: BoxDragHandle; cls: string }[]
                      ).map((h) => (
                        <div
                          key={h.id}
                          onPointerDown={(e) => handleBoxHandleDown(e, h.id)}
                          onPointerMove={handleBoxHandleMove}
                          onPointerUp={handleBoxHandleUp}
                          onPointerCancel={handleBoxHandleUp}
                          className={`absolute h-3 w-3 rounded-sm border border-white bg-sky-500 shadow ${h.cls}`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Split View Clipped Original Overlay (viewport-space clipPath keeps divider pixel-exact even at 2.2x zoom!) */}
                {viewerMode === 'split' && !isAdjustingBox && (
                  <>
                    <div
                      className="pointer-events-none absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                    >
                      <div className="w-full h-full" style={zoomTransformStyle}>
                        <img
                          src={photoUrl}
                          alt="Original site photo"
                          draggable={false}
                          className="block w-full h-auto select-none"
                        />
                      </div>
                    </div>

                    {/* Top Left / Right Corner Labels */}
                    {splitPct > 12 && (
                      <span className="pointer-events-none absolute left-3 top-3 z-20 rounded-md bg-slate-950/80 px-2.5 py-1 text-[11px] font-semibold text-slate-100 backdrop-blur-sm">
                        Original
                      </span>
                    )}
                    {splitPct < 88 && (
                      <span className="pointer-events-none absolute right-3 top-3 z-20 rounded-md bg-blue-700/90 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                        Updated
                      </span>
                    )}

                    {/* Vertical Divider Line + Circular Drag Handle */}
                    <div
                      className="pointer-events-none absolute inset-y-0 z-20"
                      style={{ left: `${splitPct}%` }}
                    >
                      <div className="h-full w-0.5 -translate-x-1/2 bg-white shadow-[0_0_8px_rgba(0,0,0,0.85)]" />
                      <div className="absolute left-0 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-slate-900/90 text-white shadow-lg">
                        <MoveHorizontal className="h-4 w-4" />
                      </div>
                    </div>
                  </>
                )}

                {viewerMode === 'updated' && !isAdjustingBox && (
                  <span className="pointer-events-none absolute right-3 top-3 z-10 rounded-md bg-blue-700/90 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                    Updated
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Bottom Split Control Bar + Photo Info */}
          {sourceImg && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-2.5">
              {viewerMode === 'split' && !isAdjustingBox ? (
                <div className="flex flex-1 min-w-[240px] items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSplitPct(100)}
                    className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 whitespace-nowrap"
                  >
                    Original
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={0.5}
                    value={splitPct}
                    onChange={(e) => setSplitPct(Number(e.target.value))}
                    aria-label="Compare original and updated photo"
                    className="flex-1 accent-blue-700"
                  />
                  <button
                    type="button"
                    onClick={() => setSplitPct(0)}
                    className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap"
                  >
                    Updated
                  </button>
                  <button
                    type="button"
                    onClick={() => setSplitPct(50)}
                    className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    50/50
                  </button>
                </div>
              ) : (
                <div className="text-[11px] text-slate-500">
                  {autoDetectedOk
                    ? 'Date & Time line auto-detected — exact background preserved.'
                    : 'Manual area box active — drag the dashed box over the Date & Time line.'}
                </div>
              )}

              <div className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
                {sourceImg.naturalWidth}×{sourceImg.naturalHeight} px
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
