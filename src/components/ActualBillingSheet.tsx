import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Lock, Receipt } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { sanitizeDownloadHref } from '../utils/siteAssets';
import { ActualBillingRecord, BookingRecord } from '../types';

interface ActualBillingSheetProps {
  initialBookingId?: string;
  onNotice?: (message: string) => void;
  onBackToOverview?: () => void;
  showRegister?: boolean;
}

export const ActualBillingSheet: React.FC<ActualBillingSheetProps> = ({
  initialBookingId,
  onNotice,
  onBackToOverview,
  showRegister = true,
}) => {
  const { db, currentUser, apiRequest } = useApp();
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const suggestNextBillNo = useMemo(() => {
    let maxSeq = 122;
    for (const ab of db.actualBillings) {
      const m = ab.billNo.match(/(\d+)$/);
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
    }
    return `BNAS/26-27/${String(maxSeq + 1).padStart(4, '0')}`;
  }, [db.actualBillings]);

  const activeBookings = useMemo(
    () => db.bookings.filter((b) => b.status !== 'Cancelled'),
    [db.bookings]
  );

  const clientOptions = useMemo(() => {
    const map = new Map<string, { key: string; name: string; count: number }>();
    for (const b of activeBookings) {
      const key = b.clientId || b.clientName;
      const cur = map.get(key) || { key, name: b.clientName, count: 0 };
      cur.count += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [activeBookings]);

  const initialBooking = useMemo(
    () =>
      (initialBookingId
        ? db.bookings.find((b) => b.id === initialBookingId)
        : undefined) ||
      activeBookings[0] ||
      db.bookings[0],
    [db.bookings, activeBookings, initialBookingId]
  );

  const [selectedClientKey, setSelectedClientKey] = useState<string>(
    initialBooking ? initialBooking.clientId || initialBooking.clientName : ''
  );
  const [selectedBookingId, setSelectedBookingId] = useState<string>(
    initialBooking?.id || ''
  );
  const [billNo, setBillNo] = useState<string>(suggestNextBillNo);
  const [billDate, setBillDate] = useState<string>(todayIso);
  const [applyGst18, setApplyGst18] = useState<boolean>(
    initialBooking ? initialBooking.applyGst18 : true
  );
  const [rowAmounts, setRowAmounts] = useState<Record<string, string>>({});
  const [rowPeriods, setRowPeriods] = useState<
    Record<string, { from: string; to: string }>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const getRowPeriod = (
    key: string,
    defaultFrom?: string,
    defaultTo?: string
  ) => {
    const fallbackFrom = defaultFrom || billDate;
    const fallbackTo = defaultTo || fallbackFrom || billDate;
    return rowPeriods[key] || { from: fallbackFrom, to: fallbackTo };
  };

  const getPeriodDays = (from: string, to: string) => {
    if (!from || !to) return 0;
    const start = new Date(`${from}T00:00:00`);
    const end = new Date(`${to}T00:00:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
    const diff = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
    return diff > 0 ? diff : 0;
  };

  useEffect(() => {
    if (!initialBookingId) return;
    const found = db.bookings.find((b) => b.id === initialBookingId);
    if (found) {
      setSelectedClientKey(found.clientId || found.clientName);
      setSelectedBookingId(found.id);
      setApplyGst18(found.applyGst18);
      setRowAmounts({});
      setRowPeriods({});
      setFormError(null);
    }
  }, [initialBookingId, db.bookings]);

  const clientBookings = useMemo(() => {
    if (!selectedClientKey || selectedClientKey === 'ALL') return activeBookings;
    return activeBookings.filter(
      (b) => (b.clientId || b.clientName) === selectedClientKey
    );
  }, [activeBookings, selectedClientKey]);

  const selectedBooking = useMemo(
    () =>
      db.bookings.find((b) => b.id === selectedBookingId) ||
      clientBookings[0] ||
      undefined,
    [db.bookings, selectedBookingId, clientBookings]
  );

  const handleClientChange = (clientKey: string) => {
    setSelectedClientKey(clientKey);
    setRowAmounts({});
    setRowPeriods({});
    setFormError(null);
    const matching =
      clientKey === 'ALL' || !clientKey
        ? activeBookings
        : activeBookings.filter((b) => (b.clientId || b.clientName) === clientKey);
    const first = matching[0];
    setSelectedBookingId(first?.id || '');
    if (first) {
      setApplyGst18(first.applyGst18);
    }
  };

  const handleBookingChange = (bookingId: string) => {
    setSelectedBookingId(bookingId);
    setRowAmounts({});
    setRowPeriods({});
    setFormError(null);
    const target = db.bookings.find((b) => b.id === bookingId);
    if (target) {
      setApplyGst18(target.applyGst18);
      if (selectedClientKey && selectedClientKey !== 'ALL') {
        setSelectedClientKey(target.clientId || target.clientName);
      }
    }
  };

  const findMatchedLineForBill = (
    b: BookingRecord,
    ab: ActualBillingRecord
  ) => {
    if (ab.lineItemId) {
      return b.lineItems.find((li) => li.id === ab.lineItemId);
    }
    if (ab.revenueHead) {
      return b.lineItems.find(
        (li) =>
          (li.siteId === ab.siteId || li.siteCode === ab.siteCode) &&
          li.revenueHead === ab.revenueHead
      );
    }
    const sameSiteLines = b.lineItems.filter(
      (li) => li.siteId === ab.siteId || li.siteCode === ab.siteCode
    );
    return sameSiteLines.length === 1 ? sameSiteLines[0] : undefined;
  };

  const bookingBills = useMemo(
    () =>
      selectedBooking
        ? db.actualBillings.filter(
            (ab) =>
              ab.bookingId === selectedBooking.id ||
              ab.bookingNo === selectedBooking.bookingNo
          )
        : [],
    [db.actualBillings, selectedBooking]
  );

  const getLineBills = (liId: string) => {
    if (!selectedBooking) return [];
    return bookingBills.filter(
      (ab) => findMatchedLineForBill(selectedBooking, ab)?.id === liId
    );
  };

  const combinedOrExtraBills = useMemo(() => {
    if (!selectedBooking) return [];
    return bookingBills.filter((ab) => !findMatchedLineForBill(selectedBooking, ab));
  }, [bookingBills, selectedBooking]);

  const existingBilledBase = bookingBills.reduce((s, ab) => s + ab.baseAmount, 0);
  const existingBilledGst = bookingBills.reduce((s, ab) => s + ab.gstAmount, 0);
  const existingBilledTotal = bookingBills.reduce((s, ab) => s + ab.totalBillAmount, 0);

  const newEnteredBase = selectedBooking
    ? selectedBooking.lineItems.length > 0
      ? selectedBooking.lineItems.reduce(
          (s, li) => s + Math.max(0, Number(rowAmounts[li.id] || 0)),
          0
        )
      : Math.max(0, Number(rowAmounts['CONSOLIDATED'] || 0))
    : 0;
  const newEnteredGst = applyGst18 ? Math.round(newEnteredBase * 0.18) : 0;
  const newEnteredTotal = newEnteredBase + newEnteredGst;

  const combinedBillingBase = existingBilledBase + newEnteredBase;
  const combinedBillingGst = existingBilledGst + newEnteredGst;
  const combinedBillingTotal = existingBilledTotal + newEnteredTotal;

  const bookingSubtotal = selectedBooking?.subtotal || 0;
  const bookingGst = selectedBooking?.gstAmount || 0;
  const bookingGrandTotal = selectedBooking?.totalAmount || 0;

  const subtotalDiff = bookingSubtotal - combinedBillingBase;
  const gstDiff = bookingGst - combinedBillingGst;
  const grandTotalDiff = bookingGrandTotal - combinedBillingTotal;

  const handleFillBookedBalances = () => {
    if (!selectedBooking) return;
    const next: Record<string, string> = {};
    if (selectedBooking.lineItems.length === 0) {
      const rem = Math.max(0, selectedBooking.subtotal - existingBilledBase);
      next['CONSOLIDATED'] = String(rem > 0 ? rem : selectedBooking.subtotal);
    } else {
      for (const li of selectedBooking.lineItems) {
        const prev = getLineBills(li.id).reduce((s, ab) => s + ab.baseAmount, 0);
        const rem = Math.max(0, li.amount - prev);
        if (rem > 0) next[li.id] = String(rem);
      }
    }
    setRowAmounts(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBooking) return;
    setFormError(null);
    setLocalNotice(null);

    if (!billNo.trim()) {
      setFormError('Please enter Bill No.');
      return;
    }

    setSubmitting(true);
    try {
      if (selectedBooking.lineItems.length === 0) {
        const base = Number(rowAmounts['CONSOLIDATED'] || 0);
        if (base <= 0) {
          setFormError('Enter Billing Amount (> 0) to confirm Actual Billing.');
          setSubmitting(false);
          return;
        }
        const period = getRowPeriod('CONSOLIDATED', billDate, billDate);
        if (!period.from || !period.to || period.from > period.to) {
          setFormError(
            'Enter a valid Actual Billing Period (From date must be on or before To date).'
          );
          setSubmitting(false);
          return;
        }
        const gst = applyGst18 ? Math.round(base * 0.18) : 0;
        await apiRequest('/api/actual-billings', 'POST', {
          billNo: billNo.trim(),
          billDate,
          bookingId: selectedBooking.id,
          bookingNo: selectedBooking.bookingNo,
          clientId: selectedBooking.clientId,
          clientName: selectedBooking.clientName,
          siteId: '',
          siteCode: 'CONSOLIDATED',
          periodFrom: period.from,
          periodTo: period.to,
          baseAmount: base,
          gstAmount: gst,
          totalBillAmount: base + gst,
          actor: currentUser.name,
        });
        const msg = `Confirmed Actual Bill ${billNo.trim()} for ${selectedBooking.clientName} · ${selectedBooking.bookingNo} (₹${(base + gst).toLocaleString('en-IN')}).`;
        setLocalNotice(msg);
        onNotice?.(msg);
        setRowAmounts({});
        setRowPeriods({});
        setBillNo(suggestNextBillNo);
        return;
      }

      const rowBills: Array<{
        billNo: string;
        billDate: string;
        bookingId: string;
        bookingNo: string;
        clientId: string;
        clientName: string;
        siteId: string;
        siteCode: string;
        lineItemId: string;
        revenueHead: string;
        periodFrom: string;
        periodTo: string;
        baseAmount: number;
        gstAmount: number;
        totalBillAmount: number;
      }> = [];

      for (const li of selectedBooking.lineItems) {
        const base = Number(rowAmounts[li.id] || 0);
        if (base <= 0) continue;
        const period = getRowPeriod(
          li.id,
          li.periodFrom || billDate,
          li.periodTo || billDate
        );
        if (!period.from || !period.to || period.from > period.to) {
          setFormError(
            `Invalid Actual Billing Period on ${li.siteCode} (${li.revenueHead}): From date must be on or before To date.`
          );
          setSubmitting(false);
          return;
        }
        const gst = applyGst18 ? Math.round(base * 0.18) : 0;
        rowBills.push({
          billNo: billNo.trim(),
          billDate,
          bookingId: selectedBooking.id,
          bookingNo: selectedBooking.bookingNo,
          clientId: selectedBooking.clientId,
          clientName: selectedBooking.clientName,
          siteId: li.siteId,
          siteCode: li.siteCode,
          lineItemId: li.id,
          revenueHead: li.revenueHead,
          periodFrom: period.from,
          periodTo: period.to,
          baseAmount: base,
          gstAmount: gst,
          totalBillAmount: base + gst,
        });
      }

      if (rowBills.length === 0) {
        setFormError('Enter Billing Amount (> 0) in at least one row before saving.');
        setSubmitting(false);
        return;
      }

      await apiRequest('/api/actual-billings/batch', 'POST', {
        bills: rowBills,
        actor: currentUser.name,
      });

      const totalPosted = rowBills.reduce((s, r) => s + r.totalBillAmount, 0);
      const msg = `Saved & Confirmed Actual Billing ${billNo.trim()} (${rowBills.length} row${rowBills.length === 1 ? '' : 's'}, ₹${totalPosted.toLocaleString('en-IN')}) for ${selectedBooking.bookingNo}.`;
      setLocalNotice(msg);
      onNotice?.(msg);
      setRowAmounts({});
      setRowPeriods({});
      setBillNo(suggestNextBillNo);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save Actual Billing.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const formatDiff = (diff: number) => {
    if (diff === 0) return { label: 'Matched (₹0)', cls: 'text-emerald-700' };
    if (diff > 0)
      return {
        label: `₹${diff.toLocaleString('en-IN')} Short`,
        cls: 'text-amber-700',
      };
    return {
      label: `-₹${Math.abs(diff).toLocaleString('en-IN')} Excess`,
      cls: 'text-red-700',
    };
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Actual Billing Entry &amp; Booking Comparison
            </h2>
            <p className="text-xs text-slate-500">
              Select Client and Booking to view frozen booking rows, enter row-wise Billing Amounts, compare differences, and confirm
            </p>
          </div>
          {onBackToOverview && (
            <button
              type="button"
              onClick={onBackToOverview}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              ← All Bookings Overview
            </button>
          )}
        </div>

        {localNotice && (
          <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
            <span>{localNotice}</span>
            <button
              type="button"
              onClick={() => setLocalNotice(null)}
              className="font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        {formError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
            {formError}
          </div>
        )}

        {/* Step 1: Selection of Client */}
        <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-12 items-start">
          <div className="md:col-span-5">
            <label className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-800">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-slate-900 text-[11px] font-bold text-white">
                1
              </span>
              Selection of Client *
            </label>
            <select
              value={selectedClientKey}
              onChange={(e) => handleClientChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              <option value="ALL">All Clients ({activeBookings.length} bookings)</option>
              {clientOptions.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.name} ({c.count} booking{c.count === 1 ? '' : 's'})
                </option>
              ))}
            </select>
          </div>

          {/* Step 2: Select Booking & Show Booking Details */}
          <div className="md:col-span-7">
            <label className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-800">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-slate-900 text-[11px] font-bold text-white">
                2
              </span>
              Select Booking &amp; Show Booking Details *
            </label>
            <select
              value={selectedBooking?.id || ''}
              onChange={(e) => handleBookingChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {clientBookings.length === 0 ? (
                <option value="">No active bookings for selected client</option>
              ) : (
                clientBookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bookingNo} — {b.campaignName} (₹
                    {b.totalAmount.toLocaleString('en-IN')} · {b.billingStatus})
                  </option>
                ))
              )}
            </select>

            {selectedBooking && (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                  <Lock className="h-3 w-3 text-slate-400" />
                  {selectedBooking.bookingNo}
                </span>
                <span>
                  Client:{' '}
                  <strong className="text-slate-900">
                    {selectedBooking.clientName}
                  </strong>
                </span>
                <span>Mode: {selectedBooking.billingMode}</span>
                <span>Status: {selectedBooking.status}</span>
                {selectedBooking.attachedDetailsName && (
                  <span>
                    PO:{' '}
                    {selectedBooking.attachedDetailsDataUrl ? (
                      <a
                        href={sanitizeDownloadHref(selectedBooking.attachedDetailsDataUrl)}
                        download={selectedBooking.attachedDetailsName}
                        className="font-mono text-blue-700 underline"
                      >
                        {selectedBooking.attachedDetailsName}
                      </a>
                    ) : (
                      <span className="font-mono">
                        {selectedBooking.attachedDetailsName}
                      </span>
                    )}
                  </span>
                )}
                {selectedBooking.remarks && (
                  <span className="text-slate-500">
                    Notes: {selectedBooking.remarks}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Step 3: Add Bill No & Bill Date */}
        <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
          <div>
            <label className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-800">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-slate-900 text-[11px] font-bold text-white">
                3
              </span>
              Add Bill No *
            </label>
            <input
              type="text"
              required
              value={billNo}
              onChange={(e) => setBillNo(e.target.value)}
              placeholder="BNAS/26-27/0125"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs font-semibold focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-800">
              Bill Date *
            </label>
            <input
              type="date"
              required
              value={billDate}
              onChange={(e) => setBillDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="flex items-center h-[36px]">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={applyGst18}
                onChange={(e) => setApplyGst18(e.target.checked)}
                className="rounded border-slate-300"
              />
              Apply GST @ 18%
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleFillBookedBalances}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Fill Booked Balances
            </button>
            <button
              type="button"
              onClick={() => {
                setRowAmounts({});
                setRowPeriods({});
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Step 4: Show Row-Wise Booking Details (Frozen) vs Actual Billing Period vs Billing Amount vs Compare / Diff */}
        {selectedBooking ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-800">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-slate-900 text-[11px] font-bold text-white">
                  4
                </span>
                Show Row-Wise Booking Details (Frozen) &amp; Enter Actual Billing
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {selectedBooking.lineItems.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const first = selectedBooking.lineItems[0];
                      const firstPeriod = getRowPeriod(
                        first.id,
                        first.periodFrom || billDate,
                        first.periodTo || billDate
                      );
                      const next: Record<string, { from: string; to: string }> = {};
                      for (const li of selectedBooking.lineItems) {
                        next[li.id] = { ...firstPeriod };
                      }
                      setRowPeriods(next);
                    }}
                    className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    Copy Row 1 Period to All
                  </button>
                )}
                <span className="text-[11px] text-slate-500">
                  Enter Actual Billing Period &amp; base Billing Amount per row — Total, 18% GST, and Compare / Diff update live
                </span>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="border-b-2 border-slate-300 bg-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                  <tr>
                    <th className="px-3.5 py-3 border-r border-slate-200 w-10">SL</th>
                    <th className="px-3.5 py-3 border-r border-slate-200 min-w-[220px]">
                      Site &amp; Particulars (Booking Row)
                    </th>
                    <th className="px-3.5 py-3 border-r border-slate-200 min-w-[155px]">
                      Booking Period
                    </th>
                    <th className="px-3.5 py-3 bg-slate-200/70 border-r-2 border-slate-300 text-right min-w-[145px]">
                      <span className="inline-flex items-center justify-end gap-1">
                        <Lock className="h-3 w-3 text-slate-500" />
                        Booking Amount (Frozen)
                      </span>
                    </th>
                    <th className="px-3.5 py-3 bg-blue-50/90 border-r border-slate-200 min-w-[205px] text-blue-900">
                      Actual Billing Period
                    </th>
                    <th className="px-3.5 py-3 bg-blue-50/90 border-r border-slate-200 text-right min-w-[175px] text-blue-900">
                      Billing Amount (₹)
                    </th>
                    <th className="px-3.5 py-3 bg-amber-50/70 text-right min-w-[145px] text-amber-900">
                      Compare / Diff (₹)
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {selectedBooking.lineItems.length === 0 ? (
                    (() => {
                      const cPeriod = getRowPeriod('CONSOLIDATED', billDate, billDate);
                      const cDays = getPeriodDays(cPeriod.from, cPeriod.to);
                      return (
                        <tr>
                          <td className="px-3.5 py-3 font-mono text-slate-500 border-r border-slate-200 bg-slate-50/60 align-top">
                            1
                          </td>
                          <td className="px-3.5 py-3 border-r border-slate-200 bg-slate-50/60 font-semibold text-slate-800 align-top">
                            Consolidated Booking — {selectedBooking.bookingNo}
                          </td>
                          <td className="px-3.5 py-3 border-r border-slate-200 bg-slate-50/60 font-mono text-[11px] text-slate-600 align-top">
                            {selectedBooking.applyGst18 ? '18% GST' : 'GST Exempt'}
                          </td>
                          <td className="px-3.5 py-3 border-r-2 border-slate-300 bg-slate-100/70 text-right font-mono font-bold text-slate-900 tabular-nums align-top select-none">
                            ₹{selectedBooking.subtotal.toLocaleString('en-IN')}
                            <div className="text-[10px] font-normal text-slate-500">Frozen Base</div>
                          </td>
                          <td className="px-3.5 py-2.5 border-r border-slate-200 bg-blue-50/20 align-top">
                            <div className="grid grid-cols-1 gap-1.5">
                              <div className="flex items-center gap-1.5">
                                <span className="w-8 text-[10px] font-semibold uppercase text-slate-500">
                                  From
                                </span>
                                <input
                                  type="date"
                                  value={cPeriod.from}
                                  onChange={(e) =>
                                    setRowPeriods((prev) => ({
                                      ...prev,
                                      CONSOLIDATED: {
                                        from: e.target.value,
                                        to: cPeriod.to,
                                      },
                                    }))
                                  }
                                  className="w-full rounded border border-blue-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-900 focus:border-blue-700 focus:outline-none"
                                />
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="w-8 text-[10px] font-semibold uppercase text-slate-500">
                                  To
                                </span>
                                <input
                                  type="date"
                                  value={cPeriod.to}
                                  onChange={(e) =>
                                    setRowPeriods((prev) => ({
                                      ...prev,
                                      CONSOLIDATED: {
                                        from: cPeriod.from,
                                        to: e.target.value,
                                      },
                                    }))
                                  }
                                  className="w-full rounded border border-blue-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-900 focus:border-blue-700 focus:outline-none"
                                />
                              </div>
                            </div>
                            <div className="mt-1 font-mono text-[10px] text-slate-500">
                              {cDays > 0 ? `${cDays} day${cDays === 1 ? '' : 's'}` : 'Check dates'}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 border-r border-slate-200 bg-blue-50/20 text-right align-top">
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={rowAmounts['CONSOLIDATED'] || ''}
                              onChange={(e) =>
                                setRowAmounts((prev) => ({
                                  ...prev,
                                  CONSOLIDATED: e.target.value,
                                }))
                              }
                              placeholder={String(
                                Math.max(0, selectedBooking.subtotal - existingBilledBase)
                              )}
                              className="w-full rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 text-right font-mono text-xs font-bold text-slate-900 focus:border-blue-700 focus:outline-none"
                            />
                            {existingBilledBase > 0 && (
                              <div className="mt-1 font-mono text-[10px] text-blue-700">
                                Prev Billed Base: ₹{existingBilledBase.toLocaleString('en-IN')}
                              </div>
                            )}
                          </td>
                          <td className="px-3.5 py-3 text-right font-mono font-bold tabular-nums align-top">
                            {(() => {
                              const d = formatDiff(subtotalDiff);
                              return <span className={d.cls}>{d.label}</span>;
                            })()}
                          </td>
                        </tr>
                      );
                    })()
                  ) : (
                    selectedBooking.lineItems.map((li, idx) => {
                      const prevBills = getLineBills(li.id);
                      const prevBase = prevBills.reduce((s, ab) => s + ab.baseAmount, 0);
                      const pendingBase = Math.max(0, li.amount - prevBase);
                      const enteredBase = Math.max(0, Number(rowAmounts[li.id] || 0));
                      const rowBillingBase = prevBase + enteredBase;
                      const rowDiff = li.amount - rowBillingBase;
                      const d = formatDiff(rowDiff);
                      const rowPeriod = getRowPeriod(
                        li.id,
                        li.periodFrom || billDate,
                        li.periodTo || billDate
                      );
                      const billedDays = getPeriodDays(rowPeriod.from, rowPeriod.to);
                      const isPeriodChanged =
                        Boolean(li.periodFrom && li.periodTo) &&
                        (rowPeriod.from !== li.periodFrom || rowPeriod.to !== li.periodTo);

                      return (
                        <tr key={li.id} className="hover:bg-slate-50/40">
                          <td className="px-3.5 py-3 font-mono text-slate-500 border-r border-slate-200 bg-slate-50/60 align-top select-none">
                            {idx + 1}
                          </td>
                          <td className="px-3.5 py-3 border-r border-slate-200 bg-slate-50/60 align-top select-none">
                            <div className="font-mono font-bold text-slate-900">
                              {li.siteCode}
                            </div>
                            <div className="text-[11px] text-slate-600">{li.siteLocation}</div>
                            <div className="mt-0.5 text-[11px] font-semibold text-blue-900">
                              {li.revenueHead} · {li.totalSqFt} sq.ft · Rate ₹{li.rate}
                            </div>
                          </td>
                          <td className="px-3.5 py-3 border-r border-slate-200 bg-slate-50/60 font-mono text-[11px] text-slate-600 align-top whitespace-nowrap select-none">
                            <div>
                              {li.periodFrom && li.periodTo
                                ? `${li.periodFrom} → ${li.periodTo}`
                                : li.rateBasis || 'Per Sq Ft Job'}
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-400">
                              {li.daysOfBooking > 0 ? `${li.daysOfBooking} days` : 'Job basis'}
                            </div>
                          </td>
                          <td className="px-3.5 py-3 border-r-2 border-slate-300 bg-slate-100/70 text-right font-mono tabular-nums align-top whitespace-nowrap select-none">
                            <div className="font-bold text-slate-900">
                              ₹{li.amount.toLocaleString('en-IN')}
                            </div>
                            <div className="text-[10px] text-slate-500">Frozen Booking Amt</div>
                          </td>
                          <td className="px-3.5 py-2.5 border-r border-slate-200 bg-blue-50/25 align-top">
                            <div className="grid grid-cols-1 gap-1.5">
                              <div className="flex items-center gap-1.5">
                                <span className="w-8 text-[10px] font-semibold uppercase text-slate-500">
                                  From
                                </span>
                                <input
                                  type="date"
                                  value={rowPeriod.from}
                                  onChange={(e) =>
                                    setRowPeriods((prev) => ({
                                      ...prev,
                                      [li.id]: {
                                        from: e.target.value,
                                        to: rowPeriod.to,
                                      },
                                    }))
                                  }
                                  className="w-full rounded border border-blue-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-900 focus:border-blue-700 focus:outline-none"
                                />
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="w-8 text-[10px] font-semibold uppercase text-slate-500">
                                  To
                                </span>
                                <input
                                  type="date"
                                  value={rowPeriod.to}
                                  onChange={(e) =>
                                    setRowPeriods((prev) => ({
                                      ...prev,
                                      [li.id]: {
                                        from: rowPeriod.from,
                                        to: e.target.value,
                                      },
                                    }))
                                  }
                                  className="w-full rounded border border-blue-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-900 focus:border-blue-700 focus:outline-none"
                                />
                              </div>
                            </div>
                            <div className="mt-1 flex items-center justify-between gap-2 font-mono text-[10px]">
                              <span
                                className={
                                  billedDays > 0 ? 'text-slate-500' : 'text-red-600'
                                }
                              >
                                {billedDays > 0
                                  ? `${billedDays} day${billedDays === 1 ? '' : 's'}`
                                  : 'Check dates'}
                              </span>
                              {isPeriodChanged && (
                                <span className="font-sans font-semibold text-amber-700">
                                  Adjusted
                                </span>
                              )}
                            </div>
                            {prevBills.length > 0 && (
                              <div className="mt-1 font-mono text-[10px] text-blue-700">
                                Prev:{' '}
                                {prevBills
                                  .map((ab) => `${ab.periodFrom} → ${ab.periodTo}`)
                                  .join(', ')}
                              </div>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 border-r border-slate-200 bg-blue-50/25 text-right align-top">
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={rowAmounts[li.id] || ''}
                              onChange={(e) =>
                                setRowAmounts((prev) => ({
                                  ...prev,
                                  [li.id]: e.target.value,
                                }))
                              }
                              placeholder={String(pendingBase > 0 ? pendingBase : li.amount)}
                              className="w-full rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 text-right font-mono text-xs font-bold text-slate-900 focus:border-blue-700 focus:outline-none"
                            />
                            {prevBase > 0 && (
                              <div className="mt-1 font-mono text-[10px] text-blue-700">
                                + Prev ₹{prevBase.toLocaleString('en-IN')} (
                                {prevBills.map((ab) => ab.billNo).join(', ')})
                              </div>
                            )}
                          </td>
                          <td className="px-3.5 py-3 text-right font-mono font-bold tabular-nums align-top whitespace-nowrap">
                            <span className={d.cls}>{d.label}</span>
                            {prevBase > 0 && enteredBase > 0 && (
                              <div className="mt-0.5 text-[10px] font-normal text-slate-500">
                                Total Billed: ₹{rowBillingBase.toLocaleString('en-IN')}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}

                  {combinedOrExtraBills.map((ab) => (
                    <tr key={ab.id} className="bg-blue-50/15">
                      <td className="px-3.5 py-2 border-r border-slate-200 bg-slate-50/60 font-mono text-slate-400">
                        *
                      </td>
                      <td
                        colSpan={2}
                        className="px-3.5 py-2 border-r border-slate-200 bg-slate-50/60 text-[11px] text-slate-600"
                      >
                        <span className="font-mono font-semibold text-slate-800">
                          {ab.billNo} ({ab.billDate})
                        </span>{' '}
                        · Previously Posted Combined / Cycle Bill
                      </td>
                      <td className="px-3.5 py-2 border-r-2 border-slate-300 bg-slate-100/70 text-right font-mono text-slate-400">
                        —
                      </td>
                      <td className="px-3.5 py-2 border-r border-slate-200 bg-blue-50/25 font-mono text-[11px] text-blue-900 whitespace-nowrap">
                        {ab.periodFrom} → {ab.periodTo}
                      </td>
                      <td className="px-3.5 py-2 border-r border-slate-200 bg-blue-50/25 text-right font-mono font-semibold text-blue-900 tabular-nums">
                        ₹{ab.baseAmount.toLocaleString('en-IN')}
                        <div className="text-[10px] font-normal text-slate-500">
                          Already Posted (+GST ₹{ab.gstAmount.toLocaleString('en-IN')})
                        </div>
                      </td>
                      <td className="px-3.5 py-2 text-right text-[10px] text-slate-500">
                        Included in Total ↓
                      </td>
                    </tr>
                  ))}
                </tbody>

                <tfoot>
                  {/* TOTAL row */}
                  <tr className="border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900">
                    <td
                      colSpan={3}
                      className="px-3.5 py-2.5 border-r border-slate-200 text-right uppercase tracking-wide text-xs"
                    >
                      Total (Base Amount)
                    </td>
                    <td className="px-3.5 py-2.5 border-r-2 border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                      ₹{bookingSubtotal.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3.5 py-2.5 border-r border-slate-200 bg-blue-50/40 text-center font-mono text-[11px] font-normal text-slate-500">
                      —
                    </td>
                    <td className="px-3.5 py-2.5 border-r border-slate-200 bg-blue-50/60 text-right font-mono text-blue-900 tabular-nums whitespace-nowrap">
                      ₹{combinedBillingBase.toLocaleString('en-IN')}
                      {existingBilledBase > 0 && newEnteredBase > 0 && (
                        <div className="text-[10px] font-normal text-blue-700">
                          New ₹{newEnteredBase.toLocaleString('en-IN')} + Prev ₹
                          {existingBilledBase.toLocaleString('en-IN')}
                        </div>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {(() => {
                        const d = formatDiff(subtotalDiff);
                        return <span className={d.cls}>{d.label}</span>;
                      })()}
                    </td>
                  </tr>

                  {/* GST row */}
                  <tr className="border-t border-slate-200 bg-slate-50 font-semibold text-slate-800">
                    <td
                      colSpan={3}
                      className="px-3.5 py-2 border-r border-slate-200 text-right uppercase tracking-wide text-xs"
                    >
                      GST (18%)
                    </td>
                    <td className="px-3.5 py-2 border-r-2 border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                      ₹{bookingGst.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3.5 py-2 border-r border-slate-200 bg-blue-50/30 text-center font-mono text-[11px] font-normal text-slate-500">
                      —
                    </td>
                    <td className="px-3.5 py-2 border-r border-slate-200 bg-blue-50/40 text-right font-mono text-blue-900 tabular-nums whitespace-nowrap">
                      ₹{combinedBillingGst.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                      {(() => {
                        const d = formatDiff(gstDiff);
                        return <span className={d.cls}>{d.label}</span>;
                      })()}
                    </td>
                  </tr>

                  {/* GRAND TOTAL row */}
                  <tr className="border-t-2 border-slate-300 bg-slate-900 text-white font-bold">
                    <td
                      colSpan={3}
                      className="px-3.5 py-3 border-r border-slate-700 text-right uppercase tracking-wide text-xs"
                    >
                      Grand Total (Incl. GST)
                    </td>
                    <td className="px-3.5 py-3 border-r-2 border-slate-600 text-right font-mono tabular-nums whitespace-nowrap">
                      ₹{bookingGrandTotal.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3.5 py-3 border-r border-slate-700 text-center font-mono text-[11px] font-normal text-slate-400">
                      —
                    </td>
                    <td className="px-3.5 py-3 border-r border-slate-700 text-right font-mono tabular-nums whitespace-nowrap text-blue-200">
                      ₹{combinedBillingTotal.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={
                          grandTotalDiff === 0
                            ? 'text-emerald-300'
                            : grandTotalDiff > 0
                            ? 'text-amber-300'
                            : 'text-red-300'
                        }
                      >
                        {grandTotalDiff === 0
                          ? 'Matched (₹0)'
                          : grandTotalDiff > 0
                          ? `₹${grandTotalDiff.toLocaleString('en-IN')} Short`
                          : `-₹${Math.abs(grandTotalDiff).toLocaleString('en-IN')} Excess`}
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="font-mono text-xs text-slate-600 tabular-nums">
                New Bill Posting: Base ₹{newEnteredBase.toLocaleString('en-IN')} + GST ₹
                {newEnteredGst.toLocaleString('en-IN')} ={' '}
                <strong className="text-slate-900">
                  ₹{newEnteredTotal.toLocaleString('en-IN')}
                </strong>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-white hover:bg-blue-800 disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submitting
                  ? 'Saving Actual Billing...'
                  : 'Save and Confirm Actual Billing'}
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-slate-200 px-4 py-8 text-center text-xs text-slate-500">
            No active bookings available for the selected client.
          </div>
        )}
      </form>

      {showRegister && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Actual Billing Register ({db.actualBillings.length})
            </h3>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <Receipt className="h-3.5 w-3.5 text-blue-700" />
              Synced with Finance Outstanding Ledger &amp; Money Receipts
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Bill No &amp; Date</th>
                  <th className="px-3 py-2.5">Client &amp; Booking</th>
                  <th className="px-3 py-2.5">Site &amp; Item</th>
                  <th className="px-3 py-2.5">Actual Billing Period</th>
                  <th className="px-3 py-2.5 text-right">Base (₹)</th>
                  <th className="px-3 py-2.5 text-right">GST (₹)</th>
                  <th className="px-3 py-2.5 text-right">Total Bill (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.actualBillings.map((ab) => (
                  <tr key={ab.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono">
                      <div className="font-semibold text-slate-900">{ab.billNo}</div>
                      <div className="text-[11px] text-slate-500">{ab.billDate}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">{ab.clientName}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {ab.bookingNo || '—'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-mono font-medium text-slate-800">
                        {ab.siteCode}
                        {ab.revenueHead ? ` · ${ab.revenueHead}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                      {ab.periodFrom} → {ab.periodTo}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      ₹{ab.baseAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      ₹{ab.gstAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900">
                      ₹{ab.totalBillAmount.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
