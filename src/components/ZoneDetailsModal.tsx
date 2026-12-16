import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Download,
  Eye,
  Filter,
  Search,
  X,
} from 'lucide-react';
import { BookingLineItem, BookingRecord, InventorySite } from '../types';
import { exportInventoryExcel } from '../utils/exporters';
import { getOwnershipTheme } from '../utils/ownershipColors';

export type ZoneDetailsTab = 'both' | 'sites' | 'bookings';

interface ZoneBookingEntry {
  booking: BookingRecord;
  lineItem: BookingLineItem;
  site?: InventorySite;
}

interface ZoneDetailsModalProps {
  zone: string;
  state: string;
  sites: InventorySite[];
  bookings: BookingRecord[];
  initialTab?: ZoneDetailsTab;
  onClose: () => void;
  onInspectSite: (site: InventorySite) => void;
  onFilterMainTable: (state: string, zone: string) => void;
  onOpenMarketingBookings: () => void;
}

const fmtCurrency = (value: number): string =>
  `₹${Math.round(value).toLocaleString('en-IN')}`;

export const ZoneDetailsModal: React.FC<ZoneDetailsModalProps> = ({
  zone,
  state,
  sites,
  bookings,
  initialTab = 'both',
  onClose,
  onInspectSite,
  onFilterMainTable,
  onOpenMarketingBookings,
}) => {
  const [activeTab, setActiveTab] = useState<ZoneDetailsTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [siteStatusFilter, setSiteStatusFilter] = useState<string>('ALL');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, zone, state]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const siteLookup = useMemo(() => {
    const byId = new Map<string, InventorySite>();
    const byCode = new Map<string, InventorySite>();
    sites.forEach((s) => {
      byId.set(s.id, s);
      byCode.set(s.code.trim().toUpperCase(), s);
    });
    return { byId, byCode };
  }, [sites]);

  // All booking line items for hoarding sites belonging to this zone
  const zoneBookingEntries = useMemo<ZoneBookingEntry[]>(() => {
    const entries: ZoneBookingEntry[] = [];
    for (const booking of bookings) {
      if (booking.sourceType === 'Proposal') continue;
      for (const lineItem of booking.lineItems || []) {
        const matchedSite =
          siteLookup.byId.get(lineItem.siteId) ||
          siteLookup.byCode.get((lineItem.siteCode || '').trim().toUpperCase());
        if (matchedSite) {
          entries.push({ booking, lineItem, site: matchedSite });
        }
      }
    }
    return entries.sort((a, b) =>
      (b.booking.createdAt || '').localeCompare(a.booking.createdAt || '')
    );
  }, [bookings, siteLookup]);

  // Map each site to its latest non-cancelled booking entry for quick visibility
  const latestBookingBySiteId = useMemo(() => {
    const map = new Map<string, ZoneBookingEntry>();
    for (const entry of zoneBookingEntries) {
      if (entry.booking.status === 'Cancelled' || !entry.site) continue;
      if (!map.has(entry.site.id)) {
        map.set(entry.site.id, entry);
      }
    }
    return map;
  }, [zoneBookingEntries]);

  const metrics = useMemo(() => {
    const totalSqFt = sites.reduce((sum, s) => sum + s.totalSqFt, 0);
    const bookedSites = sites.filter((s) => s.status === 'Booked');
    const availableSites = sites.filter((s) => s.status === 'Available');
    const bookedSqFt = bookedSites.reduce((sum, s) => sum + s.totalSqFt, 0);
    const bookingPct =
      totalSqFt > 0 ? Math.round((bookedSqFt / totalSqFt) * 100) : 0;

    const bnasCount = sites.filter((s) =>
      (s.ownership || '').toUpperCase().startsWith('BNAS')
    ).length;
    const bestCount = sites.filter((s) =>
      (s.ownership || '').toUpperCase().startsWith('BEST')
    ).length;
    const hiredCount = sites.filter((s) =>
      (s.ownership || '').toUpperCase().startsWith('HIRED')
    ).length;

    const activeEntries = zoneBookingEntries.filter(
      (e) => e.booking.status !== 'Cancelled'
    );
    const uniqueBookingIds = new Set(activeEntries.map((e) => e.booking.id));
    const totalBookingAmount = activeEntries.reduce(
      (sum, e) => sum + (e.lineItem.amount || 0),
      0
    );

    return {
      totalSqFt,
      bookedSitesCount: bookedSites.length,
      availableSitesCount: availableSites.length,
      bookedSqFt,
      bookingPct,
      bnasCount,
      bestCount,
      hiredCount,
      uniqueBookingCount: uniqueBookingIds.size,
      activeLinesCount: activeEntries.length,
      totalBookingAmount,
    };
  }, [sites, zoneBookingEntries]);

  const q = searchQuery.trim().toLowerCase();

  const filteredSites = useMemo(() => {
    return sites.filter((s) => {
      if (siteStatusFilter !== 'ALL' && s.status !== siteStatusFilter) {
        return false;
      }
      if (!q) return true;
      const activeBk = latestBookingBySiteId.get(s.id);
      return (
        s.code.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q) ||
        (s.ownership || '').toLowerCase().includes(q) ||
        (s.landlordName || '').toLowerCase().includes(q) ||
        (s.hiredAgencyName || '').toLowerCase().includes(q) ||
        (s.mediaType || '').toLowerCase().includes(q) ||
        (activeBk?.booking.clientName || '').toLowerCase().includes(q) ||
        (activeBk?.booking.bookingNo || '').toLowerCase().includes(q)
      );
    });
  }, [sites, siteStatusFilter, q, latestBookingBySiteId]);

  const filteredBookingEntries = useMemo(() => {
    return zoneBookingEntries.filter((entry) => {
      if (!q) return true;
      return (
        entry.booking.bookingNo.toLowerCase().includes(q) ||
        entry.booking.clientName.toLowerCase().includes(q) ||
        entry.booking.campaignName.toLowerCase().includes(q) ||
        entry.lineItem.siteCode.toLowerCase().includes(q) ||
        entry.lineItem.siteLocation.toLowerCase().includes(q) ||
        (entry.lineItem.revenueHead || '').toLowerCase().includes(q) ||
        (entry.site?.ownership || '').toLowerCase().includes(q)
      );
    });
  }, [zoneBookingEntries, q]);

  const filteredBookingAmountTotal = useMemo(
    () =>
      filteredBookingEntries
        .filter((e) => e.booking.status !== 'Cancelled')
        .reduce((sum, e) => sum + (e.lineItem.amount || 0), 0),
    [filteredBookingEntries]
  );

  const filteredBookingSqFtTotal = useMemo(
    () =>
      filteredBookingEntries
        .filter((e) => e.booking.status !== 'Cancelled')
        .reduce((sum, e) => sum + (e.lineItem.totalSqFt || 0), 0),
    [filteredBookingEntries]
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="zone-details-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Modal Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-700">
              Zone-wise Sites &amp; Booking Details
            </p>
            <h2
              id="zone-details-modal-title"
              className="mt-0.5 font-display text-lg font-bold text-slate-900"
            >
              {zone}{' '}
              <span className="font-normal text-slate-400">/ {state}</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {sites.length} hoarding site{sites.length === 1 ? '' : 's'} ·{' '}
              {metrics.totalSqFt.toLocaleString('en-IN')} Sq Ft ·{' '}
              {metrics.bookingPct}% booked · {metrics.uniqueBookingCount}{' '}
              active booking{metrics.uniqueBookingCount === 1 ? '' : 's'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onFilterMainTable(state, zone);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-700 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap"
            >
              <Filter className="h-3.5 w-3.5" />
              Filter Inventory Table
            </button>
            <button
              type="button"
              onClick={() =>
                exportInventoryExcel(
                  sites,
                  `BNAS_Inventory_${zone.replace(/\s+/g, '_')}.xlsx`,
                  zone
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-700 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export Zone Excel
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close zone details"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Hairline KPI Strip */}
        <div className="grid grid-cols-2 divide-y divide-slate-200 border-b border-slate-200 bg-slate-50/70 sm:grid-cols-5 sm:divide-y-0 sm:divide-x">
          <div className="px-5 py-3">
            <p className="text-[11px] font-medium text-slate-500">
              Hoarding Sites
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
              {sites.length} Total
            </p>
            <p className="text-[11px] text-slate-600 tabular-nums">
              <span className="font-semibold text-blue-700">
                {metrics.bookedSitesCount} Booked
              </span>{' '}
              ·{' '}
              <span className="font-semibold text-emerald-700">
                {metrics.availableSitesCount} Blank
              </span>
            </p>
          </div>

          <div className="px-5 py-3">
            <p className="text-[11px] font-medium text-slate-500">
              Total Area &amp; Occupancy
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-blue-700 tabular-nums">
              {metrics.bookingPct}% Booked
            </p>
            <p className="font-mono text-[11px] text-slate-600 tabular-nums">
              {metrics.bookedSqFt.toLocaleString('en-IN')} /{' '}
              {metrics.totalSqFt.toLocaleString('en-IN')} Sq Ft
            </p>
          </div>

          <div className="px-5 py-3">
            <p className="text-[11px] font-medium text-slate-500">
              Ownership Mix
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-xs font-semibold tabular-nums">
              <span className="text-sky-800">BNAS: {metrics.bnasCount}</span>
              <span className="text-emerald-800">BEST: {metrics.bestCount}</span>
              <span className="text-rose-800">HIRED: {metrics.hiredCount}</span>
            </div>
          </div>

          <div className="px-5 py-3">
            <p className="text-[11px] font-medium text-slate-500">
              Zone Bookings
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
              {metrics.uniqueBookingCount} Booking
              {metrics.uniqueBookingCount === 1 ? '' : 's'}
            </p>
            <p className="font-mono text-[11px] text-slate-600 tabular-nums">
              {metrics.activeLinesCount} booked line item
              {metrics.activeLinesCount === 1 ? '' : 's'}
            </p>
          </div>

          <div className="col-span-2 px-5 py-3 sm:col-span-1">
            <p className="text-[11px] font-medium text-slate-500">
              Zone Booking Value
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-emerald-700 tabular-nums">
              {fmtCurrency(metrics.totalBookingAmount)}
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMarketingBookings();
              }}
              className="mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-semibold text-blue-700 hover:underline"
            >
              Open Marketing Bookings
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* View Switcher & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-3">
          <div
            role="tablist"
            aria-label="Zone details views"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'both'}
              onClick={() => setActiveTab('both')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'both'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sites &amp; Bookings
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sites'}
              onClick={() => setActiveTab('sites')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'sites'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hoarding Sites ({filteredSites.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'bookings'}
              onClick={() => setActiveTab('bookings')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'bookings'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bookings ({filteredBookingEntries.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end min-w-[220px]">
            <div className="relative flex-1 max-w-xs min-w-[180px]">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search site code, location, client, booking no..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {activeTab !== 'bookings' && (
              <select
                aria-label="Filter zone sites by occupancy"
                value={siteStatusFilter}
                onChange={(e) => setSiteStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
              >
                <option value="ALL">All Occupancy</option>
                <option value="Booked">Booked</option>
                <option value="Available">Available</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Blocked">Blocked</option>
              </select>
            )}
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Ownership Color Key */}
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
            <span className="font-semibold text-slate-800">Ownership Key:</span>
            <span className="inline-flex items-center gap-1.5 font-medium text-sky-900">
              <span className="h-2.5 w-2.5 rounded-sm border border-sky-400 bg-sky-200" />
              BNAS (Light Blue)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-900">
              <span className="h-2.5 w-2.5 rounded-sm border border-emerald-400 bg-emerald-200" />
              BEST (Light Green)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-rose-900">
              <span className="h-2.5 w-2.5 rounded-sm border border-rose-400 bg-rose-200" />
              HIRED (Light Red)
            </span>
          </div>

          {/* SECTION 1: HOARDING SITES IN ZONE */}
          {(activeTab === 'both' || activeTab === 'sites') && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  1. Hoarding Sites in {zone} ({filteredSites.length})
                </h3>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {filteredSites
                    .reduce((sum, s) => sum + s.totalSqFt, 0)
                    .toLocaleString('en-IN')}{' '}
                  Sq Ft
                </span>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">SL</th>
                      <th className="px-3 py-2.5 font-semibold">Site Code</th>
                      <th className="px-3 py-2.5 font-semibold">
                        Location &amp; Facing
                      </th>
                      <th className="px-3 py-2.5 text-right font-semibold">
                        Size / Sq Ft
                      </th>
                      <th className="px-3 py-2.5 font-semibold">
                        Ownership / Landlord
                      </th>
                      <th className="px-3 py-2.5 font-semibold">Status</th>
                      <th className="px-3 py-2.5 font-semibold">
                        Current Booking / Client
                      </th>
                      <th className="px-3 py-2.5 text-right font-semibold">
                        Photos
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70">
                    {filteredSites.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="px-4 py-8 text-center text-xs text-slate-500"
                        >
                          No hoarding sites in {zone} match your current search or filter.
                        </td>
                      </tr>
                    ) : (
                      filteredSites.map((s, idx) => {
                        const ownTheme = getOwnershipTheme(s.ownership);
                        const activeBooking = latestBookingBySiteId.get(s.id);
                        return (
                          <tr key={s.id} className={ownTheme.rowClass}>
                            <td className="px-3 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onInspectSite(s);
                                }}
                                className="text-blue-700 hover:underline"
                              >
                                {s.code}
                              </button>
                            </td>
                            <td className="px-3 py-2.5 max-w-[230px]">
                              <div className="font-medium text-slate-900 truncate">
                                {s.location}
                              </div>
                              <div className="text-[11px] text-slate-600 truncate">
                                {s.facingDirection} · {s.mediaType} ({s.type})
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                              <div className="font-semibold text-slate-900">
                                {s.totalSqFt.toLocaleString('en-IN')} Sq Ft
                              </div>
                              <div className="text-[10px] text-slate-600">
                                {s.widthFt} × {s.heightFt} ft
                              </div>
                            </td>
                            <td className="px-3 py-2.5 max-w-[170px]">
                              <div className={`font-semibold ${ownTheme.textClass}`}>
                                {s.ownership}
                              </div>
                              <div className="text-[11px] text-slate-600 truncate">
                                {s.ownership === 'HIRED'
                                  ? `Agency: ${s.hiredAgencyName || 'Unassigned'}`
                                  : s.landlordName}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span
                                className={`font-semibold ${
                                  s.status === 'Booked'
                                    ? 'text-blue-700'
                                    : s.status === 'Available'
                                    ? 'text-emerald-700'
                                    : s.status === 'Blocked' ||
                                      s.inventoryStatus === 'Inactive'
                                    ? 'text-red-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {s.status}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 max-w-[210px]">
                              {activeBooking ? (
                                <div>
                                  <div className="font-medium text-slate-900 truncate">
                                    {activeBooking.booking.clientName}
                                  </div>
                                  <div className="font-mono text-[10px] text-slate-600 truncate">
                                    {activeBooking.booking.bookingNo}
                                    {activeBooking.lineItem.periodFrom &&
                                    activeBooking.lineItem.periodTo
                                      ? ` · ${activeBooking.lineItem.periodFrom} → ${activeBooking.lineItem.periodTo}`
                                      : ''}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-500">
                                  No active booking
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onInspectSite(s);
                                }}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white/80 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:border-blue-700 hover:bg-blue-50"
                              >
                                <Eye className="h-3 w-3" />
                                Inspect
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* SECTION 2: BOOKINGS IN ZONE */}
          {(activeTab === 'both' || activeTab === 'bookings') && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  2. Bookings in {zone} ({filteredBookingEntries.length} line item
                  {filteredBookingEntries.length === 1 ? '' : 's'})
                </h3>
                <span className="font-mono text-[11px] font-semibold text-emerald-700 tabular-nums">
                  Active Total: {fmtCurrency(filteredBookingAmountTotal)}
                </span>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">SL</th>
                      <th className="px-3 py-2.5 font-semibold">
                        Booking No &amp; Date
                      </th>
                      <th className="px-3 py-2.5 font-semibold">
                        Client &amp; Campaign
                      </th>
                      <th className="px-3 py-2.5 font-semibold">
                        Hoarding Site
                      </th>
                      <th className="px-3 py-2.5 font-semibold">Revenue Head</th>
                      <th className="px-3 py-2.5 font-semibold">
                        Display Period
                      </th>
                      <th className="px-3 py-2.5 text-right font-semibold">
                        Sq Ft
                      </th>
                      <th className="px-3 py-2.5 text-right font-semibold">
                        Amount
                      </th>
                      <th className="px-3 py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70">
                    {filteredBookingEntries.length === 0 ? (
                      <tr>
                        <td
                          colSpan={9}
                          className="px-4 py-8 text-center text-xs text-slate-500"
                        >
                          No confirmed bookings recorded yet for hoarding sites in {zone}.
                        </td>
                      </tr>
                    ) : (
                      filteredBookingEntries.map((entry, idx) => {
                        const ownTheme = getOwnershipTheme(entry.site?.ownership);
                        const isCancelled = entry.booking.status === 'Cancelled';
                        return (
                          <tr
                            key={`${entry.booking.id}-${entry.lineItem.id}`}
                            className={
                              isCancelled
                                ? 'bg-slate-50 text-slate-400'
                                : ownTheme.rowClass
                            }
                          >
                            <td className="px-3 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <div className="font-mono font-semibold text-slate-900">
                                {entry.booking.bookingNo}
                              </div>
                              <div className="font-mono text-[10px] text-slate-600">
                                {(entry.booking.createdAt || '').slice(0, 10)}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 max-w-[200px]">
                              <div className="font-medium text-slate-900 truncate">
                                {entry.booking.clientName}
                              </div>
                              <div className="text-[11px] text-slate-600 truncate">
                                {entry.booking.campaignName}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 max-w-[190px]">
                              <div className="font-mono font-semibold text-slate-900">
                                {entry.lineItem.siteCode}
                                {entry.site?.ownership && (
                                  <span
                                    className={`ml-1.5 text-[10px] font-semibold ${ownTheme.textClass}`}
                                  >
                                    {entry.site.ownership}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-600 truncate">
                                {entry.lineItem.siteLocation}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-slate-800 whitespace-nowrap">
                              {entry.lineItem.revenueHead}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                              {entry.lineItem.periodFrom && entry.lineItem.periodTo ? (
                                <>
                                  <div>
                                    {entry.lineItem.periodFrom} →{' '}
                                    {entry.lineItem.periodTo}
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    {entry.lineItem.daysOfBooking} day
                                    {entry.lineItem.daysOfBooking === 1 ? '' : 's'}
                                  </div>
                                </>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                              {(entry.lineItem.totalSqFt || 0).toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                              {fmtCurrency(entry.lineItem.amount || 0)}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span
                                className={`font-semibold ${
                                  isCancelled
                                    ? 'text-red-600'
                                    : entry.booking.status === 'Confirmed' ||
                                      entry.booking.status === 'Sent to Execution'
                                    ? 'text-emerald-700'
                                    : 'text-blue-700'
                                }`}
                              >
                                {entry.booking.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  {filteredBookingEntries.length > 0 && (
                    <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold">
                      <tr>
                        <td colSpan={6} className="px-3 py-2.5 text-slate-900">
                          Active Zone Booking Total
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                          {filteredBookingSqFtTotal.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-emerald-700 whitespace-nowrap">
                          {fmtCurrency(filteredBookingAmountTotal)}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3 text-xs">
          <span className="text-slate-500">
            Click any site code or Inspect to view all 5 site photographs.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
