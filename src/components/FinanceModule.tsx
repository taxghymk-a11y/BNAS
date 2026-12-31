import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Lock,
  MinusCircle,
  Pencil,
  Printer,
  Receipt,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { sanitizeDownloadHref } from '../utils/siteAssets';
import {
  BookingRecord,
  ClientAdjustmentRecord,
  ClientAdjustmentType,
  EmployeeVoucherRecord,
  ExpenseRecord,
  MoneyReceiptRecord,
} from '../types';
import {
  buildClientBillWiseOutstanding,
  buildClientLedgerBreakup,
  exportBillWiseOutstandingReport,
  exportClientAdjustmentPdf,
  exportClientDetailsLedgerPdf,
  exportMoneyReceiptPdf,
  exportMonthlyVoucherSummary,
  exportOutstandingReport,
  exportTaxExpenseJournalPdf,
  exportTaxExpenseRegister,
  formatLedgerDdMmYyyy,
  numberToIndianWords,
} from '../utils/exporters';
import { ActualBillingSheet } from './ActualBillingSheet';
import {
  DepartmentTasksBanner,
  DepartmentTasksPanel,
} from './DepartmentTasksPanel';
import { GpsPhotoTool } from './GpsPhotoTool';
import { TotalLiabilityListPanel } from './TotalLiabilityListPanel';
import { BankBalanceReportPanel } from './BankBalanceReportPanel';
import { DashboardHeader } from './DashboardHeader';

type FinanceTab =
  | 'po-billing'
  | 'tax-expenses'
  | 'important-docs'
  | 'money-receipt'
  | 'tds-adjustment'
  | 'outstanding'
  | 'total-liability'
  | 'bank-balance'
  | 'voucher-summary'
  | 'gps-photo-tool'
  | 'dept-tasks';

export const FinanceModule: React.FC = () => {
  const {
    db,
    currentUser,
    superAdminAuth,
    requestSuperAdmin,
    apiRequest,
    refreshState,
    sectionTabs,
    setSectionTab,
  } = useApp();
  const tab = (sectionTabs.finance as FinanceTab) || 'po-billing';
  const setTab = (next: FinanceTab) => setSectionTab('finance', next);
  const [notice, setNotice] = useState<string | null>(null);

  // GMC & Other Tax Expense state
  const [taxSiteId, setTaxSiteId] = useState(db.inventory[0]?.id || '');
  const [taxHead, setTaxHead] = useState('GMC Tax');
  const [taxAmount, setTaxAmount] = useState('');
  const [taxDate, setTaxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [taxPeriodFrom, setTaxPeriodFrom] = useState('2026-04-01');
  const [taxPeriodTo, setTaxPeriodTo] = useState('2027-03-31');
  const [taxRemarks, setTaxRemarks] = useState('');
  const [taxRegisterView, setTaxRegisterView] = useState<'entries' | 'monthly'>('entries');
  const [taxMonthlySiteFilter, setTaxMonthlySiteFilter] = useState<string>('ALL');
  const [taxMonthlyMonthFilter, setTaxMonthlyMonthFilter] = useState<string>('ALL');
  const [expandedTaxExpenseIds, setExpandedTaxExpenseIds] = useState<Record<string, boolean>>({});
  const [previewTaxExpense, setPreviewTaxExpense] = useState<ExpenseRecord | null>(null);

  // Important Documents Vault state
  const [docCompany, setDocCompany] = useState('BNAS PRIVATE LIMITED');
  const [docName, setDocName] = useState('');
  const [docValidity, setDocValidity] = useState('2028-03-31');
  const [docLifetimeValidity, setDocLifetimeValidity] = useState(false);
  const [docFileName, setDocFileName] = useState('');
  const [docDataUrl, setDocDataUrl] = useState('');

  // Money Receipt state
  const [mrClientId, setMrClientId] = useState(
    db.masters.clients[0]?.id || ''
  );
  const [mrPurpose, setMrPurpose] = useState<'Against Bill' | 'On Account' | 'Advance'>(
    'Against Bill'
  );
  const [mrSelectedBills, setMrSelectedBills] = useState<
    {
      billId: string;
      billNo: string;
      amountReceived: string;
      tdsAndDeduction: string;
      markBillAsPaid: boolean;
    }[]
  >([]);
  const [mrManualBillNos, setMrManualBillNos] = useState('');
  const [mrShowManualInput, setMrShowManualInput] = useState(false);
  const [mrDate, setMrDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mrAmount, setMrAmount] = useState('');
  const [mrTds, setMrTds] = useState('0');
  const [mrMode, setMrMode] = useState('NEFT');
  const [mrBankName, setMrBankName] = useState('');
  const [mrRef, setMrRef] = useState('');
  const [mrInstrumentDate, setMrInstrumentDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [mrRemarks, setMrRemarks] = useState('');
  const [previewReceipt, setPreviewReceipt] = useState<MoneyReceiptRecord | null>(null);

  // TDS & Other Adjustment (Client Credit) state
  const [adjClientId, setAdjClientId] = useState(
    db.masters.clients[0]?.id || ''
  );
  const [adjType, setAdjType] = useState<ClientAdjustmentType>('TDS Deduction');
  const [adjPurpose, setAdjPurpose] = useState<'Against Bill' | 'On Account'>('Against Bill');
  const [adjBillId, setAdjBillId] = useState('');
  const [adjBillNo, setAdjBillNo] = useState('');
  const [adjBillEntryMode, setAdjBillEntryMode] = useState<'select' | 'manual'>('select');
  const [adjMarkBillAsPaid, setAdjMarkBillAsPaid] = useState(false);
  const [adjDate, setAdjDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [adjAmount, setAdjAmount] = useState('');
  const [adjSectionOrRef, setAdjSectionOrRef] = useState('');
  const [adjVendorName, setAdjVendorName] = useState('');
  const [adjVendorBillNo, setAdjVendorBillNo] = useState('');
  const [adjVendorBillDate, setAdjVendorBillDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [adjRemarks, setAdjRemarks] = useState('');
  const [adjSearch, setAdjSearch] = useState('');
  const [adjFilterClientId, setAdjFilterClientId] = useState<string>('ALL');
  const [adjSubmitting, setAdjSubmitting] = useState(false);
  const [previewAdjustment, setPreviewAdjustment] = useState<ClientAdjustmentRecord | null>(null);

  // PO & Booking Billing Comparison & Client Outstanding Ledger state
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [ledgerAsOnDate, setLedgerAsOnDate] = useState<string>(todayIso);
  const [ledgerDateError, setLedgerDateError] = useState<string | null>(null);
  const [ledgerViewClientId, setLedgerViewClientId] = useState<string | null>(null);
  const [ledgerModalTab, setLedgerModalTab] = useState<'ledger' | 'billwise'>('ledger');
  const [ledgerModalBillFilter, setLedgerModalBillFilter] = useState<'ALL' | 'PENDING' | 'PAID'>('ALL');
  const [showLedgerVendorAdjForm, setShowLedgerVendorAdjForm] = useState(false);
  const [ledgerVendorName, setLedgerVendorName] = useState('');
  const [ledgerVendorBillNo, setLedgerVendorBillNo] = useState('');
  const [ledgerVendorBillDate, setLedgerVendorBillDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [ledgerVendorAdjDate, setLedgerVendorAdjDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [ledgerVendorAdjAmount, setLedgerVendorAdjAmount] = useState('');
  const [ledgerVendorAdjPurpose, setLedgerVendorAdjPurpose] = useState<'On Account' | 'Against Bill'>('On Account');
  const [ledgerVendorAdjBillId, setLedgerVendorAdjBillId] = useState('');
  const [ledgerVendorAdjBillNo, setLedgerVendorAdjBillNo] = useState('');
  const [ledgerVendorAdjMarkPaid, setLedgerVendorAdjMarkPaid] = useState(false);
  const [ledgerVendorAdjRemarks, setLedgerVendorAdjRemarks] = useState('');
  const [ledgerVendorAdjSubmitting, setLedgerVendorAdjSubmitting] = useState(false);
  const [outstandingViewMode, setOutstandingViewMode] = useState<'summary' | 'bill-wise'>('summary');
  const [expandedBillClientIds, setExpandedBillClientIds] = useState<Record<string, boolean>>({});
  const [billWiseClientFilter, setBillWiseClientFilter] = useState<string>('ALL');
  const [billWiseStatusFilter, setBillWiseStatusFilter] = useState<'ALL' | 'PENDING' | 'PAID'>('ALL');

  // Super Admin Opening Balance with Date modal state
  const [openingModalClientId, setOpeningModalClientId] = useState<string | null>(null);
  const [openingAmountInput, setOpeningAmountInput] = useState<string>('0');
  const [openingDateInput, setOpeningDateInput] = useState<string>('2026-04-01');
  const [openingAdminAuth, setOpeningAdminAuth] = useState<{
    userId: string;
    password: string;
  } | null>(null);
  const [openingSaving, setOpeningSaving] = useState(false);
  const [openingError, setOpeningError] = useState<string | null>(null);

  const openOpeningBalanceModal = (clientId?: string, forceAdminPrompt = true) => {
    const target =
      db.masters.clients.find((c) => c.id === clientId) || db.masters.clients[0];
    if (!target) return;
    const isTargetLocked = target.openingBalanceLocked !== false;
    requestSuperAdmin((auth) => {
      setOpeningAdminAuth(auth);
      setOpeningModalClientId(target.id);
      setOpeningAmountInput(String(target.openingBalanceAsOn010426 ?? 0));
      setOpeningDateInput(target.openingBalanceDate?.trim() || '2026-04-01');
      setOpeningError(null);
    }, forceAdminPrompt || isTargetLocked);
  };

  const handleToggleOpeningLock = (
    client: { id: string; name: string },
    lock: boolean
  ) => {
    requestSuperAdmin(async (auth) => {
      try {
        await apiRequest(
          `/api/masters/clients/${client.id}/opening-balance`,
          'PATCH',
          {
            lockOnly: true,
            lock,
            actor: currentUser.name,
          },
          auth
        );
        setNotice(
          lock
            ? `Locked Opening Balance for ${client.name}. Super Admin verification is now required to modify.`
            : `Unlocked Opening Balance for ${client.name}.`
        );
      } catch (err) {
        setNotice(
          err instanceof Error ? err.message : 'Failed to update Opening Balance lock.'
        );
      }
    }, !lock);
  };

  const handleOpeningModalClientSwitch = (nextClientId: string) => {
    const target = db.masters.clients.find((c) => c.id === nextClientId);
    setOpeningModalClientId(nextClientId);
    if (target) {
      setOpeningAmountInput(String(target.openingBalanceAsOn010426 ?? 0));
      setOpeningDateInput(target.openingBalanceDate?.trim() || '2026-04-01');
    }
    setOpeningError(null);
  };

  const saveOpeningBalanceWithLock = async (lockAfterSave: boolean) => {
    if (!openingModalClientId) return;
    const numericAmt = Number(openingAmountInput);
    if (openingAmountInput.trim() === '' || !Number.isFinite(numericAmt)) {
      setOpeningError('Please enter a valid Opening Balance amount.');
      return;
    }
    if (!openingDateInput.trim()) {
      setOpeningError('Opening Balance Date is required.');
      return;
    }
    const targetClient = db.masters.clients.find((c) => c.id === openingModalClientId);
    setOpeningSaving(true);
    setOpeningError(null);
    try {
      await apiRequest(
        `/api/masters/clients/${openingModalClientId}/opening-balance`,
        'PATCH',
        {
          openingBalance: numericAmt,
          openingBalanceDate: openingDateInput.trim(),
          lock: lockAfterSave,
          actor: currentUser.name,
        },
        openingAdminAuth || superAdminAuth || undefined
      );
      setNotice(
        `Opening Balance ${lockAfterSave ? 'updated & locked' : 'updated (unlocked)'} for ${targetClient?.name || 'client'} to ₹${numericAmt.toLocaleString('en-IN')} as on ${formatLedgerDdMmYyyy(openingDateInput.trim())}.`
      );
      setOpeningModalClientId(null);
      setOpeningAdminAuth(null);
    } catch (err) {
      setOpeningError(
        err instanceof Error ? err.message : 'Failed to update Opening Balance.'
      );
    } finally {
      setOpeningSaving(false);
    }
  };

  const handleSaveOpeningBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveOpeningBalanceWithLock(true);
  };

  const clientAdjustmentsList = db.clientAdjustments || [];

  const vendorNameSuggestions = useMemo(() => {
    const names = new Set<string>();
    for (const h of db.masters.hiredAgencies || []) {
      if (h?.trim()) names.add(h.trim());
    }
    for (const hr of db.masters.hiredAgencyRecords || []) {
      if (hr?.name?.trim()) names.add(hr.name.trim());
    }
    for (const w of db.masters.workers || []) {
      if (w?.name?.trim()) names.add(w.name.trim());
    }
    for (const l of db.masters.landlords || []) {
      if (l?.name?.trim()) names.add(l.name.trim());
    }
    for (const sheet of db.liabilitySheets || []) {
      for (const item of sheet.items || []) {
        if (item?.partyName?.trim()) names.add(item.partyName.trim());
      }
    }
    for (const adj of clientAdjustmentsList) {
      if (adj?.vendorName?.trim()) names.add(adj.vendorName.trim());
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [
    db.masters.hiredAgencies,
    db.masters.hiredAgencyRecords,
    db.masters.workers,
    db.masters.landlords,
    db.liabilitySheets,
    clientAdjustmentsList,
  ]);

  const outstandingRows = useMemo(() => {
    const cutoff = ledgerAsOnDate.trim() || todayIso;
    return db.masters.clients.map((c) => {
      const ledger = buildClientLedgerBreakup(
        c,
        db.actualBillings,
        db.moneyReceipts,
        cutoff,
        clientAdjustmentsList
      );
      const billWise = buildClientBillWiseOutstanding(
        c,
        db.actualBillings,
        db.moneyReceipts,
        cutoff,
        clientAdjustmentsList
      );
      return {
        client: c,
        opening: ledger.opening,
        openingDate: ledger.openingDate,
        openingDateFormatted: ledger.openingDateFormatted,
        openingLocked: c.openingBalanceLocked !== false,
        actualBilling: ledger.totalBilling,
        receiptTotal: ledger.totalReceipt,
        tdsTotal: ledger.totalTds,
        vendorBillAdjTotal: ledger.totalVendorBillAdj,
        totalReceivable: ledger.closingBalance,
        billWise,
      };
    });
  }, [
    db.masters.clients,
    db.actualBillings,
    db.moneyReceipts,
    clientAdjustmentsList,
    ledgerAsOnDate,
    todayIso,
  ]);

  const filteredBillWiseItems = useMemo(() => {
    return outstandingRows
      .filter((r) => billWiseClientFilter === 'ALL' || r.client.id === billWiseClientFilter)
      .flatMap((r) => r.billWise.bills)
      .filter((b) => {
        if (billWiseStatusFilter === 'PAID') return b.status === 'Paid';
        if (billWiseStatusFilter === 'PENDING') return b.status !== 'Paid';
        return true;
      });
  }, [outstandingRows, billWiseClientFilter, billWiseStatusFilter]);

  const openMoneyReceiptForBill = (
    clientId: string,
    billId: string,
    billNo: string,
    pendingAmount: number
  ) => {
    const roundedPending = pendingAmount > 0 ? String(Math.round(pendingAmount)) : '';
    setMrClientId(clientId);
    setMrPurpose('Against Bill');
    setMrSelectedBills([
      {
        billId,
        billNo,
        amountReceived: roundedPending,
        tdsAndDeduction: '0',
        markBillAsPaid: true,
      },
    ]);
    setMrManualBillNos('');
    setMrShowManualInput(false);
    setMrAmount(roundedPending);
    setMrTds('0');
    setTab('money-receipt');
    setNotice(`Ready to issue Money Receipt against Bill ${billNo}.`);
  };

  const openAdjustmentForBill = (
    clientId: string,
    billId: string,
    billNo: string,
    pendingAmount: number
  ) => {
    setAdjClientId(clientId);
    setAdjType('TDS Deduction');
    setAdjPurpose('Against Bill');
    setAdjBillEntryMode('select');
    setAdjBillId(billId);
    setAdjBillNo(billNo);
    setAdjAmount(pendingAmount > 0 ? String(Math.round(pendingAmount)) : '');
    setAdjMarkBillAsPaid(true);
    setTab('tds-adjustment');
    setNotice(`Ready to post TDS & Other Adjustment credit against Bill ${billNo}.`);
  };

  const totalReceivableSum = outstandingRows.reduce(
    (s, r) => s + r.totalReceivable,
    0
  );

  const selectedLedgerClient = useMemo(
    () => db.masters.clients.find((c) => c.id === ledgerViewClientId) || null,
    [db.masters.clients, ledgerViewClientId]
  );

  const selectedClientLedger = useMemo(() => {
    if (!selectedLedgerClient || !ledgerAsOnDate.trim()) return null;
    return buildClientLedgerBreakup(
      selectedLedgerClient,
      db.actualBillings,
      db.moneyReceipts,
      ledgerAsOnDate,
      clientAdjustmentsList
    );
  }, [
    selectedLedgerClient,
    db.actualBillings,
    db.moneyReceipts,
    clientAdjustmentsList,
    ledgerAsOnDate,
  ]);

  const selectedClientBillWise = useMemo(() => {
    if (!selectedLedgerClient || !ledgerAsOnDate.trim()) return null;
    return buildClientBillWiseOutstanding(
      selectedLedgerClient,
      db.actualBillings,
      db.moneyReceipts,
      ledgerAsOnDate,
      clientAdjustmentsList
    );
  }, [
    selectedLedgerClient,
    db.actualBillings,
    db.moneyReceipts,
    clientAdjustmentsList,
    ledgerAsOnDate,
  ]);

  const selectedClientBillStatusMap = useMemo(() => {
    const map = new Map<string, { status: 'Paid' | 'Part Paid' | 'Unpaid'; pendingAmount: number }>();
    if (!selectedClientBillWise) return map;
    for (const b of selectedClientBillWise.bills) {
      map.set(b.billNo.trim().toUpperCase(), {
        status: b.status,
        pendingAmount: b.pendingAmount,
      });
    }
    return map;
  }, [selectedClientBillWise]);
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingClientFilter, setBookingClientFilter] = useState<string>('ALL');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<string>('ALL');
  const [activeBillBookingId, setActiveBillBookingId] = useState<string | null>(null);
  const [billScope, setBillScope] = useState<string>('ALL_UNBILLED');
  const [billNoInput, setBillNoInput] = useState('');
  const [billDateInput, setBillDateInput] = useState(todayIso);
  const [billPeriodFrom, setBillPeriodFrom] = useState(todayIso);
  const [billPeriodTo, setBillPeriodTo] = useState(todayIso);
  const [billBaseInput, setBillBaseInput] = useState('');
  const [billApplyGst, setBillApplyGst] = useState(true);
  const [bookingBillError, setBookingBillError] = useState<string | null>(null);
  const [selectedBookingRefId, setSelectedBookingRefId] = useState<string>('ALL');

  const suggestNextBillNo = useMemo(() => {
    let maxSeq = 122;
    for (const ab of db.actualBillings) {
      const m = ab.billNo.match(/(\d+)$/);
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
    }
    return `BNAS/26-27/${String(maxSeq + 1).padStart(4, '0')}`;
  }, [db.actualBillings]);

  const bookingClientOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string; count: number }>();
    for (const b of db.bookings) {
      const key = b.clientId || b.clientName;
      const cur = map.get(key) || { id: key, name: b.clientName, count: 0 };
      cur.count += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [db.bookings]);

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return db.bookings.filter((b) => {
      if (
        bookingClientFilter !== 'ALL' &&
        (b.clientId || b.clientName) !== bookingClientFilter
      ) {
        return false;
      }
      const bBills = db.actualBillings.filter(
        (ab) => ab.bookingId === b.id || ab.bookingNo === b.bookingNo
      );
      const bBilledTotal = bBills.reduce((s, ab) => s + ab.totalBillAmount, 0);
      const bDiff = b.totalAmount - bBilledTotal;

      if (bookingStatusFilter !== 'ALL') {
        if (bookingStatusFilter === 'WITH_DIFF') {
          if (bDiff === 0) return false;
        } else if (bookingStatusFilter === 'MATCHED') {
          if (bDiff !== 0) return false;
        } else if (bookingStatusFilter === 'Cancelled') {
          if (b.status !== 'Cancelled') return false;
        } else if (
          b.billingStatus !== bookingStatusFilter &&
          b.status !== bookingStatusFilter
        ) {
          return false;
        }
      }
      if (!q) return true;
      const siteText = b.lineItems
        .map((li) => `${li.siteCode} ${li.siteLocation} ${li.revenueHead}`)
        .join(' ');
      return `${b.clientName} ${b.bookingNo} ${b.campaignName} ${b.billingMode} ${siteText}`
        .toLowerCase()
        .includes(q);
    });
  }, [db.bookings, db.actualBillings, bookingSearch, bookingClientFilter, bookingStatusFilter]);

  const getBookingBills = (b: BookingRecord) =>
    db.actualBillings.filter((ab) => ab.bookingId === b.id || ab.bookingNo === b.bookingNo);

  const findMatchedLineForBill = (
    b: BookingRecord,
    ab: (typeof db.actualBillings)[number]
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

  const getLineBills = (
    b: BookingRecord,
    li: BookingRecord['lineItems'][number],
    bookingBills: typeof db.actualBillings
  ) => bookingBills.filter((ab) => findMatchedLineForBill(b, ab)?.id === li.id);

  const selectBookingForRowWiseBilling = (bookingId: string) => {
    setSelectedBookingRefId(bookingId);
    if (bookingId !== 'ALL') {
      setActiveBillBookingId(null);
    }
  };

  const openBookingBillingForm = (
    b: BookingRecord,
    targetLineOrSiteId?: string
  ) => {
    const bookingBills = getBookingBills(b);
    const chosenLine =
      (targetLineOrSiteId
        ? b.lineItems.find(
            (li) => li.id === targetLineOrSiteId || li.siteId === targetLineOrSiteId
          )
        : undefined) ||
      b.lineItems.find((li) => {
        const lineBilled = getLineBills(b, li, bookingBills).reduce(
          (s, ab) => s + ab.baseAmount,
          0
        );
        return li.amount - lineBilled > 0;
      }) ||
      b.lineItems[0];

    setActiveBillBookingId(b.id);
    setBookingBillError(null);
    setBillNoInput(suggestNextBillNo);
    setBillDateInput(todayIso);
    setBillApplyGst(b.applyGst18);

    if (chosenLine) {
      const lineBilledBase = getLineBills(b, chosenLine, bookingBills).reduce(
        (s, ab) => s + ab.baseAmount,
        0
      );
      const remainingBase = Math.max(0, chosenLine.amount - lineBilledBase);
      setBillScope(chosenLine.id);
      setBillPeriodFrom(chosenLine.periodFrom || todayIso);
      setBillPeriodTo(chosenLine.periodTo || todayIso);
      setBillBaseInput(String(remainingBase > 0 ? remainingBase : chosenLine.amount));
    } else {
      setBillScope('CONSOLIDATED');
      setBillPeriodFrom(todayIso);
      setBillPeriodTo(todayIso);
      const totalBilledBase = bookingBills.reduce((s, ab) => s + ab.baseAmount, 0);
      setBillBaseInput(String(Math.max(0, b.subtotal - totalBilledBase) || b.subtotal));
    }
  };

  // Monthly Approved Voucher Summary state (defaults to current month)
  const currentMonthIso = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const [voucherMonth, setVoucherMonth] = useState(currentMonthIso);
  const [voucherModeFilter, setVoucherModeFilter] = useState<'ALL' | 'Cash' | 'Bank'>('ALL');
  const [voucherSearch, setVoucherSearch] = useState('');

  const isCashVoucher = (v: EmployeeVoucherRecord) => v.paymentMode === 'Cash';

  const monthlyApprovedVouchers = useMemo(() => {
    return (db.employeeVouchers || [])
      .filter(
        (v) =>
          (v.status === 'Approved' || v.status === 'Paid') &&
          v.voucherDate.startsWith(voucherMonth)
      )
      .sort(
        (a, b) =>
          a.voucherDate.localeCompare(b.voucherDate) ||
          a.voucherNo.localeCompare(b.voucherNo)
      );
  }, [db.employeeVouchers, voucherMonth]);

  const filteredMonthlyVouchers = useMemo(() => {
    const q = voucherSearch.trim().toLowerCase();
    return monthlyApprovedVouchers.filter((v) => {
      if (voucherModeFilter === 'Cash' && !isCashVoucher(v)) return false;
      if (voucherModeFilter === 'Bank' && isCashVoucher(v)) return false;
      if (!q) return true;
      return `${v.voucherNo} ${v.payeeName} ${v.employeeName} ${v.expenseHead || ''} ${
        v.narration || ''
      } ${v.bankRefNo || ''} ${v.paymentMode} ${v.bankMode || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [monthlyApprovedVouchers, voucherModeFilter, voucherSearch]);

  const voucherSummary = useMemo(() => {
    const cashList = monthlyApprovedVouchers.filter(isCashVoucher);
    const bankList = monthlyApprovedVouchers.filter((v) => !isCashVoucher(v));
    const cashTotal = cashList.reduce((s, v) => s + v.totalAmount, 0);
    const bankTotal = bankList.reduce((s, v) => s + v.totalAmount, 0);
    const grandTotal = cashTotal + bankTotal;
    const paidTotal = monthlyApprovedVouchers
      .filter((v) => v.status === 'Paid')
      .reduce((s, v) => s + v.totalAmount, 0);
    const approvedAwaitingPayTotal = monthlyApprovedVouchers
      .filter((v) => v.status === 'Approved')
      .reduce((s, v) => s + v.totalAmount, 0);

    const headMap = new Map<
      string,
      {
        head: string;
        cashCount: number;
        cashAmount: number;
        bankCount: number;
        bankAmount: number;
      }
    >();
    for (const v of monthlyApprovedVouchers) {
      const head = v.expenseHead || 'General Expenses';
      const cur = headMap.get(head) || {
        head,
        cashCount: 0,
        cashAmount: 0,
        bankCount: 0,
        bankAmount: 0,
      };
      if (isCashVoucher(v)) {
        cur.cashCount += 1;
        cur.cashAmount += v.totalAmount;
      } else {
        cur.bankCount += 1;
        cur.bankAmount += v.totalAmount;
      }
      headMap.set(head, cur);
    }
    const byExpenseHead = Array.from(headMap.values()).sort(
      (a, b) => b.cashAmount + b.bankAmount - (a.cashAmount + a.bankAmount)
    );

    return {
      cashCount: cashList.length,
      cashTotal,
      bankCount: bankList.length,
      bankTotal,
      totalCount: monthlyApprovedVouchers.length,
      grandTotal,
      paidTotal,
      approvedAwaitingPayTotal,
      byExpenseHead,
    };
  }, [monthlyApprovedVouchers]);

  const voucherMonthLabel = useMemo(() => {
    const [yr, mo] = voucherMonth.split('-').map(Number);
    if (!yr || !mo) return voucherMonth;
    return new Date(yr, mo - 1, 1).toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
    });
  }, [voucherMonth]);

  const financeOpenTasksCount = db.tasks.filter(
    (tk) => tk.department === 'Finance' && tk.status !== 'Done'
  ).length;
  const latestLiabilityPayable = useMemo(() => {
    const sorted = [...(db.liabilitySheets || [])].sort((a, b) =>
      (b.asOnDate || '').localeCompare(a.asOnDate || '')
    );
    const latest = sorted[0];
    if (!latest) return 0;
    return latest.items.reduce((s, it) => s + (Number(it.amountPayable) || 0), 0);
  }, [db.liabilitySheets]);

  return (
    <div className="space-y-6">
      <DashboardHeader
        title="Finance Dashboard"
        subtitle="PO billing advice, GMC & municipal taxes, document vault, money receipts, client outstanding, total liability list & voucher summary"
        metrics={[
          {
            label: 'Actual Bills',
            value: String(db.actualBillings.length),
          },
          {
            label: 'Money Receipts',
            value: String(db.moneyReceipts.length),
            tone: 'emerald',
          },
          {
            label: 'Total Liabilities',
            value: `₹${latestLiabilityPayable.toLocaleString('en-IN', {
              maximumFractionDigits: 0,
            })}`,
            tone: 'blue',
          },
          {
            label: 'Open Tasks',
            value: String(financeOpenTasksCount),
            tone: financeOpenTasksCount > 0 ? 'amber' : 'default',
          },
        ]}
        activeTab={tab}
        onTabChange={(id) => setTab(id as FinanceTab)}
        tabs={[
          { id: 'po-billing', label: 'PO for Billing' },
          { id: 'tax-expenses', label: 'GMC & Other Tax' },
          { id: 'important-docs', label: 'Important Docs' },
          { id: 'money-receipt', label: 'Money Receipt' },
          { id: 'tds-adjustment', label: 'TDS & Other Adjustment' },
          { id: 'outstanding', label: 'Outstanding Report' },
          { id: 'total-liability', label: 'Total Liability List' },
          { id: 'bank-balance', label: 'Bank Balance Report' },
          { id: 'voucher-summary', label: 'Monthly Voucher Summary' },
          { id: 'gps-photo-tool', label: 'GPS Photo Tool' },
          {
            id: 'dept-tasks',
            label: 'To-Do Tasks',
            meta: financeOpenTasksCount > 0 ? financeOpenTasksCount : undefined,
          },
        ]}
      />

      {tab !== 'dept-tasks' && (
        <DepartmentTasksBanner
          department="Finance"
          onOpenTasks={() => setTab('dept-tasks')}
        />
      )}

      {notice && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* 1. Client Bookings (Frozen Details) & Billing Amount */}
      {tab === 'po-billing' && (
        <div className="space-y-5">
          {selectedBookingRefId !== 'ALL' ? (
            <ActualBillingSheet
              initialBookingId={
                selectedBookingRefId === 'NEW_ENTRY' ? undefined : selectedBookingRefId
              }
              onNotice={setNotice}
              onBackToOverview={() => selectBookingForRowWiseBilling('ALL')}
              showRegister={true}
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Client Bookings &amp; Billing Comparison ({filteredBookings.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Client Name first, Frozen Booking Details, Right-Side Actual Billing &amp; Difference — or open Step 1–4 Actual Billing Entry
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => selectBookingForRowWiseBilling('NEW_ENTRY')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    Actual Billing Entry (Step 1–4)
                  </button>
                  <select
                    value={bookingClientFilter}
                    onChange={(e) => setBookingClientFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                  >
                    <option value="ALL">All Clients ({db.bookings.length})</option>
                    {bookingClientOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.count})
                      </option>
                    ))}
                  </select>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={bookingSearch}
                      onChange={(e) => setBookingSearch(e.target.value)}
                      placeholder="Search client, booking, site..."
                      className="rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                  <select
                    value={bookingStatusFilter}
                    onChange={(e) => setBookingStatusFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="WITH_DIFF">Has Difference (Pending / Excess)</option>
                    <option value="MATCHED">Matched (₹0 Difference)</option>
                    <option value="Pending Billing">Pending Billing</option>
                    <option value="Billed">Billed</option>
                    <option value="Settled">Settled</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
              </div>



            {/* Portfolio Totals Bar */}
            {(() => {
              const portfolioBookedBase = filteredBookings.reduce((s, b) => s + b.subtotal, 0);
              const portfolioBooked = filteredBookings.reduce((s, b) => s + b.totalAmount, 0);
              const portfolioBilledBase = filteredBookings.reduce(
                (s, b) => s + getBookingBills(b).reduce((bs, ab) => bs + ab.baseAmount, 0),
                0
              );
              const portfolioBilled = filteredBookings.reduce(
                (s, b) => s + getBookingBills(b).reduce((bs, ab) => bs + ab.totalBillAmount, 0),
                0
              );
              const portfolioDiff = portfolioBooked - portfolioBilled;
              const portfolioBaseDiff = portfolioBookedBase - portfolioBilledBase;
              return (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                      <Lock className="h-3 w-3 text-slate-400" />
                      Frozen Booking Total ({filteredBookings.length} booking
                      {filteredBookings.length === 1 ? '' : 's'})
                    </div>
                    <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                      ₹{portfolioBooked.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                      Base ₹{portfolioBookedBase.toLocaleString('en-IN')} · GST ₹
                      {(portfolioBooked - portfolioBookedBase).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
                    <div className="text-[11px] font-medium text-blue-800">
                      Right Side: Total Actual Billing
                    </div>
                    <div className="mt-1 font-mono text-lg font-bold text-blue-900 tabular-nums">
                      ₹{portfolioBilled.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[11px] font-mono text-blue-700 tabular-nums">
                      Base ₹{portfolioBilledBase.toLocaleString('en-IN')} · GST ₹
                      {(portfolioBilled - portfolioBilledBase).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                    <div className="text-[11px] font-medium text-amber-800">
                      Difference (Booking − Actual Billing)
                    </div>
                    <div className="mt-1 font-mono text-lg font-bold text-amber-900 tabular-nums">
                      {portfolioDiff === 0
                        ? '₹0 (Matched)'
                        : portfolioDiff > 0
                        ? `₹${portfolioDiff.toLocaleString('en-IN')} Pending`
                        : `-₹${Math.abs(portfolioDiff).toLocaleString('en-IN')} Excess`}
                    </div>
                    <div className="text-[11px] font-mono text-amber-800 tabular-nums">
                      Base Difference: {portfolioBaseDiff >= 0 ? '' : '-'}₹
                      {Math.abs(portfolioBaseDiff).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              );
            })()}

            {filteredBookings.length === 0 ? (
              <div className="rounded-lg border border-slate-200 px-4 py-8 text-center text-xs text-slate-500">
                No bookings match the selected filter.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="border-b-2 border-slate-300 text-[11px] font-bold uppercase tracking-wide">
                    <tr className="border-b border-slate-200 bg-slate-100 text-[10px] text-slate-600">
                      <th className="px-3.5 py-2 border-r border-slate-200 bg-white text-slate-700">
                        Client
                      </th>
                      <th
                        colSpan={2}
                        className="px-3.5 py-2 border-r-2 border-slate-300 bg-slate-100 text-slate-700"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Lock className="h-3 w-3 text-slate-500" />
                          Left Side: Booking Details (Frozen from Marketing)
                        </span>
                      </th>
                      <th
                        colSpan={4}
                        className="px-3.5 py-2 bg-blue-50/90 text-blue-900"
                      >
                        Right Side: Actual Billing &amp; Difference Comparison
                      </th>
                    </tr>
                    <tr className="bg-slate-50 text-slate-700">
                      <th className="px-3.5 py-2.5 border-r border-slate-200 bg-white min-w-[190px]">
                        Name of the Client
                      </th>
                      <th className="px-3.5 py-2.5 bg-slate-100/80 border-r border-slate-200 min-w-[270px]">
                        SL · Site · Revenue Head · Period · Sq Ft · Rate · Days (Frozen)
                      </th>
                      <th className="px-3.5 py-2.5 bg-slate-100/80 border-r-2 border-slate-300 text-right min-w-[135px]">
                        Booked Amt (₹)
                      </th>
                      <th className="px-3.5 py-2.5 bg-blue-50/70 border-r border-slate-200 min-w-[155px] text-blue-900">
                        Actual Billing Period
                      </th>
                      <th className="px-3.5 py-2.5 bg-blue-50/70 border-r border-slate-200 text-right min-w-[180px] text-blue-900">
                        Actual Billing (₹)
                      </th>
                      <th className="px-3.5 py-2.5 bg-amber-50/50 border-r border-slate-200 text-right min-w-[140px] text-amber-900">
                        Difference (₹)
                      </th>
                      <th className="px-3.5 py-2.5 bg-white text-right min-w-[155px]">
                        Status &amp; Action
                      </th>
                    </tr>
                  </thead>

                  {filteredBookings.map((b) => {
                    const bookingBills = getBookingBills(b);
                    const billedBaseTotal = bookingBills.reduce((s, ab) => s + ab.baseAmount, 0);
                    const billedGstTotal = bookingBills.reduce((s, ab) => s + ab.gstAmount, 0);
                    const billedTotal = bookingBills.reduce((s, ab) => s + ab.totalBillAmount, 0);
                    const bookingBaseDiff = b.subtotal - billedBaseTotal;
                    const bookingVariance = b.totalAmount - billedTotal;
                    const isBillingOpen = activeBillBookingId === b.id;

                    const combinedOrExtraBills = bookingBills.filter(
                      (ab) => !findMatchedLineForBill(b, ab)
                    );
                    const hasCombinedBills = combinedOrExtraBills.length > 0;

                    const unbilledLines = b.lineItems.filter((li) => {
                      const lineBilledBase = getLineBills(b, li, bookingBills).reduce(
                        (s, ab) => s + ab.baseAmount,
                        0
                      );
                      return li.amount - lineBilledBase > 0;
                    });

                    const selectedLine = b.lineItems.find((li) => li.id === billScope);
                    const batchBaseSum = unbilledLines.reduce((s, li) => {
                      const billed = getLineBills(b, li, bookingBills).reduce(
                        (bs, ab) => bs + ab.baseAmount,
                        0
                      );
                      return s + Math.max(0, li.amount - billed);
                    }, 0);
                    const activeBaseNum =
                      billScope === 'ALL_UNBILLED' ? batchBaseSum : Number(billBaseInput || 0);
                    const activeGstNum = billApplyGst ? Math.round(activeBaseNum * 0.18) : 0;

                    const siteRowCount =
                      Math.max(1, b.lineItems.length) + combinedOrExtraBills.length;
                    const showBookingSubtotal =
                      b.lineItems.length > 1 || combinedOrExtraBills.length > 0;
                    const clientSpanRows = siteRowCount + (showBookingSubtotal ? 1 : 0);

                    const renderClientCell = () => (
                      <td
                        rowSpan={clientSpanRows}
                        className="px-3.5 py-3 align-top border-r border-slate-200 bg-white"
                      >
                        <div className="text-sm font-bold text-slate-900 leading-snug">
                          {b.clientName}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <button
                            type="button"
                            onClick={() => selectBookingForRowWiseBilling(b.id)}
                            className="font-mono font-bold text-blue-700 hover:underline"
                          >
                            {b.bookingNo}
                          </button>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span
                            className={`font-semibold ${
                              b.status === 'Cancelled'
                                ? 'text-red-700'
                                : b.status === 'Confirmed' || b.status === 'Sent to Execution'
                                ? 'text-emerald-700'
                                : 'text-slate-600'
                            }`}
                          >
                            {b.status}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-600">{b.campaignName}</div>
                        <div className="mt-1.5 space-y-0.5 text-[10px] text-slate-500">
                          <div>Mode: {b.billingMode}</div>
                          <div>
                            PO:{' '}
                            {b.attachedDetailsDataUrl ? (
                              <a
                                href={sanitizeDownloadHref(b.attachedDetailsDataUrl)}
                                download={b.attachedDetailsName || `${b.bookingNo}_PO`}
                                className="font-mono text-blue-700 underline"
                              >
                                {b.attachedDetailsName || 'Download PO'}
                              </a>
                            ) : (
                              <span className="font-mono">
                                {b.attachedDetailsName || 'Pending upload'}
                              </span>
                            )}
                          </div>
                          {b.remarks && (
                            <div className="text-slate-400">Notes: {b.remarks}</div>
                          )}
                          {b.extendedTo && b.status !== 'Cancelled' && (
                            <div className="font-medium text-emerald-700">
                              Ext to: {b.extendedTo}
                            </div>
                          )}
                        </div>
                      </td>
                    );

                    const renderActionCell = () => (
                      <td
                        rowSpan={clientSpanRows}
                        className="px-3.5 py-3 align-top text-right bg-white"
                      >
                        <div className="flex flex-col items-end gap-2">
                          <select
                            value={b.billingStatus}
                            onChange={(e) =>
                              apiRequest(`/api/bookings/${b.id}/billing-advice`, 'PATCH', {
                                billingStatus: e.target.value,
                                actor: currentUser.name,
                              })
                            }
                            className="w-full max-w-[145px] rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-medium"
                          >
                            <option value="Pending Billing">Pending Billing</option>
                            <option value="Billed">Billed</option>
                            <option value="Settled">Settled</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => selectBookingForRowWiseBilling(b.id)}
                            className="inline-flex w-full max-w-[145px] items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            Row-Wise Billing
                          </button>
                          <button
                            type="button"
                            onClick={() => openBookingBillingForm(b)}
                            className="inline-flex w-full max-w-[145px] items-center justify-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                          >
                            Quick Bill Modal
                          </button>
                        </div>
                      </td>
                    );

                    return (
                      <tbody
                        key={b.id}
                        className="border-b-2 border-slate-300 divide-y divide-slate-100"
                      >
                        {b.lineItems.length === 0 ? (
                          <tr>
                            {renderClientCell()}
                            <td className="px-3.5 py-3 bg-slate-50/70 border-r border-slate-200 text-slate-600 align-top select-none">
                              <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                                <Lock className="h-3 w-3 text-slate-400" />
                                Consolidated Booking
                              </div>
                              <div className="mt-0.5 text-[10px] text-slate-500">
                                No site breakdown attached · {b.applyGst18 ? '18% GST' : 'No GST'}
                              </div>
                            </td>
                            <td className="px-3.5 py-3 bg-slate-50/70 border-r-2 border-slate-300 text-right font-mono tabular-nums align-top select-none">
                              <div className="font-bold text-slate-900">
                                ₹{b.totalAmount.toLocaleString('en-IN')}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                Base ₹{b.subtotal.toLocaleString('en-IN')}
                              </div>
                              {b.applyGst18 && (
                                <div className="text-[10px] text-slate-400">
                                  GST ₹{b.gstAmount.toLocaleString('en-IN')}
                                </div>
                              )}
                            </td>
                            <td className="px-3.5 py-3 bg-blue-50/20 border-r border-slate-200 font-mono text-[11px] text-slate-700 align-top whitespace-nowrap">
                              {bookingBills.length > 0 ? (
                                <div className="space-y-0.5">
                                  {bookingBills.map((ab) => (
                                    <div key={ab.id} className="text-blue-900">
                                      {ab.periodFrom} → {ab.periodTo}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-slate-400">Not billed yet</span>
                              )}
                            </td>
                            <td className="px-3.5 py-3 bg-blue-50/20 border-r border-slate-200 text-right font-mono tabular-nums align-top">
                              <div className="font-bold text-blue-900">
                                ₹{billedTotal.toLocaleString('en-IN')}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                Base ₹{billedBaseTotal.toLocaleString('en-IN')} · GST ₹
                                {billedGstTotal.toLocaleString('en-IN')}
                              </div>
                              {bookingBills.length > 0 && (
                                <div className="mt-0.5 font-sans text-[10px] text-blue-700">
                                  {bookingBills.map((ab) => `${ab.billNo} (${ab.billDate})`).join(', ')}
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={() => openBookingBillingForm(b)}
                                className="mt-1.5 inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-sans text-[10px] font-semibold text-blue-700 hover:bg-blue-100"
                              >
                                <Receipt className="h-2.5 w-2.5" />
                                {billedTotal > 0 ? 'Add Bill' : 'Enter Bill'}
                              </button>
                            </td>
                            <td className="px-3.5 py-3 border-r border-slate-200 text-right font-mono font-bold tabular-nums align-top">
                              <span
                                className={
                                  bookingVariance === 0
                                    ? 'text-emerald-700'
                                    : bookingVariance > 0
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                                }
                              >
                                {bookingVariance === 0
                                  ? 'Matched (₹0)'
                                  : bookingVariance > 0
                                  ? `₹${bookingVariance.toLocaleString('en-IN')} Pending`
                                  : `-₹${Math.abs(bookingVariance).toLocaleString('en-IN')} Excess`}
                              </span>
                              <div className="mt-0.5 text-[10px] font-normal text-slate-500">
                                Base Diff: {bookingBaseDiff >= 0 ? '' : '-'}₹
                                {Math.abs(bookingBaseDiff).toLocaleString('en-IN')}
                              </div>
                            </td>
                            {renderActionCell()}
                          </tr>
                        ) : (
                          b.lineItems.map((li, idx) => {
                            const matchedBills = getLineBills(b, li, bookingBills);
                            const bookedGst = b.applyGst18 ? Math.round(li.amount * 0.18) : 0;
                            const bookedTotal = li.amount + bookedGst;
                            const lineBilledBase = matchedBills.reduce(
                              (s, ab) => s + ab.baseAmount,
                              0
                            );
                            const lineBilledGst = matchedBills.reduce(
                              (s, ab) => s + ab.gstAmount,
                              0
                            );
                            const lineBilledTotal = matchedBills.reduce(
                              (s, ab) => s + ab.totalBillAmount,
                              0
                            );
                            const lineBaseDiff = li.amount - lineBilledBase;
                            const lineDiff = bookedTotal - lineBilledTotal;

                            return (
                              <tr key={li.id} className="hover:bg-slate-50/40">
                                {idx === 0 && renderClientCell()}

                                {/* Frozen Booking Details */}
                                <td className="px-3.5 py-2.5 bg-slate-50/75 border-r border-slate-200 align-top select-none">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-mono text-[10px] font-bold text-slate-400">
                                      #{idx + 1}
                                    </span>
                                    <Lock className="h-3 w-3 shrink-0 text-slate-400" />
                                    <span className="font-mono font-bold text-slate-900">
                                      {li.siteCode}
                                    </span>
                                    <span className="text-[11px] font-semibold text-blue-900">
                                      · {li.revenueHead}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-slate-600 max-w-[270px]">
                                    {li.siteLocation}
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[10px] text-slate-600">
                                    <span>
                                      {li.periodFrom && li.periodTo
                                        ? `${li.periodFrom} → ${li.periodTo}`
                                        : li.rateBasis || 'Job Basis'}
                                    </span>
                                    <span>Sq Ft: {li.totalSqFt}</span>
                                    <span>Rate: ₹{li.rate}</span>
                                    <span>
                                      Days: {li.daysOfBooking > 0 ? li.daysOfBooking : '—'}
                                    </span>
                                  </div>
                                </td>

                                {/* Frozen Booked Amount */}
                                <td className="px-3.5 py-2.5 bg-slate-50/75 border-r-2 border-slate-300 text-right font-mono tabular-nums align-top whitespace-nowrap select-none">
                                  <div className="font-bold text-slate-900">
                                    ₹{bookedTotal.toLocaleString('en-IN')}
                                  </div>
                                  <div className="text-[10px] text-slate-600">
                                    Base ₹{li.amount.toLocaleString('en-IN')}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    {b.applyGst18
                                      ? `GST ₹${bookedGst.toLocaleString('en-IN')}`
                                      : 'GST Exempt'}
                                  </div>
                                </td>

                                {/* Right Side Column: Actual Billing Period */}
                                <td className="px-3.5 py-2.5 bg-blue-50/20 border-r border-slate-200 font-mono text-[11px] align-top whitespace-nowrap">
                                  {matchedBills.length > 0 ? (
                                    <div className="space-y-0.5 text-blue-900">
                                      {matchedBills.map((ab) => (
                                        <div key={ab.id}>
                                          {ab.periodFrom} → {ab.periodTo}
                                        </div>
                                      ))}
                                    </div>
                                  ) : hasCombinedBills ? (
                                    <div className="space-y-0.5 text-slate-500">
                                      {combinedOrExtraBills.map((ab) => (
                                        <div key={ab.id}>
                                          {ab.periodFrom} → {ab.periodTo}
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="font-sans text-slate-400">
                                      Not billed yet
                                    </span>
                                  )}
                                </td>

                                {/* Right Side Column: Actual Billing */}
                                <td className="px-3.5 py-2.5 bg-blue-50/20 border-r border-slate-200 text-right font-mono tabular-nums align-top whitespace-nowrap">
                                  {matchedBills.length === 0 && hasCombinedBills ? (
                                    <div>
                                      <div className="font-sans text-[11px] font-medium text-slate-500">
                                        Included in Combined Bill
                                      </div>
                                      <div className="font-sans text-[10px] text-slate-400">
                                        See Booking Total below
                                      </div>
                                    </div>
                                  ) : (
                                    <>
                                      <div
                                        className={`font-bold ${
                                          lineBilledTotal > 0 ? 'text-blue-900' : 'text-slate-400'
                                        }`}
                                      >
                                        ₹{lineBilledTotal.toLocaleString('en-IN')}
                                      </div>
                                      <div className="text-[10px] text-slate-500">
                                        Base ₹{lineBilledBase.toLocaleString('en-IN')} · GST ₹
                                        {lineBilledGst.toLocaleString('en-IN')}
                                      </div>
                                      {matchedBills.length > 0 && (
                                        <div className="mt-0.5 font-sans text-[10px] text-blue-700">
                                          {matchedBills
                                            .map((ab) => `${ab.billNo} · ${ab.billDate}`)
                                            .join(', ')}
                                        </div>
                                      )}
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => openBookingBillingForm(b, li.id)}
                                    className="mt-1.5 inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-sans text-[10px] font-semibold text-blue-700 hover:bg-blue-100"
                                  >
                                    <Receipt className="h-2.5 w-2.5" />
                                    {lineBilledBase > 0 ? 'Add Bill' : 'Bill Item'}
                                  </button>
                                </td>

                                {/* Right Side Column: Difference */}
                                <td className="px-3.5 py-2.5 border-r border-slate-200 text-right font-mono tabular-nums align-top whitespace-nowrap">
                                  {matchedBills.length === 0 && hasCombinedBills ? (
                                    <span className="font-sans text-[11px] text-slate-400">
                                      Compare at Total ↓
                                    </span>
                                  ) : (
                                    <>
                                      <span
                                        className={`font-bold ${
                                          lineDiff === 0
                                            ? 'text-emerald-700'
                                            : lineDiff > 0
                                            ? 'text-amber-700'
                                            : 'text-red-700'
                                        }`}
                                      >
                                        {lineDiff === 0
                                          ? 'Matched (₹0)'
                                          : lineDiff > 0
                                          ? `₹${lineDiff.toLocaleString('en-IN')} Short`
                                          : `-₹${Math.abs(lineDiff).toLocaleString('en-IN')} Excess`}
                                      </span>
                                      <div className="mt-0.5 text-[10px] text-slate-500">
                                        Base Diff: {lineBaseDiff >= 0 ? '' : '-'}₹
                                        {Math.abs(lineBaseDiff).toLocaleString('en-IN')}
                                      </div>
                                    </>
                                  )}
                                </td>

                                {idx === 0 && renderActionCell()}
                              </tr>
                            );
                          })
                        )}

                        {combinedOrExtraBills.map((ab) => (
                          <tr key={ab.id} className="bg-blue-50/15">
                            <td className="px-3.5 py-2 bg-slate-50/75 border-r border-slate-200 text-slate-600 select-none">
                              <div className="font-mono font-semibold text-slate-800">
                                {ab.siteCode || 'Consolidated'} · Combined / Cycle Bill
                              </div>
                              <div className="text-[10px] text-slate-500">
                                Bill Period: {ab.periodFrom} → {ab.periodTo} (Covers multiple heads/items)
                              </div>
                            </td>
                            <td className="px-3.5 py-2 bg-slate-50/75 border-r-2 border-slate-300 text-right font-mono text-slate-400">
                              —
                            </td>
                            <td className="px-3.5 py-2 bg-blue-50/35 border-r border-slate-200 font-mono text-[11px] text-blue-900 whitespace-nowrap">
                              {ab.periodFrom} → {ab.periodTo}
                            </td>
                            <td className="px-3.5 py-2 bg-blue-50/35 border-r border-slate-200 text-right font-mono tabular-nums whitespace-nowrap">
                              <div className="font-bold text-blue-900">
                                ₹{ab.totalBillAmount.toLocaleString('en-IN')}
                              </div>
                              <div className="text-[10px] text-slate-600">
                                Base ₹{ab.baseAmount.toLocaleString('en-IN')} · GST ₹
                                {ab.gstAmount.toLocaleString('en-IN')}
                              </div>
                              <div className="font-sans text-[10px] text-blue-700">
                                {ab.billNo} · {ab.billDate}
                              </div>
                            </td>
                            <td className="px-3.5 py-2 border-r border-slate-200 text-right font-sans text-[11px] text-slate-500">
                              Applied to Total ↓
                            </td>
                          </tr>
                        ))}

                        {showBookingSubtotal && (
                          <tr className="bg-slate-100/90 font-bold text-slate-900">
                            <td className="px-3.5 py-2.5 border-r border-slate-200 text-[11px] uppercase tracking-wide text-slate-700">
                              Booking Total ({b.lineItems.length} Line Item
                              {b.lineItems.length === 1 ? '' : 's'})
                            </td>
                            <td className="px-3.5 py-2.5 border-r-2 border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                              <div className="text-slate-900">
                                ₹{b.totalAmount.toLocaleString('en-IN')}
                              </div>
                              <div className="text-[10px] font-normal text-slate-600">
                                Base ₹{b.subtotal.toLocaleString('en-IN')} · GST ₹
                                {b.gstAmount.toLocaleString('en-IN')}
                              </div>
                            </td>
                            <td className="px-3.5 py-2.5 bg-blue-50/40 border-r border-slate-200 text-center font-mono text-[11px] font-normal text-slate-500">
                              —
                            </td>
                            <td className="px-3.5 py-2.5 bg-blue-50/50 border-r border-slate-200 text-right font-mono text-blue-900 tabular-nums whitespace-nowrap">
                              <div>₹{billedTotal.toLocaleString('en-IN')}</div>
                              <div className="text-[10px] font-normal text-blue-800">
                                Base ₹{billedBaseTotal.toLocaleString('en-IN')} · GST ₹
                                {billedGstTotal.toLocaleString('en-IN')}
                              </div>
                            </td>
                            <td className="px-3.5 py-2.5 border-r border-slate-200 text-right font-mono tabular-nums whitespace-nowrap">
                              <div
                                className={
                                  bookingVariance === 0
                                    ? 'text-emerald-700'
                                    : bookingVariance > 0
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                                }
                              >
                                {bookingVariance === 0
                                  ? 'Matched (₹0)'
                                  : bookingVariance > 0
                                  ? `₹${bookingVariance.toLocaleString('en-IN')} Short`
                                  : `-₹${Math.abs(bookingVariance).toLocaleString('en-IN')} Excess`}
                              </div>
                              <div className="text-[10px] font-normal text-slate-600">
                                Base Diff: {bookingBaseDiff >= 0 ? '' : '-'}₹
                                {Math.abs(bookingBaseDiff).toLocaleString('en-IN')}
                              </div>
                            </td>
                          </tr>
                        )}

                        {isBillingOpen && (
                          <tr>
                            <td colSpan={7} className="bg-blue-50/35 p-4 border-t border-blue-200">
                              <form
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  setBookingBillError(null);
                                  if (!billNoInput.trim()) {
                                    setBookingBillError('Enter Bill No.');
                                    return;
                                  }

                                  if (billScope === 'ALL_UNBILLED') {
                                    if (unbilledLines.length === 0) {
                                      setBookingBillError(
                                        'All line items in this booking are already billed.'
                                      );
                                      return;
                                    }
                                    const bills = unbilledLines
                                      .map((li, idx) => {
                                        const billed = getLineBills(b, li, bookingBills).reduce(
                                          (bs, ab) => bs + ab.baseAmount,
                                          0
                                        );
                                        const base = Math.max(0, li.amount - billed);
                                        const gst = billApplyGst ? Math.round(base * 0.18) : 0;
                                        return {
                                          billNo:
                                            unbilledLines.length === 1
                                              ? billNoInput.trim()
                                              : `${billNoInput.trim()}-${idx + 1}`,
                                          billDate: billDateInput,
                                          bookingId: b.id,
                                          bookingNo: b.bookingNo,
                                          clientId: b.clientId,
                                          clientName: b.clientName,
                                          siteId: li.siteId,
                                          siteCode: li.siteCode,
                                          lineItemId: li.id,
                                          revenueHead: li.revenueHead,
                                          periodFrom: li.periodFrom || billPeriodFrom,
                                          periodTo: li.periodTo || billPeriodTo,
                                          baseAmount: base,
                                          gstAmount: gst,
                                          totalBillAmount: base + gst,
                                        };
                                      })
                                      .filter((x) => x.baseAmount > 0);
                                    try {
                                      await apiRequest('/api/actual-billings/batch', 'POST', {
                                        bills,
                                        actor: currentUser.name,
                                      });
                                      setActiveBillBookingId(null);
                                      setNotice(
                                        `Posted ${bills.length} line-item Actual Bill(s) for ${b.bookingNo} into Comparison & Outstanding Ledger.`
                                      );
                                    } catch (err) {
                                      setBookingBillError(
                                        err instanceof Error ? err.message : 'Failed to post site bills.'
                                      );
                                    }
                                    return;
                                  }

                                  const base = Number(billBaseInput || 0);
                                  if (base <= 0) {
                                    setBookingBillError('Base Bill Amount must be greater than 0.');
                                    return;
                                  }
                                  const gst = billApplyGst ? Math.round(base * 0.18) : 0;
                                  try {
                                    await apiRequest('/api/actual-billings', 'POST', {
                                      billNo: billNoInput.trim(),
                                      billDate: billDateInput,
                                      bookingId: b.id,
                                      bookingNo: b.bookingNo,
                                      clientId: b.clientId,
                                      clientName: b.clientName,
                                      siteId: selectedLine?.siteId || '',
                                      siteCode: selectedLine?.siteCode || 'CONSOLIDATED',
                                      lineItemId: selectedLine?.id || '',
                                      revenueHead: selectedLine?.revenueHead || '',
                                      periodFrom: billPeriodFrom,
                                      periodTo: billPeriodTo,
                                      baseAmount: base,
                                      gstAmount: gst,
                                      totalBillAmount: base + gst,
                                      actor: currentUser.name,
                                    });
                                    setActiveBillBookingId(null);
                                    setNotice(
                                      `Posted Actual Bill ${billNoInput.trim()} for ${
                                        selectedLine
                                          ? `${selectedLine.siteCode} (${selectedLine.revenueHead})`
                                          : b.bookingNo
                                      } (₹${(base + gst).toLocaleString('en-IN')}).`
                                    );
                                  } catch (err) {
                                    setBookingBillError(
                                      err instanceof Error ? err.message : 'Failed to post bill.'
                                    );
                                  }
                                }}
                                className="rounded-lg border border-blue-200 bg-white p-4 space-y-3"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <h4 className="text-xs font-bold text-slate-900">
                                      Post Actual Bill for {b.clientName} · {b.bookingNo}
                                    </h4>
                                    <p className="text-[11px] text-slate-500">
                                      Updates right-side Actual Billing, Difference column, booking status, and Client Outstanding Ledger
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setActiveBillBookingId(null)}
                                    className="text-xs font-medium text-slate-500 hover:text-slate-800"
                                  >
                                    Close
                                  </button>
                                </div>

                                {bookingBillError && (
                                  <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                                    {bookingBillError}
                                  </div>
                                )}

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                                  <div className="lg:col-span-2">
                                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                                      Booking Item / Revenue Head *
                                    </label>
                                    <select
                                      value={billScope}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setBillScope(val);
                                        if (val === 'ALL_UNBILLED' || val === 'CONSOLIDATED') {
                                          setBillBaseInput(
                                            String(
                                              val === 'ALL_UNBILLED'
                                                ? batchBaseSum
                                                : Math.max(0, b.subtotal - billedBaseTotal) || b.subtotal
                                            )
                                          );
                                        } else {
                                          const line = b.lineItems.find((li) => li.id === val);
                                          if (line) {
                                            const lineBilled = getLineBills(b, line, bookingBills).reduce(
                                              (s, ab) => s + ab.baseAmount,
                                              0
                                            );
                                            const rem = Math.max(0, line.amount - lineBilled);
                                            setBillPeriodFrom(line.periodFrom || todayIso);
                                            setBillPeriodTo(line.periodTo || todayIso);
                                            setBillBaseInput(String(rem > 0 ? rem : line.amount));
                                          }
                                        }
                                      }}
                                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                    >
                                      {b.lineItems.map((li) => {
                                        const lineBilled = getLineBills(b, li, bookingBills).reduce(
                                          (s, ab) => s + ab.baseAmount,
                                          0
                                        );
                                        const rem = Math.max(0, li.amount - lineBilled);
                                        return (
                                          <option key={li.id} value={li.id}>
                                            {li.siteCode} · {li.revenueHead} · Booked ₹
                                            {li.amount.toLocaleString('en-IN')}{' '}
                                            {rem > 0
                                              ? `(Pending ₹${rem.toLocaleString('en-IN')})`
                                              : '(Fully Billed)'}
                                          </option>
                                        );
                                      })}
                                      {unbilledLines.length > 1 && (
                                        <option value="ALL_UNBILLED">
                                          All {unbilledLines.length} Unbilled Line Items (Item-Wise Bills)
                                        </option>
                                      )}
                                      <option value="CONSOLIDATED">
                                        Consolidated Booking Bill
                                      </option>
                                    </select>
                                  </div>

                                  <div>
                                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                                      Bill No *
                                    </label>
                                    <input
                                      type="text"
                                      required
                                      value={billNoInput}
                                      onChange={(e) => setBillNoInput(e.target.value)}
                                      placeholder="BNAS/26-27/0125"
                                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                                    />
                                  </div>

                                  <div>
                                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                                      Bill Date *
                                    </label>
                                    <input
                                      type="date"
                                      required
                                      value={billDateInput}
                                      onChange={(e) => setBillDateInput(e.target.value)}
                                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs"
                                    />
                                  </div>

                                  <div>
                                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                                      Base Amount (₹) *
                                    </label>
                                    <input
                                      type="number"
                                      min="1"
                                      required
                                      disabled={billScope === 'ALL_UNBILLED'}
                                      value={billScope === 'ALL_UNBILLED' ? batchBaseSum : billBaseInput}
                                      onChange={(e) => setBillBaseInput(e.target.value)}
                                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-right disabled:bg-slate-100"
                                    />
                                  </div>

                                  <div className="flex flex-col justify-end">
                                    <label className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
                                      <input
                                        type="checkbox"
                                        checked={billApplyGst}
                                        onChange={(e) => setBillApplyGst(e.target.checked)}
                                        className="rounded border-slate-300"
                                      />
                                      Apply 18% GST
                                    </label>
                                    <button
                                      type="submit"
                                      className="w-full rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                                    >
                                      Post Bill &amp; Sync
                                    </button>
                                  </div>
                                </div>

                                {billScope !== 'ALL_UNBILLED' && (
                                  <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-600 pt-1">
                                    <div className="flex items-center gap-2">
                                      <span>Period:</span>
                                      <input
                                        type="date"
                                        value={billPeriodFrom}
                                        onChange={(e) => setBillPeriodFrom(e.target.value)}
                                        className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-[11px]"
                                      />
                                      <span>to</span>
                                      <input
                                        type="date"
                                        value={billPeriodTo}
                                        onChange={(e) => setBillPeriodTo(e.target.value)}
                                        className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-[11px]"
                                      />
                                    </div>
                                    <div className="font-mono font-semibold text-slate-900 tabular-nums">
                                      Base: ₹{activeBaseNum.toLocaleString('en-IN')} · GST: ₹
                                      {activeGstNum.toLocaleString('en-IN')} · Total Bill: ₹
                                      {(activeBaseNum + activeGstNum).toLocaleString('en-IN')}
                                    </div>
                                  </div>
                                )}
                                {billScope === 'ALL_UNBILLED' && (
                                  <div className="font-mono text-[11px] font-semibold text-slate-800 tabular-nums">
                                    Batch Total ({unbilledLines.length} line item
                                    {unbilledLines.length === 1 ? '' : 's'}): Base ₹
                                    {activeBaseNum.toLocaleString('en-IN')} · GST ₹
                                    {activeGstNum.toLocaleString('en-IN')} · Total ₹
                                    {(activeBaseNum + activeGstNum).toLocaleString('en-IN')}
                                  </div>
                                )}
                              </form>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    );
                  })}
                </table>
              </div>
            )}
            </div>
          )}
        </div>
      )}

      {/* 2. Add Expenses: GMC Tax & Other Tax */}
      {tab === 'tax-expenses' && (() => {
        const TAX_MONTH_NAMES = [
          'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
          'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
        ];

        const computeTaxMonthlySplit = (
          pFrom: string,
          pTo: string,
          totalAmt: number
        ) => {
          const sMatch = pFrom.match(/^(\d{4})-(\d{2})-\d{2}$/);
          const eMatch = pTo.match(/^(\d{4})-(\d{2})-\d{2}$/);
          if (!sMatch || !eMatch || pTo < pFrom) return null;
          const startY = Number(sMatch[1]);
          const startM = Number(sMatch[2]);
          const endY = Number(eMatch[1]);
          const endM = Number(eMatch[2]);
          const totalMonths = (endY - startY) * 12 + (endM - startM) + 1;
          if (totalMonths < 1 || totalMonths > 120) return null;

          const safeTotal = Number.isFinite(totalAmt) && totalAmt > 0 ? Math.round(totalAmt * 100) / 100 : 0;
          const baseMonthly = Math.floor((safeTotal / totalMonths) * 100) / 100;
          const rows: { monthKey: string; monthLabel: string; amount: number }[] = [];
          let running = 0;
          for (let i = 0; i < totalMonths; i++) {
            const mIdx = (startM - 1 + i) % 12;
            const y = startY + Math.floor((startM - 1 + i) / 12);
            const monthKey = `${y}-${String(mIdx + 1).padStart(2, '0')}`;
            const monthLabel = `${TAX_MONTH_NAMES[mIdx]} ${y}`;
            const amt =
              i === totalMonths - 1
                ? Math.round((safeTotal - running) * 100) / 100
                : baseMonthly;
            running = Math.round((running + amt) * 100) / 100;
            rows.push({ monthKey, monthLabel, amount: amt });
          }
          return {
            periodMonths: totalMonths,
            monthlyAmount: Math.round((safeTotal / totalMonths) * 100) / 100,
            rows,
          };
        };

        const applyPeriodPresetMonths = (monthsCount: number) => {
          const baseFrom = /^\d{4}-\d{2}-\d{2}$/.test(taxPeriodFrom)
            ? taxPeriodFrom
            : `${todayIso.slice(0, 7)}-01`;
          const [yStr, mStr] = baseFrom.split('-');
          const startY = Number(yStr);
          const startM = Number(mStr); // 1..12
          const endTotalM = startM - 1 + (monthsCount - 1);
          const endY = startY + Math.floor(endTotalM / 12);
          const endM = (endTotalM % 12) + 1;
          const lastDay = new Date(endY, endM, 0).getDate();
          const formattedTo = `${endY}-${String(endM).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
          if (!/^\d{4}-\d{2}-\d{2}$/.test(taxPeriodFrom)) {
            setTaxPeriodFrom(baseFrom);
          }
          setTaxPeriodTo(formattedTo);
        };

        const previewSplit = computeTaxMonthlySplit(
          taxPeriodFrom,
          taxPeriodTo,
          Number(taxAmount || 0)
        );
        const taxPeriodInvalid = Boolean(
          taxPeriodFrom && taxPeriodTo && taxPeriodTo < taxPeriodFrom
        );

        const taxExpensesList = db.expenses.filter((e) =>
          e.expenseHead.toLowerCase().includes('tax')
        );

        // Compute preview of next auto-issued sequential Journal No (BNAS-JV-YYYY-NNN)
        const jvYearPreview = (taxDate || todayIso).slice(0, 4) || '2026';
        let maxJvSeqPreview = 0;
        for (const existingExp of db.expenses) {
          const m = String(existingExp.journalNo || '').match(/^BNAS-JV-(\d{4})-(\d+)$/);
          if (m && m[1] === jvYearPreview) {
            maxJvSeqPreview = Math.max(maxJvSeqPreview, parseInt(m[2], 10) || 0);
          }
        }
        const nextTaxJournalNo = `BNAS-JV-${jvYearPreview}-${String(maxJvSeqPreview + 1).padStart(3, '0')}`;

        // Build per-site monthly rows from all tax expenses
        const allMonthlyScheduleRows = taxExpensesList
          .flatMap((ex) => {
            const jvNo = ex.journalNo || '—';
            if (Array.isArray(ex.monthlyBreakup) && ex.monthlyBreakup.length > 0) {
              return ex.monthlyBreakup.map((mb) => ({
                key: `${ex.id}-${mb.monthKey}`,
                expenseId: ex.id,
                expenseRef: ex,
                journalNo: jvNo,
                monthKey: mb.monthKey,
                monthLabel: mb.monthLabel,
                siteId: ex.siteId || '',
                siteCode: ex.siteCode || 'General',
                siteLocation: ex.siteLocation || '',
                expenseHead: ex.expenseHead,
                periodLabel:
                  ex.periodFrom && ex.periodTo
                    ? `${formatLedgerDdMmYyyy(ex.periodFrom)} to ${formatLedgerDdMmYyyy(ex.periodTo)} (${ex.periodMonths || ex.monthlyBreakup!.length}M)`
                    : formatLedgerDdMmYyyy(ex.expenseDate),
                monthlyAmount: mb.amount,
                totalPaid: ex.amount,
                remarks: ex.remarks,
              }));
            }
            if (ex.periodFrom && ex.periodTo) {
              const computed = computeTaxMonthlySplit(ex.periodFrom, ex.periodTo, ex.amount);
              if (computed) {
                return computed.rows.map((mb) => ({
                  key: `${ex.id}-${mb.monthKey}`,
                  expenseId: ex.id,
                  expenseRef: ex,
                  journalNo: jvNo,
                  monthKey: mb.monthKey,
                  monthLabel: mb.monthLabel,
                  siteId: ex.siteId || '',
                  siteCode: ex.siteCode || 'General',
                  siteLocation: ex.siteLocation || '',
                  expenseHead: ex.expenseHead,
                  periodLabel: `${formatLedgerDdMmYyyy(ex.periodFrom!)} to ${formatLedgerDdMmYyyy(ex.periodTo!)} (${computed.periodMonths}M)`,
                  monthlyAmount: mb.amount,
                  totalPaid: ex.amount,
                  remarks: ex.remarks,
                }));
              }
            }
            const mk = (ex.expenseDate || todayIso).slice(0, 7);
            const [yS, mS] = mk.split('-');
            const mLabel =
              yS && mS && Number(mS) >= 1 && Number(mS) <= 12
                ? `${TAX_MONTH_NAMES[Number(mS) - 1]} ${yS}`
                : mk;
            return [
              {
                key: `${ex.id}-${mk}`,
                expenseId: ex.id,
                expenseRef: ex,
                journalNo: jvNo,
                monthKey: mk,
                monthLabel: mLabel,
                siteId: ex.siteId || '',
                siteCode: ex.siteCode || 'General',
                siteLocation: ex.siteLocation || '',
                expenseHead: ex.expenseHead,
                periodLabel: `Single Entry (${formatLedgerDdMmYyyy(ex.expenseDate)})`,
                monthlyAmount: ex.amount,
                totalPaid: ex.amount,
                remarks: ex.remarks,
              },
            ];
          })
          .sort((a, b) => {
            if (a.monthKey !== b.monthKey) return a.monthKey.localeCompare(b.monthKey);
            return a.siteCode.localeCompare(b.siteCode);
          });

        const availableMonthKeys = Array.from(
          new Map(allMonthlyScheduleRows.map((r) => [r.monthKey, r.monthLabel])).entries()
        ).sort((a, b) => a[0].localeCompare(b[0]));

        const filteredMonthlyRows = allMonthlyScheduleRows.filter((r) => {
          if (taxMonthlySiteFilter !== 'ALL' && r.siteId !== taxMonthlySiteFilter) {
            return false;
          }
          if (taxMonthlyMonthFilter !== 'ALL' && r.monthKey !== taxMonthlyMonthFilter) {
            return false;
          }
          return true;
        });

        const filteredMonthlyTotal = filteredMonthlyRows.reduce(
          (sum, r) => sum + Number(r.monthlyAmount || 0),
          0
        );

        const activeFilterSummary = [
          taxMonthlyMonthFilter !== 'ALL'
            ? availableMonthKeys.find(([k]) => k === taxMonthlyMonthFilter)?.[1] ||
              taxMonthlyMonthFilter
            : 'All Months',
          taxMonthlySiteFilter !== 'ALL'
            ? db.inventory.find((s) => s.id === taxMonthlySiteFilter)?.code || 'Selected Site'
            : 'All Sites',
        ].join(' · ');

        const handleRegisterDownload = (format: 'pdf' | 'excel') => {
          exportTaxExpenseRegister({
            viewMode: taxRegisterView,
            format,
            expenses: taxExpensesList,
            monthlyRows: filteredMonthlyRows.map((r) => ({
              journalNo: r.journalNo,
              monthKey: r.monthKey,
              monthLabel: r.monthLabel,
              siteCode: r.siteCode,
              siteLocation: r.siteLocation,
              expenseHead: r.expenseHead,
              periodLabel: r.periodLabel,
              monthlyAmount: r.monthlyAmount,
              totalPaid: r.totalPaid,
              remarks: r.remarks,
            })),
            filterSummary: activeFilterSummary,
          });
        };

        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!taxPeriodFrom || !taxPeriodTo) {
                    setNotice('Please select both Period From and Period To dates.');
                    return;
                  }
                  if (taxPeriodTo < taxPeriodFrom) {
                    setNotice('Period To date cannot be earlier than Period From date.');
                    return;
                  }
                  const amtNum = Number(taxAmount || 0);
                  if (!Number.isFinite(amtNum) || amtNum <= 0) {
                    setNotice('Please enter a valid Tax Amount greater than 0.');
                    return;
                  }
                  const site = db.inventory.find((s) => s.id === taxSiteId);
                  try {
                    const saved = await apiRequest<ExpenseRecord>('/api/expenses', 'POST', {
                      department: 'Finance',
                      siteId: site?.id,
                      siteCode: site?.code,
                      siteLocation: site?.location,
                      expenseHead: taxHead,
                      amount: amtNum,
                      expenseDate: taxDate,
                      periodFrom: taxPeriodFrom,
                      periodTo: taxPeriodTo,
                      remarks: taxRemarks,
                      createdBy: currentUser.name,
                    });
                    setTaxAmount('');
                    setTaxRemarks('');
                    setPreviewTaxExpense(saved);
                    setNotice(
                      `Issued Journal ${saved.journalNo || nextTaxJournalNo} for ${taxHead} (${site?.code}) — ₹${amtNum.toLocaleString('en-IN')} divided across ${saved.periodMonths || previewSplit?.periodMonths || 1} month(s) @ ₹${(saved.monthlyAmount ?? previewSplit?.monthlyAmount ?? amtNum).toLocaleString('en-IN')}/mo.`
                    );
                  } catch (err) {
                    setNotice(
                      err instanceof Error ? err.message : 'Failed to record tax expense.'
                    );
                  }
                }}
                className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Add GMC Tax &amp; Other Tax Expenses
                  </h2>
                  <div className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-right">
                    <div className="text-[9px] font-semibold uppercase tracking-wide text-blue-700">
                      Auto Journal No
                    </div>
                    <div className="font-mono text-[11px] font-bold text-blue-950">
                      {nextTaxJournalNo}
                    </div>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tax Category
                  </label>
                  <select
                    value={taxHead}
                    onChange={(e) => setTaxHead(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    <option value="GMC Tax">GMC Tax</option>
                    <option value="Other Tax">Other Tax</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Hoarding Site Inventory
                  </label>
                  <select
                    value={taxSiteId}
                    onChange={(e) => setTaxSiteId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    {db.inventory.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} — {s.location}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Tax Coverage Period (Auto-Divided Per Month) */}
                <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <label className="text-xs font-semibold text-blue-950">
                      Expense Period (Divided Per Month) *
                    </label>
                    <div className="flex flex-wrap items-center gap-1">
                      {[
                        { label: '1M', months: 1 },
                        { label: '3M (Qtr)', months: 3 },
                        { label: '6M', months: 6 },
                        { label: '12M (FY)', months: 12 },
                      ].map((preset) => (
                        <button
                          key={preset.months}
                          type="button"
                          onClick={() => applyPeriodPresetMonths(preset.months)}
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                            previewSplit?.periodMonths === preset.months
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-blue-200 bg-white text-blue-800 hover:bg-blue-100'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-700">
                        Period From *
                      </label>
                      <input
                        type="date"
                        required
                        value={taxPeriodFrom}
                        onChange={(e) => setTaxPeriodFrom(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-700">
                        Period To *
                      </label>
                      <input
                        type="date"
                        required
                        value={taxPeriodTo}
                        onChange={(e) => setTaxPeriodTo(e.target.value)}
                        className={`w-full rounded-lg border bg-white px-2.5 py-1.5 font-mono text-xs ${
                          taxPeriodInvalid ? 'border-red-400 text-red-700' : 'border-slate-200'
                        }`}
                      />
                    </div>
                  </div>

                  {taxPeriodInvalid && (
                    <p className="text-[11px] font-medium text-red-700">
                      Period To date must be on or after Period From date.
                    </p>
                  )}

                  {previewSplit && !taxPeriodInvalid && (
                    <div className="rounded-md border border-blue-200 bg-white px-2.5 py-2 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-slate-700">
                          Duration:{' '}
                          <span className="font-mono text-blue-800">
                            {previewSplit.periodMonths} Month
                            {previewSplit.periodMonths > 1 ? 's' : ''}
                          </span>
                        </span>
                        <span className="font-semibold text-slate-700">
                          Per Month Site Expense:{' '}
                          <span className="font-mono font-bold text-emerald-700">
                            ₹
                            {previewSplit.monthlyAmount.toLocaleString('en-IN', {
                              maximumFractionDigits: 2,
                            })}
                            /mo
                          </span>
                        </span>
                      </div>
                      {Number(taxAmount || 0) > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5 max-h-20 overflow-y-auto">
                          {previewSplit.rows.map((m) => (
                            <span
                              key={m.monthKey}
                              className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-700"
                            >
                              {m.monthLabel}: ₹{m.amount.toLocaleString('en-IN')}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Total Tax Amount (INR) *
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={taxAmount}
                      onChange={(e) => setTaxAmount(e.target.value)}
                      placeholder="e.g. 36000"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Payment Date
                    </label>
                    <input
                      type="date"
                      value={taxDate}
                      onChange={(e) => setTaxDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Challan / Assessment Remarks
                  </label>
                  <input
                    value={taxRemarks}
                    onChange={(e) => setTaxRemarks(e.target.value)}
                    placeholder="GMC Receipt No / Municipal Assessment Quarter"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={taxPeriodInvalid}
                  className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  Issue Journal ({nextTaxJournalNo}) &amp; Divide Monthly
                </button>
              </form>

              <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      GMC &amp; Municipal Tax Register
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Track Journal Vouchers, preview A4 splits, and download PDF / Excel
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setTaxRegisterView('entries')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                          taxRegisterView === 'entries'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Tax Entries ({taxExpensesList.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setTaxRegisterView('monthly')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                          taxRegisterView === 'monthly'
                            ? 'bg-white text-blue-700 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Site Monthly Schedule ({allMonthlyScheduleRows.length})
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRegisterDownload('pdf')}
                      disabled={
                        taxRegisterView === 'entries'
                          ? taxExpensesList.length === 0
                          : filteredMonthlyRows.length === 0
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" />
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRegisterDownload('excel')}
                      disabled={
                        taxRegisterView === 'entries'
                          ? taxExpensesList.length === 0
                          : filteredMonthlyRows.length === 0
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      Excel
                    </button>
                  </div>
                </div>

                {taxRegisterView === 'entries' ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2.5">Journal No &amp; Date</th>
                          <th className="px-3 py-2.5">Site Code</th>
                          <th className="px-3 py-2.5">Tax Head &amp; Period</th>
                          <th className="px-3 py-2.5 text-right">Per Month</th>
                          <th className="px-3 py-2.5 text-right">Total Paid</th>
                          <th className="px-3 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {taxExpensesList.map((ex) => {
                          const breakup =
                            ex.monthlyBreakup && ex.monthlyBreakup.length > 0
                              ? ex.monthlyBreakup
                              : ex.periodFrom && ex.periodTo
                              ? computeTaxMonthlySplit(ex.periodFrom, ex.periodTo, ex.amount)
                                  ?.rows || []
                              : [];
                          const hasMonthlySplit = breakup.length > 0;
                          const isExpanded = Boolean(expandedTaxExpenseIds[ex.id]);
                          const perMonthDisplay =
                            ex.monthlyAmount ??
                            (breakup.length > 0
                              ? Math.round((ex.amount / breakup.length) * 100) / 100
                              : ex.amount);

                          return (
                            <React.Fragment key={ex.id}>
                              <tr className="hover:bg-slate-50">
                                <td className="px-3 py-2.5 whitespace-nowrap">
                                  <div className="font-mono text-[11px] font-bold text-blue-800">
                                    {ex.journalNo || '—'}
                                  </div>
                                  <div className="font-mono text-[10px] text-slate-500">
                                    {formatLedgerDdMmYyyy(ex.expenseDate)}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 font-mono font-semibold whitespace-nowrap">
                                  {ex.siteCode}
                                </td>
                                <td className="px-3 py-2.5">
                                  <div className="font-semibold text-slate-900">
                                    {ex.expenseHead}
                                  </div>
                                  {ex.periodFrom && ex.periodTo ? (
                                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                                      <span className="font-mono text-blue-800">
                                        {formatLedgerDdMmYyyy(ex.periodFrom)} to{' '}
                                        {formatLedgerDdMmYyyy(ex.periodTo)}
                                      </span>
                                      <span className="rounded bg-blue-50 border border-blue-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-800">
                                        {ex.periodMonths || breakup.length} Mo
                                        {(ex.periodMonths || breakup.length) > 1 ? 's' : ''}
                                      </span>
                                      {hasMonthlySplit && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setExpandedTaxExpenseIds((prev) => ({
                                              ...prev,
                                              [ex.id]: !prev[ex.id],
                                            }))
                                          }
                                          className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-600 underline hover:text-blue-700"
                                        >
                                          {isExpanded ? 'Hide Split' : 'View Months'}
                                        </button>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="text-[10px] text-slate-400">
                                      Single-month entry
                                    </div>
                                  )}
                                  {ex.remarks && (
                                    <div className="mt-0.5 text-[11px] text-slate-500">
                                      {ex.remarks}
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-emerald-700 whitespace-nowrap">
                                  ₹
                                  {perMonthDisplay.toLocaleString('en-IN', {
                                    maximumFractionDigits: 2,
                                  })}
                                  <span className="text-[10px] font-normal text-slate-500">
                                    /mo
                                  </span>
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                                  ₹{ex.amount.toLocaleString('en-IN')}
                                </td>
                                <td className="px-3 py-2.5 text-right whitespace-nowrap">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setPreviewTaxExpense(ex)}
                                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                      <Eye className="h-3 w-3" />
                                      Preview
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => exportTaxExpenseJournalPdf(ex)}
                                      className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
                                    >
                                      <Download className="h-3 w-3" />
                                      PDF
                                    </button>
                                  </div>
                                </td>
                              </tr>
                              {isExpanded && hasMonthlySplit && (
                                <tr className="bg-slate-50/80">
                                  <td colSpan={6} className="px-3 py-2">
                                    <div className="flex flex-wrap gap-1.5">
                                      {breakup.map((m) => (
                                        <span
                                          key={m.monthKey}
                                          className="rounded border border-blue-200 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700"
                                        >
                                          {m.monthLabel}:{' '}
                                          <span className="text-emerald-700">
                                            ₹{m.amount.toLocaleString('en-IN')}
                                          </span>
                                        </span>
                                      ))}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={taxMonthlyMonthFilter}
                          onChange={(e) => setTaxMonthlyMonthFilter(e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                        >
                          <option value="ALL">All Months ({availableMonthKeys.length})</option>
                          {availableMonthKeys.map(([mk, label]) => (
                            <option key={mk} value={mk}>
                              {label}
                            </option>
                          ))}
                        </select>
                        <select
                          value={taxMonthlySiteFilter}
                          onChange={(e) => setTaxMonthlySiteFilter(e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                        >
                          <option value="ALL">All Hoarding Sites</option>
                          {db.inventory.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.code} — {s.location}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="text-xs font-semibold text-slate-700">
                        Filtered Monthly Total:{' '}
                        <span className="font-mono font-bold text-blue-800">
                          ₹
                          {filteredMonthlyTotal.toLocaleString('en-IN', {
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                    </div>

                    <div className="max-h-[420px] overflow-y-auto overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-3 py-2">Month</th>
                            <th className="px-3 py-2">Journal No</th>
                            <th className="px-3 py-2">Site Code</th>
                            <th className="px-3 py-2">Tax Head &amp; Period Ref</th>
                            <th className="px-3 py-2 text-right">Monthly Share (₹)</th>
                            <th className="px-3 py-2 text-right">JV</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredMonthlyRows.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                                No monthly site tax expenses found for the selected filter.
                              </td>
                            </tr>
                          ) : (
                            filteredMonthlyRows.map((row) => (
                              <tr key={row.key} className="hover:bg-slate-50">
                                <td className="px-3 py-2 font-mono font-bold text-blue-900 whitespace-nowrap">
                                  {row.monthLabel}
                                </td>
                                <td className="px-3 py-2 font-mono text-[11px] font-semibold text-blue-800 whitespace-nowrap">
                                  {row.journalNo}
                                </td>
                                <td className="px-3 py-2">
                                  <div className="font-mono font-semibold text-slate-900">
                                    {row.siteCode}
                                  </div>
                                  {row.siteLocation && (
                                    <div className="text-[10px] text-slate-500 truncate max-w-[150px]">
                                      {row.siteLocation}
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-2">
                                  <div className="font-semibold text-slate-800">
                                    {row.expenseHead}
                                  </div>
                                  <div className="font-mono text-[10px] text-slate-500">
                                    {row.periodLabel} · Total ₹
                                    {row.totalPaid.toLocaleString('en-IN')}
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-emerald-700 whitespace-nowrap">
                                  ₹
                                  {row.monthlyAmount.toLocaleString('en-IN', {
                                    maximumFractionDigits: 2,
                                  })}
                                </td>
                                <td className="px-3 py-2 text-right whitespace-nowrap">
                                  <div className="flex items-center justify-end gap-1">
                                    <button
                                      type="button"
                                      title="Preview Journal Voucher"
                                      onClick={() => setPreviewTaxExpense(row.expenseRef)}
                                      className="inline-flex items-center justify-center rounded border border-slate-200 bg-white p-1 text-slate-700 hover:bg-slate-50"
                                    >
                                      <Eye className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      title="Download Journal Voucher PDF"
                                      onClick={() => exportTaxExpenseJournalPdf(row.expenseRef)}
                                      className="inline-flex items-center justify-center rounded border border-blue-200 bg-blue-50 p-1 text-blue-800 hover:bg-blue-100"
                                    >
                                      <Download className="h-3 w-3" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                        {filteredMonthlyRows.length > 0 && (
                          <tfoot>
                            <tr className="border-t-2 border-slate-200 bg-slate-900 font-bold text-white">
                              <td colSpan={4} className="px-3 py-2.5 text-right">
                                Total Monthly Allocation ({filteredMonthlyRows.length} Site-Month
                                {filteredMonthlyRows.length > 1 ? 's' : ''})
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-300 whitespace-nowrap">
                                ₹
                                {filteredMonthlyTotal.toLocaleString('en-IN', {
                                  maximumFractionDigits: 2,
                                })}
                              </td>
                              <td />
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {previewTaxExpense && (() => {
              const jvBreakup =
                previewTaxExpense.monthlyBreakup && previewTaxExpense.monthlyBreakup.length > 0
                  ? previewTaxExpense.monthlyBreakup
                  : previewTaxExpense.periodFrom && previewTaxExpense.periodTo
                  ? computeTaxMonthlySplit(
                      previewTaxExpense.periodFrom,
                      previewTaxExpense.periodTo,
                      previewTaxExpense.amount
                    )?.rows || []
                  : [
                      {
                        monthKey: previewTaxExpense.expenseDate.slice(0, 7),
                        monthLabel: formatLedgerDdMmYyyy(previewTaxExpense.expenseDate),
                        amount: previewTaxExpense.amount,
                      },
                    ];
              const jvMonths = previewTaxExpense.periodMonths || jvBreakup.length || 1;
              const jvPerMonth =
                previewTaxExpense.monthlyAmount ??
                Math.round((previewTaxExpense.amount / Math.max(1, jvMonths)) * 100) / 100;
              const jvNoDisplay =
                previewTaxExpense.journalNo ||
                `BNAS-JV-${previewTaxExpense.expenseDate.slice(0, 4)}-001`;

              return (
                <div className="rounded-xl border-2 border-blue-300 bg-white shadow-sm overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200 bg-blue-50 px-5 py-3">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-blue-800" />
                      <span className="font-display text-sm font-bold text-blue-950">
                        A4 Tax Expense Journal Voucher Preview — {jvNoDisplay}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => exportTaxExpenseJournalPdf(previewTaxExpense)}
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
                        onClick={() => setPreviewTaxExpense(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Close
                      </button>
                    </div>
                  </div>

                  <div className="p-6 bg-blue-50/40">
                    <div className="mx-auto max-w-3xl rounded-lg border-2 border-blue-800 bg-white p-6 shadow-sm space-y-4">
                      {/* Letterhead */}
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-900 px-5 py-4 text-white border-b-4 border-blue-500">
                        <div>
                          <div className="font-display text-base font-bold tracking-wide">
                            BNAS PRIVATE LIMITED
                          </div>
                          <div className="text-[11px] text-slate-300">
                            4th Floor, Maa Kamakhya Tower, Christian Basti, G.S. Road, Guwahati-781005
                          </div>
                          <div className="mt-1 text-[10px] font-bold tracking-wider text-blue-300">
                            GMC &amp; MUNICIPAL TAX EXPENSE JOURNAL VOUCHER
                          </div>
                        </div>
                        <div className="rounded border border-blue-400 bg-blue-950/80 px-3 py-2 text-center">
                          <div className="text-xs font-bold tracking-wide">JOURNAL VOUCHER</div>
                          <div className="text-[10px] text-blue-200">SITE TAX ALLOCATION</div>
                        </div>
                      </div>

                      {/* Journal No & Date Ribbon */}
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs">
                        <div>
                          <span className="font-bold text-blue-800">JOURNAL VOUCHER NO : </span>
                          <span className="font-mono text-sm font-bold text-slate-900">
                            {jvNoDisplay}
                          </span>
                        </div>
                        <div>
                          <span className="font-bold text-blue-800">ENTRY DATE : </span>
                          <span className="font-mono font-bold text-slate-900">
                            {formatLedgerDdMmYyyy(previewTaxExpense.expenseDate)}
                          </span>
                        </div>
                      </div>

                      {/* Particulars Table */}
                      <div className="overflow-hidden rounded-lg border border-blue-200">
                        <table className="w-full text-left text-xs">
                          <tbody className="divide-y divide-blue-100">
                            <tr>
                              <th className="w-56 bg-blue-50/80 px-3 py-2 font-bold text-blue-900">
                                TAX CATEGORY / HEAD
                              </th>
                              <td className="px-3 py-2 font-bold text-slate-900">
                                {previewTaxExpense.expenseHead}
                              </td>
                            </tr>
                            <tr>
                              <th className="bg-blue-50/80 px-3 py-2 font-bold text-blue-900">
                                HOARDING SITE INVENTORY
                              </th>
                              <td className="px-3 py-2 font-semibold text-slate-900">
                                <span className="font-mono">{previewTaxExpense.siteCode || 'General'}</span>
                                {previewTaxExpense.siteLocation
                                  ? ` — ${previewTaxExpense.siteLocation}`
                                  : ''}
                              </td>
                            </tr>
                            <tr>
                              <th className="bg-blue-50/80 px-3 py-2 font-bold text-blue-900">
                                EXPENSE COVERAGE PERIOD
                              </th>
                              <td className="px-3 py-2 font-mono font-semibold text-blue-900">
                                {previewTaxExpense.periodFrom && previewTaxExpense.periodTo
                                  ? `${formatLedgerDdMmYyyy(previewTaxExpense.periodFrom)} to ${formatLedgerDdMmYyyy(previewTaxExpense.periodTo)} (${jvMonths} Month${jvMonths > 1 ? 's' : ''})`
                                  : `Single Entry (${formatLedgerDdMmYyyy(previewTaxExpense.expenseDate)})`}
                              </td>
                            </tr>
                            <tr className="bg-emerald-50/60">
                              <th className="bg-blue-50/80 px-3 py-2 font-bold text-blue-900">
                                PER MONTH SITE EXPENSE
                              </th>
                              <td className="px-3 py-2 font-mono font-bold text-emerald-700">
                                ₹{jvPerMonth.toLocaleString('en-IN', { maximumFractionDigits: 2 })} / month
                              </td>
                            </tr>
                            <tr className="bg-blue-50/40">
                              <th className="bg-blue-50/80 px-3 py-2 font-bold text-blue-900">
                                TOTAL TAX PAID
                              </th>
                              <td className="px-3 py-2">
                                <div className="font-mono text-sm font-bold text-blue-900">
                                  ₹{previewTaxExpense.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                </div>
                                <div className="text-[11px] font-medium text-slate-600">
                                  ({numberToIndianWords(Math.round(previewTaxExpense.amount))})
                                </div>
                              </td>
                            </tr>
                            <tr>
                              <th className="bg-blue-50/80 px-3 py-2 font-bold text-blue-900">
                                CHALLAN / REMARKS
                              </th>
                              <td className="px-3 py-2 text-slate-800">
                                {previewTaxExpense.remarks || '—'}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      {/* Accounting Dr/Cr Box */}
                      <div className="overflow-hidden rounded-lg border border-slate-200">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-900 text-white">
                            <tr>
                              <th className="px-3 py-2">Accounting Ledger Head</th>
                              <th className="px-3 py-2 text-right">Debit (₹)</th>
                              <th className="px-3 py-2 text-right">Credit (₹)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            <tr>
                              <td className="px-3 py-2 font-semibold text-slate-900">
                                Dr. {previewTaxExpense.expenseHead} — Site{' '}
                                {previewTaxExpense.siteCode || 'General'} ({jvMonths}M Allocation)
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                                ₹{previewTaxExpense.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-slate-400">—</td>
                            </tr>
                            <tr>
                              <td className="px-3 py-2 pl-6 text-slate-700">
                                To Bank / Cash / Municipal Tax Payment A/c
                              </td>
                              <td className="px-3 py-2 text-right font-mono text-slate-400">—</td>
                              <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                                ₹{previewTaxExpense.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      {/* Month-by-Month Schedule */}
                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-slate-900">
                          Month-by-Month Site Expense Allocation ({jvBreakup.length} Month
                          {jvBreakup.length > 1 ? 's' : ''})
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {jvBreakup.map((m, idx) => (
                            <div
                              key={m.monthKey}
                              className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                            >
                              <span className="font-mono text-slate-700">
                                {idx + 1}. {m.monthLabel}
                              </span>
                              <span className="font-mono font-bold text-emerald-700">
                                ₹{m.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-center text-[11px] text-slate-600">
                        <span className="font-bold text-blue-900">
                          Computer-Generated Tax Expense Journal Voucher
                        </span>{' '}
                        · Posted by {previewTaxExpense.createdBy || 'Finance'} · Ref {jvNoDisplay}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        );
      })()}

      {/* 3. Important Documents Vault */}
      {tab === 'important-docs' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const resolvedValidity = docLifetimeValidity ? 'Lifetime' : docValidity;
              await apiRequest('/api/company-documents', 'POST', {
                companyName: docCompany,
                documentName: docName,
                validityDate: resolvedValidity,
                isLifetimeValidity: docLifetimeValidity,
                fileName: docFileName || `${docName.replace(/\s+/g, '_')}.txt`,
                fileDataUrl:
                  docDataUrl ||
                  `data:text/plain;charset=utf-8,${encodeURIComponent(
                    `${docCompany} - ${docName} (${
                      docLifetimeValidity
                        ? 'Lifetime Validity'
                        : `Valid till ${docValidity}`
                    })`
                  )}`,
                confirmed: true,
              });
              setDocName('');
              setDocLifetimeValidity(false);
              setDocFileName('');
              setDocDataUrl('');
              setNotice('Company statutory document uploaded & confirmed for ready download.');
            }}
            className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-slate-900">
              Store Statutory & Company Documents
            </h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Company Name
              </label>
              <input
                required
                value={docCompany}
                onChange={(e) => setDocCompany(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Name of Document (PAN, GST Certificate, License) *
              </label>
              <input
                required
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="MSME Udyam Registration Certificate"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-slate-700">
                  Validity Date
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-emerald-700 select-none">
                  <input
                    type="checkbox"
                    checked={docLifetimeValidity}
                    onChange={(e) => setDocLifetimeValidity(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                  />
                  <span>Lifetime Validity</span>
                </label>
              </div>
              {docLifetimeValidity ? (
                <div className="flex w-full items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-800">
                  <span>Lifetime Validity (No Expiry Date)</span>
                  <span className="font-mono text-[11px] text-emerald-700">PERMANENT</span>
                </div>
              ) : (
                <input
                  type="date"
                  required
                  value={docValidity}
                  onChange={(e) => setDocValidity(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                />
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Upload Document File
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-xs font-medium text-slate-700 hover:bg-slate-100">
                <Upload className="h-4 w-4 text-blue-700" />
                <span>{docFileName || 'Choose PDF, Image, or Document'}</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setDocFileName(f.name);
                    const r = new FileReader();
                    r.onload = () => setDocDataUrl(String(r.result || ''));
                    r.readAsDataURL(f);
                  }}
                />
              </label>
            </div>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Confirm & Store Document
            </button>
          </form>

          <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Company Document Vault (Ready Download)
            </h3>
            <div className="mt-3 space-y-2.5">
              {db.companyDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{doc.documentName}</p>
                    <p className="text-slate-500">
                      {doc.companyName} ·{' '}
                      {doc.isLifetimeValidity ||
                      doc.validityDate === 'Lifetime' ? (
                        <span className="font-semibold text-emerald-700">
                          Lifetime Validity
                        </span>
                      ) : (
                        <>
                          Valid till{' '}
                          <span className="font-mono">{doc.validityDate}</span>
                        </>
                      )}{' '}
                      · Confirmed
                    </p>
                  </div>
                  <a
                    href={sanitizeDownloadHref(doc.fileDataUrl)}
                    download={doc.fileName}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-blue-700 hover:bg-blue-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. Issue Money Receipt */}
      {tab === 'money-receipt' && (() => {
        const selectedClientObj =
          db.masters.clients.find((c) => c.id === mrClientId) || db.masters.clients[0];
        const nextMrSeq = db.moneyReceipts.length + 51;
        const mrYear = (mrDate || todayIso).slice(0, 4);
        const nextMrNoPreview = `BNAS-MR-${mrYear}-${String(nextMrSeq).padStart(3, '0')}`;
        const isCashMode = mrMode === 'Cash';
        const selectedClientBillSummary = selectedClientObj
          ? buildClientBillWiseOutstanding(
              selectedClientObj,
              db.actualBillings,
              db.moneyReceipts,
              '',
              clientAdjustmentsList
            )
          : null;
        const clientBillsForSelect = selectedClientBillSummary
          ? [...selectedClientBillSummary.bills].sort((a, b) => {
              const aPaid = a.status === 'Paid' ? 1 : 0;
              const bPaid = b.status === 'Paid' ? 1 : 0;
              if (aPaid !== bPaid) return aPaid - bPaid;
              return b.billDate.localeCompare(a.billDate);
            })
          : [];
        const syncTotalsFromSelectedBills = (
          nextSelected: {
            billId: string;
            billNo: string;
            amountReceived: string;
            tdsAndDeduction: string;
            markBillAsPaid: boolean;
          }[]
        ) => {
          setMrSelectedBills(nextSelected);
          if (nextSelected.length > 0) {
            const sumRecd = nextSelected.reduce(
              (sum, item) => sum + Math.max(0, Number(item.amountReceived || 0)),
              0
            );
            const sumTds = nextSelected.reduce(
              (sum, item) => sum + Math.max(0, Number(item.tdsAndDeduction || 0)),
              0
            );
            setMrAmount(sumRecd > 0 ? String(Math.round(sumRecd * 100) / 100) : '');
            setMrTds(String(Math.round(sumTds * 100) / 100));
          } else {
            setMrAmount('');
            setMrTds('0');
          }
        };

        const toggleMrBillSelection = (
          bill: (typeof clientBillsForSelect)[number]
        ) => {
          const exists = mrSelectedBills.some(
            (s) =>
              s.billId === bill.billId ||
              s.billNo.trim().toUpperCase() === bill.billNo.trim().toUpperCase()
          );
          if (exists) {
            const next = mrSelectedBills.filter(
              (s) =>
                s.billId !== bill.billId &&
                s.billNo.trim().toUpperCase() !== bill.billNo.trim().toUpperCase()
            );
            syncTotalsFromSelectedBills(next);
          } else {
            const next = [
              ...mrSelectedBills,
              {
                billId: bill.billId,
                billNo: bill.billNo,
                amountReceived:
                  bill.pendingAmount > 0 ? String(Math.round(bill.pendingAmount)) : '0',
                tdsAndDeduction: '0',
                markBillAsPaid: true,
              },
            ];
            syncTotalsFromSelectedBills(next);
          }
        };

        const updateMrBillAllocation = (
          billId: string,
          patch: Partial<{
            amountReceived: string;
            tdsAndDeduction: string;
            markBillAsPaid: boolean;
          }>
        ) => {
          const next = mrSelectedBills.map((s) =>
            s.billId === billId ? { ...s, ...patch } : s
          );
          syncTotalsFromSelectedBills(next);
        };

        const pendingBillsForClient = clientBillsForSelect.filter(
          (b) => b.status !== 'Paid'
        );

        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!selectedClientObj) return;

                  const totalAmountNum = Math.round(Number(mrAmount || 0) * 100) / 100;
                  const totalTdsNum = Math.round(Number(mrTds || 0) * 100) / 100;

                  const manualBillList = mrManualBillNos
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);

                  const allocationsPayload =
                    mrPurpose === 'Against Bill'
                      ? [
                          ...mrSelectedBills.map((s) => ({
                            billId: s.billId,
                            billNo: s.billNo,
                            amountReceived: Number(s.amountReceived || 0),
                            tdsAndDeduction: Number(s.tdsAndDeduction || 0),
                            markBillAsPaid: s.markBillAsPaid,
                          })),
                          ...manualBillList
                            .filter(
                              (mNo) =>
                                !mrSelectedBills.some(
                                  (s) => s.billNo.trim().toUpperCase() === mNo.toUpperCase()
                                )
                            )
                            .map((mNo) => ({
                              billId: '',
                              billNo: mNo,
                              amountReceived: 0,
                              tdsAndDeduction: 0,
                              markBillAsPaid: true,
                            })),
                        ]
                      : [];

                  // If exactly 1 bill is selected (or only manual bills with 0 allocated), sync receipt totals to it
                  if (allocationsPayload.length === 1) {
                    allocationsPayload[0].amountReceived = totalAmountNum;
                    allocationsPayload[0].tdsAndDeduction = totalTdsNum;
                  } else if (allocationsPayload.length > 1) {
                    const allocRecdSum = allocationsPayload.reduce(
                      (s, a) => s + a.amountReceived,
                      0
                    );
                    const allocTdsSum = allocationsPayload.reduce(
                      (s, a) => s + a.tdsAndDeduction,
                      0
                    );
                    if (allocRecdSum === 0 && totalAmountNum > 0) {
                      const perBill =
                        Math.round((totalAmountNum / allocationsPayload.length) * 100) / 100;
                      allocationsPayload.forEach((a, idx) => {
                        a.amountReceived =
                          idx === allocationsPayload.length - 1
                            ? Math.round(
                                (totalAmountNum - perBill * (allocationsPayload.length - 1)) *
                                  100
                              ) / 100
                            : perBill;
                      });
                    }
                    if (allocTdsSum === 0 && totalTdsNum > 0) {
                      const perTds =
                        Math.round((totalTdsNum / allocationsPayload.length) * 100) / 100;
                      allocationsPayload.forEach((a, idx) => {
                        a.tdsAndDeduction =
                          idx === allocationsPayload.length - 1
                            ? Math.round(
                                (totalTdsNum - perTds * (allocationsPayload.length - 1)) * 100
                              ) / 100
                            : perTds;
                      });
                    }
                  }

                  const resolvedBillNo =
                    mrPurpose === 'Against Bill'
                      ? allocationsPayload.map((a) => a.billNo).join(', ')
                      : mrPurpose.toUpperCase();

                  if (mrPurpose === 'Against Bill' && allocationsPayload.length === 0) {
                    setNotice(
                      'Please select one or more Client Bill Nos (or enter manual Bill No) or switch payment type to On Account / Advance.'
                    );
                    return;
                  }

                  const anyMarkedPaid = allocationsPayload.some((a) => a.markBillAsPaid);

                  const rec = await apiRequest<MoneyReceiptRecord>(
                    '/api/money-receipts',
                    'POST',
                    {
                      receiptDate: mrDate,
                      clientId: selectedClientObj.id,
                      clientName: selectedClientObj.name,
                      paymentPurpose: mrPurpose,
                      billId:
                        mrPurpose === 'Against Bill'
                          ? allocationsPayload[0]?.billId || ''
                          : '',
                      billNo: resolvedBillNo,
                      billAllocations:
                        mrPurpose === 'Against Bill' ? allocationsPayload : undefined,
                      markBillAsPaid: mrPurpose === 'Against Bill' ? anyMarkedPaid : false,
                      amountReceived: totalAmountNum,
                      tdsAndDeduction: totalTdsNum,
                      paymentMode: mrMode,
                      bankName: isCashMode ? '' : mrBankName.trim(),
                      referenceNo: isCashMode ? 'CASH' : mrRef.trim(),
                      instrumentDate: isCashMode ? mrDate : mrInstrumentDate || mrDate,
                      remarks:
                        mrRemarks.trim() ||
                        (mrPurpose === 'Against Bill'
                          ? `Payment against ${
                              allocationsPayload.length > 1
                                ? `${allocationsPayload.length} Bills (${resolvedBillNo})`
                                : resolvedBillNo
                            }`
                          : `${mrPurpose} payment received with thanks`),
                    }
                  );
                  setMrSelectedBills([]);
                  setMrManualBillNos('');
                  setMrShowManualInput(false);
                  setMrAmount('');
                  setMrTds('0');
                  setMrBankName('');
                  setMrRef('');
                  setMrRemarks('');
                  exportMoneyReceiptPdf(rec, selectedClientObj);
                  setPreviewReceipt(rec);
                  setNotice(
                    mrPurpose === 'Against Bill'
                      ? `Money Receipt ${rec.receiptNo} issued against ${
                          allocationsPayload.length > 1
                            ? `${allocationsPayload.length} Bills (${resolvedBillNo})`
                            : `Bill ${resolvedBillNo}`
                        }${
                          anyMarkedPaid ? ' (Marked as Paid in Outstanding Report)' : ''
                        } and downloaded as A4 PDF.`
                      : `Money Receipt ${rec.receiptNo} issued and downloaded as A4 PDF.`
                  );
                }}
                className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Issue Client Money Receipt
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Generates cool A4 Official Receipt PDF with appreciation message
                    </p>
                  </div>
                  <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-1 font-mono text-[11px] font-bold text-emerald-800">
                    {nextMrNoPreview}
                  </span>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Received With Thanks From (Name of Client) *
                  </label>
                  <select
                    required
                    value={selectedClientObj?.id || ''}
                    onChange={(e) => {
                      setMrClientId(e.target.value);
                      setMrSelectedBills([]);
                      setMrManualBillNos('');
                      setMrShowManualInput(false);
                      setMrAmount('');
                      setMrTds('0');
                    }}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-900"
                  >
                    {db.masters.clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.category})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Against Bill No / On Account / Advance *
                    </label>
                    <select
                      value={mrPurpose}
                      onChange={(e) => {
                        const nextPurpose = e.target.value as
                          | 'Against Bill'
                          | 'On Account'
                          | 'Advance';
                        setMrPurpose(nextPurpose);
                        if (nextPurpose !== 'Against Bill') {
                          setMrSelectedBills([]);
                          setMrManualBillNos('');
                          setMrShowManualInput(false);
                        }
                      }}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium"
                    >
                      <option value="Against Bill">Against Bill No(s)</option>
                      <option value="On Account">On Account</option>
                      <option value="Advance">Advance</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Receipt Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={mrDate}
                      onChange={(e) => setMrDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
                    />
                  </div>
                </div>

                {mrPurpose === 'Against Bill' && (
                  <div className="space-y-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Against Bill No(s) — Select One or Multiple Bills *
                    </label>

                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                      <span className="text-slate-500">
                        {clientBillsForSelect.length > 0
                          ? `${pendingBillsForClient.length} Pending / ${clientBillsForSelect.length} Total Bill${clientBillsForSelect.length > 1 ? 's' : ''}`
                          : 'No billed invoices found for client'}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {pendingBillsForClient.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = pendingBillsForClient.map((b) => ({
                                billId: b.billId,
                                billNo: b.billNo,
                                amountReceived:
                                  b.pendingAmount > 0
                                    ? String(Math.round(b.pendingAmount))
                                    : '0',
                                tdsAndDeduction: '0',
                                markBillAsPaid: true,
                              }));
                              syncTotalsFromSelectedBills(next);
                            }}
                            className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-800 hover:bg-blue-100"
                          >
                            Select All Pending ({pendingBillsForClient.length})
                          </button>
                        )}
                        {mrSelectedBills.length > 0 && (
                          <button
                            type="button"
                            onClick={() => syncTotalsFromSelectedBills([])}
                            className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"
                          >
                            Clear ({mrSelectedBills.length})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setMrShowManualInput((prev) => !prev)}
                          className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                            mrShowManualInput
                              ? 'border-amber-300 bg-amber-50 text-amber-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {mrShowManualInput ? 'Hide Manual' : '+ Manual Bill'}
                        </button>
                      </div>
                    </div>

                    {clientBillsForSelect.length > 0 && (
                      <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100 bg-white">
                        {clientBillsForSelect.map((b) => {
                          const selectedEntry = mrSelectedBills.find(
                            (s) =>
                              s.billId === b.billId ||
                              s.billNo.trim().toUpperCase() === b.billNo.trim().toUpperCase()
                          );
                          const isChecked = Boolean(selectedEntry);
                          return (
                            <div
                              key={b.key}
                              className={`px-2.5 py-2 transition ${
                                isChecked ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                              }`}
                            >
                              <label className="flex items-start gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleMrBillSelection(b)}
                                  className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-blue-700 shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                                    <span className="font-mono text-xs font-bold text-slate-900">
                                      {b.billNo}
                                      <span className="ml-1.5 text-[10px] font-normal text-slate-500">
                                        ({b.billDateFormatted})
                                      </span>
                                    </span>
                                    <span
                                      className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                        b.status === 'Paid'
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : b.status === 'Part Paid'
                                          ? 'bg-amber-100 text-amber-900'
                                          : 'bg-red-100 text-red-700'
                                      }`}
                                    >
                                      {b.status}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-2.5 font-mono text-[10px] text-slate-600">
                                    <span>Bill: ₹{b.totalBillAmount.toLocaleString('en-IN')}</span>
                                    {b.settledTotal > 0 && (
                                      <span className="text-emerald-700">
                                        Settled: ₹{b.settledTotal.toLocaleString('en-IN')}
                                      </span>
                                    )}
                                    <span className="font-bold text-blue-900">
                                      Pending: ₹{b.pendingAmount.toLocaleString('en-IN')}
                                    </span>
                                  </div>
                                </div>
                              </label>

                              {isChecked && selectedEntry && (
                                <div className="mt-2 ml-5 grid grid-cols-12 items-center gap-2 rounded-md border border-blue-200 bg-white px-2 py-1.5">
                                  <div className="col-span-4">
                                    <span className="block text-[9px] font-semibold uppercase text-slate-500">
                                      Recd (₹)
                                    </span>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={selectedEntry.amountReceived}
                                      onChange={(e) =>
                                        updateMrBillAllocation(selectedEntry.billId, {
                                          amountReceived: e.target.value,
                                        })
                                      }
                                      className="w-full rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-900"
                                    />
                                  </div>
                                  <div className="col-span-3">
                                    <span className="block text-[9px] font-semibold uppercase text-slate-500">
                                      TDS (₹)
                                    </span>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={selectedEntry.tdsAndDeduction}
                                      onChange={(e) =>
                                        updateMrBillAllocation(selectedEntry.billId, {
                                          tdsAndDeduction: e.target.value,
                                        })
                                      }
                                      className="w-full rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[11px] text-slate-700"
                                    />
                                  </div>
                                  <label className="col-span-5 flex items-center gap-1.5 pt-2.5 text-[10px] font-semibold text-emerald-900 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={selectedEntry.markBillAsPaid}
                                      onChange={(e) =>
                                        updateMrBillAllocation(selectedEntry.billId, {
                                          markBillAsPaid: e.target.checked,
                                        })
                                      }
                                      className="h-3.5 w-3.5 rounded border-emerald-400 text-emerald-700"
                                    />
                                    <span>Mark Paid</span>
                                  </label>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {mrSelectedBills.length > 0 && (
                      <div className="rounded-lg border border-blue-200 bg-blue-50/80 px-3 py-1.5 text-[11px] text-blue-950">
                        <span className="font-bold">
                          Selected ({mrSelectedBills.length} Bill
                          {mrSelectedBills.length > 1 ? 's' : ''}):
                        </span>{' '}
                        <span className="font-mono">
                          {mrSelectedBills.map((s) => s.billNo).join(', ')}
                        </span>
                      </div>
                    )}

                    {(mrShowManualInput || clientBillsForSelect.length === 0) && (
                      <div>
                        <input
                          type="text"
                          required={mrSelectedBills.length === 0}
                          value={mrManualBillNos}
                          onChange={(e) => setMrManualBillNos(e.target.value)}
                          placeholder="Enter manual Bill No(s), comma-separated (e.g. BNAS/25-26/0091, BNAS/25-26/0092)"
                          className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                        />
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Amount Received (INR) *
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={mrAmount}
                      onChange={(e) => setMrAmount(e.target.value)}
                      placeholder="e.g. 103936"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      TDS &amp; Other Deduction (If Any)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={mrTds}
                      onChange={(e) => setMrTds(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                    />
                  </div>
                </div>

                {Number(mrAmount || 0) > 0 && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-[11px] font-medium text-emerald-900">
                    {numberToIndianWords(Number(mrAmount || 0))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Mode of Payment *
                    </label>
                    <select
                      value={mrMode}
                      onChange={(e) => setMrMode(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium"
                    >
                      <option value="NEFT">NEFT (Bank)</option>
                      <option value="RTGS">RTGS (Bank)</option>
                      <option value="Cheque">Cheque (Bank)</option>
                      <option value="UPI">UPI (Bank)</option>
                      <option value="IMPS">IMPS (Bank)</option>
                      <option value="Cash">Cash</option>
                    </select>
                  </div>
                  {!isCashMode && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Bank Name
                      </label>
                      <input
                        value={mrBankName}
                        onChange={(e) => setMrBankName(e.target.value)}
                        placeholder="e.g. HDFC / SBI / Axis"
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                      />
                    </div>
                  )}
                </div>

                {!isCashMode && (
                  <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                        Cheque / UTR / Ref No *
                      </label>
                      <input
                        required
                        value={mrRef}
                        onChange={(e) => setMrRef(e.target.value)}
                        placeholder="Cheque or UTR No"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                        Cheque / Txn Date
                      </label>
                      <input
                        type="date"
                        value={mrInstrumentDate}
                        onChange={(e) => setMrInstrumentDate(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Remarks / Narration
                  </label>
                  <input
                    value={mrRemarks}
                    onChange={(e) => setMrRemarks(e.target.value)}
                    placeholder="Optional narration shown on A4 Money Receipt"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Issue &amp; Download A4 Money Receipt PDF
                </button>
              </form>

              <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Issued Money Receipts ({db.moneyReceipts.length})
                </h3>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2.5">Receipt No</th>
                        <th className="px-3 py-2.5">Client &amp; Purpose / Bank</th>
                        <th className="px-3 py-2.5 text-right">Received</th>
                        <th className="px-3 py-2.5 text-right">TDS/Ded</th>
                        <th className="px-3 py-2.5 text-right">A4 Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {db.moneyReceipts.map((mr) => {
                        const mrClient = db.masters.clients.find(
                          (c) => c.id === mr.clientId || c.name === mr.clientName
                        );
                        return (
                          <tr key={mr.id} className="hover:bg-slate-50">
                            <td className="px-3 py-3 font-mono font-semibold whitespace-nowrap">
                              {mr.receiptNo}
                              <div className="text-[10px] font-normal text-slate-500">
                                {formatLedgerDdMmYyyy(mr.receiptDate)}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="font-semibold text-slate-900">{mr.clientName}</div>
                              <div className="font-mono text-[11px] text-slate-500">
                                {mr.paymentPurpose && mr.paymentPurpose !== 'Against Bill'
                                  ? mr.paymentPurpose
                                  : `Against ${mr.billNo}`}{' '}
                                · {mr.paymentMode}
                                {mr.bankName ? ` (${mr.bankName})` : ''}
                                {mr.referenceNo ? ` · Ref: ${mr.referenceNo}` : ''}
                              </div>
                            </td>
                            <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-emerald-700 whitespace-nowrap">
                              ₹{mr.amountReceived.toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                              ₹{mr.tdsAndDeduction.toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setPreviewReceipt(mr)}
                                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                                >
                                  <Eye className="h-3 w-3" />
                                  View A4
                                </button>
                                <button
                                  type="button"
                                  onClick={() => exportMoneyReceiptPdf(mr, mrClient)}
                                  className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                                >
                                  <FileText className="h-3 w-3" />
                                  A4 PDF
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {previewReceipt && (() => {
              const pClient = db.masters.clients.find(
                (c) =>
                  c.id === previewReceipt.clientId ||
                  c.name === previewReceipt.clientName
              );
              const pPurpose =
                previewReceipt.paymentPurpose ||
                (previewReceipt.billNo ? 'Against Bill' : 'On Account');
              const pIsCash = previewReceipt.paymentMode.toLowerCase() === 'cash';
              const pTotal =
                previewReceipt.amountReceived + previewReceipt.tdsAndDeduction;
              return (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4">
                  <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-300 bg-slate-100 p-4 shadow-2xl">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                        A4 Official Money Receipt Preview — {previewReceipt.receiptNo}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => exportMoneyReceiptPdf(previewReceipt, pClient)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download A4 PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewReceipt(null)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <X className="h-3.5 w-3.5" />
                          Close
                        </button>
                      </div>
                    </div>

                    {/* A4 Paper Sheet Preview (BNAS Logo Color Look) */}
                    <div className="mx-auto rounded border-2 border-blue-700 bg-white p-6 shadow-md space-y-4">
                      <div className="border-b-4 border-yellow-400 bg-blue-700 p-4 text-white flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <img
                            src="/assets/aistudio/Screenshot__390__ce486e42.png"
                            alt="BNAS Total Outdoor Solutions"
                            className="h-12 w-auto rounded object-contain shadow-sm shrink-0"
                          />
                          <div>
                            <div className="font-display text-lg font-bold">
                              BNAS PRIVATE LIMITED
                            </div>
                            <div className="text-[11px] text-blue-100">
                              Total Outdoor Solutions · OOH Media, Hoardings &amp; Billboards
                            </div>
                          </div>
                        </div>
                        <div className="rounded border border-yellow-400 bg-blue-900 px-3 py-1.5 text-center">
                          <div className="text-xs font-bold tracking-wider text-white">MONEY RECEIPT</div>
                          <div className="text-[10px] text-yellow-300">ORIGINAL / CLIENT COPY</div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-blue-200 bg-blue-50 px-3 py-2 text-xs">
                        <div>
                          <span className="font-bold text-blue-800">MONEY RECEIPT NO : </span>
                          <span className="font-mono font-bold text-slate-900">
                            {previewReceipt.receiptNo}
                          </span>
                        </div>
                        <div>
                          <span className="font-bold text-blue-800">RECEIPT DATE : </span>
                          <span className="font-mono font-bold text-slate-900">
                            {formatLedgerDdMmYyyy(previewReceipt.receiptDate)}
                          </span>
                        </div>
                      </div>

                      <div className="rounded border border-yellow-400 bg-yellow-50 px-4 py-2.5 text-center">
                        <div className="text-sm font-bold text-blue-900">
                          Thank you so much for your payment!
                        </div>
                        <div className="text-[11px] italic text-blue-700">
                          We truly appreciate your prompt settlement, valued partnership, and continued trust in BNAS Private Limited.
                        </div>
                      </div>

                      <table className="w-full border-collapse border border-blue-200 text-xs">
                        <tbody>
                          <tr className="border-b border-blue-100">
                            <td className="w-2/5 bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                              RECEIVED WITH THANKS FROM
                            </td>
                            <td className="px-3 py-2.5 font-bold text-slate-900">
                              {previewReceipt.clientName}
                              {pClient?.gstNo && (
                                <div className="text-[11px] font-normal text-slate-500">
                                  GSTIN: {pClient.gstNo}
                                </div>
                              )}
                            </td>
                          </tr>
                          <tr className="border-b border-blue-100">
                            <td className="bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                              AMOUNT RECEIVED
                            </td>
                            <td className="bg-blue-50 px-3 py-2.5 font-mono font-bold text-blue-900">
                              ₹{previewReceipt.amountReceived.toLocaleString('en-IN')}.00
                              <div className="font-sans text-[11px] font-medium text-blue-700">
                                ({numberToIndianWords(previewReceipt.amountReceived)})
                              </div>
                            </td>
                          </tr>
                          <tr className="border-b border-blue-100">
                            <td className="bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                              AGAINST BILL NO / ON ACCOUNT / ADVANCE
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-slate-900">
                              {pPurpose === 'Against Bill'
                                ? `Against Bill No : ${previewReceipt.billNo}`
                                : pPurpose.toUpperCase()}
                            </td>
                          </tr>
                          <tr className="border-b border-blue-100">
                            <td className="bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                              MODE OF PAYMENT
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-slate-900">
                              {previewReceipt.paymentMode.toUpperCase()}
                            </td>
                          </tr>
                          <tr className="border-b border-blue-100">
                            <td className="bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                              PAYMENT DETAILS
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-slate-800">
                              {pIsCash
                                ? 'N/A — Cash Receipt'
                                : [
                                    previewReceipt.bankName
                                      ? `Bank: ${previewReceipt.bankName}`
                                      : '',
                                    previewReceipt.referenceNo
                                      ? `Cheque / UTR: ${previewReceipt.referenceNo}`
                                      : '',
                                    previewReceipt.instrumentDate
                                      ? `Date: ${formatLedgerDdMmYyyy(previewReceipt.instrumentDate)}`
                                      : '',
                                  ]
                                    .filter(Boolean)
                                    .join(' | ')}
                            </td>
                          </tr>
                          <tr className="border-b border-blue-100">
                            <td className="bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                              TDS AND OTHER DEDUCTION IF ANY
                            </td>
                            <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                              {previewReceipt.tdsAndDeduction > 0
                                ? `₹${previewReceipt.tdsAndDeduction.toLocaleString('en-IN')}.00 (Total Credit: ₹${pTotal.toLocaleString('en-IN')}.00)`
                                : 'Nil (₹0.00)'}
                            </td>
                          </tr>
                          <tr>
                            <td className="bg-blue-50/70 px-3 py-2.5 font-bold text-blue-900 border-r border-blue-200">
                              MONEY RECEIPT NO
                            </td>
                            <td className="px-3 py-2.5 font-mono font-bold text-slate-900">
                              {previewReceipt.receiptNo}
                              {previewReceipt.remarks && (
                                <div className="font-sans text-[11px] font-normal text-slate-500">
                                  Remarks: {previewReceipt.remarks}
                                </div>
                              )}
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      <div className="rounded border border-blue-200 bg-blue-50 px-3 py-2 text-center text-[11px] font-semibold text-blue-900">
                        Thank you for choosing BNAS Private Limited — Total Outdoor Solutions!
                      </div>

                      <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2.5 text-center">
                        <div className="text-[11px] font-bold uppercase tracking-wide text-blue-700">
                          This is a computer-generated receipt and does not require any signature.
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-500">
                          Issued electronically by BNAS PRIVATE LIMITED · Accounts &amp; Finance Department
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        );
      })()}

      {/* 4B. TDS & Other Adjustment (Credit Amount from Client Outstanding) */}
      {tab === 'tds-adjustment' && (() => {
        const selectedAdjClient =
          db.masters.clients.find((c) => c.id === adjClientId) || db.masters.clients[0];
        const adjYear = (adjDate || todayIso).slice(0, 4);
        let maxAdjSeq = 0;
        for (const existing of clientAdjustmentsList) {
          const m = String(existing.adjustmentNo || '').match(/(\d+)$/);
          if (m) maxAdjSeq = Math.max(maxAdjSeq, Number(m[1]));
        }
        const nextAdjNoPreview = `BNAS-ADJ-${adjYear}-${String(maxAdjSeq + 1).padStart(3, '0')}`;

        const selectedAdjBillSummary = selectedAdjClient
          ? buildClientBillWiseOutstanding(
              selectedAdjClient,
              db.actualBillings,
              db.moneyReceipts,
              '',
              clientAdjustmentsList
            )
          : null;

        const adjClientBillsForSelect = selectedAdjBillSummary
          ? [...selectedAdjBillSummary.bills].sort((a, b) => {
              const aPaid = a.status === 'Paid' ? 1 : 0;
              const bPaid = b.status === 'Paid' ? 1 : 0;
              if (aPaid !== bPaid) return aPaid - bPaid;
              return b.billDate.localeCompare(a.billDate);
            })
          : [];

        const selectedAdjBillObj =
          adjBillEntryMode === 'select' && (adjBillId || adjBillNo)
            ? adjClientBillsForSelect.find(
                (b) =>
                  b.billId === adjBillId ||
                  b.billIds.includes(adjBillId) ||
                  b.billNo.trim().toUpperCase() === adjBillNo.trim().toUpperCase()
              ) || null
            : null;

        const adjQuery = adjSearch.trim().toLowerCase();
        const filteredAdjustments = clientAdjustmentsList.filter((a) => {
          if (adjFilterClientId !== 'ALL' && a.clientId !== adjFilterClientId) return false;
          if (!adjQuery) return true;
          return (
            a.adjustmentNo.toLowerCase().includes(adjQuery) ||
            a.clientName.toLowerCase().includes(adjQuery) ||
            a.adjustmentType.toLowerCase().includes(adjQuery) ||
            (a.billNo || '').toLowerCase().includes(adjQuery) ||
            (a.vendorName || '').toLowerCase().includes(adjQuery) ||
            (a.vendorBillNo || '').toLowerCase().includes(adjQuery) ||
            (a.tdsSectionOrRef || '').toLowerCase().includes(adjQuery) ||
            (a.remarks || '').toLowerCase().includes(adjQuery)
          );
        });
        const filteredAdjTotal = filteredAdjustments.reduce(
          (sum, a) => sum + Number(a.amount || 0),
          0
        );

        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!selectedAdjClient || adjSubmitting) return;
                  const amtNum = Number(adjAmount || 0);
                  if (!Number.isFinite(amtNum) || amtNum <= 0) {
                    setNotice('Please enter a valid Credit Adjustment Amount greater than 0.');
                    return;
                  }
                  const resolvedBillNo =
                    adjPurpose === 'Against Bill'
                      ? selectedAdjBillObj
                        ? selectedAdjBillObj.billNo
                        : adjBillNo.trim()
                      : 'ON ACCOUNT';
                  if (adjPurpose === 'Against Bill' && !resolvedBillNo) {
                    setNotice(
                      'Please select a Client Bill No (or enter Bill No manually), or switch to On Account.'
                    );
                    return;
                  }

                  const isVendorBillAdj = adjType === 'Vendor Bill Adjustment';
                  if (isVendorBillAdj && !adjVendorName.trim()) {
                    setNotice('Please enter or select the Vendor Name for Vendor Bill Adjustment.');
                    return;
                  }

                  setAdjSubmitting(true);
                  try {
                    const created = await apiRequest<ClientAdjustmentRecord>(
                      '/api/client-adjustments',
                      'POST',
                      {
                        adjustmentDate: adjDate,
                        clientId: selectedAdjClient.id,
                        clientName: selectedAdjClient.name,
                        adjustmentType: adjType,
                        purpose: adjPurpose,
                        billId:
                          adjPurpose === 'Against Bill'
                            ? selectedAdjBillObj?.billId || adjBillId || ''
                            : '',
                        billNo: resolvedBillNo,
                        markBillAsPaid:
                          adjPurpose === 'Against Bill' ? adjMarkBillAsPaid : false,
                        amount: amtNum,
                        tdsSectionOrRef: adjSectionOrRef.trim(),
                        vendorName: isVendorBillAdj ? adjVendorName.trim() : '',
                        vendorBillNo: isVendorBillAdj ? adjVendorBillNo.trim() : '',
                        vendorBillDate: isVendorBillAdj ? adjVendorBillDate.trim() : '',
                        remarks:
                          adjRemarks.trim() ||
                          (isVendorBillAdj
                            ? `Less: Vendor Bill Adjustment${adjVendorName.trim() ? ` (${adjVendorName.trim()})` : ''}${adjVendorBillNo.trim() ? ` · V.Bill ${adjVendorBillNo.trim()}` : ''}`
                            : adjPurpose === 'Against Bill'
                            ? `${adjType} credited against Bill ${resolvedBillNo}`
                            : `${adjType} credited on account`),
                        createdBy: currentUser.name,
                      }
                    );
                    await refreshState();
                    setAdjBillId('');
                    setAdjBillNo('');
                    setAdjBillEntryMode('select');
                    setAdjMarkBillAsPaid(false);
                    setAdjAmount('');
                    setAdjSectionOrRef('');
                    setAdjVendorName('');
                    setAdjVendorBillNo('');
                    setAdjRemarks('');
                    exportClientAdjustmentPdf(created, selectedAdjClient);
                    setPreviewAdjustment(created);
                    setNotice(
                      isVendorBillAdj
                        ? `Less: Vendor Bill Adjustment ${created.adjustmentNo} (₹${created.amount.toLocaleString('en-IN')}) deducted from ${selectedAdjClient.name} ledger and downloaded as A4 PDF.`
                        : adjPurpose === 'Against Bill'
                        ? `${created.adjustmentType} ${created.adjustmentNo} (₹${created.amount.toLocaleString('en-IN')}) credited against Bill ${resolvedBillNo}${
                            created.markBillAsPaid
                              ? ' (Marked as Paid in Outstanding Report)'
                              : ''
                          } and downloaded as A4 PDF.`
                        : `${created.adjustmentType} ${created.adjustmentNo} (₹${created.amount.toLocaleString('en-IN')}) credited from ${selectedAdjClient.name} outstanding and downloaded as A4 PDF.`
                    );
                  } catch (err) {
                    setNotice(
                      err instanceof Error
                        ? err.message
                        : 'Failed to record TDS / Other Adjustment.'
                    );
                  } finally {
                    setAdjSubmitting(false);
                  }
                }}
                className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      TDS &amp; Other Adjustment
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Credits TDS, credit notes, discounts &amp; deductions directly from client outstanding
                    </p>
                  </div>
                  <span className="rounded border border-amber-300 bg-amber-50 px-2 py-1 font-mono text-[11px] font-bold text-amber-900">
                    {nextAdjNoPreview}
                  </span>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Name of Client (Account to Credit) *
                  </label>
                  <select
                    required
                    value={selectedAdjClient?.id || ''}
                    onChange={(e) => {
                      setAdjClientId(e.target.value);
                      setAdjBillId('');
                      setAdjBillNo('');
                      setAdjBillEntryMode('select');
                      setAdjMarkBillAsPaid(false);
                    }}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-900"
                  >
                    {db.masters.clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.category})
                      </option>
                    ))}
                  </select>
                  {selectedAdjBillSummary && (
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px]">
                      <span className="text-slate-600">Current Net Outstanding:</span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        ₹{selectedAdjBillSummary.netReceivable.toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Adjustment Category *
                    </label>
                    <select
                      value={adjType}
                      onChange={(e) => setAdjType(e.target.value as ClientAdjustmentType)}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-900"
                    >
                      <option value="TDS Deduction">TDS Deduction</option>
                      <option value="Vendor Bill Adjustment">Less: Vendor Bill Adjustment</option>
                      <option value="Credit Note / Rate Difference">Credit Note / Rate Difference</option>
                      <option value="Discount / Rebate">Discount / Rebate</option>
                      <option value="GST Adjustment">GST Adjustment</option>
                      <option value="Short Payment / Write-Off">Short Payment / Write-Off</option>
                      <option value="Other Adjustment">Other Adjustment</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Adjustment Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={adjDate}
                      onChange={(e) => setAdjDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
                    />
                  </div>
                </div>

                {adjType === 'Vendor Bill Adjustment' && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3 space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-rose-900">
                      Less: Vendor Bill Details (Deducted from Client Ledger)
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Vendor / Agency Name *
                      </label>
                      <input
                        type="text"
                        list="vendor-bill-adj-suggestions"
                        required
                        value={adjVendorName}
                        onChange={(e) => setAdjVendorName(e.target.value)}
                        placeholder="Select or type Vendor / Supplier name..."
                        className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-rose-500 focus:outline-none"
                      />
                      <datalist id="vendor-bill-adj-suggestions">
                        {vendorNameSuggestions.map((vn) => (
                          <option key={vn} value={vn} />
                        ))}
                      </datalist>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Vendor Bill / Invoice No
                        </label>
                        <input
                          type="text"
                          value={adjVendorBillNo}
                          onChange={(e) => setAdjVendorBillNo(e.target.value)}
                          placeholder="e.g. VB/26-27/048"
                          className="w-full rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Vendor Bill Date
                        </label>
                        <input
                          type="date"
                          value={adjVendorBillDate}
                          onChange={(e) => setAdjVendorBillDate(e.target.value)}
                          className="w-full rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Against Bill No / On Account *
                    </label>
                    <select
                      value={adjPurpose}
                      onChange={(e) => {
                        const nextPurpose = e.target.value as 'Against Bill' | 'On Account';
                        setAdjPurpose(nextPurpose);
                        if (nextPurpose !== 'Against Bill') {
                          setAdjBillId('');
                          setAdjBillNo('');
                          setAdjMarkBillAsPaid(false);
                        }
                      }}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium"
                    >
                      <option value="Against Bill">Against Bill No</option>
                      <option value="On Account">On Account</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Credit Amount (INR) *
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={adjAmount}
                      onChange={(e) => setAdjAmount(e.target.value)}
                      placeholder="e.g. 2500"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs font-bold text-amber-900"
                    />
                  </div>
                </div>

                {Number(adjAmount || 0) > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-1.5 text-[11px] font-medium text-amber-950">
                    Credit to Client: {numberToIndianWords(Number(adjAmount || 0))}
                  </div>
                )}

                {adjPurpose === 'Against Bill' && (
                  <div className="space-y-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Against Bill No (Select Client Bill or Manual Entry) *
                    </label>
                    <select
                      value={
                        adjBillEntryMode === 'manual'
                          ? '__MANUAL__'
                          : selectedAdjBillObj?.billId || ''
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__MANUAL__') {
                          setAdjBillEntryMode('manual');
                          setAdjBillId('');
                          setAdjBillNo('');
                          return;
                        }
                        if (!val) {
                          setAdjBillEntryMode('select');
                          setAdjBillId('');
                          setAdjBillNo('');
                          return;
                        }
                        const picked = adjClientBillsForSelect.find((b) => b.billId === val);
                        setAdjBillEntryMode('select');
                        if (picked) {
                          setAdjBillId(picked.billId);
                          setAdjBillNo(picked.billNo);
                          if (!adjAmount && picked.pendingAmount > 0) {
                            setAdjAmount(String(Math.round(picked.pendingAmount)));
                          }
                        }
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-medium text-slate-900 focus:border-amber-600 focus:outline-none"
                    >
                      <option value="">
                        {adjClientBillsForSelect.length > 0
                          ? `-- Select Bill No (${adjClientBillsForSelect.filter((b) => b.status !== 'Paid').length} Pending / ${adjClientBillsForSelect.length} Total) --`
                          : '-- No Billed Invoices Found for Client --'}
                      </option>
                      {adjClientBillsForSelect.map((b) => (
                        <option key={b.key} value={b.billId}>
                          {b.billNo} · {b.billDateFormatted} · Bill ₹
                          {b.totalBillAmount.toLocaleString('en-IN')}
                          {b.status === 'Paid'
                            ? ' [PAID]'
                            : b.status === 'Part Paid'
                            ? ` · Pending ₹${b.pendingAmount.toLocaleString('en-IN')} [PART PAID]`
                            : ` · Pending ₹${b.pendingAmount.toLocaleString('en-IN')} [UNPAID]`}
                        </option>
                      ))}
                      <option value="__MANUAL__">
                        + Enter Bill No Manually (Opening / Other Bill)
                      </option>
                    </select>

                    {selectedAdjBillObj && adjBillEntryMode === 'select' && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-bold text-slate-900">
                            {selectedAdjBillObj.billNo} ({selectedAdjBillObj.billDateFormatted})
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              selectedAdjBillObj.status === 'Paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : selectedAdjBillObj.status === 'Part Paid'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {selectedAdjBillObj.status}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-700">
                          <span>
                            Bill: ₹{selectedAdjBillObj.totalBillAmount.toLocaleString('en-IN')}
                          </span>
                          <span className="text-emerald-700">
                            Settled: ₹{selectedAdjBillObj.settledTotal.toLocaleString('en-IN')}
                          </span>
                          <span className="font-bold text-amber-900">
                            Pending: ₹{selectedAdjBillObj.pendingAmount.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <label className="flex items-center gap-2 pt-0.5 text-[11px] font-semibold text-emerald-900 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={adjMarkBillAsPaid}
                            onChange={(e) => setAdjMarkBillAsPaid(e.target.checked)}
                            className="h-3.5 w-3.5 rounded border-emerald-400 text-emerald-700"
                          />
                          <span>
                            Mark Bill <span className="font-mono">{selectedAdjBillObj.billNo}</span> as Paid in Outstanding Report
                          </span>
                        </label>
                      </div>
                    )}

                    {(adjBillEntryMode === 'manual' || adjClientBillsForSelect.length === 0) && (
                      <input
                        type="text"
                        required
                        value={adjBillNo}
                        onChange={(e) => setAdjBillNo(e.target.value)}
                        placeholder="Enter Bill No manually (e.g. BNAS/26-27/0118)"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                      />
                    )}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    TDS Section / Form 16A / Credit Note Ref No
                  </label>
                  <input
                    value={adjSectionOrRef}
                    onChange={(e) => setAdjSectionOrRef(e.target.value)}
                    placeholder="e.g. Sec 194C (2%) / Form 16A Q3 / CN-2026-04"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Remarks / Narration
                  </label>
                  <input
                    value={adjRemarks}
                    onChange={(e) => setAdjRemarks(e.target.value)}
                    placeholder="Reason for TDS / adjustment credit shown in Client Ledger"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={adjSubmitting}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-800 disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  {adjSubmitting
                    ? 'Crediting Client Account...'
                    : 'Credit Client & Download A4 Adjustment PDF'}
                </button>
              </form>

              <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Recorded TDS &amp; Other Adjustments ({filteredAdjustments.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Total Credited to Client Outstanding:{' '}
                      <span className="font-mono font-bold text-amber-800">
                        ₹{filteredAdjTotal.toLocaleString('en-IN')}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={adjFilterClientId}
                      onChange={(e) => setAdjFilterClientId(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                    >
                      <option value="ALL">All Clients</option>
                      {db.masters.clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                      <input
                        value={adjSearch}
                        onChange={(e) => setAdjSearch(e.target.value)}
                        placeholder="Search voucher, bill, ref..."
                        className="w-44 rounded-lg border border-slate-200 pl-8 pr-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2.5">Voucher No</th>
                        <th className="px-3 py-2.5">Client &amp; Category / Bill Ref</th>
                        <th className="px-3 py-2.5 text-right">Credit Amt</th>
                        <th className="px-3 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredAdjustments.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                            No TDS or Other Adjustment entries recorded yet. Post a credit adjustment on the left to reduce client outstanding.
                          </td>
                        </tr>
                      ) : (
                        filteredAdjustments.map((adj) => {
                          const adjClient = db.masters.clients.find(
                            (c) => c.id === adj.clientId || c.name === adj.clientName
                          );
                          return (
                            <tr key={adj.id} className="hover:bg-slate-50">
                              <td className="px-3 py-3 font-mono font-semibold whitespace-nowrap">
                                {adj.adjustmentNo}
                                <div className="text-[10px] font-normal text-slate-500">
                                  {formatLedgerDdMmYyyy(adj.adjustmentDate)}
                                </div>
                              </td>
                              <td className="px-3 py-3">
                                <div className="font-semibold text-slate-900">
                                  {adj.clientName}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                                  <span
                                    className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                      adj.adjustmentType === 'Vendor Bill Adjustment'
                                        ? 'bg-rose-50 border-rose-200 text-rose-900'
                                        : 'bg-amber-50 border-amber-200 text-amber-900'
                                    }`}
                                  >
                                    {adj.adjustmentType === 'Vendor Bill Adjustment'
                                      ? 'Less: Vendor Bill Adjustment'
                                      : adj.adjustmentType}
                                  </span>
                                  <span className="font-mono text-slate-600">
                                    {adj.purpose === 'Against Bill'
                                      ? `Against ${adj.billNo}`
                                      : 'On Account'}
                                  </span>
                                  {adj.tdsSectionOrRef && (
                                    <span className="font-mono text-slate-500">
                                      · Ref: {adj.tdsSectionOrRef}
                                    </span>
                                  )}
                                </div>
                                {adj.adjustmentType === 'Vendor Bill Adjustment' &&
                                  (adj.vendorName || adj.vendorBillNo) && (
                                    <div className="mt-0.5 font-mono text-[11px] font-medium text-rose-800">
                                      {adj.vendorName ? `Vendor: ${adj.vendorName}` : ''}
                                      {adj.vendorBillNo
                                        ? `${adj.vendorName ? ' · ' : ''}V.Bill: ${adj.vendorBillNo}`
                                        : ''}
                                      {adj.vendorBillDate
                                        ? ` (Dt ${formatLedgerDdMmYyyy(adj.vendorBillDate)})`
                                        : ''}
                                    </div>
                                  )}
                                {adj.remarks && (
                                  <div className="mt-0.5 text-[11px] text-slate-500">
                                    {adj.remarks}
                                  </div>
                                )}
                              </td>
                              <td
                                className={`px-3 py-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                                  adj.adjustmentType === 'Vendor Bill Adjustment'
                                    ? 'text-rose-700'
                                    : 'text-amber-800'
                                }`}
                              >
                                −₹{adj.amount.toLocaleString('en-IN')}
                              </td>
                              <td className="px-3 py-3 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setPreviewAdjustment(adj)}
                                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                                  >
                                    <Eye className="h-3 w-3" />
                                    View A4
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => exportClientAdjustmentPdf(adj, adjClient)}
                                    className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                                  >
                                    <FileText className="h-3 w-3" />
                                    A4 PDF
                                  </button>
                                  <button
                                    type="button"
                                    title="Super Admin: Delete Adjustment Entry"
                                    onClick={() => {
                                      requestSuperAdmin(async (auth) => {
                                        try {
                                          await apiRequest(
                                            `/api/client-adjustments/${adj.id}`,
                                            'DELETE',
                                            {
                                              actor: currentUser.name,
                                              superAdminId: auth.userId,
                                              superAdminPassword: auth.password,
                                            }
                                          );
                                          if (previewAdjustment?.id === adj.id) {
                                            setPreviewAdjustment(null);
                                          }
                                          setNotice(
                                            `Deleted ${adj.adjustmentType} ${adj.adjustmentNo} for ${adj.clientName}.`
                                          );
                                        } catch (err) {
                                          setNotice(
                                            err instanceof Error
                                              ? err.message
                                              : 'Failed to delete adjustment entry.'
                                          );
                                        }
                                      }, true);
                                    }}
                                    className="inline-flex items-center justify-center rounded border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {previewAdjustment && (() => {
              const pClient = db.masters.clients.find(
                (c) =>
                  c.id === previewAdjustment.clientId ||
                  c.name === previewAdjustment.clientName
              );
              return (
                <div className="rounded-xl border-2 border-amber-300 bg-white shadow-sm overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-5 py-3">
                    <div className="flex items-center gap-2">
                      <Receipt className="h-4 w-4 text-amber-800" />
                      <span className="font-display text-sm font-bold text-amber-950">
                        A4 Credit Adjustment Voucher Preview — {previewAdjustment.adjustmentNo}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => exportClientAdjustmentPdf(previewAdjustment, pClient)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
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
                        onClick={() => setPreviewAdjustment(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Close
                      </button>
                    </div>
                  </div>

                  <div className="p-6 bg-amber-50/40">
                    <div className="mx-auto max-w-3xl rounded-lg border-2 border-amber-700 bg-white p-6 shadow-sm space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-900 px-5 py-4 text-white border-b-4 border-amber-400">
                        <div>
                          <div className="font-display text-base font-bold tracking-wide">
                            BNAS PRIVATE LIMITED
                          </div>
                          <div className="text-[11px] text-slate-300">
                            4th Floor, Maa Kamakhya Tower, Christian Basti, G.S. Road, Guwahati-781005
                          </div>
                          <div className="mt-1 text-[10px] font-bold tracking-wider text-amber-300">
                            ACCOUNTS &amp; CLIENT LEDGER CREDIT ADJUSTMENT
                          </div>
                        </div>
                        <div className="rounded border border-amber-400 bg-amber-900/70 px-3 py-2 text-center">
                          <div className="text-xs font-bold tracking-wide">
                            {previewAdjustment.adjustmentType === 'Vendor Bill Adjustment'
                              ? 'VENDOR BILL ADJ'
                              : 'CREDIT ADJUSTMENT'}
                          </div>
                          <div className="text-[10px] text-amber-200">
                            {previewAdjustment.adjustmentType === 'Vendor Bill Adjustment'
                              ? 'LESS FROM CLIENT LEDGER'
                              : 'TDS / OTHER CREDIT NOTE'}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-amber-200 bg-amber-50 px-4 py-2 text-xs">
                        <div>
                          <span className="font-bold text-amber-900">VOUCHER NO: </span>
                          <span className="font-mono font-bold text-slate-900">
                            {previewAdjustment.adjustmentNo}
                          </span>
                        </div>
                        <div>
                          <span className="font-bold text-amber-900">DATE: </span>
                          <span className="font-mono font-bold text-slate-900">
                            {formatLedgerDdMmYyyy(previewAdjustment.adjustmentDate)}
                          </span>
                        </div>
                      </div>

                      <table className="w-full border-collapse text-xs">
                        <tbody>
                          <tr className="border border-amber-200">
                            <td className="w-56 bg-amber-50/80 px-3 py-2.5 font-bold text-amber-950 border-r border-amber-200">
                              CLIENT ACCOUNT CREDITED
                            </td>
                            <td className="px-3 py-2.5 font-bold text-slate-900">
                              {previewAdjustment.clientName}
                              {pClient?.gstNo && (
                                <div className="font-normal text-[11px] text-slate-500">
                                  GSTIN: {pClient.gstNo}
                                  {pClient.contactNo ? ` · Ph: ${pClient.contactNo}` : ''}
                                </div>
                              )}
                            </td>
                          </tr>
                          <tr className="border border-amber-200">
                            <td className="bg-amber-50/80 px-3 py-2.5 font-bold text-amber-950 border-r border-amber-200">
                              ADJUSTMENT CATEGORY
                            </td>
                            <td className="px-3 py-2.5 font-semibold text-slate-900">
                              {previewAdjustment.adjustmentType === 'Vendor Bill Adjustment'
                                ? 'Less: Vendor Bill Adjustment'
                                : previewAdjustment.adjustmentType}
                            </td>
                          </tr>
                          {previewAdjustment.adjustmentType === 'Vendor Bill Adjustment' && (
                            <tr className="border border-amber-200 bg-rose-50/50">
                              <td className="bg-rose-50 px-3 py-2.5 font-bold text-rose-950 border-r border-amber-200">
                                VENDOR BILL PARTICULARS
                              </td>
                              <td className="px-3 py-2.5 font-mono font-semibold text-rose-900">
                                {previewAdjustment.vendorName || '—'}
                                {previewAdjustment.vendorBillNo
                                  ? ` · Vendor Bill No: ${previewAdjustment.vendorBillNo}`
                                  : ''}
                                {previewAdjustment.vendorBillDate
                                  ? ` · Date: ${formatLedgerDdMmYyyy(previewAdjustment.vendorBillDate)}`
                                  : ''}
                              </td>
                            </tr>
                          )}
                          <tr className="border border-amber-200 bg-amber-50/40">
                            <td className="bg-amber-50/80 px-3 py-2.5 font-bold text-amber-950 border-r border-amber-200">
                              CREDIT AMOUNT ADJUSTED
                            </td>
                            <td className="px-3 py-2.5 font-mono text-sm font-bold text-amber-900">
                              ₹{previewAdjustment.amount.toLocaleString('en-IN')}.00
                              <div className="font-sans text-[11px] font-medium text-slate-600">
                                ({numberToIndianWords(previewAdjustment.amount)})
                              </div>
                            </td>
                          </tr>
                          <tr className="border border-amber-200">
                            <td className="bg-amber-50/80 px-3 py-2.5 font-bold text-amber-950 border-r border-amber-200">
                              AGAINST BILL NO / ON ACCOUNT
                            </td>
                            <td className="px-3 py-2.5 font-mono font-semibold text-slate-800">
                              {previewAdjustment.purpose === 'Against Bill'
                                ? `Against Bill No: ${previewAdjustment.billNo}${
                                    previewAdjustment.markBillAsPaid ? ' (Marked as Paid)' : ''
                                  }`
                                : 'ON ACCOUNT'}
                            </td>
                          </tr>
                          <tr className="border border-amber-200">
                            <td className="bg-amber-50/80 px-3 py-2.5 font-bold text-amber-950 border-r border-amber-200">
                              TDS SECTION / REF NO
                            </td>
                            <td className="px-3 py-2.5 font-mono text-slate-800">
                              {previewAdjustment.tdsSectionOrRef || '—'}
                            </td>
                          </tr>
                          <tr className="border border-amber-200">
                            <td className="bg-amber-50/80 px-3 py-2.5 font-bold text-amber-950 border-r border-amber-200">
                              REMARKS / NARRATION
                            </td>
                            <td className="px-3 py-2.5 text-slate-700">
                              {previewAdjustment.remarks || '—'}
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2.5 text-center">
                        <div className="text-[11px] font-bold uppercase tracking-wide text-amber-800">
                          This is a computer-generated credit adjustment voucher and does not require any signature.
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-500">
                          Issued electronically by BNAS PRIVATE LIMITED · Accounts &amp; Finance Department
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        );
      })()}

      {/* 5. Client Outstanding Report */}
      {tab === 'outstanding' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Client Outstanding Report
                </h2>
                <p className="text-xs text-slate-500">
                  Formula: Opening Balance (As on Date) + Actual Billing − Money Receipt − TDS &amp; Other Adj − Less: Vendor Bill Adj = Total Receivable (As on{' '}
                  <span className="font-mono font-semibold text-slate-700">
                    {ledgerAsOnDate ? formatLedgerDdMmYyyy(ledgerAsOnDate) : 'Select Date'}
                  </span>
                  )
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-2.5">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    <Calendar className="h-3 w-3 text-blue-700" />
                    As On Date *
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      required
                      value={ledgerAsOnDate}
                      onChange={(e) => {
                        setLedgerAsOnDate(e.target.value);
                        if (e.target.value) setLedgerDateError(null);
                      }}
                      className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs font-semibold focus:outline-none ${
                        ledgerAsOnDate
                          ? 'border-slate-300 bg-white text-slate-900 focus:border-blue-700'
                          : 'border-red-400 bg-red-50 text-red-900'
                      }`}
                    />
                    {ledgerAsOnDate && (
                      <span className="font-mono text-[11px] font-semibold text-blue-800">
                        {formatLedgerDdMmYyyy(ledgerAsOnDate)}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!ledgerAsOnDate.trim()) {
                      setLedgerDateError('As On Date is mandatory to export Outstanding Report.');
                      return;
                    }
                    setLedgerDateError(null);
                    exportOutstandingReport(
                      db.masters.clients,
                      db.actualBillings,
                      db.moneyReceipts,
                      'excel',
                      ledgerAsOnDate,
                      clientAdjustmentsList
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Export Excel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!ledgerAsOnDate.trim()) {
                      setLedgerDateError('As On Date is mandatory to export Outstanding Report.');
                      return;
                    }
                    setLedgerDateError(null);
                    exportOutstandingReport(
                      db.masters.clients,
                      db.actualBillings,
                      db.moneyReceipts,
                      'pdf',
                      ledgerAsOnDate,
                      clientAdjustmentsList
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export PDF
                </button>
              </div>
            </div>

            {(ledgerDateError || !ledgerAsOnDate.trim()) && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-800">
                {ledgerDateError || 'As On Date is mandatory — please select a date to view or download the Details Ledger.'}
              </div>
            )}

            {/* View Switcher: Client Summary vs. Bill-Wise Outstanding */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setOutstandingViewMode('summary')}
                  className={`rounded-md px-3 py-1.5 font-semibold transition ${
                    outstandingViewMode === 'summary'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Client Summary ({outstandingRows.length})
                </button>
                <button
                  type="button"
                  onClick={() => setOutstandingViewMode('bill-wise')}
                  className={`rounded-md px-3 py-1.5 font-semibold transition ${
                    outstandingViewMode === 'bill-wise'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Bill-Wise Outstanding (
                  {outstandingRows.reduce((s, r) => s + r.billWise.totalBillsCount, 0)} Bills ·{' '}
                  {outstandingRows.reduce(
                    (s, r) => s + r.billWise.unpaidBillsCount + r.billWise.partPaidBillsCount,
                    0
                  )}{' '}
                  Pending)
                </button>
              </div>

              {outstandingViewMode === 'bill-wise' && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={billWiseClientFilter}
                    onChange={(e) => setBillWiseClientFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                  >
                    <option value="ALL">All Clients</option>
                    {db.masters.clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={billWiseStatusFilter}
                    onChange={(e) =>
                      setBillWiseStatusFilter(e.target.value as 'ALL' | 'PENDING' | 'PAID')
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="PENDING">Pending (Unpaid / Part Paid)</option>
                    <option value="PAID">Paid Only</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (!ledgerAsOnDate.trim()) {
                        setLedgerDateError('As On Date is mandatory to export Bill-Wise report.');
                        return;
                      }
                      exportBillWiseOutstandingReport(
                        db.masters.clients,
                        db.actualBillings,
                        db.moneyReceipts,
                        'excel',
                        ledgerAsOnDate,
                        billWiseClientFilter,
                        billWiseStatusFilter,
                        clientAdjustmentsList
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Bill-Wise Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!ledgerAsOnDate.trim()) {
                        setLedgerDateError('As On Date is mandatory to export Bill-Wise report.');
                        return;
                      }
                      exportBillWiseOutstandingReport(
                        db.masters.clients,
                        db.actualBillings,
                        db.moneyReceipts,
                        'pdf',
                        ledgerAsOnDate,
                        billWiseClientFilter,
                        billWiseStatusFilter,
                        clientAdjustmentsList
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Bill-Wise PDF
                  </button>
                </div>
              )}
            </div>

            {outstandingViewMode === 'summary' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">Client Name</th>
                      <th className="px-3 py-2.5 text-right">
                        <div className="inline-flex flex-col items-end gap-1">
                          <span>Opening Balance</span>
                          <button
                            type="button"
                            onClick={() => openOpeningBalanceModal(undefined, true)}
                            className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 hover:bg-amber-100 whitespace-nowrap"
                            title="Super Admin: Set or Modify Opening Balance & Date"
                          >
                            <Lock className="h-2.5 w-2.5" />
                            Set Opening Bal (Admin)
                          </button>
                        </div>
                      </th>
                      <th className="px-3 py-2.5 text-right">Actual Billing (+)</th>
                      <th className="px-3 py-2.5 text-right">Money Receipt (−)</th>
                      <th className="px-3 py-2.5 text-right">TDS &amp; Other Adj (−)</th>
                      <th className="px-3 py-2.5 text-right text-rose-700">Less: Vendor Bill Adj (−)</th>
                      <th className="px-3 py-2.5 text-right">Total Receivable</th>
                      <th className="px-3 py-2.5 text-center">Bill-Wise &amp; Ledger</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {outstandingRows.map((r) => {
                      const isExpanded = Boolean(expandedBillClientIds[r.client.id]);
                      const pendingBillCount =
                        r.billWise.unpaidBillsCount + r.billWise.partPaidBillsCount;
                      return (
                        <React.Fragment key={r.client.id}>
                          <tr className="hover:bg-slate-50">
                            <td className="px-3 py-3">
                              <div className="font-semibold text-slate-900">{r.client.name}</div>
                              <div className="text-[11px] text-slate-500">
                                {r.client.category} · GST {r.client.gstNo}
                              </div>
                              {r.billWise.totalBillsCount > 0 && (
                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
                                    {r.billWise.totalBillsCount} Bill
                                    {r.billWise.totalBillsCount > 1 ? 's' : ''}
                                  </span>
                                  {r.billWise.paidBillsCount > 0 && (
                                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-800 border border-emerald-200">
                                      {r.billWise.paidBillsCount} Paid
                                    </span>
                                  )}
                                  {pendingBillCount > 0 && (
                                    <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-800 border border-amber-200">
                                      {pendingBillCount} Pending (₹
                                      {r.billWise.totalBillPending.toLocaleString('en-IN')})
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-3 text-right">
                              <div className="inline-flex items-center justify-end gap-2">
                                <div>
                                  <div className="font-mono font-semibold tabular-nums text-slate-900">
                                    ₹{r.opening.toLocaleString('en-IN')}
                                  </div>
                                  <div className="font-mono text-[10px] text-slate-500">
                                    As on {r.openingDateFormatted}
                                  </div>
                                </div>
                                {r.openingLocked ? (
                                  <button
                                    type="button"
                                    onClick={() => openOpeningBalanceModal(r.client.id, true)}
                                    title="Opening Balance is Locked — Super Admin ID & Password required to modify"
                                    className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                                  >
                                    <Lock className="h-3 w-3" />
                                    Modify (Admin)
                                  </button>
                                ) : (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => openOpeningBalanceModal(r.client.id, false)}
                                      title="Edit Opening Balance & Date"
                                      className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                                    >
                                      <Pencil className="h-3 w-3" />
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleOpeningLock(r.client, true)}
                                      title="Lock Opening Balance — require Admin credentials to modify"
                                      className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-100 px-1.5 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-200 whitespace-nowrap"
                                    >
                                      <Lock className="h-3 w-3" />
                                      Lock
                                    </button>
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-blue-700">
                              ₹{r.actualBilling.toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-emerald-700">
                              ₹{r.receiptTotal.toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600">
                              ₹{r.tdsTotal.toLocaleString('en-IN')}
                            </td>
                            <td
                              className={`px-3 py-3 text-right font-mono tabular-nums ${
                                r.vendorBillAdjTotal > 0
                                  ? 'font-semibold text-rose-700'
                                  : 'text-slate-400'
                              }`}
                            >
                              {r.vendorBillAdjTotal > 0
                                ? `−₹${r.vendorBillAdjTotal.toLocaleString('en-IN')}`
                                : '₹0'}
                            </td>
                            <td className="px-3 py-3 text-right font-mono font-bold tabular-nums text-slate-900">
                              ₹{r.totalReceivable.toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex flex-wrap items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedBillClientIds((prev) => ({
                                      ...prev,
                                      [r.client.id]: !prev[r.client.id],
                                    }))
                                  }
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap ${
                                    isExpanded
                                      ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="h-3.5 w-3.5" />
                                  ) : (
                                    <ChevronRight className="h-3.5 w-3.5" />
                                  )}
                                  Bill-Wise ({r.billWise.totalBillsCount})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!ledgerAsOnDate.trim()) {
                                      setLedgerDateError(
                                        'As On Date is mandatory before viewing Details Ledger.'
                                      );
                                      return;
                                    }
                                    setLedgerDateError(null);
                                    setLedgerModalTab('ledger');
                                    setLedgerModalBillFilter('ALL');
                                    setShowLedgerVendorAdjForm(false);
                                    setLedgerViewClientId(r.client.id);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  Ledger
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!ledgerAsOnDate.trim()) {
                                      setLedgerDateError(
                                        'As On Date is mandatory to download Details Ledger PDF.'
                                      );
                                      return;
                                    }
                                    setLedgerDateError(null);
                                    exportClientDetailsLedgerPdf(
                                      r.client,
                                      db.actualBillings,
                                      db.moneyReceipts,
                                      ledgerAsOnDate,
                                      clientAdjustmentsList
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  PDF
                                </button>
                              </div>
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="bg-slate-50/80">
                              <td colSpan={8} className="px-4 py-3">
                                <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
                                    <div className="text-[11px] font-bold text-slate-800">
                                      Bill-Wise Outstanding — {r.client.name}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                      <span className="font-mono text-slate-600">
                                        Opening ({r.openingDateFormatted}):{' '}
                                        <strong className="text-slate-900">
                                          ₹{r.opening.toLocaleString('en-IN')}
                                        </strong>
                                      </span>
                                      {r.billWise.unallocatedReceiptsTotal +
                                        r.billWise.unallocatedTdsTotal >
                                        0 && (
                                        <span className="font-mono text-emerald-700">
                                          On Account / Advance (−):{' '}
                                          <strong>
                                            ₹
                                            {(
                                              r.billWise.unallocatedReceiptsTotal +
                                              r.billWise.unallocatedTdsTotal
                                            ).toLocaleString('en-IN')}
                                          </strong>
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          exportBillWiseOutstandingReport(
                                            db.masters.clients,
                                            db.actualBillings,
                                            db.moneyReceipts,
                                            'pdf',
                                            ledgerAsOnDate,
                                            r.client.id,
                                            'ALL',
                                            clientAdjustmentsList
                                          )
                                        }
                                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                                      >
                                        <Download className="h-3 w-3" />
                                        Bill-Wise PDF
                                      </button>
                                    </div>
                                  </div>

                                  {r.billWise.bills.length === 0 ? (
                                    <div className="px-3 py-3 text-[11px] text-slate-500">
                                      No bills raised for {r.client.name} between{' '}
                                      {r.openingDateFormatted} and{' '}
                                      {ledgerAsOnDate ? formatLedgerDdMmYyyy(ledgerAsOnDate) : 'today'}.
                                      {r.opening !== 0
                                        ? ` Receivable reflects Opening Balance of ₹${r.opening.toLocaleString('en-IN')}.`
                                        : ''}
                                    </div>
                                  ) : (
                                    <table className="w-full text-left text-[11px]">
                                      <thead className="border-b border-slate-200 bg-slate-50/70 text-slate-500">
                                        <tr>
                                          <th className="px-3 py-2">Bill No &amp; Date</th>
                                          <th className="px-3 py-2">Booking / Site(s)</th>
                                          <th className="px-3 py-2 text-right">Bill Amt (₹)</th>
                                          <th className="px-3 py-2 text-right">Received (₹)</th>
                                          <th className="px-3 py-2 text-right">TDS / Ded (₹)</th>
                                          <th className="px-3 py-2 text-right">Pending (₹)</th>
                                          <th className="px-3 py-2 text-center">Status &amp; Receipt Ref</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        {r.billWise.bills.map((bill) => (
                                          <tr key={bill.key} className="hover:bg-slate-50/60">
                                            <td className="px-3 py-2 whitespace-nowrap">
                                              <div className="font-mono font-bold text-slate-900">
                                                {bill.billNo}
                                              </div>
                                              <div className="font-mono text-[10px] text-slate-500">
                                                {bill.billDateFormatted}
                                              </div>
                                            </td>
                                            <td className="px-3 py-2 text-slate-600">
                                              <div className="font-mono text-[10px] font-semibold text-slate-800">
                                                {bill.siteCodes.join(', ') || 'Consolidated'}
                                              </div>
                                              <div className="text-[10px] text-slate-500">
                                                {bill.bookingNo} · {bill.periodLabel}
                                              </div>
                                            </td>
                                            <td className="px-3 py-2 text-right font-mono tabular-nums text-blue-800 font-semibold">
                                              ₹{bill.totalBillAmount.toLocaleString('en-IN')}
                                            </td>
                                            <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-700">
                                              ₹{bill.receivedAgainstBill.toLocaleString('en-IN')}
                                            </td>
                                            <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                                              ₹{bill.tdsAgainstBill.toLocaleString('en-IN')}
                                            </td>
                                            <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-slate-900">
                                              ₹{bill.pendingAmount.toLocaleString('en-IN')}
                                            </td>
                                            <td className="px-3 py-2 text-center">
                                              <div className="flex flex-col items-center gap-1">
                                                {bill.status === 'Paid' ? (
                                                  <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                                    <CheckCircle2 className="h-3 w-3" />
                                                    PAID
                                                  </span>
                                                ) : bill.status === 'Part Paid' ? (
                                                  <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                                    PART PAID
                                                  </span>
                                                ) : (
                                                  <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                                    UNPAID
                                                  </span>
                                                )}
                                                {bill.linkedReceipts.length > 0 && (
                                                  <div className="font-mono text-[10px] text-slate-500">
                                                    {bill.linkedReceipts
                                                      .map((lr) => `${lr.receiptNo} (${lr.receiptDateFormatted})`)
                                                      .join(', ')}
                                                  </div>
                                                )}
                                                {bill.status !== 'Paid' && (
                                                  <div className="flex flex-wrap items-center justify-center gap-1">
                                                    <button
                                                      type="button"
                                                      onClick={() =>
                                                        openMoneyReceiptForBill(
                                                          r.client.id,
                                                          bill.billId,
                                                          bill.billNo,
                                                          bill.pendingAmount
                                                        )
                                                      }
                                                      className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100"
                                                    >
                                                      <Receipt className="h-2.5 w-2.5" />
                                                      Receive Payment
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={() =>
                                                        openAdjustmentForBill(
                                                          r.client.id,
                                                          bill.billId,
                                                          bill.billNo,
                                                          bill.pendingAmount
                                                        )
                                                      }
                                                      className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900 hover:bg-amber-100"
                                                    >
                                                      TDS / Adj
                                                    </button>
                                                  </div>
                                                )}
                                              </div>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                      <td colSpan={6} className="px-3 py-3 text-right">
                        Total Portfolio Receivable (As on{' '}
                        {ledgerAsOnDate ? formatLedgerDdMmYyyy(ledgerAsOnDate) : '—'})
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-blue-700">
                        ₹{totalReceivableSum.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-3 text-center text-[11px] font-normal text-slate-400">
                        —
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="text-[11px] text-slate-500">Bills Shown</div>
                    <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                      {filteredBillWiseItems.length}
                    </div>
                  </div>
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                    <div className="text-[11px] text-emerald-800">Paid Bills</div>
                    <div className="mt-1 font-mono text-sm font-bold text-emerald-900">
                      {filteredBillWiseItems.filter((b) => b.status === 'Paid').length}
                    </div>
                  </div>
                  <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                    <div className="text-[11px] text-amber-800">Pending Bills</div>
                    <div className="mt-1 font-mono text-sm font-bold text-amber-900">
                      {filteredBillWiseItems.filter((b) => b.status !== 'Paid').length}
                    </div>
                  </div>
                  <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
                    <div className="text-[11px] text-blue-800">Total Billed (₹)</div>
                    <div className="mt-1 font-mono text-sm font-bold text-blue-900 tabular-nums">
                      ₹
                      {filteredBillWiseItems
                        .reduce((s, b) => s + b.totalBillAmount, 0)
                        .toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="rounded-lg border border-red-200 bg-red-50/50 p-3">
                    <div className="text-[11px] text-red-800">Bill-Wise Pending (₹)</div>
                    <div className="mt-1 font-mono text-sm font-bold text-red-900 tabular-nums">
                      ₹
                      {filteredBillWiseItems
                        .reduce((s, b) => s + b.pendingAmount, 0)
                        .toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2.5">Client Name</th>
                        <th className="px-3 py-2.5">Bill No &amp; Date</th>
                        <th className="px-3 py-2.5">Booking / Site(s)</th>
                        <th className="px-3 py-2.5 text-right">Bill Amt (₹)</th>
                        <th className="px-3 py-2.5 text-right">Received (₹)</th>
                        <th className="px-3 py-2.5 text-right">TDS &amp; Ded (₹)</th>
                        <th className="px-3 py-2.5 text-right">Pending (₹)</th>
                        <th className="px-3 py-2.5 text-center">Status / Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredBillWiseItems.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                            No bills match the selected filters as on{' '}
                            {ledgerAsOnDate ? formatLedgerDdMmYyyy(ledgerAsOnDate) : 'selected date'}.
                          </td>
                        </tr>
                      ) : (
                        filteredBillWiseItems.map((bill) => (
                          <tr key={bill.key} className="hover:bg-slate-50">
                            <td className="px-3 py-3 font-semibold text-slate-900">
                              {bill.clientName}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <div className="font-mono font-bold text-slate-900">
                                {bill.billNo}
                              </div>
                              <div className="font-mono text-[10px] text-slate-500">
                                {bill.billDateFormatted}
                              </div>
                            </td>
                            <td className="px-3 py-3 text-slate-600">
                              <div className="font-mono text-[11px] font-semibold text-slate-800">
                                {bill.siteCodes.join(', ') || 'Consolidated'}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {bill.bookingNo} · {bill.periodLabel}
                              </div>
                            </td>
                            <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-blue-700">
                              ₹{bill.totalBillAmount.toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-emerald-700">
                              ₹{bill.receivedAgainstBill.toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600">
                              ₹{bill.tdsAgainstBill.toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-3 text-right font-mono font-bold tabular-nums text-slate-900">
                              ₹{bill.pendingAmount.toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-3 text-center">
                              <div className="flex flex-col items-center gap-1">
                                {bill.status === 'Paid' ? (
                                  <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                    <CheckCircle2 className="h-3 w-3" />
                                    PAID
                                  </span>
                                ) : bill.status === 'Part Paid' ? (
                                  <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                    PART PAID
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                    UNPAID
                                  </span>
                                )}
                                {bill.linkedReceipts.length > 0 && (
                                  <div className="font-mono text-[10px] text-slate-500">
                                    {bill.linkedReceipts
                                      .map((lr) => `${lr.receiptNo} (${lr.receiptDateFormatted})`)
                                      .join(', ')}
                                  </div>
                                )}
                                {bill.status !== 'Paid' && (
                                  <div className="flex flex-wrap items-center justify-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openMoneyReceiptForBill(
                                          bill.clientId,
                                          bill.billId,
                                          bill.billNo,
                                          bill.pendingAmount
                                        )
                                      }
                                      className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                                    >
                                      <Receipt className="h-3 w-3" />
                                      Receive Payment
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openAdjustmentForBill(
                                          bill.clientId,
                                          bill.billId,
                                          bill.billNo,
                                          bill.pendingAmount
                                        )
                                      }
                                      className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                                    >
                                      TDS / Adj
                                    </button>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {filteredBillWiseItems.length > 0 && (
                      <tfoot>
                        <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                          <td colSpan={3} className="px-3 py-3 text-right">
                            Total ({filteredBillWiseItems.length} Bill
                            {filteredBillWiseItems.length > 1 ? 's' : ''})
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums text-blue-700">
                            ₹
                            {filteredBillWiseItems
                              .reduce((s, b) => s + b.totalBillAmount, 0)
                              .toLocaleString('en-IN')}
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums text-emerald-700">
                            ₹
                            {filteredBillWiseItems
                              .reduce((s, b) => s + b.receivedAgainstBill, 0)
                              .toLocaleString('en-IN')}
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                            ₹
                            {filteredBillWiseItems
                              .reduce((s, b) => s + b.tdsAgainstBill, 0)
                              .toLocaleString('en-IN')}
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums text-red-700">
                            ₹
                            {filteredBillWiseItems
                              .reduce((s, b) => s + b.pendingAmount, 0)
                              .toLocaleString('en-IN')}
                          </td>
                          <td className="px-3 py-3 text-center text-[11px] font-normal text-slate-400">
                            —
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>
            )}
          </div>

          {selectedLedgerClient && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
              <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-2xl">
                <div className="sticky top-0 z-10 border-b border-slate-200 bg-white px-5 py-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {ledgerModalTab === 'ledger'
                          ? `Details Ledger (Date-Wise Break-Up) — ${selectedLedgerClient.name}`
                          : `Bill-Wise Outstanding — ${selectedLedgerClient.name}`}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {selectedLedgerClient.category} · GSTIN: {selectedLedgerClient.gstNo || 'N/A'} · Statement from{' '}
                        <span className="font-mono font-semibold text-slate-700">
                          {selectedClientLedger?.openingDateFormatted ||
                            formatLedgerDdMmYyyy(selectedLedgerClient.openingBalanceDate || '2026-04-01')}
                        </span>{' '}
                        to{' '}
                        <span className="font-mono font-semibold text-blue-800">
                          {ledgerAsOnDate ? formatLedgerDdMmYyyy(ledgerAsOnDate) : 'Select As On Date'}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                        As On Date *
                        <input
                          type="date"
                          required
                          value={ledgerAsOnDate}
                          onChange={(e) => {
                            setLedgerAsOnDate(e.target.value);
                            if (e.target.value) setLedgerDateError(null);
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setShowLedgerVendorAdjForm((prev) => !prev);
                          if (!showLedgerVendorAdjForm) {
                            setLedgerVendorAdjDate(ledgerAsOnDate || todayIso);
                            setLedgerVendorBillDate(ledgerAsOnDate || todayIso);
                            setLedgerModalTab('ledger');
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          showLedgerVendorAdjForm
                            ? 'border-rose-700 bg-rose-700 text-white'
                            : 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                        }`}
                      >
                        <MinusCircle className="h-3.5 w-3.5" />
                        Less Vendor Bill Adj
                      </button>
                      {ledgerModalTab === 'ledger' ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (!ledgerAsOnDate.trim()) {
                              setLedgerDateError(
                                'As On Date is mandatory to download Details Ledger PDF.'
                              );
                              return;
                            }
                            exportClientDetailsLedgerPdf(
                              selectedLedgerClient,
                              db.actualBillings,
                              db.moneyReceipts,
                              ledgerAsOnDate,
                              clientAdjustmentsList
                            );
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Ledger PDF
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              if (!ledgerAsOnDate.trim()) {
                                setLedgerDateError(
                                  'As On Date is mandatory to download Bill-Wise Excel.'
                                );
                                return;
                              }
                              exportBillWiseOutstandingReport(
                                db.masters.clients,
                                db.actualBillings,
                                db.moneyReceipts,
                                'excel',
                                ledgerAsOnDate,
                                selectedLedgerClient.id,
                                ledgerModalBillFilter,
                                clientAdjustmentsList
                              );
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <FileSpreadsheet className="h-3.5 w-3.5" />
                            Bill-Wise Excel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!ledgerAsOnDate.trim()) {
                                setLedgerDateError(
                                  'As On Date is mandatory to download Bill-Wise PDF.'
                                );
                                return;
                              }
                              exportBillWiseOutstandingReport(
                                db.masters.clients,
                                db.actualBillings,
                                db.moneyReceipts,
                                'pdf',
                                ledgerAsOnDate,
                                selectedLedgerClient.id,
                                ledgerModalBillFilter,
                                clientAdjustmentsList
                              );
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Bill-Wise PDF
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowLedgerVendorAdjForm(false);
                          setLedgerViewClientId(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Close
                      </button>
                    </div>
                  </div>

                  {/* Ledger & Bill-Wise View Switcher inside Client Statement Modal */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setLedgerModalTab('ledger')}
                        className={`rounded-md px-3 py-1.5 font-semibold transition ${
                          ledgerModalTab === 'ledger'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Ledger (Date-Wise)
                      </button>
                      <button
                        type="button"
                        onClick={() => setLedgerModalTab('billwise')}
                        className={`rounded-md px-3 py-1.5 font-semibold transition ${
                          ledgerModalTab === 'billwise'
                            ? 'bg-white text-blue-700 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Bill-Wise ({selectedClientBillWise?.totalBillsCount ?? 0} Bills
                        {selectedClientBillWise &&
                        selectedClientBillWise.unpaidBillsCount +
                          selectedClientBillWise.partPaidBillsCount >
                          0
                          ? ` · ${
                              selectedClientBillWise.unpaidBillsCount +
                              selectedClientBillWise.partPaidBillsCount
                            } Pending`
                          : ''}
                        )
                      </button>
                    </div>

                    {ledgerModalTab === 'billwise' && (
                      <div className="flex items-center gap-1.5 text-xs">
                        {(['ALL', 'PENDING', 'PAID'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setLedgerModalBillFilter(st)}
                            className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                              ledgerModalBillFilter === st
                                ? 'border-blue-600 bg-blue-50 text-blue-800'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {st === 'ALL'
                              ? 'All Bills'
                              : st === 'PENDING'
                              ? 'Pending Only'
                              : 'Paid Only'}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {selectedClientLedger ? (
                  <div className="p-5 space-y-4">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <div className="flex items-center justify-between gap-1">
                          <div className="text-[11px] text-slate-500">
                            Bal as on {selectedClientLedger.openingDateFormatted}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              openOpeningBalanceModal(
                                selectedLedgerClient.id,
                                selectedLedgerClient.openingBalanceLocked !== false
                              )
                            }
                            title={
                              selectedLedgerClient.openingBalanceLocked !== false
                                ? 'Locked — Super Admin ID & Password required to modify'
                                : 'Edit Opening Balance & Date'
                            }
                            className="inline-flex items-center gap-0.5 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                          >
                            {selectedLedgerClient.openingBalanceLocked !== false ? (
                              <>
                                <Lock className="h-2.5 w-2.5" />
                                Admin
                              </>
                            ) : (
                              <>
                                <Pencil className="h-2.5 w-2.5" />
                                Edit
                              </>
                            )}
                          </button>
                        </div>
                        <div className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
                          ₹{selectedClientLedger.opening.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
                        <div className="text-[11px] text-blue-800">Actual Billing (+)</div>
                        <div className="mt-1 font-mono text-sm font-bold text-blue-900 tabular-nums">
                          ₹{selectedClientLedger.totalBilling.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                        <div className="text-[11px] text-emerald-800">Money Receipt (−)</div>
                        <div className="mt-1 font-mono text-sm font-bold text-emerald-900 tabular-nums">
                          ₹{selectedClientLedger.totalReceipt.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <div className="text-[11px] text-slate-600">TDS &amp; Ded (−)</div>
                        <div className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
                          ₹{selectedClientLedger.totalTds.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3">
                        <div className="text-[11px] font-semibold text-rose-800">
                          Less: Vendor Bill Adj (−)
                        </div>
                        <div className="mt-1 font-mono text-sm font-bold text-rose-900 tabular-nums">
                          ₹{selectedClientLedger.totalVendorBillAdj.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div className="rounded-lg border border-blue-300 bg-slate-900 p-3 text-white">
                        <div className="text-[11px] text-slate-300">
                          Closing Bal ({selectedClientLedger.asOnFormatted})
                        </div>
                        <div className="mt-1 font-mono text-sm font-bold text-blue-200 tabular-nums">
                          ₹{selectedClientLedger.closingBalance.toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>

                    {showLedgerVendorAdjForm && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!selectedLedgerClient || ledgerVendorAdjSubmitting) return;
                          const amtNum = Number(ledgerVendorAdjAmount || 0);
                          if (!Number.isFinite(amtNum) || amtNum <= 0) {
                            setNotice('Enter a valid Vendor Bill Adjustment amount greater than 0.');
                            return;
                          }
                          if (!ledgerVendorName.trim()) {
                            setNotice('Please enter or select the Vendor Name.');
                            return;
                          }
                          const resolvedBillNo =
                            ledgerVendorAdjPurpose === 'Against Bill'
                              ? ledgerVendorAdjBillNo.trim()
                              : 'ON ACCOUNT';
                          if (ledgerVendorAdjPurpose === 'Against Bill' && !resolvedBillNo) {
                            setNotice('Select a Client Bill No or switch to On Account.');
                            return;
                          }
                          setLedgerVendorAdjSubmitting(true);
                          try {
                            const created = await apiRequest<ClientAdjustmentRecord>(
                              '/api/client-adjustments',
                              'POST',
                              {
                                adjustmentDate: ledgerVendorAdjDate || todayIso,
                                clientId: selectedLedgerClient.id,
                                clientName: selectedLedgerClient.name,
                                adjustmentType: 'Vendor Bill Adjustment',
                                purpose: ledgerVendorAdjPurpose,
                                billId:
                                  ledgerVendorAdjPurpose === 'Against Bill'
                                    ? ledgerVendorAdjBillId
                                    : '',
                                billNo: resolvedBillNo,
                                markBillAsPaid:
                                  ledgerVendorAdjPurpose === 'Against Bill'
                                    ? ledgerVendorAdjMarkPaid
                                    : false,
                                amount: amtNum,
                                vendorName: ledgerVendorName.trim(),
                                vendorBillNo: ledgerVendorBillNo.trim(),
                                vendorBillDate: ledgerVendorBillDate.trim(),
                                remarks:
                                  ledgerVendorAdjRemarks.trim() ||
                                  `Less: Vendor Bill Adjustment (${ledgerVendorName.trim()})${
                                    ledgerVendorBillNo.trim()
                                      ? ` · V.Bill ${ledgerVendorBillNo.trim()}`
                                      : ''
                                  }`,
                                createdBy: currentUser.name,
                              }
                            );
                            await refreshState();
                            setLedgerVendorName('');
                            setLedgerVendorBillNo('');
                            setLedgerVendorAdjAmount('');
                            setLedgerVendorAdjBillId('');
                            setLedgerVendorAdjBillNo('');
                            setLedgerVendorAdjMarkPaid(false);
                            setLedgerVendorAdjRemarks('');
                            setShowLedgerVendorAdjForm(false);
                            exportClientAdjustmentPdf(created, selectedLedgerClient);
                            setNotice(
                              `Less: Vendor Bill Adjustment ${created.adjustmentNo} (−₹${created.amount.toLocaleString('en-IN')}) deducted from ${selectedLedgerClient.name} ledger.`
                            );
                          } catch (err) {
                            setNotice(
                              err instanceof Error
                                ? err.message
                                : 'Failed to deduct Vendor Bill Adjustment from ledger.'
                            );
                          } finally {
                            setLedgerVendorAdjSubmitting(false);
                          }
                        }}
                        className="rounded-xl border-2 border-rose-200 bg-rose-50/60 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-200 pb-2">
                          <div>
                            <div className="text-xs font-bold text-rose-950">
                              Less: Vendor Bill Adjustment from {selectedLedgerClient.name} Ledger
                            </div>
                            <div className="text-[11px] text-rose-800/80">
                              Directly deducts a contra / vendor bill amount from this client&apos;s running balance &amp; closing receivable.
                            </div>
                          </div>
                          {Number(ledgerVendorAdjAmount || 0) > 0 && (
                            <div className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 font-mono text-[11px]">
                              <span className="text-slate-500">Projected Closing Bal: </span>
                              <strong className="text-slate-900 tabular-nums">
                                ₹
                                {(
                                  selectedClientLedger.closingBalance -
                                  Number(ledgerVendorAdjAmount || 0)
                                ).toLocaleString('en-IN')}
                              </strong>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                              Vendor / Party Name *
                            </label>
                            <input
                              type="text"
                              list="ledger-vendor-suggestions"
                              required
                              value={ledgerVendorName}
                              onChange={(e) => setLedgerVendorName(e.target.value)}
                              placeholder="Select or type vendor name..."
                              className="w-full rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-rose-500 focus:outline-none"
                            />
                            <datalist id="ledger-vendor-suggestions">
                              {vendorNameSuggestions.map((vn) => (
                                <option key={vn} value={vn} />
                              ))}
                            </datalist>
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                              Vendor Bill / Invoice No
                            </label>
                            <input
                              type="text"
                              value={ledgerVendorBillNo}
                              onChange={(e) => setLedgerVendorBillNo(e.target.value)}
                              placeholder="e.g. VB/26-27/048"
                              className="w-full rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                              Vendor Bill Date
                            </label>
                            <input
                              type="date"
                              value={ledgerVendorBillDate}
                              onChange={(e) => setLedgerVendorBillDate(e.target.value)}
                              className="w-full rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                              Less Amount (INR) *
                            </label>
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              required
                              value={ledgerVendorAdjAmount}
                              onChange={(e) => setLedgerVendorAdjAmount(e.target.value)}
                              placeholder="e.g. 25000"
                              className="w-full rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-rose-800"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                              Ledger Entry Date *
                            </label>
                            <input
                              type="date"
                              required
                              value={ledgerVendorAdjDate}
                              onChange={(e) => setLedgerVendorAdjDate(e.target.value)}
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                              Adjustment Mode
                            </label>
                            <select
                              value={ledgerVendorAdjPurpose}
                              onChange={(e) => {
                                const next = e.target.value as 'On Account' | 'Against Bill';
                                setLedgerVendorAdjPurpose(next);
                                if (next !== 'Against Bill') {
                                  setLedgerVendorAdjBillId('');
                                  setLedgerVendorAdjBillNo('');
                                  setLedgerVendorAdjMarkPaid(false);
                                }
                              }}
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium"
                            >
                              <option value="On Account">On Account (Client Ledger)</option>
                              <option value="Against Bill">Against Client Bill No</option>
                            </select>
                          </div>
                          {ledgerVendorAdjPurpose === 'Against Bill' ? (
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                                Select Client Bill No *
                              </label>
                              <select
                                required
                                value={ledgerVendorAdjBillId}
                                onChange={(e) => {
                                  const picked = selectedClientBillWise?.bills.find(
                                    (b) => b.billId === e.target.value
                                  );
                                  setLedgerVendorAdjBillId(picked?.billId || '');
                                  setLedgerVendorAdjBillNo(picked?.billNo || '');
                                }}
                                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                              >
                                <option value="">-- Select Bill --</option>
                                {(selectedClientBillWise?.bills || []).map((b) => (
                                  <option key={b.key} value={b.billId}>
                                    {b.billNo} · Pending ₹{b.pendingAmount.toLocaleString('en-IN')}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : (
                            <div className="sm:col-span-1 lg:col-span-2">
                              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                                Narration / Remarks
                              </label>
                              <input
                                type="text"
                                value={ledgerVendorAdjRemarks}
                                onChange={(e) => setLedgerVendorAdjRemarks(e.target.value)}
                                placeholder="e.g. Contra vendor bill adjusted against client balance"
                                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          )}
                          {ledgerVendorAdjPurpose === 'Against Bill' && (
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                                Narration / Remarks
                              </label>
                              <input
                                type="text"
                                value={ledgerVendorAdjRemarks}
                                onChange={(e) => setLedgerVendorAdjRemarks(e.target.value)}
                                placeholder="Remarks for ledger entry"
                                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          {ledgerVendorAdjPurpose === 'Against Bill' && ledgerVendorAdjBillNo ? (
                            <label className="flex items-center gap-2 text-xs font-semibold text-emerald-900 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={ledgerVendorAdjMarkPaid}
                                onChange={(e) => setLedgerVendorAdjMarkPaid(e.target.checked)}
                                className="h-3.5 w-3.5 rounded border-emerald-400 text-emerald-700"
                              />
                              <span>
                                Mark Bill <span className="font-mono">{ledgerVendorAdjBillNo}</span> as Paid
                              </span>
                            </label>
                          ) : (
                            <div className="text-[11px] text-rose-800">
                              Updates Client Ledger, Outstanding Report &amp; downloads A4 Voucher PDF.
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setShowLedgerVendorAdjForm(false)}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={ledgerVendorAdjSubmitting}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-60"
                            >
                              <MinusCircle className="h-3.5 w-3.5" />
                              {ledgerVendorAdjSubmitting
                                ? 'Deducting...'
                                : 'Deduct from Ledger & Download PDF'}
                            </button>
                          </div>
                        </div>
                      </form>
                    )}

                    {ledgerModalTab === 'ledger' ? (
                      <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="border-b-2 border-slate-300 bg-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                            <tr>
                              <th className="px-3 py-2.5 border-r border-slate-200 whitespace-nowrap">
                                Date
                              </th>
                              <th className="px-3 py-2.5 border-r border-slate-200 whitespace-nowrap">
                                Type
                              </th>
                              <th className="px-3 py-2.5 border-r border-slate-200 whitespace-nowrap">
                                Bill / Receipt No
                              </th>
                              <th className="px-3 py-2.5 border-r border-slate-200 min-w-[240px]">
                                Particulars &amp; Break-Up
                              </th>
                              <th className="px-3 py-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                                Billing / Dr (₹)
                              </th>
                              <th className="px-3 py-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                                Receipt / Cr (₹)
                              </th>
                              <th className="px-3 py-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                                TDS &amp; Ded (₹)
                              </th>
                              <th className="px-3 py-2.5 border-r border-slate-200 text-right whitespace-nowrap text-rose-800">
                                Less: Vendor Bill Adj (₹)
                              </th>
                              <th className="px-3 py-2.5 text-right whitespace-nowrap">
                                Running Bal (₹)
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {selectedClientLedger.rows.map((row) => (
                              <tr
                                key={row.id}
                                className={
                                  row.type === 'Opening'
                                    ? 'bg-slate-50/80 font-medium'
                                    : row.type === 'Vendor Bill Adj'
                                    ? 'bg-rose-50/40 hover:bg-rose-50/70'
                                    : 'hover:bg-slate-50/50'
                                }
                              >
                                <td className="px-3 py-2.5 border-r border-slate-100 font-mono whitespace-nowrap text-slate-700">
                                  {row.dateFormatted}
                                </td>
                                <td className="px-3 py-2.5 border-r border-slate-100 whitespace-nowrap">
                                  <span
                                    className={`font-semibold ${
                                      row.type === 'Actual Bill'
                                        ? 'text-blue-700'
                                        : row.type === 'Money Receipt'
                                        ? 'text-emerald-700'
                                        : row.type === 'TDS / Adjustment'
                                        ? 'text-amber-700'
                                        : row.type === 'Vendor Bill Adj'
                                        ? 'text-rose-700'
                                        : 'text-slate-600'
                                    }`}
                                  >
                                    {row.type === 'Vendor Bill Adj'
                                      ? 'Less: Vendor Bill Adj'
                                      : row.type}
                                  </span>
                                </td>
                                <td className="px-3 py-2.5 border-r border-slate-100 font-mono font-semibold text-slate-900 whitespace-nowrap">
                                  <div className="flex items-center gap-1.5">
                                    <span>{row.refNo}</span>
                                    {row.type === 'Actual Bill' && (() => {
                                      const billStat = selectedClientBillStatusMap.get(
                                        row.refNo.trim().toUpperCase()
                                      );
                                      if (!billStat) return null;
                                      return (
                                        <span
                                          className={`rounded px-1.5 py-0.5 font-sans text-[9px] font-bold uppercase ${
                                            billStat.status === 'Paid'
                                              ? 'bg-emerald-100 text-emerald-800'
                                              : billStat.status === 'Part Paid'
                                              ? 'bg-amber-100 text-amber-900'
                                              : 'bg-red-100 text-red-700'
                                          }`}
                                        >
                                          {billStat.status}
                                        </span>
                                      );
                                    })()}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 border-r border-slate-100 text-slate-600">
                                  {row.particulars}
                                </td>
                                <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono tabular-nums text-blue-800 whitespace-nowrap">
                                  {row.debit > 0 ? `₹${row.debit.toLocaleString('en-IN')}` : '—'}
                                </td>
                                <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                                  {row.credit > 0 ? `₹${row.credit.toLocaleString('en-IN')}` : '—'}
                                </td>
                                <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                  {row.tds > 0 ? `₹${row.tds.toLocaleString('en-IN')}` : '—'}
                                </td>
                                <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono tabular-nums font-semibold text-rose-700 whitespace-nowrap">
                                  {row.vendorBillAdj > 0
                                    ? `−₹${row.vendorBillAdj.toLocaleString('en-IN')}`
                                    : '—'}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap">
                                  ₹{row.runningBalance.toLocaleString('en-IN')}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="border-t-2 border-slate-300 bg-slate-900 font-bold text-white">
                              <td className="px-3 py-2.5 border-r border-slate-700 font-mono whitespace-nowrap">
                                {selectedClientLedger.asOnFormatted}
                              </td>
                              <td colSpan={3} className="px-3 py-2.5 border-r border-slate-700">
                                Closing Balance As On {selectedClientLedger.asOnFormatted}
                              </td>
                              <td className="px-3 py-2.5 border-r border-slate-700 text-right font-mono tabular-nums whitespace-nowrap">
                                ₹
                                {(
                                  (selectedClientLedger.opening > 0
                                    ? selectedClientLedger.opening
                                    : 0) + selectedClientLedger.totalBilling
                                ).toLocaleString('en-IN')}
                              </td>
                              <td className="px-3 py-2.5 border-r border-slate-700 text-right font-mono tabular-nums whitespace-nowrap text-emerald-300">
                                ₹
                                {(
                                  (selectedClientLedger.opening < 0
                                    ? Math.abs(selectedClientLedger.opening)
                                    : 0) + selectedClientLedger.totalReceipt
                                ).toLocaleString('en-IN')}
                              </td>
                              <td className="px-3 py-2.5 border-r border-slate-700 text-right font-mono tabular-nums whitespace-nowrap">
                                ₹{selectedClientLedger.totalTds.toLocaleString('en-IN')}
                              </td>
                              <td className="px-3 py-2.5 border-r border-slate-700 text-right font-mono tabular-nums whitespace-nowrap text-rose-300">
                                ₹{selectedClientLedger.totalVendorBillAdj.toLocaleString('en-IN')}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-blue-200">
                                ₹{selectedClientLedger.closingBalance.toLocaleString('en-IN')}
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    ) : (() => {
                      const modalBills = (selectedClientBillWise?.bills || []).filter((b) => {
                        if (ledgerModalBillFilter === 'PAID') return b.status === 'Paid';
                        if (ledgerModalBillFilter === 'PENDING') return b.status !== 'Paid';
                        return true;
                      });
                      const unallocTotal =
                        (selectedClientBillWise?.unallocatedReceiptsTotal || 0) +
                        (selectedClientBillWise?.unallocatedTdsTotal || 0);
                      return (
                        <div className="space-y-3">
                          {unallocTotal > 0 && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs text-emerald-900">
                              <span>
                                <strong>On Account / Advance Receipts</strong> (not tied to a specific Bill No):{' '}
                                <span className="font-mono font-bold">
                                  ₹{unallocTotal.toLocaleString('en-IN')}
                                </span>
                              </span>
                              <span className="text-[11px] text-emerald-700">
                                Already deducted from Closing Receivable above
                              </span>
                            </div>
                          )}

                          <div className="overflow-x-auto rounded-xl border border-slate-200">
                            <table className="w-full text-left text-xs border-collapse">
                              <thead className="border-b-2 border-slate-300 bg-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-700">
                                <tr>
                                  <th className="px-3 py-2.5 border-r border-slate-200 whitespace-nowrap">
                                    Bill No &amp; Date
                                  </th>
                                  <th className="px-3 py-2.5 border-r border-slate-200">
                                    Booking / Site(s) &amp; Period
                                  </th>
                                  <th className="px-3 py-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                                    Bill Amt (₹)
                                  </th>
                                  <th className="px-3 py-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                                    Received (₹)
                                  </th>
                                  <th className="px-3 py-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                                    TDS / Ded (₹)
                                  </th>
                                  <th className="px-3 py-2.5 border-r border-slate-200 text-right whitespace-nowrap">
                                    Pending (₹)
                                  </th>
                                  <th className="px-3 py-2.5 text-center whitespace-nowrap">
                                    Status &amp; Receipt Ref
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {modalBills.length === 0 ? (
                                  <tr>
                                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                                      No bills found for the selected filter between{' '}
                                      {selectedClientLedger.openingDateFormatted} and{' '}
                                      {selectedClientLedger.asOnFormatted}.
                                    </td>
                                  </tr>
                                ) : (
                                  modalBills.map((bill) => (
                                    <tr key={bill.key} className="hover:bg-slate-50/60">
                                      <td className="px-3 py-2.5 border-r border-slate-100 whitespace-nowrap">
                                        <div className="font-mono font-bold text-slate-900">
                                          {bill.billNo}
                                        </div>
                                        <div className="font-mono text-[10px] text-slate-500">
                                          {bill.billDateFormatted}
                                        </div>
                                      </td>
                                      <td className="px-3 py-2.5 border-r border-slate-100 text-slate-600">
                                        <div className="font-mono text-[11px] font-semibold text-slate-800">
                                          {bill.siteCodes.join(', ') || 'Consolidated'}
                                        </div>
                                        <div className="text-[10px] text-slate-500">
                                          {bill.bookingNo} · {bill.periodLabel}
                                        </div>
                                      </td>
                                      <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono font-semibold tabular-nums text-blue-800 whitespace-nowrap">
                                        ₹{bill.totalBillAmount.toLocaleString('en-IN')}
                                      </td>
                                      <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                                        ₹{bill.receivedAgainstBill.toLocaleString('en-IN')}
                                      </td>
                                      <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                        ₹{bill.tdsAgainstBill.toLocaleString('en-IN')}
                                      </td>
                                      <td className="px-3 py-2.5 border-r border-slate-100 text-right font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap">
                                        ₹{bill.pendingAmount.toLocaleString('en-IN')}
                                      </td>
                                      <td className="px-3 py-2.5 text-center">
                                        <div className="flex flex-col items-center gap-1">
                                          {bill.status === 'Paid' ? (
                                            <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                              <CheckCircle2 className="h-3 w-3" />
                                              PAID
                                            </span>
                                          ) : bill.status === 'Part Paid' ? (
                                            <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                              PART PAID
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                              UNPAID
                                            </span>
                                          )}
                                          {bill.linkedReceipts.length > 0 && (
                                            <div className="font-mono text-[10px] text-slate-500">
                                              {bill.linkedReceipts
                                                .map((lr) => `${lr.receiptNo} (${lr.receiptDateFormatted})`)
                                                .join(', ')}
                                            </div>
                                          )}
                                          {bill.status !== 'Paid' && (
                                            <div className="flex flex-wrap items-center justify-center gap-1">
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setLedgerViewClientId(null);
                                                  openMoneyReceiptForBill(
                                                    selectedLedgerClient.id,
                                                    bill.billId,
                                                    bill.billNo,
                                                    bill.pendingAmount
                                                  );
                                                }}
                                                className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                                              >
                                                <Receipt className="h-2.5 w-2.5" />
                                                Receive Payment
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setLedgerViewClientId(null);
                                                  openAdjustmentForBill(
                                                    selectedLedgerClient.id,
                                                    bill.billId,
                                                    bill.billNo,
                                                    bill.pendingAmount
                                                  );
                                                }}
                                                className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                                              >
                                                TDS / Adj
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                              {modalBills.length > 0 && (
                                <tfoot>
                                  <tr className="border-t-2 border-slate-300 bg-slate-900 font-bold text-white">
                                    <td colSpan={2} className="px-3 py-2.5 border-r border-slate-700 text-right">
                                      Bill-Wise Total ({modalBills.length} Bill
                                      {modalBills.length > 1 ? 's' : ''})
                                    </td>
                                    <td className="px-3 py-2.5 border-r border-slate-700 text-right font-mono tabular-nums whitespace-nowrap">
                                      ₹
                                      {modalBills
                                        .reduce((s, b) => s + b.totalBillAmount, 0)
                                        .toLocaleString('en-IN')}
                                    </td>
                                    <td className="px-3 py-2.5 border-r border-slate-700 text-right font-mono tabular-nums whitespace-nowrap text-emerald-300">
                                      ₹
                                      {modalBills
                                        .reduce((s, b) => s + b.receivedAgainstBill, 0)
                                        .toLocaleString('en-IN')}
                                    </td>
                                    <td className="px-3 py-2.5 border-r border-slate-700 text-right font-mono tabular-nums whitespace-nowrap">
                                      ₹
                                      {modalBills
                                        .reduce((s, b) => s + b.tdsAgainstBill, 0)
                                        .toLocaleString('en-IN')}
                                    </td>
                                    <td className="px-3 py-2.5 border-r border-slate-700 text-right font-mono tabular-nums whitespace-nowrap text-amber-300">
                                      ₹
                                      {modalBills
                                        .reduce((s, b) => s + b.pendingAmount, 0)
                                        .toLocaleString('en-IN')}
                                    </td>
                                    <td className="px-3 py-2.5 text-center text-[11px] font-normal text-slate-400">
                                      —
                                    </td>
                                  </tr>
                                </tfoot>
                              )}
                            </table>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs font-medium text-red-700">
                    Please select an As On Date above to view the Ledger &amp; Bill-Wise Statement.
                  </div>
                )}
              </div>
            </div>
          )}

          {openingModalClientId && (() => {
            const activeClient = db.masters.clients.find((c) => c.id === openingModalClientId);
            return (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
                <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl">
                  <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-amber-700" />
                      <div>
                        <h3 className="font-display text-sm font-bold text-slate-900">
                          Set Opening Balance with Date
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Super Admin Authorized · Updates Client Outstanding &amp; Ledger
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOpeningModalClientId(null);
                        setOpeningError(null);
                      }}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <form onSubmit={handleSaveOpeningBalance} className="space-y-4 p-5">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                        Client *
                      </label>
                      <select
                        value={openingModalClientId}
                        onChange={(e) => handleOpeningModalClientSwitch(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
                      >
                        {db.masters.clients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.category})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                          Opening Balance (₹) *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={openingAmountInput}
                          onChange={(e) => setOpeningAmountInput(e.target.value)}
                          placeholder="e.g. 145000"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
                        />
                        <p className="mt-1 text-[10px] text-slate-500">
                          Positive for receivable (Dr), negative for advance/credit (Cr).
                        </p>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                          Opening Balance Date *
                        </label>
                        <input
                          type="date"
                          required
                          value={openingDateInput}
                          onChange={(e) => setOpeningDateInput(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
                        />
                        {openingDateInput && (
                          <p className="mt-1 font-mono text-[10px] font-semibold text-blue-700">
                            As on {formatLedgerDdMmYyyy(openingDateInput)}
                          </p>
                        )}
                      </div>
                    </div>

                    {activeClient?.openingBalanceUpdatedAt && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                        Last updated by{' '}
                        <span className="font-semibold text-slate-800">
                          {activeClient.openingBalanceUpdatedBy || 'Super Admin'}
                        </span>{' '}
                        on {new Date(activeClient.openingBalanceUpdatedAt).toLocaleString('en-IN')}
                      </div>
                    )}

                    {openingError && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                        {openingError}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        disabled={openingSaving}
                        onClick={() => saveOpeningBalanceWithLock(false)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                        title="Save and leave unlocked for editing"
                      >
                        <Unlock className="h-3.5 w-3.5" />
                        Save &amp; Unlock
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setOpeningModalClientId(null);
                            setOpeningAdminAuth(null);
                            setOpeningError(null);
                          }}
                          className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={openingSaving}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          {openingSaving ? 'Saving...' : 'Save & Lock'}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 6. Monthly Consolidated Approved Voucher Summary (Cash & Bank) */}
      {tab === 'voucher-summary' && (
        <div className="space-y-5">
          {/* Controls & Report Generation Bar */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Monthly Consolidated Approved Voucher Summary — {voucherMonthLabel}
                </h2>
                <p className="text-xs text-slate-500">
                  Consolidates all Approved &amp; Paid Cash and Bank vouchers from Accounts for {voucherMonth}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="month"
                  value={voucherMonth}
                  onChange={(e) => setVoucherMonth(e.target.value || currentMonthIso)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                />
                {voucherMonth !== currentMonthIso && (
                  <button
                    type="button"
                    onClick={() => setVoucherMonth(currentMonthIso)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Current Month
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    exportMonthlyVoucherSummary(
                      db.employeeVouchers || [],
                      voucherMonth,
                      'excel'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Export Excel
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportMonthlyVoucherSummary(
                      db.employeeVouchers || [],
                      voucherMonth,
                      'pdf'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Generate PDF Report
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
              </div>
            </div>

            {/* KPI Summary Row */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-[11px] font-medium text-slate-500">
                  Consolidated Approved Total
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                  ₹{voucherSummary.grandTotal.toLocaleString('en-IN')}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600">
                  {voucherSummary.totalCount} voucher(s) in {voucherMonthLabel}
                </div>
              </div>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5">
                <div className="text-[11px] font-medium text-emerald-800">
                  Cash Vouchers (Approved / Paid)
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-emerald-900 tabular-nums">
                  ₹{voucherSummary.cashTotal.toLocaleString('en-IN')}
                </div>
                <div className="mt-0.5 text-[11px] text-emerald-700">
                  {voucherSummary.cashCount} Cash voucher(s) ·{' '}
                  {voucherSummary.grandTotal > 0
                    ? `${((voucherSummary.cashTotal / voucherSummary.grandTotal) * 100).toFixed(1)}%`
                    : '0.0%'}
                </div>
              </div>

              <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3.5">
                <div className="text-[11px] font-medium text-blue-800">
                  Bank Vouchers (NEFT / UPI / Cheque)
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-blue-900 tabular-nums">
                  ₹{voucherSummary.bankTotal.toLocaleString('en-IN')}
                </div>
                <div className="mt-0.5 text-[11px] text-blue-700">
                  {voucherSummary.bankCount} Bank voucher(s) ·{' '}
                  {voucherSummary.grandTotal > 0
                    ? `${((voucherSummary.bankTotal / voucherSummary.grandTotal) * 100).toFixed(1)}%`
                    : '0.0%'}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                <div className="text-[11px] font-medium text-slate-500">
                  Settlement Split
                </div>
                <div className="mt-1.5 space-y-1 text-xs font-mono tabular-nums">
                  <div className="flex items-center justify-between">
                    <span className="text-emerald-700">Paid:</span>
                    <span className="font-bold text-slate-900">
                      ₹{voucherSummary.paidTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-blue-700">Approved (Unpaid):</span>
                    <span className="font-bold text-slate-900">
                      ₹{voucherSummary.approvedAwaitingPayTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Printable Consolidated Sheet */}
          <div
            id="bnas-print-sheet"
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-5"
          >
            <div className="hidden print:flex items-start justify-between border-b border-slate-300 pb-3">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/Screenshot__390__ce486e42.png"
                  alt="BNAS Total Outdoor Solutions"
                  className="h-11 w-auto rounded object-contain shrink-0"
                />
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    BNAS PRIVATE LIMITED
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    Monthly Consolidated Approved Voucher Summary (Cash &amp; Bank)
                  </p>
                </div>
              </div>
              <div className="text-right font-mono text-xs">
                <div className="font-bold text-slate-900">{voucherMonthLabel}</div>
                <div className="text-slate-600">Period: {voucherMonth}</div>
              </div>
            </div>

            {/* Expense Head Consolidated Summary Table */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Expense-Head Wise Consolidation (Cash vs Bank)
                </h3>
                <span className="font-mono text-[11px] text-slate-500">
                  {numberToIndianWords(voucherSummary.grandTotal)}
                </span>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Expense Head</th>
                      <th className="px-3 py-2 text-right">Cash Count</th>
                      <th className="px-3 py-2 text-right">Cash Total (₹)</th>
                      <th className="px-3 py-2 text-right">Bank Count</th>
                      <th className="px-3 py-2 text-right">Bank Total (₹)</th>
                      <th className="px-3 py-2 text-right">Consolidated Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {voucherSummary.byExpenseHead.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-6 text-center text-xs text-slate-500"
                        >
                          No approved Cash or Bank vouchers found for {voucherMonthLabel}.
                        </td>
                      </tr>
                    ) : (
                      voucherSummary.byExpenseHead.map((row) => (
                        <tr key={row.head} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-semibold text-slate-900">
                            {row.head}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-slate-600 tabular-nums">
                            {row.cashCount}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-emerald-800 tabular-nums">
                            ₹{row.cashAmount.toLocaleString('en-IN')}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-slate-600 tabular-nums">
                            {row.bankCount}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-blue-800 tabular-nums">
                            ₹{row.bankAmount.toLocaleString('en-IN')}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 tabular-nums">
                            ₹{(row.cashAmount + row.bankAmount).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                      <td className="px-3 py-2.5">Grand Total ({voucherMonthLabel})</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {voucherSummary.cashCount}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-emerald-800 tabular-nums">
                        ₹{voucherSummary.cashTotal.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {voucherSummary.bankCount}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-blue-800 tabular-nums">
                        ₹{voucherSummary.bankTotal.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-900 tabular-nums">
                        ₹{voucherSummary.grandTotal.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Detailed Approved Vouchers Register */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Approved Cash &amp; Bank Voucher Register ({filteredMonthlyVouchers.length})
                </h3>
                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <select
                    value={voucherModeFilter}
                    onChange={(e) =>
                      setVoucherModeFilter(e.target.value as 'ALL' | 'Cash' | 'Bank')
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">All Modes (Cash + Bank)</option>
                    <option value="Cash">Cash Only</option>
                    <option value="Bank">Bank Only</option>
                  </select>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={voucherSearch}
                      onChange={(e) => setVoucherSearch(e.target.value)}
                      placeholder="Search voucher no, payee, head..."
                      className="rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">SL</th>
                      <th className="px-3 py-2.5">Voucher No &amp; Date</th>
                      <th className="px-3 py-2.5">Mode &amp; Bank Ref</th>
                      <th className="px-3 py-2.5">Expense Head</th>
                      <th className="px-3 py-2.5">Paid To &amp; Prepared By</th>
                      <th className="px-3 py-2.5">Particulars / Narration</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMonthlyVouchers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="px-4 py-8 text-center text-xs text-slate-500"
                        >
                          No approved vouchers match the selected month and filter.
                        </td>
                      </tr>
                    ) : (
                      filteredMonthlyVouchers.map((v, idx) => {
                        const cash = isCashVoucher(v);
                        const modeDetail = cash
                          ? 'Cash'
                          : v.paymentMode === 'Bank' && v.bankMode
                          ? `Bank (${v.bankMode})`
                          : `Bank (${v.paymentMode})`;
                        return (
                          <tr key={v.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2.5 font-mono text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <div className="font-mono font-bold text-slate-900">
                                {v.voucherNo}
                              </div>
                              <div className="font-mono text-[10px] text-slate-500">
                                {v.voucherDate}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <div
                                className={`font-semibold ${
                                  cash ? 'text-emerald-700' : 'text-blue-700'
                                }`}
                              >
                                {modeDetail}
                              </div>
                              {!cash && (v.bankRefNo || v.bankRefDate) && (
                                <div className="font-mono text-[10px] text-slate-500">
                                  {v.bankRefNo || ''}
                                  {v.bankRefNo && v.bankRefDate ? ' · ' : ''}
                                  {v.bankRefDate || ''}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-slate-700">
                              {v.expenseHead || 'General Expenses'}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-slate-900">
                                {v.payeeName}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                Prep: {v.employeeName}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 max-w-[240px] whitespace-normal text-slate-600">
                              {v.narration || v.lineItems[0]?.particulars || '—'}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span
                                className={`font-semibold ${
                                  v.status === 'Paid' ? 'text-emerald-700' : 'text-blue-700'
                                }`}
                              >
                                {v.status}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                              ₹{v.totalAmount.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                      <td colSpan={7} className="px-3 py-2.5 text-right">
                        Filtered Consolidated Total ({filteredMonthlyVouchers.length} voucher
                        {filteredMonthlyVouchers.length === 1 ? '' : 's'})
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        ₹
                        {filteredMonthlyVouchers
                          .reduce((s, v) => s + v.totalAmount, 0)
                          .toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Total Liability List (Synced with Management Dashboard) */}
      {tab === 'total-liability' && (
        <TotalLiabilityListPanel mode="finance" onNotice={setNotice} />
      )}

      {/* Bank Balance Reporting AS ON DD.MM.YYYY (Synced with Management Dashboard) */}
      {tab === 'bank-balance' && (
        <BankBalanceReportPanel mode="finance" onNotice={setNotice} />
      )}

      {/* GPS Photo Date, Time & Geotag Tool */}
      {tab === 'gps-photo-tool' && <GpsPhotoTool onNotice={setNotice} />}

      {/* Finance Department To-Do Tasks (Synced with Management) */}
      {tab === 'dept-tasks' && (
        <DepartmentTasksPanel department="Finance" onNotice={setNotice} />
      )}
    </div>
  );
};
