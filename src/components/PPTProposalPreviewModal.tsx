import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Presentation,
  X,
} from 'lucide-react';
import { InventorySite, PPTProposalRecord } from '../types';
import {
  BNAS_PPT_THEME,
  ensureBnasLogoTransparent,
  exportPPTProposal,
  exportPPTProposalPdf,
  formatProposalDate,
  formatSiteSizeForProposal,
  getBnasHoneycombHexes,
  groupProposalItemsByZone,
} from '../utils/exporters';
import { resolveSiteImage } from '../utils/siteAssets';

interface PPTProposalPreviewModalProps {
  proposal: PPTProposalRecord;
  inventory: InventorySite[];
  onClose: () => void;
}

type PreviewSlide =
  | {
      kind: 'cover';
      label: string;
      title: string;
      clientName: string;
      dateText: string;
      zonesText: string;
    }
  | {
      kind: 'chapter';
      label: string;
      zone: string;
      state: string;
      siteCount: number;
    }
  | {
      kind: 'location';
      label: string;
      globalIndex: number;
      siteCode: string;
      status: string;
      sizeText: string;
      location: string;
      facing: string;
      primaryImg: string;
      secondaryImg: string;
    }
  | {
      kind: 'thank-you';
      label: string;
    };

function hexPolygonPoints(cx: number, cy: number, r: number, angleDeg: number): string {
  const base = (angleDeg * Math.PI) / 180;
  const pts: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = base + (i * Math.PI) / 3;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

export const PPTProposalPreviewModal: React.FC<PPTProposalPreviewModalProps> = ({
  proposal,
  inventory,
  onClose,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [logoSrc, setLogoSrc] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'pptx' | 'pdf' | null>(null);

  useEffect(() => {
    let mounted = true;
    void ensureBnasLogoTransparent().then((data) => {
      if (mounted && data) setLogoSrc(data);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const hexes = useMemo(() => getBnasHoneycombHexes(), []);

  const slides = useMemo<PreviewSlide[]>(() => {
    const zoneGroups = groupProposalItemsByZone(proposal, inventory);
    const uniqueZones = zoneGroups.map((g) => g.zone.toUpperCase()).join(', ') || 'GUWAHATI';
    const dateText = formatProposalDate(proposal.createdAt);

    const list: PreviewSlide[] = [
      {
        kind: 'cover',
        label: '1. Cover',
        title: (proposal.title || 'MEDIA PROPOSAL').toUpperCase(),
        clientName: (proposal.clientName || 'VALUED CLIENT').toUpperCase(),
        dateText,
        zonesText: uniqueZones,
      },
    ];

    for (const group of zoneGroups) {
      list.push({
        kind: 'chapter',
        label: `Zone: ${group.zone}`,
        zone: group.zone.toUpperCase(),
        state: group.state,
        siteCount: group.entries.length,
      });

      for (const entry of group.entries) {
        const { item, site, globalIndex } = entry;
        list.push({
          kind: 'location',
          label: `#${globalIndex} ${item.siteCode}`,
          globalIndex,
          siteCode: item.siteCode,
          status: (site?.status || 'Available').toUpperCase(),
          sizeText: formatSiteSizeForProposal(site, item.dimensions),
          location: item.location,
          facing: site?.facingDirection || 'Main Road',
          primaryImg: resolveSiteImage(site?.photos?.[item.primaryPhotoKey]),
          secondaryImg: resolveSiteImage(site?.photos?.[item.secondaryPhotoKey]),
        });
      }
    }

    list.push({ kind: 'thank-you', label: 'Thank You' });
    return list;
  }, [proposal, inventory]);

  const current = slides[Math.min(activeIndex, slides.length - 1)] || slides[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        setActiveIndex((i) => Math.min(slides.length - 1, i + 1));
      }
      if (e.key === 'ArrowLeft') {
        setActiveIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, slides.length]);

  const renderHoneycombSvg = () => (
    <svg
      viewBox="0 0 1000 750"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      {hexes.map((h, idx) => (
        <polygon
          key={idx}
          points={hexPolygonPoints(h.cx * 100, h.cy * 100, h.r * 100, h.angleDeg)}
          fill="rgba(130, 165, 224, 0.42)"
        />
      ))}
    </svg>
  );

  const renderBottomRightLogo = () =>
    logoSrc ? (
      <img
        src={logoSrc}
        alt="BNAS Total Outdoor Solutions"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute bottom-[4.5%] right-[3.8%] w-[16.8%] object-contain"
      />
    ) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4">
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Top Modal Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div>
            <p className="font-mono text-[11px] font-semibold text-blue-700">
              BNAS 4:3 MEDIA PROPOSAL FORMAT · SLIDE {activeIndex + 1} OF {slides.length}
            </p>
            <h3 className="font-display text-sm font-bold text-slate-900">
              {proposal.title || 'MEDIA PROPOSAL'} — {proposal.clientName}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exporting !== null}
              onClick={async () => {
                setExporting('pptx');
                try {
                  await exportPPTProposal(proposal, inventory);
                } finally {
                  setExporting(null);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Presentation className="h-3.5 w-3.5" />
              {exporting === 'pptx' ? 'Exporting PPTX...' : 'Export PPTX'}
            </button>
            <button
              type="button"
              disabled={exporting !== null}
              onClick={async () => {
                setExporting('pdf');
                try {
                  await exportPPTProposalPdf(proposal, inventory);
                } finally {
                  setExporting(null);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <FileText className="h-3.5 w-3.5 text-red-700" />
              {exporting === 'pdf' ? 'Exporting PDF...' : 'Export PDF'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Close preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 4:3 Slide Stage */}
        <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto bg-slate-100 p-4 sm:p-6">
          <div
            className="relative w-full max-w-[760px] overflow-hidden rounded-lg shadow-lg select-none"
            style={{
              aspectRatio: '4 / 3',
              backgroundColor: `#${BNAS_PPT_THEME.bgHex}`,
            }}
          >
            {/* SLIDE TYPE: COVER */}
            {current.kind === 'cover' && (
              <>
                {renderHoneycombSvg()}
                <div className="relative z-10 flex h-full flex-col px-[9.2%] pt-[18%]">
                  <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                    {current.title}
                  </h1>
                  <p className="mt-[6.5%] text-[11px] sm:text-xs tracking-wide text-[#8BB4E8]">
                    PREPARED EXCLUSIVELY FOR
                  </p>
                  <p className="mt-1 text-xl sm:text-2xl font-bold text-white">
                    {current.clientName}
                  </p>
                  <p className="mt-[15%] text-xs sm:text-sm text-[#B8D2F2]">
                    Date: {current.dateText} &nbsp;|&nbsp; Zones: {current.zonesText}
                  </p>
                </div>
                {renderBottomRightLogo()}
              </>
            )}

            {/* SLIDE TYPE: ZONE CHAPTER */}
            {current.kind === 'chapter' && (
              <>
                {renderHoneycombSvg()}
                <div className="relative z-10 flex h-full flex-col px-[9.2%] pt-[23%]">
                  <p className="text-[11px] sm:text-xs font-bold tracking-wide text-[#8BB4E8]">
                    LOCATION CHAPTER &nbsp;•&nbsp; ZONE INVENTORY
                  </p>
                  <h2 className="mt-[3%] text-3xl sm:text-5xl font-bold tracking-tight text-white">
                    {current.zone}
                  </h2>
                  <p className="mt-[11%] text-xs sm:text-base text-[#B8D2F2]">
                    {current.state} &nbsp;|&nbsp; {current.siteCount}{' '}
                    {current.siteCount === 1 ? 'Billboard Site' : 'Billboard Sites'} Proposed
                  </p>
                </div>
                {renderBottomRightLogo()}
              </>
            )}

            {/* SLIDE TYPE: LOCATION DETAIL */}
            {current.kind === 'location' && (
              <div className="relative h-full w-full">
                {/* Top Header */}
                <div className="absolute left-[4.8%] right-[4.8%] top-[3.7%] flex items-center gap-3 text-xs sm:text-sm font-bold">
                  <span className="text-white">
                    LOCATION #{current.globalIndex} &nbsp;—&nbsp; {current.siteCode}
                  </span>
                  <span
                    className={
                      current.status === 'AVAILABLE'
                        ? 'text-[#00C896]'
                        : current.status === 'BOOKED'
                        ? 'text-[#FBBF24]'
                        : 'text-[#F87171]'
                    }
                  >
                    • &nbsp; {current.status}
                  </span>
                </div>

                {/* Primary Hero Image */}
                <div className="absolute left-[4.2%] top-[11.2%] h-[69%] w-[91.6%] overflow-hidden bg-slate-900">
                  {current.primaryImg ? (
                    <img
                      src={current.primaryImg}
                      alt={`${current.siteCode} Primary`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs font-medium text-slate-400">
                      No primary photo uploaded
                    </div>
                  )}
                </div>

                {/* Overlapping Bottom-Right Secondary Inset Photo */}
                <div className="absolute right-[4.2%] top-[60.8%] h-[33.6%] w-[33.4%] overflow-hidden bg-slate-900 shadow-md">
                  {current.secondaryImg ? (
                    <img
                      src={current.secondaryImg}
                      alt={`${current.siteCode} Secondary`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] font-medium text-slate-400">
                      No photo uploaded
                    </div>
                  )}
                </div>

                {/* Bottom-Left 5-Line Spec Block */}
                <div className="absolute bottom-[2.2%] left-[4.8%] w-[56%] space-y-0.5 text-[10px] sm:text-xs leading-snug">
                  <div>
                    <span className="text-[#8BB4E8]">Media Code: </span>
                    <span className="text-white">{current.siteCode}</span>
                  </div>
                  <div>
                    <span className="text-[#8BB4E8]">Size: </span>
                    <span className="text-white">{current.sizeText}</span>
                  </div>
                  <div className="truncate">
                    <span className="text-[#8BB4E8]">Location: </span>
                    <span className="text-white">{current.location}</span>
                  </div>
                  <div className="truncate">
                    <span className="text-[#8BB4E8]">Facing: </span>
                    <span className="text-white">{current.facing}</span>
                  </div>
                  <div>
                    <span className="text-[#8BB4E8]">Visibility: </span>
                    <span className="text-white">High</span>
                  </div>
                </div>
              </div>
            )}

            {/* SLIDE TYPE: THANK YOU */}
            {current.kind === 'thank-you' && (
              <>
                {renderHoneycombSvg()}
                <div className="relative z-10 flex h-full flex-col items-center justify-center px-10 text-center pb-14">
                  <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-white">
                    THANK YOU
                  </h2>
                  <p className="mt-8 text-xs sm:text-base text-[#C8DEF8]">
                    We look forward to partnering on your brand&apos;s outdoor visibility campaign.
                  </p>
                </div>
                {renderBottomRightLogo()}
              </>
            )}
          </div>
        </div>

        {/* Slide Strip Navigation Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {slides.map((s, idx) => (
              <button
                key={`${s.kind}-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  idx === activeIndex
                    ? 'bg-blue-700 text-white font-semibold'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={activeIndex >= slides.length - 1}
              onClick={() => setActiveIndex((i) => Math.min(slides.length - 1, i + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
