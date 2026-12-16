import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BillingDespatchMode, BillingDespatchRecord } from '../types';
import {
  exportBillingDespatchedRegisterExcel,
  exportBillingDespatchedRegisterPdf,
} from '../utils/exporters';

const DESPATCH_MODES: BillingDespatchMode[] = [
  'SCAN',
  'COURIER',
  'BOTH SCAN & COURIER',
  'HARD COPY',
];

const isCourierMode = (mode: BillingDespatchMode) =>
  mode === 'COURIER' || mode === 'BOTH SCAN & COURIER';

interface SelectableBillOption {
  key: string;
  source: 'bill' | 'booking';
  billId?: string;
  billNo: string;
  billDate?: string;
  bookingId?: string;
  bookingNo?: string;
  clientId: string;
  clientName: string;
  amount: number;
  siteCount?: number;
}

interface BillingDespatchedRegisterProps {
  onNotice: (msg: string) => void;
}

export const BillingDespatchedRegister: React.FC<BillingDespatchedRegisterProps> = ({
  onNotice,
}) => {
  const { db, currentUser, requestSuperAdmin, apiRequest } = useApp();

  const todayIso = new Date().toISOString().slice(0, 10);
  const records = db.billingDespatches || [];

  // Aggregate Finance Actual Bills by unique billNo so multi-site bills show their combined total
  const financeBills = useMemo<SelectableBillOption[]>(() => {
    const grouped = new Map<string, SelectableBillOption>();
    for (const ab of db.actualBillings || []) {
      const normKey = ab.billNo.trim().toLowerCase();
      const existing = grouped.get(normKey);
      if (existing) {
        existing.amount += Number(ab.totalBillAmount || 0);
        existing.siteCount = (existing.siteCount || 1) + 1;
      } else {
        grouped.set(normKey, {
          key: `bill:${ab.billNo}`,
          source: 'bill',
          billId: ab.id,
          billNo: ab.billNo,
          billDate: ab.billDate,
          bookingId: ab.bookingId,
          bookingNo: ab.bookingNo,
          clientId: ab.clientId,
          clientName: ab.clientName,
          amount: Number(ab.totalBillAmount || 0),
          siteCount: 1,
        });
      }
    }
    return Array.from(grouped.values());
  }, [db.actualBillings]);

  const bookingFallbackOptions = useMemo<SelectableBillOption[]>(() => {
    return (db.bookings || [])
      .filter((b) => b.status !== 'Cancelled')
      .map((b) => ({
        key: `booking:${b.id}`,
        source: 'booking',
        billNo: b.bookingNo,
        billDate: b.createdAt ? b.createdAt.slice(0, 10) : undefined,
        bookingId: b.id,
        bookingNo: b.bookingNo,
        clientId: b.clientId,
        clientName: b.clientName,
        amount: Number(b.totalAmount || 0),
        siteCount: b.lineItems.length,
      }));
  }, [db.bookings]);

  const allSelectableOptions = useMemo(
    () => [...financeBills, ...bookingFallbackOptions],
    [financeBills, bookingFallbackOptions]
  );

  const dispatchedBillNos = useMemo(
    () => new Set(records.map((r) => r.billNo.trim().toLowerCase())),
    [records]
  );

  const pendingFinanceBills = useMemo(
    () => financeBills.filter((b) => !dispatchedBillNos.has(b.billNo.trim().toLowerCase())),
    [financeBills, dispatchedBillNos]
  );

  // New despatch form state
  const [selectedOptionKey, setSelectedOptionKey] = useState<string>(
    () => pendingFinanceBills[0]?.key || financeBills[0]?.key || bookingFallbackOptions[0]?.key || ''
  );
  const [modeOfDespatch, setModeOfDespatch] = useState<BillingDespatchMode>('COURIER');
  const [deliveryDate, setDeliveryDate] = useState<string>(todayIso);
  const [dateReceivedByClient, setDateReceivedByClient] = useState<string>('');
  const [acknowledgementNo, setAcknowledgementNo] = useState<string>('');
  const [acknowledgementDate, setAcknowledgementDate] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'ALL' | BillingDespatchMode>('ALL');
  const [receiptFilter, setReceiptFilter] = useState<'ALL' | 'RECEIVED' | 'PENDING'>('ALL');

  // Inline row editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adminEditAuth, setAdminEditAuth] = useState<{
    userId: string;
    password: string;
  } | null>(null);
  const [editDraft, setEditDraft] = useState<{
    modeOfDespatch: BillingDespatchMode;
    deliveryDate: string;
    dateReceivedByClient: string;
    acknowledgementNo: string;
    acknowledgementDate: string;
    remarks: string;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [freezingId, setFreezingId] = useState<string | null>(null);

  const selectedOption = useMemo(
    () =>
      allSelectableOptions.find((o) => o.key === selectedOptionKey) ||
      pendingFinanceBills[0] ||
      allSelectableOptions[0] ||
      null,
    [allSelectableOptions, pendingFinanceBills, selectedOptionKey]
  );

  const courierApplicable = isCourierMode(modeOfDespatch);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (modeFilter !== 'ALL' && r.modeOfDespatch !== modeFilter) return false;
      if (receiptFilter === 'RECEIVED' && !r.dateReceivedByClient) return false;
      if (receiptFilter === 'PENDING' && Boolean(r.dateReceivedByClient)) return false;
      if (!q) return true;
      return (
        r.billNo.toLowerCase().includes(q) ||
        r.clientName.toLowerCase().includes(q) ||
        r.modeOfDespatch.toLowerCase().includes(q) ||
        (r.acknowledgementNo || '').toLowerCase().includes(q) ||
        (r.remarks || '').toLowerCase().includes(q) ||
        (r.despatchRefNo || '').toLowerCase().includes(q)
      );
    });
  }, [records, modeFilter, receiptFilter, searchQuery]);

  const metrics = useMemo(() => {
    const totalActualBillsCount = financeBills.length;
    const totalActualBillsAmount = financeBills.reduce((s, b) => s + Number(b.amount || 0), 0);
    const totalCount = records.length;
    const totalAmount = records.reduce((s, r) => s + Number(r.amount || 0), 0);
    const receivedCount = records.filter((r) => Boolean(r.dateReceivedByClient)).length;
    const pendingReceiptCount = totalCount - receivedCount;
    return {
      totalActualBillsCount,
      totalActualBillsAmount,
      totalCount,
      totalAmount,
      receivedCount,
      pendingReceiptCount,
      pendingBillsCount: pendingFinanceBills.length,
    };
  }, [financeBills, records, pendingFinanceBills.length]);

  const filteredTotalAmount = useMemo(
    () => filteredRecords.reduce((s, r) => s + Number(r.amount || 0), 0),
    [filteredRecords]
  );

  const handleModeChange = (nextMode: BillingDespatchMode) => {
    setModeOfDespatch(nextMode);
    if (!isCourierMode(nextMode)) {
      setAcknowledgementNo('');
      setAcknowledgementDate('');
    }
  };

  const submitEntry = async (freezeOnSave: boolean) => {
    if (!selectedOption) {
      onNotice('Please select a Bill or Booking first to auto-populate Amount and Client / Buyer.');
      return;
    }
    if (!deliveryDate) {
      onNotice('Please enter a Delivery Date.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await apiRequest<BillingDespatchRecord>('/api/billing-despatches', 'POST', {
        billId: selectedOption.billId,
        billNo: selectedOption.billNo,
        billDate: selectedOption.billDate,
        bookingId: selectedOption.bookingId,
        bookingNo: selectedOption.bookingNo,
        clientId: selectedOption.clientId,
        clientName: selectedOption.clientName,
        amount: selectedOption.amount,
        modeOfDespatch,
        deliveryDate,
        dateReceivedByClient: dateReceivedByClient || undefined,
        acknowledgementNo: courierApplicable ? acknowledgementNo.trim() || undefined : undefined,
        acknowledgementDate: courierApplicable ? acknowledgementDate || undefined : undefined,
        remarks: remarks.trim(),
        freezeOnSave,
        actor: currentUser.name,
      });
      setDateReceivedByClient('');
      setAcknowledgementNo('');
      setAcknowledgementDate('');
      setRemarks('');
      onNotice(
        freezeOnSave
          ? `Logged & Frozen ${created.billNo} (${created.clientName} · ₹${created.amount.toLocaleString('en-IN')}) via ${created.modeOfDespatch}. Super Admin credentials required for future modification.`
          : `Logged ${created.billNo} (${created.clientName} · ₹${created.amount.toLocaleString('en-IN')}) in Billing Despatched Register via ${created.modeOfDespatch}.`
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to save billing despatch entry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitEntry(false);
  };

  const handleFreezeRow = async (record: BillingDespatchRecord) => {
    setFreezingId(record.id);
    try {
      await apiRequest(`/api/billing-despatches/${record.id}/freeze`, 'POST', {
        actor: currentUser.name,
      });
      if (editingId === record.id) cancelEditing();
      onNotice(
        `Frozen ${record.billNo}. Entry is now locked — Super Admin authorization is required to modify.`
      );
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to freeze entry.');
    } finally {
      setFreezingId(null);
    }
  };

  const startEditing = (
    r: BillingDespatchRecord,
    verifiedAdminAuth: { userId: string; password: string } | null = null
  ) => {
    setEditingId(r.id);
    setAdminEditAuth(verifiedAdminAuth);
    setEditDraft({
      modeOfDespatch: r.modeOfDespatch,
      deliveryDate: r.deliveryDate || '',
      dateReceivedByClient: r.dateReceivedByClient || '',
      acknowledgementNo: r.acknowledgementNo || '',
      acknowledgementDate: r.acknowledgementDate || '',
      remarks: r.remarks || '',
    });
  };

  const requestAdminModify = (r: BillingDespatchRecord) => {
    requestSuperAdmin((auth) => {
      startEditing(r, auth);
      onNotice(
        `Super Admin verified. Unlocked frozen entry ${r.billNo} for modification.`
      );
    });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setAdminEditAuth(null);
    setEditDraft(null);
  };

  const saveEdit = async (
    record: BillingDespatchRecord,
    options?: { freeze?: boolean; unfreeze?: boolean }
  ) => {
    if (!editDraft) return;
    if (!editDraft.deliveryDate) {
      onNotice('Delivery Date is required.');
      return;
    }
    setSavingEdit(true);
    try {
      const draftIsCourier = isCourierMode(editDraft.modeOfDespatch);
      await apiRequest(
        `/api/billing-despatches/${record.id}`,
        'PATCH',
        {
          modeOfDespatch: editDraft.modeOfDespatch,
          deliveryDate: editDraft.deliveryDate,
          dateReceivedByClient: editDraft.dateReceivedByClient,
          acknowledgementNo: draftIsCourier ? editDraft.acknowledgementNo.trim() : '',
          acknowledgementDate: draftIsCourier ? editDraft.acknowledgementDate : '',
          remarks: editDraft.remarks.trim(),
          freeze: options?.freeze,
          unfreeze: options?.unfreeze,
          actor: currentUser.name,
        },
        record.isFrozen ? adminEditAuth || undefined : undefined
      );
      setEditingId(null);
      setAdminEditAuth(null);
      setEditDraft(null);
      if (record.isFrozen) {
        onNotice(
          options?.unfreeze
            ? `Super Admin unfroze ${record.billNo} — entry is now open for standard editing.`
            : `Super Admin modified & re-froze ${record.billNo}.`
        );
      } else if (options?.freeze) {
        onNotice(`Saved & frozen ${record.billNo}. Super Admin authorization required to modify.`);
      } else {
        onNotice(`Updated despatch entry for ${record.billNo}.`);
      }
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Failed to update billing despatch entry.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (
    record: BillingDespatchRecord,
    authOverride?: { userId: string; password: string }
  ) => {
    const performDelete = async (auth?: { userId: string; password: string }) => {
      try {
        await apiRequest(
          `/api/billing-despatches/${record.id}`,
          'DELETE',
          { actor: currentUser.name },
          auth
        );
        if (editingId === record.id) cancelEditing();
        onNotice(
          record.isFrozen
            ? `Super Admin removed frozen entry ${record.billNo}.`
            : `Removed ${record.billNo} from Billing Despatched Register.`
        );
      } catch (err) {
        onNotice(err instanceof Error ? err.message : 'Failed to delete entry.');
      }
    };

    if (record.isFrozen && !authOverride) {
      requestSuperAdmin((auth) => {
        void performDelete(auth);
      });
      return;
    }
    await performDelete(authOverride);
  };

  return (
    <div className="space-y-6">
      {/* Top Summary Strip — single elevation, hairline borders, tabular numerals */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Bill Generated</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.totalActualBillsCount}
          </div>
          <div className="mt-0.5 font-mono text-[11px] font-medium text-slate-600 tabular-nums">
            ₹{metrics.totalActualBillsAmount.toLocaleString('en-IN')}{' '}
            <span className="font-sans font-normal text-slate-500">· Actual Billing</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Bills Dispatched</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.totalCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Logged in register</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Dispatched Bill Value</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            ₹{metrics.totalAmount.toLocaleString('en-IN')}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Auto-synced bill totals</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Received by Client</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {metrics.receivedCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Receipt date confirmed</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Awaiting Client Receipt</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {metrics.pendingReceiptCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Dispatched, receipt pending</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Pending Despatch</div>
          <div className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums">
            {metrics.pendingBillsCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Generated, not dispatched</div>
        </div>
      </div>

      {/* Add Entry Form */}
      <form
        onSubmit={handleCreateEntry}
        className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Billing Despatched Register — Log Bill Despatch
            </h2>
            <p className="text-xs text-slate-500">
              Select a raised Finance Bill (or Booking) to auto-fill Amount &amp; Client / Buyer, then record Mode of Despatch, Delivery Date, Client Receipt Date &amp; Courier Acknowledgement.
            </p>
          </div>
          {pendingFinanceBills.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-slate-500">Pending Finance Bills:</span>
              {pendingFinanceBills.map((pb) => (
                <button
                  key={pb.key}
                  type="button"
                  onClick={() => setSelectedOptionKey(pb.key)}
                  className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    selectedOption?.key === pb.key
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-blue-300 hover:text-blue-700'
                  }`}
                >
                  {pb.billNo} · ₹{pb.amount.toLocaleString('en-IN')}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {/* Bill / Invoice Source Picker */}
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Select Bill / Invoice (Auto-fills Amount &amp; Client / Buyer) *
            </label>
            <select
              value={selectedOption?.key || ''}
              onChange={(e) => setSelectedOptionKey(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {financeBills.length > 0 && (
                <optgroup label="Finance Actual Bills">
                  {financeBills.map((b) => {
                    const alreadySent = dispatchedBillNos.has(b.billNo.trim().toLowerCase());
                    return (
                      <option key={b.key} value={b.key}>
                        {b.billNo} — {b.clientName} (₹{b.amount.toLocaleString('en-IN')})
                        {alreadySent ? ' [Already Dispatched]' : ' [Pending Despatch]'}
                      </option>
                    );
                  })}
                </optgroup>
              )}
              {bookingFallbackOptions.length > 0 && (
                <optgroup label="Confirmed Bookings (Fallback if Bill Not Raised Yet)">
                  {bookingFallbackOptions.map((b) => (
                    <option key={b.key} value={b.key}>
                      {b.bookingNo} — {b.clientName} (₹{b.amount.toLocaleString('en-IN')})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          {/* AMOUNT (AUTO) */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Amount <span className="font-normal text-slate-500">(Auto)</span>
            </label>
            <input
              type="text"
              readOnly
              value={
                selectedOption
                  ? `₹${selectedOption.amount.toLocaleString('en-IN')}`
                  : '₹0'
              }
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-bold text-slate-900 tabular-nums"
            />
          </div>

          {/* NAME OF THE CLIENT / BUYER (AUTO) */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Name of the Client / Buyer{' '}
              <span className="font-normal text-slate-500">(Auto)</span>
            </label>
            <input
              type="text"
              readOnly
              value={selectedOption?.clientName || '—'}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900"
            />
          </div>

          {/* MODE OF DESPATCH */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mode of Despatch *
            </label>
            <select
              value={modeOfDespatch}
              onChange={(e) => handleModeChange(e.target.value as BillingDespatchMode)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {DESPATCH_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {/* DELIVERY DATE */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Delivery Date *
            </label>
            <input
              type="date"
              required
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {/* DATE = RECEIVED BY CLIENT */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Date Received by Client
            </label>
            <input
              type="date"
              value={dateReceivedByClient}
              onChange={(e) => setDateReceivedByClient(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {/* ACKNOWLEDGEMENT NO (Applicable for Courier) */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Acknowledgement No{' '}
              <span className="font-normal text-slate-500">(Applicable for Courier)</span>
            </label>
            <input
              type="text"
              disabled={!courierApplicable}
              value={courierApplicable ? acknowledgementNo : ''}
              onChange={(e) => setAcknowledgementNo(e.target.value)}
              placeholder={
                courierApplicable
                  ? 'Courier docket / AWB / Ack no.'
                  : 'Applicable for Courier only'
              }
              className={`w-full rounded-lg border px-3 py-2 font-mono text-xs focus:outline-none ${
                courierApplicable
                  ? 'border-slate-300 bg-white text-slate-900 focus:border-blue-600'
                  : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
            />
          </div>

          {/* DATE (Acknowledgement / Courier Date) */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Date{' '}
              <span className="font-normal text-slate-500">(Courier / Ack. Date)</span>
            </label>
            <input
              type="date"
              disabled={!courierApplicable}
              value={courierApplicable ? acknowledgementDate : ''}
              onChange={(e) => setAcknowledgementDate(e.target.value)}
              className={`w-full rounded-lg border px-3 py-2 font-mono text-xs focus:outline-none ${
                courierApplicable
                  ? 'border-slate-300 bg-white text-slate-900 focus:border-blue-600'
                  : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
            />
          </div>

          {/* REMARKS */}
          <div className="md:col-span-2 lg:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Remarks</label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Courier name, receiver name, email confirmation or despatch notes..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {/* Submit CTAs: Add Open or Add & Freeze */}
          <div className="flex items-end gap-2">
            <button
              type="submit"
              disabled={submitting || !selectedOption}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              {submitting ? 'Saving...' : 'Add Entry'}
            </button>
            <button
              type="button"
              disabled={submitting || !selectedOption}
              onClick={() => void submitEntry(true)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              title="Save and lock this entry so only Super Admin can modify it"
            >
              <Lock className="h-3.5 w-3.5" />
              Add &amp; Freeze
            </button>
          </div>
        </div>
      </form>

      {/* Register Table Container */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Billing Despatched Register ({filteredRecords.length})
            </h2>
            <p className="text-xs text-slate-500">
              {records.filter((r) => r.isFrozen).length} Frozen ·{' '}
              {records.filter((r) => !r.isFrozen).length} Open · Freeze entries to lock them; frozen rows require Super Admin credentials to modify
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportBillingDespatchedRegisterExcel(filteredRecords)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
              Export Excel
            </button>
            <button
              type="button"
              onClick={() => void exportBillingDespatchedRegisterPdf(filteredRecords)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <FileText className="h-3.5 w-3.5 text-red-700" />
              Export PDF
            </button>
          </div>
        </div>

        {/* Search & Interactive Segmented Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-slate-200 py-3">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search bill no, client/buyer, ack no, remarks..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['ALL', ...DESPATCH_MODES] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModeFilter(m)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    modeFilter === m
                      ? 'bg-white text-slate-900 shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m === 'ALL' ? 'All Modes' : m}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'ALL', label: 'All Status' },
                  { id: 'RECEIVED', label: 'Received' },
                  { id: 'PENDING', label: 'Awaiting Receipt' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setReceiptFilter(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    receiptFilter === opt.id
                      ? 'bg-white text-slate-900 shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* High-Density Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">
              <tr>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">SL</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Bill No</th>
                <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                  Amount (Auto)
                </th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">
                  Name of the Client / Buyer (Auto)
                </th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">
                  Mode of Despatch
                </th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">
                  Delivery Date
                </th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">
                  Date Received by Client
                </th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">
                  Acknowledgement No
                  <span className="block text-[10px] font-normal text-slate-500">
                    Applicable for Courier
                  </span>
                </th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">
                  Date
                  <span className="block text-[10px] font-normal text-slate-500">
                    Courier / Ack.
                  </span>
                </th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Remarks</th>
                <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                    <div className="font-medium text-slate-700">
                      No billing despatch entries match the current filter.
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Select a raised Finance bill above to log your first despatch entry, or clear your active filters.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r, idx) => {
                  const isEditing = editingId === r.id && editDraft !== null;
                  const rowIsCourier = isEditing
                    ? isCourierMode(editDraft.modeOfDespatch)
                    : isCourierMode(r.modeOfDespatch);

                  return (
                    <tr
                      key={r.id}
                      className={`align-middle ${
                        r.isFrozen ? 'bg-slate-50/50 hover:bg-slate-50' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="px-3 py-3 font-mono text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-900">
                          <span>{r.billNo}</span>
                        </div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {r.billDate ? `Bill: ${r.billDate}` : r.despatchRefNo}
                        </div>
                        {r.isFrozen && (
                          <div
                            className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800"
                            title={`Frozen by ${r.frozenBy || 'Team'}${
                              r.frozenAt ? ` on ${r.frozenAt.slice(0, 10)}` : ''
                            }${
                              r.modifiedBy
                                ? ` · Last Super Admin modify by ${r.modifiedBy}${
                                    r.modifiedAt ? ` (${r.modifiedAt.slice(0, 10)})` : ''
                                  }`
                                : ''
                            }`}
                          >
                            <Lock className="h-2.5 w-2.5" />
                            <span>
                              Frozen
                              {r.modifiedBy ? ` · Admin Mod (${r.modifiedAt?.slice(0, 10) || ''})` : ''}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        ₹{Number(r.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-3 font-medium text-slate-900 min-w-[180px]">
                        {r.clientName}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {isEditing ? (
                          <select
                            value={editDraft.modeOfDespatch}
                            onChange={(e) => {
                              const nextMode = e.target.value as BillingDespatchMode;
                              setEditDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      modeOfDespatch: nextMode,
                                      acknowledgementNo: isCourierMode(nextMode)
                                        ? prev.acknowledgementNo
                                        : '',
                                      acknowledgementDate: isCourierMode(nextMode)
                                        ? prev.acknowledgementDate
                                        : '',
                                    }
                                  : prev
                              );
                            }}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium"
                          >
                            {DESPATCH_MODES.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="font-semibold text-slate-800">
                            {r.modeOfDespatch}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono text-slate-800 tabular-nums whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="date"
                            value={editDraft.deliveryDate}
                            onChange={(e) =>
                              setEditDraft((prev) =>
                                prev ? { ...prev, deliveryDate: e.target.value } : prev
                              )
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs"
                          />
                        ) : (
                          r.deliveryDate || '—'
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="date"
                            value={editDraft.dateReceivedByClient}
                            onChange={(e) =>
                              setEditDraft((prev) =>
                                prev
                                  ? { ...prev, dateReceivedByClient: e.target.value }
                                  : prev
                              )
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs"
                          />
                        ) : r.dateReceivedByClient ? (
                          <span className="font-semibold text-emerald-700">
                            {r.dateReceivedByClient}
                          </span>
                        ) : (
                          <span className="font-sans text-[11px] font-medium text-amber-700">
                            Awaiting Receipt
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono text-slate-800 whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="text"
                            disabled={!rowIsCourier}
                            value={rowIsCourier ? editDraft.acknowledgementNo : ''}
                            onChange={(e) =>
                              setEditDraft((prev) =>
                                prev
                                  ? { ...prev, acknowledgementNo: e.target.value }
                                  : prev
                              )
                            }
                            placeholder={rowIsCourier ? 'Ack / AWB No.' : 'Courier only'}
                            className={`w-36 rounded border px-2 py-1 font-mono text-xs ${
                              rowIsCourier
                                ? 'border-slate-300 bg-white text-slate-900'
                                : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                            }`}
                          />
                        ) : rowIsCourier ? (
                          r.acknowledgementNo || <span className="text-slate-400">—</span>
                        ) : (
                          <span className="font-sans text-[11px] text-slate-400">
                            N/A (Courier only)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono text-slate-800 tabular-nums whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="date"
                            disabled={!rowIsCourier}
                            value={rowIsCourier ? editDraft.acknowledgementDate : ''}
                            onChange={(e) =>
                              setEditDraft((prev) =>
                                prev
                                  ? { ...prev, acknowledgementDate: e.target.value }
                                  : prev
                              )
                            }
                            className={`rounded border px-2 py-1 font-mono text-xs ${
                              rowIsCourier
                                ? 'border-slate-300 bg-white text-slate-900'
                                : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                            }`}
                          />
                        ) : rowIsCourier ? (
                          r.acknowledgementDate || <span className="text-slate-400">—</span>
                        ) : (
                          <span className="font-sans text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-slate-600 min-w-[180px]">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editDraft.remarks}
                            onChange={(e) =>
                              setEditDraft((prev) =>
                                prev ? { ...prev, remarks: e.target.value } : prev
                              )
                            }
                            placeholder="Remarks..."
                            className="w-full min-w-[160px] rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                          />
                        ) : (
                          r.remarks || <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={savingEdit}
                              onClick={() => void saveEdit(r)}
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              <Check className="h-3 w-3" />
                              {r.isFrozen ? 'Save & Re-Freeze' : 'Save'}
                            </button>
                            {!r.isFrozen ? (
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={() => void saveEdit(r, { freeze: true })}
                                className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                                title="Save changes and freeze entry"
                              >
                                <Lock className="h-3 w-3" />
                                Save &amp; Freeze
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={savingEdit}
                                  onClick={() => void saveEdit(r, { unfreeze: true })}
                                  className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                                  title="Save and unlock entry for normal editing"
                                >
                                  <Unlock className="h-3 w-3" />
                                  Unfreeze
                                </button>
                                <button
                                  type="button"
                                  disabled={savingEdit}
                                  onClick={() =>
                                    void handleDelete(r, adminEditAuth || undefined)
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                                  title="Delete frozen entry (Super Admin)"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={cancelEditing}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              <X className="h-3 w-3" />
                              Cancel
                            </button>
                          </div>
                        ) : r.isFrozen ? (
                          <button
                            type="button"
                            onClick={() => requestAdminModify(r)}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0"
                            title="Entry is Frozen — Super Admin ID & Password required to modify"
                          >
                            <Lock className="h-3 w-3" />
                            Modify (Super Admin)
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => startEditing(r)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
                              title="Edit despatch / receipt / courier details"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={freezingId === r.id}
                              onClick={() => void handleFreezeRow(r)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap shrink-0"
                              title="Freeze entry to lock against standard editing"
                            >
                              <Lock className="h-3 w-3" />
                              {freezingId === r.id ? 'Freezing...' : 'Freeze'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(r)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
                              title="Delete entry"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredRecords.length > 0 && (
              <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold text-slate-900">
                <tr>
                  <td colSpan={2} className="px-3 py-2.5 text-xs">
                    Total ({filteredRecords.length} bill{filteredRecords.length === 1 ? '' : 's'})
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-xs">
                    ₹{filteredTotalAmount.toLocaleString('en-IN')}
                  </td>
                  <td colSpan={8} className="px-3 py-2.5 text-[11px] font-normal text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Download className="h-3 w-3" />
                      Use Export Excel or Export PDF above to download this register.
                    </span>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
