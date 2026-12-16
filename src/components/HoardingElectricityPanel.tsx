import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CopyPlus,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  HoardingElectricityExpenseRecord,
  HoardingElectricityMode,
  HoardingElectricityPaymentStatus,
  InventorySite,
} from '../types';
import {
  HoardingElectricityExportRow,
  exportHoardingElectricityRegisterExcel,
  exportHoardingElectricityRegisterPdf,
  exportHoardingElectricityVoucherPdf,
  formatBillingMonthLabel,
  formatLedgerDdMmYyyy,
  numberToIndianWords,
} from '../utils/exporters';
import { FIRM_INFO } from '../utils/seedData';

interface HoardingElectricityPanelProps {
  inventory: InventorySite[];
  records: HoardingElectricityExpenseRecord[];
  currentUserName: string;
  apiRequest: <T = unknown>(
    url: string,
    method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    body?: unknown
  ) => Promise<T>;
  refreshState: () => Promise<void>;
  onNotice: (msg: string) => void;
}

const ELECTRICITY_MODES: HoardingElectricityMode[] = [
  'LUMPSUM PAYMENT',
  'AS PER METER READING',
  'OWN BILL PAYMENT',
  'EMERGENCY PAYMENT',
];

const PAYMENT_MODES = ['NEFT', 'UPI', 'Online Portal', 'Cash', 'Cheque', 'IMPS'];

const isLitHoarding = (site: InventorySite): boolean => {
  const t = String(site.type || '').trim().toLowerCase();
  if (!t) return false;
  return !t.includes('non-lit') && !t.includes('non lit') && t !== 'nonlit';
};

const shiftMonth = (ym: string, delta: number): string => {
  const m = String(ym || '').match(/^(\d{4})-(\d{2})$/);
  const baseYear = m ? Number(m[1]) : new Date().getFullYear();
  const baseMonth = m ? Number(m[2]) - 1 : new Date().getMonth();
  const d = new Date(baseYear, baseMonth + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const ownershipRowClass = (ownership: string): string => {
  const own = String(ownership || '').toUpperCase();
  if (own === 'BNAS') return 'bg-sky-50/70 hover:bg-sky-100/60';
  if (own === 'BEST') return 'bg-emerald-50/70 hover:bg-emerald-100/60';
  if (own === 'HIRED') return 'bg-rose-50/70 hover:bg-rose-100/60';
  return 'bg-white hover:bg-slate-50';
};

const ownershipBadgeClass = (ownership: string): string => {
  const own = String(ownership || '').toUpperCase();
  if (own === 'BNAS') return 'border-sky-300 bg-sky-100 text-sky-900';
  if (own === 'BEST') return 'border-emerald-300 bg-emerald-100 text-emerald-900';
  if (own === 'HIRED') return 'border-rose-300 bg-rose-100 text-rose-900';
  return 'border-slate-200 bg-slate-100 text-slate-700';
};

const modeBadgeClass = (mode: string): string => {
  if (mode === 'LUMPSUM PAYMENT') return 'border-blue-200 bg-blue-50 text-blue-900';
  if (mode === 'AS PER METER READING') return 'border-amber-300 bg-amber-50 text-amber-900';
  if (mode === 'OWN BILL PAYMENT') return 'border-indigo-200 bg-indigo-50 text-indigo-900';
  if (mode === 'EMERGENCY PAYMENT') return 'border-red-300 bg-red-50 text-red-800';
  return 'border-slate-200 bg-slate-100 text-slate-500';
};

interface DisplayRow {
  rowKey: string;
  site: InventorySite;
  record: HoardingElectricityExpenseRecord | null;
  prevRecord: HoardingElectricityExpenseRecord | null;
}

export const HoardingElectricityPanel: React.FC<HoardingElectricityPanelProps> = ({
  inventory,
  records,
  currentUserName,
  apiRequest,
  refreshState,
  onNotice,
}) => {
  const defaultMonth = useMemo(() => {
    const todayYm = new Date().toISOString().slice(0, 7);
    if (records.some((r) => r.billingMonth === todayYm)) return todayYm;
    if (records.length > 0) {
      const sorted = [...records].sort((a, b) =>
        b.billingMonth.localeCompare(a.billingMonth)
      );
      return sorted[0].billingMonth || todayYm;
    }
    return todayYm;
  }, [records]);

  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth);
  const [modeFilter, setModeFilter] = useState<'ALL' | HoardingElectricityMode>('ALL');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'Paid' | 'Pending' | 'Partially Paid' | 'UNCONFIGURED'
  >('ALL');
  const [onlyLitSites, setOnlyLitSites] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [carryForwardBusy, setCarryForwardBusy] = useState<boolean>(false);
  const [quickPayId, setQuickPayId] = useState<string | null>(null);

  // Add / Edit Entry Modal state
  const [editorOpen, setEditorOpen] = useState<boolean>(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [formSiteId, setFormSiteId] = useState<string>('');
  const [formMode, setFormMode] = useState<HoardingElectricityMode>('LUMPSUM PAYMENT');
  const [formConsumerNo, setFormConsumerNo] = useState<string>('');
  const [formLumpsum, setFormLumpsum] = useState<string>('');
  const [formOpeningReading, setFormOpeningReading] = useState<string>('');
  const [formClosingReading, setFormClosingReading] = useState<string>('');
  const [formRatePerUnit, setFormRatePerUnit] = useState<string>('10.5');
  const [formBillNo, setFormBillNo] = useState<string>('');
  const [formBillDate, setFormBillDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [formManualAmount, setFormManualAmount] = useState<string>('');
  const [formStatus, setFormStatus] = useState<HoardingElectricityPaymentStatus>('Pending');
  const [formPaidAsOn, setFormPaidAsOn] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [formPaymentMode, setFormPaymentMode] = useState<string>('NEFT');
  const [formPaymentRef, setFormPaymentRef] = useState<string>('');
  const [formRemarks, setFormRemarks] = useState<string>('');
  const [formSaving, setFormSaving] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Preview Modals
  const [showRegisterPreview, setShowRegisterPreview] = useState<boolean>(false);
  const [previewVoucherRecord, setPreviewVoucherRecord] =
    useState<HoardingElectricityExpenseRecord | null>(null);

  const prevMonth = useMemo(() => shiftMonth(selectedMonth, -1), [selectedMonth]);
  const monthLabel = useMemo(
    () => formatBillingMonthLabel(selectedMonth),
    [selectedMonth]
  );

  const eligibleSites = useMemo(() => {
    return inventory
      .filter((s) => (onlyLitSites ? isLitHoarding(s) : true))
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [inventory, onlyLitSites]);

  const monthRecords = useMemo(
    () => records.filter((r) => r.billingMonth === selectedMonth),
    [records, selectedMonth]
  );

  // Most recent previous record per site (preferring immediate previous month)
  const previousRecordBySite = useMemo(() => {
    const map = new Map<string, HoardingElectricityExpenseRecord>();
    const earlier = records
      .filter(
        (r) => r.billingMonth < selectedMonth && r.mode !== 'EMERGENCY PAYMENT'
      )
      .sort((a, b) => b.billingMonth.localeCompare(a.billingMonth));
    for (const r of earlier) {
      if (!map.has(r.siteId)) {
        map.set(r.siteId, r);
      }
    }
    return map;
  }, [records, selectedMonth]);

  const prevMonthNonEmergencyCount = useMemo(
    () =>
      records.filter(
        (r) => r.billingMonth === prevMonth && r.mode !== 'EMERGENCY PAYMENT'
      ).length,
    [records, prevMonth]
  );

  // Build unified display list: every lit hoarding shown, with its current month entry(ies) or an unconfigured row
  const allDisplayRows = useMemo<DisplayRow[]>(() => {
    const rows: DisplayRow[] = [];
    const matchedRecordIds = new Set<string>();

    for (const site of eligibleSites) {
      const siteRecs = monthRecords.filter((r) => r.siteId === site.id);
      const prevRec = previousRecordBySite.get(site.id) || null;
      if (siteRecs.length === 0) {
        rows.push({
          rowKey: `site-${site.id}-empty`,
          site,
          record: null,
          prevRecord: prevRec,
        });
      } else {
        // Put non-emergency first, then emergency payments
        const sortedSiteRecs = [...siteRecs].sort((a, b) => {
          const aEmg = a.mode === 'EMERGENCY PAYMENT' ? 1 : 0;
          const bEmg = b.mode === 'EMERGENCY PAYMENT' ? 1 : 0;
          if (aEmg !== bEmg) return aEmg - bEmg;
          return a.entryNo.localeCompare(b.entryNo);
        });
        for (const rec of sortedSiteRecs) {
          matchedRecordIds.add(rec.id);
          rows.push({
            rowKey: `rec-${rec.id}`,
            site,
            record: rec,
            prevRecord: prevRec,
          });
        }
      }
    }

    // Include any saved record this month whose site wasn't in eligibleSites (e.g. Non-Lit site with an entry)
    for (const rec of monthRecords) {
      if (matchedRecordIds.has(rec.id)) continue;
      const fallbackSite = inventory.find((s) => s.id === rec.siteId);
      if (fallbackSite) {
        rows.push({
          rowKey: `rec-${rec.id}`,
          site: fallbackSite,
          record: rec,
          prevRecord: previousRecordBySite.get(rec.siteId) || null,
        });
      }
    }

    return rows;
  }, [eligibleSites, monthRecords, previousRecordBySite, inventory]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allDisplayRows.filter((row) => {
      if (modeFilter !== 'ALL') {
        if (!row.record || row.record.mode !== modeFilter) return false;
      }
      if (statusFilter === 'UNCONFIGURED') {
        if (row.record) return false;
      } else if (statusFilter !== 'ALL') {
        if (!row.record || row.record.paymentStatus !== statusFilter) return false;
      }
      if (!q) return true;
      return (
        row.site.code.toLowerCase().includes(q) ||
        row.site.location.toLowerCase().includes(q) ||
        row.site.zone.toLowerCase().includes(q) ||
        row.site.state.toLowerCase().includes(q) ||
        (row.site.landlordName || '').toLowerCase().includes(q) ||
        (row.record?.consumerNo || '').toLowerCase().includes(q) ||
        (row.record?.billNo || '').toLowerCase().includes(q) ||
        (row.record?.entryNo || '').toLowerCase().includes(q) ||
        (row.record?.remarks || '').toLowerCase().includes(q)
      );
    });
  }, [allDisplayRows, modeFilter, statusFilter, searchQuery]);

  // Monthly KPI & Mode-wise summary
  const summary = useMemo(() => {
    const totalAmount = monthRecords.reduce((s, r) => s + Number(r.amount || 0), 0);
    const paidRecords = monthRecords.filter((r) => r.paymentStatus === 'Paid');
    const paidAmount = paidRecords.reduce((s, r) => s + Number(r.amount || 0), 0);
    const pendingRecords = monthRecords.filter((r) => r.paymentStatus !== 'Paid');
    const pendingAmount = pendingRecords.reduce((s, r) => s + Number(r.amount || 0), 0);
    const coveredSiteIds = new Set(monthRecords.map((r) => r.siteId));
    const totalLitCount = inventory.filter(isLitHoarding).length;
    const coveredLitCount = inventory.filter(
      (s) => isLitHoarding(s) && coveredSiteIds.has(s.id)
    ).length;

    const byMode: Record<HoardingElectricityMode, { count: number; amount: number }> = {
      'LUMPSUM PAYMENT': { count: 0, amount: 0 },
      'AS PER METER READING': { count: 0, amount: 0 },
      'OWN BILL PAYMENT': { count: 0, amount: 0 },
      'EMERGENCY PAYMENT': { count: 0, amount: 0 },
    };
    for (const r of monthRecords) {
      if (byMode[r.mode]) {
        byMode[r.mode].count += 1;
        byMode[r.mode].amount += Number(r.amount || 0);
      }
    }

    return {
      totalAmount,
      paidAmount,
      paidCount: paidRecords.length,
      pendingAmount,
      pendingCount: pendingRecords.length,
      totalLitCount,
      coveredLitCount,
      unconfiguredLitCount: Math.max(0, totalLitCount - coveredLitCount),
      byMode,
    };
  }, [monthRecords, inventory]);

  // Convert currently displayed rows to Export format (only entered rows if filter is active, or all listed rows)
  const buildExportRows = (onlyEntered = false): HoardingElectricityExportRow[] => {
    const source = onlyEntered
      ? filteredRows.filter((r) => r.record !== null)
      : filteredRows;
    return source.map((r) => ({
      siteCode: r.site.code,
      siteLocation: r.site.location,
      siteZone: r.site.zone,
      siteState: r.site.state,
      illuminationType: r.site.type || 'Frontlit',
      ownership: String(r.site.ownership || 'BNAS'),
      landlordName: r.site.landlordName || 'N/A',
      consumerNo: r.record?.consumerNo || r.prevRecord?.consumerNo || '',
      entryNo: r.record?.entryNo || '',
      mode: r.record ? r.record.mode : 'NOT ENTERED',
      lumpsumAmount: r.record?.lumpsumAmount,
      openingMeterReading: r.record?.openingMeterReading,
      closingMeterReading: r.record?.closingMeterReading,
      unitsConsumed: r.record?.unitsConsumed,
      ratePerUnit: r.record?.ratePerUnit,
      billNo: r.record?.billNo,
      billDate: r.record?.billDate,
      amount: r.record ? Number(r.record.amount || 0) : 0,
      paymentStatus: r.record ? r.record.paymentStatus : 'Pending',
      paidAsOn: r.record?.paidAsOn || '',
      paymentMode: r.record?.paymentMode || '',
      paymentRef: r.record?.paymentRef || '',
      remarks: r.record?.remarks || '',
    }));
  };

  const openEditorForSite = (
    site: InventorySite,
    existing: HoardingElectricityExpenseRecord | null,
    prevRec: HoardingElectricityExpenseRecord | null,
    forcedMode?: HoardingElectricityMode
  ) => {
    setFormError(null);
    setFormSiteId(site.id);
    if (existing) {
      setEditingRecordId(existing.id);
      setFormMode(existing.mode);
      setFormConsumerNo(existing.consumerNo || '');
      setFormLumpsum(
        existing.lumpsumAmount !== undefined
          ? String(existing.lumpsumAmount)
          : String(existing.amount || '')
      );
      setFormOpeningReading(
        existing.openingMeterReading !== undefined
          ? String(existing.openingMeterReading)
          : ''
      );
      setFormClosingReading(
        existing.closingMeterReading !== undefined
          ? String(existing.closingMeterReading)
          : ''
      );
      setFormRatePerUnit(
        existing.ratePerUnit !== undefined ? String(existing.ratePerUnit) : '10.5'
      );
      setFormBillNo(existing.billNo || '');
      setFormBillDate(existing.billDate || new Date().toISOString().slice(0, 10));
      setFormManualAmount(String(existing.amount || ''));
      setFormStatus(existing.paymentStatus);
      setFormPaidAsOn(existing.paidAsOn || new Date().toISOString().slice(0, 10));
      setFormPaymentMode(existing.paymentMode || 'NEFT');
      setFormPaymentRef(existing.paymentRef || '');
      setFormRemarks(existing.remarks || '');
    } else {
      const nextMode = forcedMode || prevRec?.mode || 'LUMPSUM PAYMENT';
      setEditingRecordId(null);
      setFormMode(nextMode);
      setFormConsumerNo(prevRec?.consumerNo || '');
      setFormLumpsum(
        prevRec?.mode === 'LUMPSUM PAYMENT'
          ? String(prevRec.lumpsumAmount ?? prevRec.amount ?? '')
          : ''
      );
      setFormOpeningReading(
        prevRec?.mode === 'AS PER METER READING' &&
          prevRec.closingMeterReading !== undefined
          ? String(prevRec.closingMeterReading)
          : ''
      );
      setFormClosingReading('');
      setFormRatePerUnit(
        prevRec?.ratePerUnit !== undefined ? String(prevRec.ratePerUnit) : '10.5'
      );
      setFormBillNo('');
      setFormBillDate(new Date().toISOString().slice(0, 10));
      setFormManualAmount('');
      setFormStatus('Pending');
      setFormPaidAsOn(new Date().toISOString().slice(0, 10));
      setFormPaymentMode(prevRec?.paymentMode || 'NEFT');
      setFormPaymentRef('');
      setFormRemarks('');
    }
    setEditorOpen(true);
  };

  const openNewEmergencyOrEntry = (mode: HoardingElectricityMode = 'EMERGENCY PAYMENT') => {
    const firstSite = eligibleSites[0] || inventory[0];
    if (!firstSite) return;
    openEditorForSite(firstSite, null, previousRecordBySite.get(firstSite.id) || null, mode);
  };

  // Live meter computation preview inside modal
  const liveMeterCalc = useMemo(() => {
    const open = Number(formOpeningReading || 0);
    const close = Number(formClosingReading || 0);
    const rate = Number(formRatePerUnit || 0);
    const valid =
      Number.isFinite(open) &&
      Number.isFinite(close) &&
      Number.isFinite(rate) &&
      close >= open;
    const units = valid ? Math.round((close - open) * 100) / 100 : 0;
    const amount = valid ? Math.round(units * rate * 100) / 100 : 0;
    return { open, close, rate, units, amount, invalidClosing: close > 0 && close < open };
  }, [formOpeningReading, formClosingReading, formRatePerUnit]);

  const resolvedFormAmount = useMemo(() => {
    if (formMode === 'LUMPSUM PAYMENT') return Number(formLumpsum || 0) || 0;
    if (formMode === 'AS PER METER READING') return liveMeterCalc.amount;
    return Number(formManualAmount || 0) || 0;
  }, [formMode, formLumpsum, liveMeterCalc.amount, formManualAmount]);

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSiteId || formSaving) return;
    setFormError(null);

    if (formMode === 'AS PER METER READING' && liveMeterCalc.invalidClosing) {
      setFormError('Closing Meter Reading cannot be less than Opening Meter Reading.');
      return;
    }

    const payload = {
      billingMonth: selectedMonth,
      siteId: formSiteId,
      mode: formMode,
      consumerNo: formConsumerNo.trim(),
      lumpsumAmount: formMode === 'LUMPSUM PAYMENT' ? Number(formLumpsum || 0) : undefined,
      openingMeterReading:
        formMode === 'AS PER METER READING' ? Number(formOpeningReading || 0) : undefined,
      closingMeterReading:
        formMode === 'AS PER METER READING' ? Number(formClosingReading || 0) : undefined,
      ratePerUnit:
        formMode === 'AS PER METER READING' ? Number(formRatePerUnit || 0) : undefined,
      billNo:
        formMode === 'OWN BILL PAYMENT' || formMode === 'EMERGENCY PAYMENT'
          ? formBillNo.trim()
          : undefined,
      billDate: formMode === 'OWN BILL PAYMENT' ? formBillDate : undefined,
      amount: resolvedFormAmount,
      paymentStatus: formStatus,
      paidAsOn: formStatus === 'Pending' ? '' : formPaidAsOn,
      paymentMode: formPaymentMode,
      paymentRef: formPaymentRef.trim(),
      remarks: formRemarks.trim(),
      actor: currentUserName,
    };

    setFormSaving(true);
    try {
      if (editingRecordId) {
        const updated = await apiRequest<HoardingElectricityExpenseRecord>(
          `/api/operations/electricity-expenses/${editingRecordId}`,
          'PUT',
          payload
        );
        await refreshState();
        onNotice(
          `Updated electricity expense for ${updated.siteCode} (${monthLabel}) — ₹${updated.amount.toLocaleString('en-IN')}.`
        );
      } else {
        const created = await apiRequest<HoardingElectricityExpenseRecord>(
          '/api/operations/electricity-expenses',
          'POST',
          payload
        );
        await refreshState();
        onNotice(
          `Saved ${created.mode} entry ${created.entryNo} for ${created.siteCode} — ₹${created.amount.toLocaleString('en-IN')}.`
        );
      }
      setEditorOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save hoarding electricity expense.'
      );
    } finally {
      setFormSaving(false);
    }
  };

  const handleQuickMarkPaid = async (rec: HoardingElectricityExpenseRecord) => {
    setQuickPayId(rec.id);
    try {
      const today = new Date().toISOString().slice(0, 10);
      await apiRequest<HoardingElectricityExpenseRecord>(
        `/api/operations/electricity-expenses/${rec.id}`,
        'PUT',
        {
          paymentStatus: 'Paid',
          paidAsOn: today,
          actor: currentUserName,
        }
      );
      await refreshState();
      onNotice(
        `Marked ${rec.siteCode} (${rec.entryNo}) as Paid as on ${formatLedgerDdMmYyyy(today).replace(/-/g, '.')}.`
      );
    } catch (err) {
      onNotice(
        err instanceof Error ? err.message : 'Failed to mark electricity expense as Paid.'
      );
    } finally {
      setQuickPayId(null);
    }
  };

  const handleDeleteRecord = async (rec: HoardingElectricityExpenseRecord) => {
    try {
      await apiRequest(`/api/operations/electricity-expenses/${rec.id}`, 'DELETE', {
        actor: currentUserName,
      });
      await refreshState();
      if (previewVoucherRecord?.id === rec.id) {
        setPreviewVoucherRecord(null);
      }
      onNotice(`Removed electricity entry ${rec.entryNo} (${rec.siteCode}).`);
    } catch (err) {
      onNotice(
        err instanceof Error ? err.message : 'Failed to delete electricity expense entry.'
      );
    }
  };

  const handleCarryForward = async () => {
    if (carryForwardBusy) return;
    setCarryForwardBusy(true);
    try {
      const res = await apiRequest<{ count: number }>(
        '/api/operations/electricity-expenses/carry-forward',
        'POST',
        {
          sourceMonth: prevMonth,
          targetMonth: selectedMonth,
          actor: currentUserName,
        }
      );
      await refreshState();
      if (res.count > 0) {
        onNotice(
          `Carried forward ${res.count} hoarding electricity entries from ${formatBillingMonthLabel(
            prevMonth
          )} to ${monthLabel} (previous Closing Meter Readings applied as Opening Readings).`
        );
      } else {
        onNotice(
          `No new entries to carry forward from ${formatBillingMonthLabel(prevMonth)} (all configured hoardings are already present in ${monthLabel}).`
        );
      }
    } catch (err) {
      onNotice(
        err instanceof Error ? err.message : 'Failed to carry forward previous month entries.'
      );
    } finally {
      setCarryForwardBusy(false);
    }
  };

  const selectedModalSite = useMemo(
    () => inventory.find((s) => s.id === formSiteId) || null,
    [inventory, formSiteId]
  );

  return (
    <div className="space-y-4">
      {/* Command Bar: Month Switcher, Carry Forward, Preview & Downloads */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-amber-400">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Hoarding Electricity Expenses — Monthly Register
              </h2>
              <p className="text-xs text-slate-500">
                All Lit Hoardings auto-listed · Supports Lumpsum, Meter Reading (Opening/Closing × Rate), Own Bill &amp; Emergency Payment
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Month Switcher */}
            <div className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
                title="Previous Month"
                className="rounded-md p-1.5 text-slate-600 hover:bg-white hover:text-slate-900"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <label className="flex items-center gap-1.5 px-2 text-xs font-semibold text-slate-900">
                <Calendar className="h-3.5 w-3.5 text-blue-700" />
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => {
                    if (e.target.value) setSelectedMonth(e.target.value);
                  }}
                  className="bg-transparent font-mono text-xs font-bold text-slate-900 focus:outline-none"
                />
              </label>
              <button
                type="button"
                onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
                title="Next Month"
                className="rounded-md p-1.5 text-slate-600 hover:bg-white hover:text-slate-900"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {prevMonthNonEmergencyCount > 0 && (
              <button
                type="button"
                disabled={carryForwardBusy}
                onClick={handleCarryForward}
                title={`Copy ${prevMonthNonEmergencyCount} configured hoardings from ${formatBillingMonthLabel(prevMonth)} (carries Lumpsum & sets Opening = Previous Closing Reading)`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-60"
              >
                <CopyPlus className="h-3.5 w-3.5" />
                {carryForwardBusy
                  ? 'Carrying Forward...'
                  : `Carry Forward ${formatBillingMonthLabel(prevMonth).split(' ')[0]}`}
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowRegisterPreview(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Eye className="h-3.5 w-3.5 text-blue-700" />
              Preview
            </button>
            <button
              type="button"
              onClick={() =>
                exportHoardingElectricityRegisterExcel(
                  buildExportRows(false),
                  selectedMonth
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Excel
            </button>
            <button
              type="button"
              onClick={() =>
                exportHoardingElectricityRegisterPdf(
                  buildExportRows(false),
                  selectedMonth
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Download className="h-3.5 w-3.5" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => openNewEmergencyOrEntry('EMERGENCY PAYMENT')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Emergency / Extra Entry
            </button>
          </div>
        </div>

        {/* 4-Column KPI Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Lit Hoardings ({monthLabel})
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                {summary.coveredLitCount} / {summary.totalLitCount}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                {summary.unconfiguredLitCount} not entered
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-blue-800">
              Total Electricity Exp
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-mono text-lg font-bold text-blue-950 tabular-nums">
                ₹{summary.totalAmount.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] font-medium text-blue-700">
                {monthRecords.length} entries
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
              Paid Amount
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-mono text-lg font-bold text-emerald-950 tabular-nums">
                ₹{summary.paidAmount.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] font-medium text-emerald-700">
                {summary.paidCount} paid
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
              Pending Payable
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-mono text-lg font-bold text-amber-950 tabular-nums">
                ₹{summary.pendingAmount.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] font-medium text-amber-800">
                {summary.pendingCount} pending
              </span>
            </div>
          </div>
        </div>

        {/* Mode-Wise Breakdown & Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setModeFilter('ALL')}
              className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                modeFilter === 'ALL'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              All Modes ({monthRecords.length})
            </button>
            {ELECTRICITY_MODES.map((m) => {
              const stat = summary.byMode[m];
              const active = modeFilter === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModeFilter(active ? 'ALL' : m)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{m}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? 'text-blue-100' : 'text-slate-500'
                    }`}
                  >
                    ({stat.count} · ₹{stat.amount.toLocaleString('en-IN')})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyLitSites}
                onChange={(e) => setOnlyLitSites(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
              />
              <span>All Lit Hoardings Only</span>
            </label>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as
                    | 'ALL'
                    | 'Paid'
                    | 'Pending'
                    | 'Partially Paid'
                    | 'UNCONFIGURED'
                )
              }
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="Paid">Paid Only</option>
              <option value="Pending">Pending Only</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="UNCONFIGURED">Not Entered Yet</option>
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search code, location, bill..."
                className="w-48 rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Monthly Register Table (Mirrors Attached Sheet Structure) */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div className="text-xs font-bold text-slate-800">
            Monthly Hoarding Electricity Sheet — {monthLabel} ({filteredRows.length} rows)
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[10px] font-semibold">
            <span className="inline-flex items-center gap-1.5 text-sky-900">
              <span className="h-2.5 w-2.5 rounded-xs border border-sky-300 bg-sky-100" />
              BNAS
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-900">
              <span className="h-2.5 w-2.5 rounded-xs border border-emerald-300 bg-emerald-100" />
              BEST
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-900">
              <span className="h-2.5 w-2.5 rounded-xs border border-rose-300 bg-rose-100" />
              HIRED
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="border-b-2 border-slate-300 bg-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-700">
              <tr>
                <th className="px-3 py-2.5 border-r border-slate-200 whitespace-nowrap">
                  Hoarding Code
                </th>
                <th className="px-3 py-2.5 border-r border-slate-200 whitespace-nowrap">
                  Mode
                </th>
                <th className="px-3 py-2.5 border-r border-slate-200 min-w-[230px]">
                  Monthly / Opening &amp; Closing Meter Reading / Bill
                </th>
                <th className="px-3 py-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                  Rate (₹)
                </th>
                <th className="px-3 py-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                  Amount (₹)
                </th>
                <th className="px-3 py-2.5 border-r border-slate-200 text-center whitespace-nowrap">
                  Paid As On
                </th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No hoarding electricity rows match the current filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map(({ rowKey, site, record, prevRecord }) => {
                  const rowBg = ownershipRowClass(String(site.ownership));
                  return (
                    <tr key={rowKey} className={`${rowBg} transition-colors`}>
                      {/* 1. HOARDING CODE */}
                      <td className="px-3 py-2.5 border-r border-slate-200/70 align-top">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-bold text-slate-900">
                            {site.code}
                          </span>
                          <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                            {site.type}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${ownershipBadgeClass(
                              String(site.ownership)
                            )}`}
                          >
                            {site.ownership}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-700 leading-snug">
                          {site.location}
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-500">
                          {site.zone}, {site.state}
                          {(record?.consumerNo || prevRecord?.consumerNo) && (
                            <span className="ml-1.5 font-mono text-slate-600">
                              · Cons: {record?.consumerNo || prevRecord?.consumerNo}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 2. MODE */}
                      <td className="px-3 py-2.5 border-r border-slate-200/70 align-top whitespace-nowrap">
                        {record ? (
                          <div className="space-y-1">
                            <span
                              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${modeBadgeClass(
                                record.mode
                              )}`}
                            >
                              {record.mode === 'EMERGENCY PAYMENT' && (
                                <AlertTriangle className="h-3 w-3" />
                              )}
                              {record.mode}
                            </span>
                            <div className="font-mono text-[10px] text-slate-500">
                              {record.entryNo}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <span className="inline-block rounded border border-dashed border-slate-300 bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                              Not Entered
                            </span>
                            {prevRecord && (
                              <div className="text-[10px] text-slate-500">
                                Prev: {prevRecord.mode}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      {/* 3. DETAILS / READING / BILL */}
                      <td className="px-3 py-2.5 border-r border-slate-200/70 align-top">
                        {!record ? (
                          <div className="text-[11px] text-slate-500">
                            {prevRecord?.mode === 'AS PER METER READING' &&
                            prevRecord.closingMeterReading !== undefined ? (
                              <span>
                                Prev Closing Reading:{' '}
                                <strong className="font-mono text-slate-700">
                                  {prevRecord.closingMeterReading}
                                </strong>{' '}
                                (ready as Opening)
                              </span>
                            ) : prevRecord?.mode === 'LUMPSUM PAYMENT' ? (
                              <span>
                                Prev Monthly Lumpsum:{' '}
                                <strong className="font-mono text-slate-700">
                                  ₹
                                  {Number(
                                    prevRecord.lumpsumAmount ?? prevRecord.amount
                                  ).toLocaleString('en-IN')}
                                </strong>
                              </span>
                            ) : (
                              <span>Click Enter to record {monthLabel} electricity expense</span>
                            )}
                          </div>
                        ) : record.mode === 'LUMPSUM PAYMENT' ? (
                          <div className="space-y-0.5">
                            <div className="font-semibold text-slate-800">
                              Amount Per Month:{' '}
                              <span className="font-mono text-blue-800">
                                ₹
                                {Number(
                                  record.lumpsumAmount ?? record.amount
                                ).toLocaleString('en-IN')}
                              </span>
                            </div>
                            {record.remarks && (
                              <div className="text-[11px] text-slate-600">{record.remarks}</div>
                            )}
                          </div>
                        ) : record.mode === 'AS PER METER READING' ? (
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                              <span className="rounded bg-white/90 border border-slate-200 px-1.5 py-0.5 text-slate-700">
                                Open: <strong>{record.openingMeterReading ?? 0}</strong>
                              </span>
                              <span className="text-slate-400">→</span>
                              <span className="rounded bg-white/90 border border-slate-200 px-1.5 py-0.5 text-slate-700">
                                Close: <strong>{record.closingMeterReading ?? 0}</strong>
                              </span>
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 font-bold text-amber-900">
                                {record.unitsConsumed ?? 0} Units
                              </span>
                            </div>
                            {record.remarks && (
                              <div className="text-[11px] text-slate-600">{record.remarks}</div>
                            )}
                          </div>
                        ) : record.mode === 'OWN BILL PAYMENT' ? (
                          <div className="space-y-0.5">
                            <div className="font-semibold text-indigo-950">
                              As Per Bill
                              {record.billNo ? (
                                <span className="ml-1.5 font-mono text-indigo-800">
                                  · Bill No: {record.billNo}
                                </span>
                              ) : null}
                              {record.billDate ? (
                                <span className="ml-1.5 font-mono text-[10px] text-slate-500">
                                  (Dt {formatLedgerDdMmYyyy(record.billDate).replace(/-/g, '.')})
                                </span>
                              ) : null}
                            </div>
                            {record.remarks && (
                              <div className="text-[11px] text-slate-600">{record.remarks}</div>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <div className="font-semibold text-red-800">
                              Emergency Electricity Payment
                              {record.billNo ? (
                                <span className="ml-1.5 font-mono text-[11px]">
                                  · Ref: {record.billNo}
                                </span>
                              ) : null}
                            </div>
                            {record.remarks && (
                              <div className="text-[11px] text-slate-700">{record.remarks}</div>
                            )}
                          </div>
                        )}
                      </td>

                      {/* 4. RATE */}
                      <td className="px-3 py-2.5 border-r border-slate-200/70 text-right font-mono tabular-nums align-top whitespace-nowrap text-slate-700">
                        {record?.mode === 'AS PER METER READING' &&
                        record.ratePerUnit !== undefined
                          ? `₹${Number(record.ratePerUnit).toLocaleString('en-IN')}`
                          : '—'}
                      </td>

                      {/* 5. AMOUNT */}
                      <td className="px-3 py-2.5 border-r border-slate-200/70 text-right font-mono font-bold tabular-nums align-top whitespace-nowrap text-slate-900">
                        {record ? `₹${Number(record.amount || 0).toLocaleString('en-IN')}` : '—'}
                      </td>

                      {/* 6. PAID AS ON */}
                      <td className="px-3 py-2.5 border-r border-slate-200/70 text-center align-top whitespace-nowrap">
                        {record ? (
                          <div className="flex flex-col items-center gap-1">
                            <span
                              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                record.paymentStatus === 'Paid'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : record.paymentStatus === 'Partially Paid'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {record.paymentStatus === 'Paid' && (
                                <CheckCircle2 className="h-3 w-3" />
                              )}
                              {record.paymentStatus}
                            </span>
                            {record.paidAsOn && (
                              <span className="font-mono text-[10px] font-semibold text-slate-700">
                                {formatLedgerDdMmYyyy(record.paidAsOn).replace(/-/g, '.')}
                              </span>
                            )}
                            {record.paymentMode && record.paymentStatus === 'Paid' && (
                              <span className="text-[10px] text-slate-500">
                                {record.paymentMode}
                                {record.paymentRef ? ` · ${record.paymentRef}` : ''}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>

                      {/* 7. ACTIONS */}
                      <td className="px-3 py-2.5 text-right align-top whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditorForSite(site, record, prevRecord)}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold ${
                              record
                                ? 'border-blue-200 bg-white text-blue-700 hover:bg-blue-50'
                                : 'border-blue-700 bg-blue-700 text-white hover:bg-blue-800'
                            }`}
                          >
                            {record ? (
                              <>
                                <Pencil className="h-3 w-3" />
                                Edit
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3" />
                                Enter
                              </>
                            )}
                          </button>

                          {record && record.paymentStatus !== 'Paid' && (
                            <button
                              type="button"
                              disabled={quickPayId === record.id}
                              onClick={() => handleQuickMarkPaid(record)}
                              title="Mark as Paid Today"
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Paid
                            </button>
                          )}

                          {record && (
                            <>
                              <button
                                type="button"
                                onClick={() => setPreviewVoucherRecord(record)}
                                title="Preview A4 Electricity Voucher"
                                className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => exportHoardingElectricityVoucherPdf(record)}
                                title="Download Voucher PDF"
                                className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50"
                              >
                                <FileText className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRecord(record)}
                                title="Delete Entry"
                                className="inline-flex items-center justify-center rounded-md border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-900 font-bold text-white">
                <td colSpan={4} className="px-3 py-2.5 text-right text-xs">
                  Filtered Monthly Total ({monthLabel}) — Paid: ₹
                  {filteredRows
                    .filter((r) => r.record?.paymentStatus === 'Paid')
                    .reduce((s, r) => s + Number(r.record?.amount || 0), 0)
                    .toLocaleString('en-IN')}{' '}
                  · Pending: ₹
                  {filteredRows
                    .filter((r) => r.record && r.record.paymentStatus !== 'Paid')
                    .reduce((s, r) => s + Number(r.record?.amount || 0), 0)
                    .toLocaleString('en-IN')}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-300 whitespace-nowrap">
                  ₹
                  {filteredRows
                    .reduce((s, r) => s + Number(r.record?.amount || 0), 0)
                    .toLocaleString('en-IN')}
                </td>
                <td colSpan={2} className="px-3 py-2.5 text-center text-[11px] font-normal text-slate-400">
                  {filteredRows.filter((r) => r.record).length} recorded / {filteredRows.length} shown
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Add / Edit Electricity Expense Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white">
              <div className="flex items-center gap-2.5">
                <Zap className="h-4 w-4 text-amber-400" />
                <div>
                  <h3 className="font-display text-sm font-bold">
                    {editingRecordId
                      ? 'Edit Hoarding Electricity Expense'
                      : 'Record Hoarding Electricity Expense'}
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Billing Month: {monthLabel}
                    {selectedModalSite ? ` · ${selectedModalSite.code} (${selectedModalSite.type})` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEntry} className="overflow-y-auto p-5 space-y-4">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Hoarding Code (Lit Site) *
                  </label>
                  <select
                    required
                    disabled={Boolean(editingRecordId)}
                    value={formSiteId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setFormSiteId(nextId);
                      const prev = previousRecordBySite.get(nextId);
                      if (prev) {
                        setFormConsumerNo(prev.consumerNo || '');
                        if (
                          formMode === 'AS PER METER READING' &&
                          prev.closingMeterReading !== undefined
                        ) {
                          setFormOpeningReading(String(prev.closingMeterReading));
                        }
                        if (prev.ratePerUnit !== undefined) {
                          setFormRatePerUnit(String(prev.ratePerUnit));
                        }
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 disabled:bg-slate-100"
                  >
                    {eligibleSites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} · {s.type} · {s.location}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Consumer / Electricity Meter No
                  </label>
                  <input
                    type="text"
                    value={formConsumerNo}
                    onChange={(e) => setFormConsumerNo(e.target.value)}
                    placeholder="e.g. APDCL-70411892"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              {/* 4 Mode Selector Buttons */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Electricity Payment Mode *
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {ELECTRICITY_MODES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setFormMode(m)}
                      className={`rounded-lg border px-2.5 py-2 text-[11px] font-bold text-center transition ${
                        formMode === m
                          ? 'border-blue-700 bg-blue-700 text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mode-Specific Inputs */}
              {formMode === 'LUMPSUM PAYMENT' && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-blue-900">
                    Lumpsum Payment — Amount Per Month
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Amount Per Month (INR) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={formLumpsum}
                      onChange={(e) => setFormLumpsum(e.target.value)}
                      placeholder="e.g. 5500"
                      className="w-full rounded-lg border border-blue-200 bg-white px-3 py-2 font-mono text-sm font-bold text-blue-950"
                    />
                  </div>
                </div>
              )}

              {formMode === 'AS PER METER READING' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-amber-900">
                      As Per Meter Reading (Opening &amp; Closing × Rate)
                    </span>
                    <span className="font-mono text-xs font-bold text-amber-950">
                      {liveMeterCalc.units} Units × ₹{liveMeterCalc.rate} = ₹
                      {liveMeterCalc.amount.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Opening Meter Reading *
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={formOpeningReading}
                        onChange={(e) => setFormOpeningReading(e.target.value)}
                        placeholder="e.g. 14210"
                        className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Closing Meter Reading *
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={formClosingReading}
                        onChange={(e) => setFormClosingReading(e.target.value)}
                        placeholder="e.g. 14685"
                        className={`w-full rounded-lg border bg-white px-3 py-2 font-mono text-xs font-semibold ${
                          liveMeterCalc.invalidClosing
                            ? 'border-red-400 text-red-700'
                            : 'border-amber-200'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Rate (₹ / Unit) *
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={formRatePerUnit}
                        onChange={(e) => setFormRatePerUnit(e.target.value)}
                        placeholder="e.g. 10.50"
                        className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 font-mono text-xs font-semibold"
                      />
                    </div>
                  </div>
                  {liveMeterCalc.invalidClosing && (
                    <div className="text-[11px] font-semibold text-red-700">
                      Closing reading must be greater than or equal to opening reading.
                    </div>
                  )}
                </div>
              )}

              {formMode === 'OWN BILL PAYMENT' && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-3">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-indigo-900">
                    Own Bill Payment — As Per Bill
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Bill No
                      </label>
                      <input
                        type="text"
                        value={formBillNo}
                        onChange={(e) => setFormBillNo(e.target.value)}
                        placeholder="e.g. APDCL/DEC26/88412"
                        className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Bill Date
                      </label>
                      <input
                        type="date"
                        value={formBillDate}
                        onChange={(e) => setFormBillDate(e.target.value)}
                        className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Bill Amount (INR) *
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={formManualAmount}
                        onChange={(e) => setFormManualAmount(e.target.value)}
                        placeholder="e.g. 3840"
                        className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 font-mono text-sm font-bold text-indigo-950"
                      />
                    </div>
                  </div>
                </div>
              )}

              {formMode === 'EMERGENCY PAYMENT' && (
                <div className="rounded-xl border border-red-200 bg-red-50/50 p-3.5 space-y-3">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-red-900">
                    Emergency Electricity Payment
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Emergency Payment Amount (INR) *
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={formManualAmount}
                        onChange={(e) => setFormManualAmount(e.target.value)}
                        placeholder="e.g. 1850"
                        className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 font-mono text-sm font-bold text-red-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Slip / Voucher Ref No
                      </label>
                      <input
                        type="text"
                        value={formBillNo}
                        onChange={(e) => setFormBillNo(e.target.value)}
                        placeholder="e.g. EMG-1208"
                        className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Payment Status & Paid As On */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Payment Status *
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) =>
                      setFormStatus(e.target.value as HoardingElectricityPaymentStatus)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                    <option value="Partially Paid">Partially Paid</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Paid As On
                  </label>
                  <input
                    type="date"
                    disabled={formStatus === 'Pending'}
                    value={formStatus === 'Pending' ? '' : formPaidAsOn}
                    onChange={(e) => setFormPaidAsOn(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Settlement Mode
                  </label>
                  <select
                    value={formPaymentMode}
                    onChange={(e) => setFormPaymentMode(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                  >
                    {PAYMENT_MODES.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    UTR / Ref No
                  </label>
                  <input
                    type="text"
                    value={formPaymentRef}
                    onChange={(e) => setFormPaymentRef(e.target.value)}
                    placeholder="UTR / Cheque / Slip"
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Remarks / Notes
                </label>
                <input
                  type="text"
                  value={formRemarks}
                  onChange={(e) => setFormRemarks(e.target.value)}
                  placeholder="Field verification note, feeder detail, or payment remarks..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                <div className="text-xs text-slate-600">
                  Computed Expense:{' '}
                  <strong className="font-mono text-sm text-slate-900 tabular-nums">
                    ₹{resolvedFormAmount.toLocaleString('en-IN')}
                  </strong>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={formSaving}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-amber-400" />
                    {formSaving
                      ? 'Saving...'
                      : editingRecordId
                      ? 'Update Expense'
                      : 'Save Expense'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Monthly Statement A4 Preview Modal */}
      {showRegisterPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-6xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 print:hidden">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-600" />
                <span className="font-display text-sm font-bold text-slate-900">
                  Preview — Hoarding Electricity Expenses ({monthLabel})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportHoardingElectricityRegisterExcel(
                      buildExportRows(false),
                      selectedMonth
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Download Excel
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportHoardingElectricityRegisterPdf(
                      buildExportRows(false),
                      selectedMonth
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setShowRegisterPreview(false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" />
                  Close
                </button>
              </div>
            </div>

            <div className="overflow-y-auto bg-slate-100 p-5">
              <div className="mx-auto rounded-lg border border-slate-300 bg-white p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-900 px-5 py-4 text-white border-b-4 border-amber-400">
                  <div>
                    <div className="font-display text-base font-bold tracking-wide">
                      {FIRM_INFO.name}
                    </div>
                    <div className="text-[11px] text-slate-300">{FIRM_INFO.address}</div>
                    <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                      GSTIN: {FIRM_INFO.gstin} · Operations &amp; Electricity Maintenance
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-sm font-bold text-amber-300">
                      HOARDING ELECTRICITY EXPENSES
                    </div>
                    <div className="font-mono text-xs font-semibold text-white">
                      MONTH: {monthLabel.toUpperCase()}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
                  <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      Lumpsum Payment
                    </div>
                    <div className="font-mono font-bold text-slate-900">
                      ₹{summary.byMode['LUMPSUM PAYMENT'].amount.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      As Per Meter Reading
                    </div>
                    <div className="font-mono font-bold text-slate-900">
                      ₹{summary.byMode['AS PER METER READING'].amount.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      Own Bill Payment
                    </div>
                    <div className="font-mono font-bold text-slate-900">
                      ₹{summary.byMode['OWN BILL PAYMENT'].amount.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      Emergency Payment
                    </div>
                    <div className="font-mono font-bold text-red-700">
                      ₹{summary.byMode['EMERGENCY PAYMENT'].amount.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white text-[11px]">
                      <th className="border border-slate-700 px-2.5 py-2 text-center">SL</th>
                      <th className="border border-slate-700 px-2.5 py-2 text-left">Hoarding Code</th>
                      <th className="border border-slate-700 px-2.5 py-2 text-left">Mode</th>
                      <th className="border border-slate-700 px-2.5 py-2 text-left">
                        Reading / Bill / Lumpsum
                      </th>
                      <th className="border border-slate-700 px-2.5 py-2 text-right">Rate</th>
                      <th className="border border-slate-700 px-2.5 py-2 text-right">Amount (₹)</th>
                      <th className="border border-slate-700 px-2.5 py-2 text-center">Paid As On</th>
                    </tr>
                  </thead>
                  <tbody>
                    {buildExportRows(false).map((r, idx) => (
                      <tr key={`${r.siteCode}-${idx}`} className="even:bg-slate-50">
                        <td className="border border-slate-200 px-2.5 py-1.5 text-center font-mono">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5">
                          <div className="font-mono font-bold text-slate-900">
                            {r.siteCode} ({r.illuminationType})
                          </div>
                          <div className="text-[10px] text-slate-500">{r.siteLocation}</div>
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-800">
                          {r.mode}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-slate-700">
                          {r.mode === 'AS PER METER READING'
                            ? `Open: ${r.openingMeterReading ?? 0} → Close: ${
                                r.closingMeterReading ?? 0
                              } (${r.unitsConsumed ?? 0} Units)`
                            : r.mode === 'LUMPSUM PAYMENT'
                            ? 'Fixed Monthly Lumpsum'
                            : r.mode === 'OWN BILL PAYMENT'
                            ? `As Per Bill${r.billNo ? ` · ${r.billNo}` : ''}`
                            : r.mode === 'EMERGENCY PAYMENT'
                            ? r.remarks || 'Emergency Payment'
                            : 'Not Entered'}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono">
                          {r.mode === 'AS PER METER READING' && r.ratePerUnit !== undefined
                            ? `₹${Number(r.ratePerUnit).toLocaleString('en-IN')}`
                            : '—'}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono font-bold">
                          {r.amount > 0 ? `₹${r.amount.toLocaleString('en-IN')}` : '—'}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 text-center font-mono text-[11px]">
                          {r.paidAsOn
                            ? formatLedgerDdMmYyyy(r.paidAsOn).replace(/-/g, '.')
                            : r.paymentStatus}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 font-bold text-slate-900">
                      <td colSpan={5} className="border border-slate-300 px-2.5 py-2 text-right">
                        GRAND TOTAL ({monthLabel})
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-right font-mono">
                        ₹
                        {buildExportRows(false)
                          .reduce((s, r) => s + Number(r.amount || 0), 0)
                          .toLocaleString('en-IN')}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-center text-[11px]">
                        Paid ₹{summary.paidAmount.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Individual Electricity Voucher Preview Modal */}
      {previewVoucherRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 print:hidden">
              <span className="font-display text-sm font-bold text-slate-900">
                Voucher Preview — {previewVoucherRecord.entryNo}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportHoardingElectricityVoucherPdf(previewVoucherRecord)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download A4 PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewVoucherRecord(null)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" />
                  Close
                </button>
              </div>
            </div>

            <div className="overflow-y-auto bg-slate-100 p-5">
              <div className="rounded-lg border-2 border-slate-800 bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-900 px-4 py-3 text-white border-b-4 border-amber-400">
                  <div>
                    <div className="font-display text-sm font-bold">{FIRM_INFO.name}</div>
                    <div className="text-[10px] text-slate-300">{FIRM_INFO.address}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-amber-300">
                      HOARDING ELECTRICITY VOUCHER
                    </div>
                    <div className="font-mono text-[11px]">{previewVoucherRecord.entryNo}</div>
                  </div>
                </div>

                <table className="w-full border-collapse text-xs">
                  <tbody>
                    <tr className="border border-slate-200">
                      <td className="w-48 bg-slate-50 px-3 py-2 font-bold text-slate-700 border-r border-slate-200">
                        HOARDING CODE
                      </td>
                      <td className="px-3 py-2 font-mono font-bold text-slate-900">
                        {previewVoucherRecord.siteCode} ({previewVoucherRecord.illuminationType} ·{' '}
                        {previewVoucherRecord.ownership})
                      </td>
                    </tr>
                    <tr className="border border-slate-200">
                      <td className="bg-slate-50 px-3 py-2 font-bold text-slate-700 border-r border-slate-200">
                        LOCATION &amp; LANDLORD
                      </td>
                      <td className="px-3 py-2 text-slate-800">
                        {previewVoucherRecord.siteLocation}, {previewVoucherRecord.siteZone}
                        <div className="text-[11px] text-slate-500">
                          Landlord: {previewVoucherRecord.landlordName}
                          {previewVoucherRecord.consumerNo
                            ? ` · Consumer No: ${previewVoucherRecord.consumerNo}`
                            : ''}
                        </div>
                      </td>
                    </tr>
                    <tr className="border border-slate-200">
                      <td className="bg-slate-50 px-3 py-2 font-bold text-slate-700 border-r border-slate-200">
                        BILLING MONTH &amp; MODE
                      </td>
                      <td className="px-3 py-2 font-semibold text-slate-900">
                        {formatBillingMonthLabel(previewVoucherRecord.billingMonth)} ·{' '}
                        {previewVoucherRecord.mode}
                      </td>
                    </tr>
                    {previewVoucherRecord.mode === 'AS PER METER READING' && (
                      <tr className="border border-slate-200 bg-amber-50/40">
                        <td className="bg-amber-50 px-3 py-2 font-bold text-amber-950 border-r border-slate-200">
                          METER READING CALCULATION
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-900">
                          Opening: {previewVoucherRecord.openingMeterReading ?? 0} → Closing:{' '}
                          {previewVoucherRecord.closingMeterReading ?? 0} ={' '}
                          <strong>{previewVoucherRecord.unitsConsumed ?? 0} Units</strong> × ₹
                          {Number(previewVoucherRecord.ratePerUnit ?? 0).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    )}
                    {previewVoucherRecord.mode === 'OWN BILL PAYMENT' && (
                      <tr className="border border-slate-200">
                        <td className="bg-slate-50 px-3 py-2 font-bold text-slate-700 border-r border-slate-200">
                          BILL PARTICULARS
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-900">
                          Bill No: {previewVoucherRecord.billNo || 'As Per Bill'}
                          {previewVoucherRecord.billDate
                            ? ` · Date: ${formatLedgerDdMmYyyy(previewVoucherRecord.billDate)}`
                            : ''}
                        </td>
                      </tr>
                    )}
                    <tr className="border border-slate-200 bg-blue-50/50">
                      <td className="bg-blue-50 px-3 py-2.5 font-bold text-blue-950 border-r border-slate-200">
                        TOTAL AMOUNT
                      </td>
                      <td className="px-3 py-2.5 font-mono text-sm font-bold text-blue-950">
                        ₹{Number(previewVoucherRecord.amount || 0).toLocaleString('en-IN')}
                        <div className="font-sans text-[11px] font-medium text-slate-600">
                          ({numberToIndianWords(Math.round(Number(previewVoucherRecord.amount || 0)))})
                        </div>
                      </td>
                    </tr>
                    <tr className="border border-slate-200">
                      <td className="bg-slate-50 px-3 py-2 font-bold text-slate-700 border-r border-slate-200">
                        PAID AS ON &amp; STATUS
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-900">
                        {previewVoucherRecord.paymentStatus}
                        {previewVoucherRecord.paidAsOn
                          ? ` · Paid on ${formatLedgerDdMmYyyy(
                              previewVoucherRecord.paidAsOn
                            ).replace(/-/g, '.')}`
                          : ''}
                        {previewVoucherRecord.paymentMode
                          ? ` · ${previewVoucherRecord.paymentMode}`
                          : ''}
                        {previewVoucherRecord.paymentRef
                          ? ` (${previewVoucherRecord.paymentRef})`
                          : ''}
                      </td>
                    </tr>
                    <tr className="border border-slate-200">
                      <td className="bg-slate-50 px-3 py-2 font-bold text-slate-700 border-r border-slate-200">
                        REMARKS
                      </td>
                      <td className="px-3 py-2 text-slate-700">
                        {previewVoucherRecord.remarks || '—'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
