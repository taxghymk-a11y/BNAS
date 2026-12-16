import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import {
  ActualBillingRecord,
  BookingLineItem,
  BookingRecord,
  ExpenseRecord,
  InventorySite,
  LandlordAgreementRecord,
  MountingExecutionJob,
} from '../types';
import { getOwnershipTheme } from '../utils/ownershipColors';

export type ComparisonHeadKey =
  | 'booking'
  | 'billing'
  | 'expenses'
  | 'mounting_landlord'
  | 'net_margin';

interface BookingBreakupRow {
  booking: BookingRecord;
  lineItem: BookingLineItem;
  siteCode: string;
}

interface SiteComparisonRow {
  site: InventorySite;
  bookedRevenue: number;
  bookingEntries: BookingBreakupRow[];
  billingAmount: number;
  billingBaseAmount: number;
  billingGstAmount: number;
  billingEntries: ActualBillingRecord[];
  siteExpenses: number;
  expenseEntries: ExpenseRecord[];
  mountingCost: number;
  mountingEntries: MountingExecutionJob[];
  landlordMonthlyCost: number;
  landlordEntries: LandlordAgreementRecord[];
  mountingAndLandlordCost: number;
  totalCost: number;
  netContribution: number;
}

interface ZoneComparisonRow {
  key: string;
  state: string;
  zone: string;
  sites: SiteComparisonRow[];
  totalSites: number;
  bookedSites: number;
  availableSites: number;
  totalSqFt: number;
  bookedRevenue: number;
  bookingEntries: BookingBreakupRow[];
  billingAmount: number;
  billingBaseAmount: number;
  billingGstAmount: number;
  billingEntries: ActualBillingRecord[];
  siteExpenses: number;
  expenseEntries: ExpenseRecord[];
  mountingCost: number;
  mountingEntries: MountingExecutionJob[];
  landlordMonthlyCost: number;
  landlordEntries: LandlordAgreementRecord[];
  mountingAndLandlordCost: number;
  totalCost: number;
  netContribution: number;
}

interface BreakupModalState {
  scopeType: 'site' | 'zone' | 'all';
  title: string;
  subtitle: string;
  head: ComparisonHeadKey;
  bookedRevenue: number;
  bookingEntries: BookingBreakupRow[];
  billingAmount: number;
  billingBaseAmount: number;
  billingGstAmount: number;
  billingEntries: ActualBillingRecord[];
  siteExpenses: number;
  expenseEntries: ExpenseRecord[];
  mountingCost: number;
  mountingEntries: MountingExecutionJob[];
  landlordMonthlyCost: number;
  landlordEntries: LandlordAgreementRecord[];
  mountingAndLandlordCost: number;
  totalCost: number;
  netContribution: number;
  zoneSiteRows?: SiteComparisonRow[];
}

interface SiteComparisonPanelProps {
  inventory: InventorySite[];
  bookings: BookingRecord[];
  actualBillings: ActualBillingRecord[];
  expenses: ExpenseRecord[];
  mountingJobs: MountingExecutionJob[];
  landlordAgreements: LandlordAgreementRecord[];
}

const fmtCurrency = (value: number) =>
  `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

export const SiteComparisonPanel: React.FC<SiteComparisonPanelProps> = ({
  inventory,
  bookings,
  actualBillings,
  expenses,
  mountingJobs,
  landlordAgreements,
}) => {
  const [viewMode, setViewMode] = useState<'site' | 'zone'>('site');
  const [searchQuery, setSearchQuery] = useState('');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [breakupModal, setBreakupModal] = useState<BreakupModalState | null>(null);

  useEffect(() => {
    if (!breakupModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBreakupModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [breakupModal]);

  const activeBookings = useMemo(
    () => bookings.filter((b) => b.status !== 'Draft' && b.status !== 'Cancelled'),
    [bookings]
  );

  // Full site-level comparison data with underlying itemized entries
  const siteComparison = useMemo<SiteComparisonRow[]>(() => {
    return inventory.map((site) => {
      const bookingEntries: BookingBreakupRow[] = [];
      for (const b of activeBookings) {
        for (const li of b.lineItems) {
          if (li.siteId === site.id || li.siteCode === site.code) {
            bookingEntries.push({
              booking: b,
              lineItem: li,
              siteCode: site.code,
            });
          }
        }
      }
      const bookedRevenue = bookingEntries.reduce(
        (sum, entry) => sum + (Number(entry.lineItem.amount) || 0),
        0
      );

      const billingEntries = actualBillings.filter(
        (bill) => bill.siteId === site.id || bill.siteCode === site.code
      );
      const billingAmount = billingEntries.reduce(
        (sum, bill) => sum + (Number(bill.totalBillAmount) || 0),
        0
      );
      const billingBaseAmount = billingEntries.reduce(
        (sum, bill) => sum + (Number(bill.baseAmount) || 0),
        0
      );
      const billingGstAmount = billingEntries.reduce(
        (sum, bill) => sum + (Number(bill.gstAmount) || 0),
        0
      );

      const expenseEntries = expenses.filter(
        (e) => e.siteId === site.id || (e.siteCode && e.siteCode === site.code)
      );
      const siteExpenses = expenseEntries.reduce(
        (sum, e) => sum + (Number(e.amount) || 0),
        0
      );

      const mountingEntries = mountingJobs.filter(
        (j) => j.siteId === site.id || j.siteCode === site.code
      );
      const mountingCost = mountingEntries.reduce(
        (sum, j) => sum + (Number(j.jobAmount) || 0),
        0
      );

      const landlordEntries = landlordAgreements.filter(
        (a) =>
          a.siteIds.includes(site.id) ||
          (Array.isArray(a.siteCodes) && a.siteCodes.includes(site.code))
      );
      const landlordMonthlyCost = landlordEntries.reduce(
        (sum, a) => sum + (Number(a.monthlyAmount) || 0),
        0
      );

      const mountingAndLandlordCost = mountingCost + landlordMonthlyCost;
      const totalCost = siteExpenses + mountingAndLandlordCost;
      const netContribution = bookedRevenue - totalCost;

      return {
        site,
        bookedRevenue,
        bookingEntries,
        billingAmount,
        billingBaseAmount,
        billingGstAmount,
        billingEntries,
        siteExpenses,
        expenseEntries,
        mountingCost,
        mountingEntries,
        landlordMonthlyCost,
        landlordEntries,
        mountingAndLandlordCost,
        totalCost,
        netContribution,
      };
    });
  }, [
    inventory,
    activeBookings,
    actualBillings,
    expenses,
    mountingJobs,
    landlordAgreements,
  ]);

  // Available zones for filter dropdown
  const availableZones = useMemo(() => {
    const map = new Map<string, { zone: string; state: string; count: number }>();
    siteComparison.forEach((row) => {
      const zone = row.site.zone || 'Unassigned';
      const state = row.site.state || 'Unassigned';
      const prev = map.get(zone);
      if (prev) {
        prev.count += 1;
      } else {
        map.set(zone, { zone, state, count: 1 });
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      a.state === b.state
        ? a.zone.localeCompare(b.zone)
        : a.state.localeCompare(b.state)
    );
  }, [siteComparison]);

  // Filtered sites (applies search, zone filter, status filter)
  const filteredSites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return siteComparison.filter((row) => {
      const s = row.site;
      if (zoneFilter !== 'ALL' && (s.zone || 'Unassigned') !== zoneFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && s.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q) ||
        (s.zone || '').toLowerCase().includes(q) ||
        (s.state || '').toLowerCase().includes(q) ||
        (s.ownership || '').toLowerCase().includes(q) ||
        (s.mediaType || '').toLowerCase().includes(q) ||
        (s.landlordName || '').toLowerCase().includes(q)
      );
    });
  }, [siteComparison, searchQuery, zoneFilter, statusFilter]);

  // Zone-wise aggregated comparison built from filteredSites
  const zoneComparison = useMemo<ZoneComparisonRow[]>(() => {
    const map = new Map<string, SiteComparisonRow[]>();
    filteredSites.forEach((row) => {
      const state = row.site.state || 'Unassigned';
      const zone = row.site.zone || 'Unassigned';
      const key = `${state}::${zone}`;
      const list = map.get(key);
      if (list) {
        list.push(row);
      } else {
        map.set(key, [row]);
      }
    });

    return Array.from(map.entries())
      .map(([key, rows]) => {
        const [state, zone] = key.split('::');
        const bookingEntries = rows.flatMap((r) => r.bookingEntries);
        const billingEntries = rows.flatMap((r) => r.billingEntries);
        const expenseEntries = rows.flatMap((r) => r.expenseEntries);
        const mountingEntries = rows.flatMap((r) => r.mountingEntries);

        // Deduplicate landlord agreements within a zone by agreement id while summing unique monthly rent
        const landlordMap = new Map<string, LandlordAgreementRecord>();
        rows.forEach((r) => {
          r.landlordEntries.forEach((a) => {
            if (!landlordMap.has(a.id)) landlordMap.set(a.id, a);
          });
        });
        const landlordEntries = Array.from(landlordMap.values());

        const bookedRevenue = rows.reduce((s, r) => s + r.bookedRevenue, 0);
        const billingAmount = rows.reduce((s, r) => s + r.billingAmount, 0);
        const billingBaseAmount = rows.reduce((s, r) => s + r.billingBaseAmount, 0);
        const billingGstAmount = rows.reduce((s, r) => s + r.billingGstAmount, 0);
        const siteExpenses = rows.reduce((s, r) => s + r.siteExpenses, 0);
        const mountingCost = rows.reduce((s, r) => s + r.mountingCost, 0);
        const landlordMonthlyCost = rows.reduce(
          (s, r) => s + r.landlordMonthlyCost,
          0
        );
        const mountingAndLandlordCost = mountingCost + landlordMonthlyCost;
        const totalCost = siteExpenses + mountingAndLandlordCost;
        const netContribution = bookedRevenue - totalCost;

        return {
          key,
          state,
          zone,
          sites: rows,
          totalSites: rows.length,
          bookedSites: rows.filter((r) => r.site.status === 'Booked').length,
          availableSites: rows.filter((r) => r.site.status === 'Available').length,
          totalSqFt: rows.reduce((s, r) => s + r.site.totalSqFt, 0),
          bookedRevenue,
          bookingEntries,
          billingAmount,
          billingBaseAmount,
          billingGstAmount,
          billingEntries,
          siteExpenses,
          expenseEntries,
          mountingCost,
          mountingEntries,
          landlordMonthlyCost,
          landlordEntries,
          mountingAndLandlordCost,
          totalCost,
          netContribution,
        };
      })
      .sort((a, b) =>
        a.state === b.state
          ? a.zone.localeCompare(b.zone)
          : a.state.localeCompare(b.state)
      );
  }, [filteredSites]);

  // Overall filtered totals
  const totals = useMemo(() => {
    const bookedRevenue = filteredSites.reduce((s, r) => s + r.bookedRevenue, 0);
    const billingAmount = filteredSites.reduce((s, r) => s + r.billingAmount, 0);
    const billingBaseAmount = filteredSites.reduce(
      (s, r) => s + r.billingBaseAmount,
      0
    );
    const billingGstAmount = filteredSites.reduce(
      (s, r) => s + r.billingGstAmount,
      0
    );
    const siteExpenses = filteredSites.reduce((s, r) => s + r.siteExpenses, 0);
    const mountingCost = filteredSites.reduce((s, r) => s + r.mountingCost, 0);
    const landlordMonthlyCost = filteredSites.reduce(
      (s, r) => s + r.landlordMonthlyCost,
      0
    );
    const mountingAndLandlordCost = mountingCost + landlordMonthlyCost;
    const totalCost = siteExpenses + mountingAndLandlordCost;
    const netContribution = bookedRevenue - totalCost;
    const totalSqFt = filteredSites.reduce((s, r) => s + r.site.totalSqFt, 0);
    return {
      sitesCount: filteredSites.length,
      zonesCount: zoneComparison.length,
      totalSqFt,
      bookedRevenue,
      billingAmount,
      billingBaseAmount,
      billingGstAmount,
      siteExpenses,
      mountingCost,
      landlordMonthlyCost,
      mountingAndLandlordCost,
      totalCost,
      netContribution,
    };
  }, [filteredSites, zoneComparison]);

  const openSiteBreakup = (row: SiteComparisonRow, head: ComparisonHeadKey) => {
    setBreakupModal({
      scopeType: 'site',
      title: `${row.site.code} — ${row.site.location}`,
      subtitle: `${row.site.zone || 'Unassigned'} (${row.site.state}) · ${row.site.ownership} · ${row.site.totalSqFt.toLocaleString('en-IN')} Sq Ft · ${row.site.status}`,
      head,
      bookedRevenue: row.bookedRevenue,
      bookingEntries: row.bookingEntries,
      billingAmount: row.billingAmount,
      billingBaseAmount: row.billingBaseAmount,
      billingGstAmount: row.billingGstAmount,
      billingEntries: row.billingEntries,
      siteExpenses: row.siteExpenses,
      expenseEntries: row.expenseEntries,
      mountingCost: row.mountingCost,
      mountingEntries: row.mountingEntries,
      landlordMonthlyCost: row.landlordMonthlyCost,
      landlordEntries: row.landlordEntries,
      mountingAndLandlordCost: row.mountingAndLandlordCost,
      totalCost: row.totalCost,
      netContribution: row.netContribution,
    });
  };

  const openZoneBreakup = (z: ZoneComparisonRow, head: ComparisonHeadKey) => {
    setBreakupModal({
      scopeType: 'zone',
      title: `Zone: ${z.zone} (${z.state})`,
      subtitle: `${z.totalSites} site${z.totalSites === 1 ? '' : 's'} (${z.bookedSites} Booked · ${z.availableSites} Available) · ${z.totalSqFt.toLocaleString('en-IN')} Sq Ft`,
      head,
      bookedRevenue: z.bookedRevenue,
      bookingEntries: z.bookingEntries,
      billingAmount: z.billingAmount,
      billingBaseAmount: z.billingBaseAmount,
      billingGstAmount: z.billingGstAmount,
      billingEntries: z.billingEntries,
      siteExpenses: z.siteExpenses,
      expenseEntries: z.expenseEntries,
      mountingCost: z.mountingCost,
      mountingEntries: z.mountingEntries,
      landlordMonthlyCost: z.landlordMonthlyCost,
      landlordEntries: z.landlordEntries,
      mountingAndLandlordCost: z.mountingAndLandlordCost,
      totalCost: z.totalCost,
      netContribution: z.netContribution,
      zoneSiteRows: z.sites,
    });
  };

  const openTotalBreakup = (head: ComparisonHeadKey) => {
    const landlordMap = new Map<string, LandlordAgreementRecord>();
    filteredSites.forEach((r) =>
      r.landlordEntries.forEach((a) => {
        if (!landlordMap.has(a.id)) landlordMap.set(a.id, a);
      })
    );
    setBreakupModal({
      scopeType: 'all',
      title:
        zoneFilter !== 'ALL'
          ? `Filtered Summary — Zone: ${zoneFilter}`
          : searchQuery.trim()
          ? `Filtered Summary — "${searchQuery.trim()}"`
          : 'All Hoarding Sites — Consolidated Summary',
      subtitle: `${totals.sitesCount} site${totals.sitesCount === 1 ? '' : 's'} across ${totals.zonesCount} zone${totals.zonesCount === 1 ? '' : 's'} · ${totals.totalSqFt.toLocaleString('en-IN')} Sq Ft`,
      head,
      bookedRevenue: totals.bookedRevenue,
      bookingEntries: filteredSites.flatMap((r) => r.bookingEntries),
      billingAmount: totals.billingAmount,
      billingBaseAmount: totals.billingBaseAmount,
      billingGstAmount: totals.billingGstAmount,
      billingEntries: filteredSites.flatMap((r) => r.billingEntries),
      siteExpenses: totals.siteExpenses,
      expenseEntries: filteredSites.flatMap((r) => r.expenseEntries),
      mountingCost: totals.mountingCost,
      mountingEntries: filteredSites.flatMap((r) => r.mountingEntries),
      landlordMonthlyCost: totals.landlordMonthlyCost,
      landlordEntries: Array.from(landlordMap.values()),
      mountingAndLandlordCost: totals.mountingAndLandlordCost,
      totalCost: totals.totalCost,
      netContribution: totals.netContribution,
      zoneSiteRows: filteredSites,
    });
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' || zoneFilter !== 'ALL' || statusFilter !== 'ALL';

  const headTabs: {
    id: ComparisonHeadKey;
    label: string;
    amount: number;
    count?: number;
  }[] = breakupModal
    ? [
        {
          id: 'booking',
          label: 'Booking Revenue',
          amount: breakupModal.bookedRevenue,
          count: breakupModal.bookingEntries.length,
        },
        {
          id: 'billing',
          label: 'Billing Amount',
          amount: breakupModal.billingAmount,
          count: breakupModal.billingEntries.length,
        },
        {
          id: 'expenses',
          label: 'Site / Tax Expenses',
          amount: breakupModal.siteExpenses,
          count: breakupModal.expenseEntries.length,
        },
        {
          id: 'mounting_landlord',
          label: 'Mounting + Site/Mo',
          amount: breakupModal.mountingAndLandlordCost,
          count:
            breakupModal.mountingEntries.length +
            breakupModal.landlordEntries.length,
        },
        {
          id: 'net_margin',
          label: 'Net Margin P&L',
          amount: breakupModal.netContribution,
        },
      ]
    : [];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
      {/* Header Row (preserves div:nth-of-type(1) > h2:nth-of-type(1)) */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Compare Hoarding Inventory with Booking, Billing &amp; Expenses
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Site-level &amp; zone-wise comparison of booking revenue, actual billing amount, site/tax expenses, worker mounting &amp; hoarding site rent — click any figure for detailed breakup
          </p>
        </div>

        {/* View Mode Switcher */}
        <div
          role="tablist"
          aria-label="Comparison view mode"
          className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'site'}
            onClick={() => setViewMode('site')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'site'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            Site-wise ({filteredSites.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'zone'}
            onClick={() => setViewMode('zone')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'zone'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            Zone-wise Compare ({zoneComparison.length})
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search hoarding site by code, location, zone, state, ownership or landlord..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-8 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear hoarding site search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <select
          aria-label="Filter by Zone"
          value={zoneFilter}
          onChange={(e) => setZoneFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
        >
          <option value="ALL">All Zones ({availableZones.length})</option>
          {availableZones.map((z) => (
            <option key={z.zone} value={z.zone}>
              {z.zone} ({z.state}) — {z.count}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Occupancy Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="Booked">Booked</option>
          <option value="Available">Available</option>
          <option value="Maintenance">Maintenance</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setZoneFilter('ALL');
              setStatusFilter('ALL');
            }}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
          >
            Reset
          </button>
        )}
      </div>

      {/* Live Hairline KPI Summary Strip (each head clickable for full filtered breakup) */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/70 sm:grid-cols-3 lg:grid-cols-5 sm:divide-y-0 sm:divide-x">
        <button
          type="button"
          onClick={() => openTotalBreakup('booking')}
          className="px-4 py-3 text-left transition-colors hover:bg-white"
        >
          <p className="text-[11px] font-medium text-slate-500">Booking Revenue</p>
          <p className="mt-0.5 font-mono text-sm font-bold text-blue-700 tabular-nums">
            {fmtCurrency(totals.bookedRevenue)}
          </p>
        </button>
        <button
          type="button"
          onClick={() => openTotalBreakup('billing')}
          className="px-4 py-3 text-left transition-colors hover:bg-white"
        >
          <p className="text-[11px] font-medium text-slate-500">Billing Amount</p>
          <p className="mt-0.5 font-mono text-sm font-bold text-indigo-700 tabular-nums">
            {fmtCurrency(totals.billingAmount)}
          </p>
        </button>
        <button
          type="button"
          onClick={() => openTotalBreakup('expenses')}
          className="px-4 py-3 text-left transition-colors hover:bg-white"
        >
          <p className="text-[11px] font-medium text-slate-500">Site / Tax Expenses</p>
          <p className="mt-0.5 font-mono text-sm font-bold text-slate-800 tabular-nums">
            {fmtCurrency(totals.siteExpenses)}
          </p>
        </button>
        <button
          type="button"
          onClick={() => openTotalBreakup('mounting_landlord')}
          className="px-4 py-3 text-left transition-colors hover:bg-white"
        >
          <p className="text-[11px] font-medium text-slate-500">Mounting + Site/Mo</p>
          <p className="mt-0.5 font-mono text-sm font-bold text-slate-800 tabular-nums">
            {fmtCurrency(totals.mountingAndLandlordCost)}
          </p>
        </button>
        <button
          type="button"
          onClick={() => openTotalBreakup('net_margin')}
          className="col-span-2 px-4 py-3 text-left transition-colors hover:bg-white sm:col-span-1"
        >
          <p className="text-[11px] font-medium text-slate-500">Net Margin</p>
          <p
            className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
              totals.netContribution >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {fmtCurrency(totals.netContribution)}
          </p>
        </button>
      </div>

      {/* Table Area */}
      {viewMode === 'site' && (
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
      )}
      <div className="overflow-x-auto">
        {viewMode === 'site' ? (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Site Code</th>
                <th className="px-3 py-2.5">Location &amp; Ownership</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Booking Revenue</th>
                <th className="px-3 py-2.5 text-right">Billing Amount</th>
                <th className="px-3 py-2.5 text-right">Site/Tax Expenses</th>
                <th className="px-3 py-2.5 text-right">Mounting + Hoarding Site/Mo</th>
                <th className="px-3 py-2.5 text-right">Net Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {filteredSites.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-xs text-slate-500"
                  >
                    No hoarding sites match your current search or zone filter.
                  </td>
                </tr>
              ) : (
                filteredSites.map((row) => {
                  const ownTheme = getOwnershipTheme(row.site.ownership);
                  return (
                  <tr key={row.site.id} className={ownTheme.rowClass}>
                    <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {row.site.code}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900">
                        {row.site.location}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        <span className={`font-semibold ${ownTheme.textClass}`}>
                          {row.site.ownership}
                        </span>{' '}
                        · {row.site.zone} ({row.site.state}) ·{' '}
                        {row.site.totalSqFt.toLocaleString('en-IN')} Sq Ft
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          row.site.status === 'Booked'
                            ? 'text-blue-700'
                            : row.site.status === 'Available'
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {row.site.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openSiteBreakup(row, 'booking')}
                        title="Click for Booking Revenue breakup"
                        className="font-semibold text-blue-700 underline decoration-blue-200 underline-offset-2 hover:decoration-blue-700"
                      >
                        {fmtCurrency(row.bookedRevenue)}
                      </button>
                      {row.bookingEntries.length > 0 && (
                        <div className="text-[10px] text-slate-400">
                          {row.bookingEntries.length} booking
                          {row.bookingEntries.length === 1 ? '' : 's'}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openSiteBreakup(row, 'billing')}
                        title="Click for Billing Amount breakup"
                        className="font-semibold text-indigo-700 underline decoration-indigo-200 underline-offset-2 hover:decoration-indigo-700"
                      >
                        {fmtCurrency(row.billingAmount)}
                      </button>
                      {row.billingEntries.length > 0 && (
                        <div className="text-[10px] text-slate-400">
                          {row.billingEntries.length} bill
                          {row.billingEntries.length === 1 ? '' : 's'}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openSiteBreakup(row, 'expenses')}
                        title="Click for Site/Tax Expenses breakup"
                        className="text-slate-700 underline decoration-slate-200 underline-offset-2 hover:text-slate-950 hover:decoration-slate-600"
                      >
                        {fmtCurrency(row.siteExpenses)}
                      </button>
                      {row.expenseEntries.length > 0 && (
                        <div className="text-[10px] text-slate-400">
                          {row.expenseEntries.length} entr
                          {row.expenseEntries.length === 1 ? 'y' : 'ies'}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openSiteBreakup(row, 'mounting_landlord')}
                        title="Click for Mounting & Hoarding Site Rent breakup"
                        className="text-slate-700 underline decoration-slate-200 underline-offset-2 hover:text-slate-950 hover:decoration-slate-600"
                      >
                        {fmtCurrency(row.mountingAndLandlordCost)}
                      </button>
                      {(row.mountingEntries.length > 0 ||
                        row.landlordEntries.length > 0) && (
                        <div className="text-[10px] text-slate-400">
                          {row.mountingEntries.length} job · {row.landlordEntries.length} rent
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openSiteBreakup(row, 'net_margin')}
                        title="Click for full Net Margin P&L breakup"
                        className={`font-bold underline underline-offset-2 ${
                          row.netContribution >= 0
                            ? 'text-emerald-700 decoration-emerald-200 hover:decoration-emerald-700'
                            : 'text-red-600 decoration-red-200 hover:decoration-red-600'
                        }`}
                      >
                        {fmtCurrency(row.netContribution)}
                      </button>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
            {filteredSites.length > 0 && (
              <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold">
                <tr>
                  <td colSpan={3} className="px-3 py-2.5 text-slate-900">
                    Total ({filteredSites.length} site
                    {filteredSites.length === 1 ? '' : 's'} ·{' '}
                    {totals.totalSqFt.toLocaleString('en-IN')} Sq Ft)
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    <button
                      type="button"
                      onClick={() => openTotalBreakup('booking')}
                      className="text-blue-700 hover:underline"
                    >
                      {fmtCurrency(totals.bookedRevenue)}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    <button
                      type="button"
                      onClick={() => openTotalBreakup('billing')}
                      className="text-indigo-700 hover:underline"
                    >
                      {fmtCurrency(totals.billingAmount)}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    <button
                      type="button"
                      onClick={() => openTotalBreakup('expenses')}
                      className="text-slate-800 hover:underline"
                    >
                      {fmtCurrency(totals.siteExpenses)}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    <button
                      type="button"
                      onClick={() => openTotalBreakup('mounting_landlord')}
                      className="text-slate-800 hover:underline"
                    >
                      {fmtCurrency(totals.mountingAndLandlordCost)}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums">
                    <button
                      type="button"
                      onClick={() => openTotalBreakup('net_margin')}
                      className={`hover:underline ${
                        totals.netContribution >= 0
                          ? 'text-emerald-700'
                          : 'text-red-600'
                      }`}
                    >
                      {fmtCurrency(totals.netContribution)}
                    </button>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Zone &amp; State</th>
                <th className="px-3 py-2.5 text-right">Sites &amp; Sq Ft</th>
                <th className="px-3 py-2.5 text-right">Booking Revenue</th>
                <th className="px-3 py-2.5 text-right">Billing Amount</th>
                <th className="px-3 py-2.5 text-right">Site/Tax Expenses</th>
                <th className="px-3 py-2.5 text-right">Mounting + Hoarding Site/Mo</th>
                <th className="px-3 py-2.5 text-right">Net Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {zoneComparison.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-xs text-slate-500"
                  >
                    No zones match your current search or filter.
                  </td>
                </tr>
              ) : (
                zoneComparison.map((z) => (
                  <tr key={z.key} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {z.zone}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setZoneFilter(z.zone);
                            setViewMode('site');
                          }}
                          className="inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-700 hover:underline"
                          title={`Inspect individual sites in ${z.zone}`}
                        >
                          View sites
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-500">{z.state}</div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <div className="font-semibold text-slate-900">
                        {z.totalSites} site{z.totalSites === 1 ? '' : 's'}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {z.bookedSites} Booked · {z.availableSites} Blank ·{' '}
                        {z.totalSqFt.toLocaleString('en-IN')} Sq Ft
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openZoneBreakup(z, 'booking')}
                        title="Click for Zone Booking Revenue breakup"
                        className="font-semibold text-blue-700 underline decoration-blue-200 underline-offset-2 hover:decoration-blue-700"
                      >
                        {fmtCurrency(z.bookedRevenue)}
                      </button>
                      <div className="text-[10px] text-slate-400">
                        {z.bookingEntries.length} line
                        {z.bookingEntries.length === 1 ? '' : 's'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openZoneBreakup(z, 'billing')}
                        title="Click for Zone Billing Amount breakup"
                        className="font-semibold text-indigo-700 underline decoration-indigo-200 underline-offset-2 hover:decoration-indigo-700"
                      >
                        {fmtCurrency(z.billingAmount)}
                      </button>
                      <div className="text-[10px] text-slate-400">
                        {z.billingEntries.length} bill
                        {z.billingEntries.length === 1 ? '' : 's'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openZoneBreakup(z, 'expenses')}
                        title="Click for Zone Site/Tax Expenses breakup"
                        className="text-slate-700 underline decoration-slate-200 underline-offset-2 hover:text-slate-950 hover:decoration-slate-600"
                      >
                        {fmtCurrency(z.siteExpenses)}
                      </button>
                      <div className="text-[10px] text-slate-400">
                        {z.expenseEntries.length} entr
                        {z.expenseEntries.length === 1 ? 'y' : 'ies'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openZoneBreakup(z, 'mounting_landlord')}
                        title="Click for Zone Mounting & Hoarding Site Rent breakup"
                        className="text-slate-700 underline decoration-slate-200 underline-offset-2 hover:text-slate-950 hover:decoration-slate-600"
                      >
                        {fmtCurrency(z.mountingAndLandlordCost)}
                      </button>
                      <div className="text-[10px] text-slate-400">
                        {z.mountingEntries.length} job · {z.landlordEntries.length} rent
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openZoneBreakup(z, 'net_margin')}
                        title="Click for Zone Net Margin P&L breakup"
                        className={`font-bold underline underline-offset-2 ${
                          z.netContribution >= 0
                            ? 'text-emerald-700 decoration-emerald-200 hover:decoration-emerald-700'
                            : 'text-red-600 decoration-red-200 hover:decoration-red-600'
                        }`}
                      >
                        {fmtCurrency(z.netContribution)}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {zoneComparison.length > 0 && (
              <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold">
                <tr>
                  <td className="px-3 py-2.5 text-slate-900">
                    Grand Total ({zoneComparison.length} zone
                    {zoneComparison.length === 1 ? '' : 's'})
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {totals.sitesCount} sites · {totals.totalSqFt.toLocaleString('en-IN')} Sq Ft
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    <button
                      type="button"
                      onClick={() => openTotalBreakup('booking')}
                      className="text-blue-700 hover:underline"
                    >
                      {fmtCurrency(totals.bookedRevenue)}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    <button
                      type="button"
                      onClick={() => openTotalBreakup('billing')}
                      className="text-indigo-700 hover:underline"
                    >
                      {fmtCurrency(totals.billingAmount)}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    <button
                      type="button"
                      onClick={() => openTotalBreakup('expenses')}
                      className="text-slate-800 hover:underline"
                    >
                      {fmtCurrency(totals.siteExpenses)}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    <button
                      type="button"
                      onClick={() => openTotalBreakup('mounting_landlord')}
                      className="text-slate-800 hover:underline"
                    >
                      {fmtCurrency(totals.mountingAndLandlordCost)}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums">
                    <button
                      type="button"
                      onClick={() => openTotalBreakup('net_margin')}
                      className={`hover:underline ${
                        totals.netContribution >= 0
                          ? 'text-emerald-700'
                          : 'text-red-600'
                      }`}
                    >
                      {fmtCurrency(totals.netContribution)}
                    </button>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        )}
      </div>

      {/* Head Details Breakup Modal */}
      {breakupModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
          onClick={() => setBreakupModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Financial head breakup for ${breakupModal.title}`}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-700">
                  {breakupModal.scopeType === 'site'
                    ? 'Hoarding Site Head Breakup'
                    : breakupModal.scopeType === 'zone'
                    ? 'Zone-wise Head Breakup'
                    : 'Consolidated Head Breakup'}
                </p>
                <h3 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                  {breakupModal.title}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {breakupModal.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBreakupModal(null)}
                aria-label="Close breakup modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Interactive Head Switcher Bar */}
            <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 px-6">
              {headTabs.map((ht) => {
                const active = breakupModal.head === ht.id;
                return (
                  <button
                    key={ht.id}
                    type="button"
                    onClick={() =>
                      setBreakupModal((prev) =>
                        prev ? { ...prev, head: ht.id } : null
                      )
                    }
                    className={`relative -mb-px flex shrink-0 flex-col items-start border-b-2 px-3.5 py-2.5 text-left transition-colors whitespace-nowrap ${
                      active
                        ? 'border-blue-700 bg-white text-slate-950'
                        : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span className="text-[11px] font-semibold">
                      {ht.label}
                      {ht.count !== undefined ? ` (${ht.count})` : ''}
                    </span>
                    <span
                      className={`mt-0.5 font-mono text-xs font-bold tabular-nums ${
                        ht.id === 'net_margin'
                          ? ht.amount >= 0
                            ? 'text-emerald-700'
                            : 'text-red-600'
                          : active
                          ? 'text-blue-700'
                          : 'text-slate-700'
                      }`}
                    >
                      {fmtCurrency(ht.amount)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {breakupModal.head === 'booking' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-sm font-bold text-slate-900">
                      Booking Revenue Itemized Breakup
                    </h4>
                    <span className="font-mono text-xs font-bold text-blue-700 tabular-nums">
                      Total: {fmtCurrency(breakupModal.bookedRevenue)}
                    </span>
                  </div>
                  {breakupModal.bookingEntries.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                      No active bookings recorded for this selection.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-3 py-2">Booking No</th>
                            {breakupModal.scopeType !== 'site' && (
                              <th className="px-3 py-2">Site</th>
                            )}
                            <th className="px-3 py-2">Client &amp; Campaign</th>
                            <th className="px-3 py-2">Revenue Head</th>
                            <th className="px-3 py-2">Period</th>
                            <th className="px-3 py-2">Status</th>
                            <th className="px-3 py-2 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {breakupModal.bookingEntries.map((entry, idx) => (
                            <tr key={`${entry.booking.id}-${entry.lineItem.id}-${idx}`}>
                              <td className="px-3 py-2 font-mono font-semibold text-slate-900 whitespace-nowrap">
                                {entry.booking.bookingNo}
                              </td>
                              {breakupModal.scopeType !== 'site' && (
                                <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                                  {entry.siteCode}
                                </td>
                              )}
                              <td className="px-3 py-2">
                                <div className="font-medium text-slate-900">
                                  {entry.booking.clientName}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {entry.booking.campaignName}
                                </div>
                              </td>
                              <td className="px-3 py-2 text-slate-700">
                                {entry.lineItem.revenueHead}
                              </td>
                              <td className="px-3 py-2 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                                {entry.lineItem.periodFrom || '—'} to{' '}
                                {entry.lineItem.periodTo || '—'}
                              </td>
                              <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                                {entry.booking.status}
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-semibold text-blue-700 tabular-nums whitespace-nowrap">
                                {fmtCurrency(entry.lineItem.amount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
                          <tr>
                            <td
                              colSpan={breakupModal.scopeType !== 'site' ? 6 : 5}
                              className="px-3 py-2 text-right text-slate-700"
                            >
                              Total Booking Revenue ({breakupModal.bookingEntries.length} line
                              {breakupModal.bookingEntries.length === 1 ? '' : 's'})
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-blue-700 tabular-nums">
                              {fmtCurrency(breakupModal.bookedRevenue)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {breakupModal.head === 'billing' && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-bold text-slate-900">
                      Actual Billing Amount Breakup
                    </h4>
                    <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                      <span className="text-slate-600">
                        Base: {fmtCurrency(breakupModal.billingBaseAmount)}
                      </span>
                      <span className="text-slate-600">
                        GST: {fmtCurrency(breakupModal.billingGstAmount)}
                      </span>
                      <span className="font-bold text-indigo-700">
                        Total: {fmtCurrency(breakupModal.billingAmount)}
                      </span>
                    </div>
                  </div>
                  {breakupModal.billingEntries.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                      No actual bills generated yet for this selection.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-3 py-2">Bill No &amp; Date</th>
                            {breakupModal.scopeType !== 'site' && (
                              <th className="px-3 py-2">Site</th>
                            )}
                            <th className="px-3 py-2">Booking / Client</th>
                            <th className="px-3 py-2">Period</th>
                            <th className="px-3 py-2 text-right">Base Amt</th>
                            <th className="px-3 py-2 text-right">GST</th>
                            <th className="px-3 py-2 text-right">Total Bill</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {breakupModal.billingEntries.map((bill) => (
                            <tr key={bill.id}>
                              <td className="px-3 py-2 whitespace-nowrap">
                                <div className="font-mono font-semibold text-slate-900">
                                  {bill.billNo}
                                </div>
                                <div className="font-mono text-[11px] text-slate-500">
                                  {bill.billDate}
                                </div>
                              </td>
                              {breakupModal.scopeType !== 'site' && (
                                <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                                  {bill.siteCode}
                                </td>
                              )}
                              <td className="px-3 py-2">
                                <div className="font-medium text-slate-900">
                                  {bill.clientName}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {bill.bookingNo}
                                  {bill.revenueHead ? ` · ${bill.revenueHead}` : ''}
                                </div>
                              </td>
                              <td className="px-3 py-2 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                                {bill.periodFrom || '—'} to {bill.periodTo || '—'}
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                                {fmtCurrency(bill.baseAmount)}
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                                {fmtCurrency(bill.gstAmount)}
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-semibold text-indigo-700 tabular-nums whitespace-nowrap">
                                {fmtCurrency(bill.totalBillAmount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
                          <tr>
                            <td
                              colSpan={breakupModal.scopeType !== 'site' ? 4 : 3}
                              className="px-3 py-2 text-right text-slate-700"
                            >
                              Total Billed ({breakupModal.billingEntries.length} bill
                              {breakupModal.billingEntries.length === 1 ? '' : 's'})
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-slate-800 tabular-nums">
                              {fmtCurrency(breakupModal.billingBaseAmount)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-slate-700 tabular-nums">
                              {fmtCurrency(breakupModal.billingGstAmount)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-indigo-700 tabular-nums">
                              {fmtCurrency(breakupModal.billingAmount)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {breakupModal.head === 'expenses' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-sm font-bold text-slate-900">
                      Site &amp; Tax Expenses Breakup
                    </h4>
                    <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                      Total: {fmtCurrency(breakupModal.siteExpenses)}
                    </span>
                  </div>
                  {breakupModal.expenseEntries.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                      No site or tax expenses logged for this selection.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-3 py-2">Date &amp; Ref</th>
                            {breakupModal.scopeType !== 'site' && (
                              <th className="px-3 py-2">Site</th>
                            )}
                            <th className="px-3 py-2">Expense Head</th>
                            <th className="px-3 py-2">Period / Remarks</th>
                            <th className="px-3 py-2">Dept / By</th>
                            <th className="px-3 py-2 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {breakupModal.expenseEntries.map((exp) => (
                            <tr key={exp.id}>
                              <td className="px-3 py-2 whitespace-nowrap">
                                <div className="font-mono font-semibold text-slate-900">
                                  {exp.expenseDate}
                                </div>
                                {(exp.expenseNo || exp.journalNo) && (
                                  <div className="font-mono text-[11px] text-slate-500">
                                    {exp.expenseNo || exp.journalNo}
                                  </div>
                                )}
                              </td>
                              {breakupModal.scopeType !== 'site' && (
                                <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                                  {exp.siteCode || '—'}
                                </td>
                              )}
                              <td className="px-3 py-2 font-medium text-slate-900">
                                {exp.expenseHead}
                              </td>
                              <td className="px-3 py-2 text-slate-600">
                                {exp.periodFrom && exp.periodTo && (
                                  <div className="font-mono text-[11px] text-slate-500">
                                    {exp.periodFrom} to {exp.periodTo}
                                  </div>
                                )}
                                <div>{exp.remarks || '—'}</div>
                              </td>
                              <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                                <div>{exp.department}</div>
                                <div className="text-[11px] text-slate-400">
                                  {exp.createdBy}
                                </div>
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                {fmtCurrency(exp.amount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
                          <tr>
                            <td
                              colSpan={breakupModal.scopeType !== 'site' ? 5 : 4}
                              className="px-3 py-2 text-right text-slate-700"
                            >
                              Total Site / Tax Expenses (
                              {breakupModal.expenseEntries.length} entr
                              {breakupModal.expenseEntries.length === 1 ? 'y' : 'ies'})
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 tabular-nums">
                              {fmtCurrency(breakupModal.siteExpenses)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {breakupModal.head === 'mounting_landlord' && (
                <div className="space-y-5">
                  {/* Part A: Worker Mounting Jobs */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-display text-sm font-bold text-slate-900">
                        1. Worker Mounting Costs ({breakupModal.mountingEntries.length})
                      </h4>
                      <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                        Subtotal: {fmtCurrency(breakupModal.mountingCost)}
                      </span>
                    </div>
                    {breakupModal.mountingEntries.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-slate-200 py-5 text-center text-xs text-slate-500">
                        No mounting execution jobs recorded.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-lg border border-slate-200">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                            <tr>
                              <th className="px-3 py-2">Date &amp; Booking</th>
                              {breakupModal.scopeType !== 'site' && (
                                <th className="px-3 py-2">Site</th>
                              )}
                              <th className="px-3 py-2">Client / Campaign</th>
                              <th className="px-3 py-2">Worker</th>
                              <th className="px-3 py-2">Status</th>
                              <th className="px-3 py-2 text-right">Job Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {breakupModal.mountingEntries.map((job) => (
                              <tr key={job.id}>
                                <td className="px-3 py-2 whitespace-nowrap">
                                  <div className="font-mono font-semibold text-slate-900">
                                    {job.scheduledDate || '—'}
                                  </div>
                                  <div className="font-mono text-[11px] text-slate-500">
                                    {job.bookingNo}
                                  </div>
                                </td>
                                {breakupModal.scopeType !== 'site' && (
                                  <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                                    {job.siteCode}
                                  </td>
                                )}
                                <td className="px-3 py-2">
                                  <div className="font-medium text-slate-900">
                                    {job.clientName}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {job.campaignName}
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-slate-700">
                                  {job.workerName || 'Unassigned'}
                                </td>
                                <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                                  {job.status}
                                </td>
                                <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                  {fmtCurrency(job.jobAmount || 0)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Part B: Landlord / Hoarding Site Monthly Rent */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-display text-sm font-bold text-slate-900">
                        2. Hoarding Site / Landlord Monthly Cost (
                        {breakupModal.landlordEntries.length})
                      </h4>
                      <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                        Subtotal: {fmtCurrency(breakupModal.landlordMonthlyCost)} / mo
                      </span>
                    </div>
                    {breakupModal.landlordEntries.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-slate-200 py-5 text-center text-xs text-slate-500">
                        No landlord agreements linked to this selection.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-lg border border-slate-200">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                            <tr>
                              <th className="px-3 py-2">File No</th>
                              <th className="px-3 py-2">Landlord Name</th>
                              <th className="px-3 py-2">Covered Site(s)</th>
                              <th className="px-3 py-2">Agreement Period</th>
                              <th className="px-3 py-2">Status</th>
                              <th className="px-3 py-2 text-right">Monthly Rent</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {breakupModal.landlordEntries.map((agr) => (
                              <tr key={agr.id}>
                                <td className="px-3 py-2 font-mono font-semibold text-slate-900 whitespace-nowrap">
                                  {agr.fileNo || '—'}
                                </td>
                                <td className="px-3 py-2 font-medium text-slate-900">
                                  {agr.landlordName}
                                </td>
                                <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                                  {(agr.siteCodes || []).join(', ') || '—'}
                                </td>
                                <td className="px-3 py-2 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                                  {agr.periodFrom} to {agr.periodTo}
                                </td>
                                <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                                  {agr.status || 'Active'}
                                </td>
                                <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                  {fmtCurrency(agr.monthlyAmount)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {breakupModal.head === 'net_margin' && (
                <div className="space-y-4">
                  <h4 className="font-display text-sm font-bold text-slate-900">
                    Complete Net Margin &amp; Billing Reconciliation
                  </h4>

                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <tbody className="divide-y divide-slate-100">
                        <tr className="bg-blue-50/40">
                          <td className="px-4 py-2.5 font-semibold text-slate-800">
                            Booking Revenue (Confirmed / Active)
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-blue-700 tabular-nums">
                            {fmtCurrency(breakupModal.bookedRevenue)}
                          </td>
                        </tr>
                        <tr className="bg-indigo-50/40">
                          <td className="px-4 py-2.5 font-semibold text-slate-800">
                            Actual Billing Amount (Base{' '}
                            {fmtCurrency(breakupModal.billingBaseAmount)} + GST{' '}
                            {fmtCurrency(breakupModal.billingGstAmount)})
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-indigo-700 tabular-nums">
                            {fmtCurrency(breakupModal.billingAmount)}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2 text-slate-600">
                            Less: Site / Tax Expenses (
                            {breakupModal.expenseEntries.length} entries)
                          </td>
                          <td className="px-4 py-2 text-right font-mono text-slate-800 tabular-nums">
                            - {fmtCurrency(breakupModal.siteExpenses)}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2 text-slate-600">
                            Less: Worker Mounting Costs (
                            {breakupModal.mountingEntries.length} jobs)
                          </td>
                          <td className="px-4 py-2 text-right font-mono text-slate-800 tabular-nums">
                            - {fmtCurrency(breakupModal.mountingCost)}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2 text-slate-600">
                            Less: Hoarding Site / Landlord Monthly Cost (
                            {breakupModal.landlordEntries.length} agreements)
                          </td>
                          <td className="px-4 py-2 text-right font-mono text-slate-800 tabular-nums">
                            - {fmtCurrency(breakupModal.landlordMonthlyCost)}
                          </td>
                        </tr>
                        <tr className="bg-slate-50 font-semibold">
                          <td className="px-4 py-2.5 text-slate-900">
                            Total Direct Costs
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-slate-900 tabular-nums">
                            {fmtCurrency(breakupModal.totalCost)}
                          </td>
                        </tr>
                        <tr className="bg-slate-900 text-white">
                          <td className="px-4 py-3 font-semibold">
                            Net Margin (Booking Revenue − Total Costs)
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-mono text-sm font-bold tabular-nums ${
                              breakupModal.netContribution >= 0
                                ? 'text-emerald-300'
                                : 'text-red-300'
                            }`}
                          >
                            {fmtCurrency(breakupModal.netContribution)}
                          </td>
                        </tr>
                        <tr className="bg-slate-50">
                          <td className="px-4 py-2.5 font-medium text-slate-700">
                            Billed Margin (Actual Billing − Total Costs)
                          </td>
                          <td
                            className={`px-4 py-2.5 text-right font-mono font-bold tabular-nums ${
                              breakupModal.billingAmount - breakupModal.totalCost >= 0
                                ? 'text-emerald-700'
                                : 'text-red-600'
                            }`}
                          >
                            {fmtCurrency(
                              breakupModal.billingAmount - breakupModal.totalCost
                            )}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {breakupModal.zoneSiteRows &&
                    breakupModal.zoneSiteRows.length > 0 && (
                      <div className="space-y-2">
                        <h5 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                          Site-by-Site Contribution ({breakupModal.zoneSiteRows.length})
                        </h5>
                        <div className="overflow-x-auto rounded-lg border border-slate-200">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                              <tr>
                                <th className="px-3 py-2">Site Code</th>
                                <th className="px-3 py-2">Location</th>
                                <th className="px-3 py-2 text-right">Booking</th>
                                <th className="px-3 py-2 text-right">Billing</th>
                                <th className="px-3 py-2 text-right">Total Cost</th>
                                <th className="px-3 py-2 text-right">Net Margin</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/70">
                              {breakupModal.zoneSiteRows.map((sr) => {
                                const srTheme = getOwnershipTheme(sr.site.ownership);
                                return (
                                <tr key={sr.site.id} className={srTheme.rowClass}>
                                  <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                                    {sr.site.code}
                                    <span className={`ml-1.5 text-[10px] font-semibold ${srTheme.textClass}`}>
                                      {sr.site.ownership}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2 text-slate-800">
                                    {sr.site.location}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono text-blue-700 tabular-nums">
                                    {fmtCurrency(sr.bookedRevenue)}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono text-indigo-700 tabular-nums">
                                    {fmtCurrency(sr.billingAmount)}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono text-slate-800 tabular-nums">
                                    {fmtCurrency(sr.totalCost)}
                                  </td>
                                  <td
                                    className={`px-3 py-2 text-right font-mono font-bold tabular-nums ${
                                      sr.netContribution >= 0
                                        ? 'text-emerald-700'
                                        : 'text-red-600'
                                    }`}
                                  >
                                    {fmtCurrency(sr.netContribution)}
                                  </td>
                                </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50 px-6 py-3">
              <button
                type="button"
                onClick={() => setBreakupModal(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Close Breakup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
