import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Calculator,
  CalendarDays,
  Car,
  CheckCircle2,
  Compass,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  Plus,
  Printer,
  Receipt,
  Save,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  DailyConveyanceRecord,
  EmployeeBudgetLineItem,
  EmployeeBudgetRecord,
  EmployeeVoucherRecord,
  EmployeeVoucherType,
  HRLeaveRequest,
  HRLeaveType,
  TourReportRecord,
} from '../types';
import { FIRM_INFO } from '../utils/seedData';
import {
  exportDailyConveyance,
  exportEmployeeBudget,
  exportEmployeeVoucherPdf,
  exportLeaveApplicationPdf,
  exportTourReportPdf,
  numberToIndianWords,
} from '../utils/exporters';
import { DashboardHeader } from './DashboardHeader';

type EmployeeDashboardTab =
  | 'voucher-printing'
  | 'tour-report'
  | 'budget-prep'
  | 'leave-app'
  | 'daily-conveyance';

const TABS: {
  id: EmployeeDashboardTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'voucher-printing', label: '1. Voucher Printing', icon: Receipt },
  { id: 'tour-report', label: '2. Tour Report Generation', icon: Compass },
  { id: 'budget-prep', label: '3. Budget Preparation', icon: Calculator },
  { id: 'leave-app', label: '4. Leave Application', icon: CalendarDays },
  { id: 'daily-conveyance', label: '5. Daily Conveyance Entry', icon: Car },
];

export const AllEmployeeModule: React.FC = () => {
  const { db, currentUser, apiRequest, sectionTabs, setSectionTab } = useApp();
  const tab =
    (sectionTabs['all-employees'] as EmployeeDashboardTab) ||
    'voucher-printing';
  const setTab = (next: EmployeeDashboardTab) =>
    setSectionTab('all-employees', next);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const currentMonthIso = todayIso.slice(0, 7);

  const employees = db.hrEmployees || [];
  const defaultEmp = useMemo(() => {
    const matched = employees.find(
      (e) =>
        (e.email && e.email.toLowerCase() === currentUser.email.toLowerCase()) ||
        e.name.toLowerCase() === currentUser.name.toLowerCase()
    );
    return matched?.id || employees[0]?.id || '';
  }, [employees, currentUser]);

  const vouchers = db.employeeVouchers || [];
  const tourReports = db.tourReports || [];
  const budgets = db.employeeBudgets || [];
  const leaves = db.hrLeaves || [];
  const conveyances = db.dailyConveyances || [];

  const isApprover =
    currentUser.role === 'Super Admin' ||
    currentUser.role === 'Department Lead' ||
    currentUser.department === 'Finance' ||
    currentUser.department === 'Management' ||
    currentUser.department === 'HR';

  const expenseHeads =
    db.masters?.voucherExpenseHeads && db.masters.voucherExpenseHeads.length > 0
      ? db.masters.voucherExpenseHeads
      : db.masters?.expenseHeads || [];

  // ==================== 1. VOUCHER PRINTING STATE ====================
  const [vchEmpId, setVchEmpId] = useState(defaultEmp);
  const [vchExpenseHead, setVchExpenseHead] = useState(
    expenseHeads[0] || 'Office & Printing Stationery'
  );
  const [vchDate, setVchDate] = useState(todayIso);
  const [vchType, setVchType] = useState<EmployeeVoucherType>('Petty Cash Voucher');
  const [vchMode, setVchMode] = useState<'Cash' | 'Bank'>('Cash');
  const [vchBankMode, setVchBankMode] = useState<'UPI' | 'NEFT' | 'RTGS' | 'IMPS' | 'Cheque'>('UPI');
  const [vchBankRefNo, setVchBankRefNo] = useState('');
  const [vchBankRefDate, setVchBankRefDate] = useState(todayIso);
  const [vchPayee, setVchPayee] = useState('');
  const [vchAmount, setVchAmount] = useState('');
  const [vchNarration, setVchNarration] = useState('Being amount paid ');
  const [editingVoucherId, setEditingVoucherId] = useState<string | null>(null);
  const [vchSearch, setVchSearch] = useState('');
  const [vchStatusFilter, setVchStatusFilter] = useState<'ALL' | EmployeeVoucherRecord['status']>('ALL');
  const [previewVoucher, setPreviewVoucher] = useState<EmployeeVoucherRecord | null>(null);

  const vchDraftTotal = Math.max(0, Number(vchAmount || 0));

  const preparedVoucherNo = useMemo(() => {
    const year = (vchDate || todayIso).slice(0, 4) || '2026';
    const modeTag = vchMode === 'Bank' ? 'BANK' : 'CASH';
    const prefix = `BNAS/${modeTag}/${year}/`;
    if (editingVoucherId) {
      const existing = vouchers.find((v) => v.id === editingVoucherId);
      if (existing && String(existing.voucherNo || '').startsWith(prefix)) {
        return existing.voucherNo;
      }
    }
    let maxSl = 0;
    for (const v of vouchers) {
      if (editingVoucherId && v.id === editingVoucherId) continue;
      const no = String(v.voucherNo || '');
      if (no.startsWith(prefix)) {
        const parsedSl = parseInt(no.slice(prefix.length), 10);
        if (!Number.isNaN(parsedSl) && parsedSl > maxSl) {
          maxSl = parsedSl;
        }
      }
    }
    return `${prefix}${String(maxSl + 1).padStart(3, '0')}`;
  }, [vchDate, todayIso, vchMode, editingVoucherId, vouchers]);

  const buildDraftVoucherRecord = (): EmployeeVoucherRecord => {
    const emp =
      employees.find((e) => e.id === (vchEmpId || defaultEmp)) || employees[0];
    const editingExisting = editingVoucherId
      ? vouchers.find((v) => v.id === editingVoucherId)
      : undefined;
    const rawNarration = vchNarration.trim();
    const formattedNarration = !rawNarration
      ? 'Being amount paid'
      : /^being\s+amount\s+paid/i.test(rawNarration)
      ? rawNarration
      : `Being amount paid ${rawNarration}`;
    return {
      id: editingExisting?.id || '__draft_preview__',
      voucherNo: preparedVoucherNo,
      voucherDate: vchDate || todayIso,
      voucherType: vchType,
      expenseHead: vchExpenseHead,
      employeeId: emp?.id || '',
      empCode: emp?.empCode || 'BNAS-STAFF',
      employeeName: emp?.name || currentUser.name,
      department: emp?.department || currentUser.department,
      designation: emp?.designation || 'Staff',
      payeeName: vchPayee.trim() || '—',
      paymentMode: vchMode,
      bankMode: vchMode === 'Bank' ? vchBankMode : undefined,
      bankRefNo: vchMode === 'Bank' ? vchBankRefNo.trim() || undefined : undefined,
      bankRefDate: vchMode === 'Bank' ? vchBankRefDate || undefined : undefined,
      lineItems: [
        {
          id: `vli-draft-${Date.now()}`,
          particulars:
            formattedNarration.toLowerCase() === 'being amount paid'
              ? `${formattedNarration} (${vchExpenseHead || 'Voucher Expense'})`
              : formattedNarration,
          billRefNo:
            vchMode === 'Bank' && vchBankRefNo.trim()
              ? `${vchBankMode} ${vchBankRefNo.trim()} (${vchBankRefDate})`
              : undefined,
          amount: vchDraftTotal,
        },
      ],
      totalAmount: vchDraftTotal,
      narration: formattedNarration,
      status: editingExisting?.status || 'Draft',
      createdBy: editingExisting?.createdBy || currentUser.name,
      createdByUserId: editingExisting?.createdByUserId || currentUser.userId,
      createdAt: editingExisting?.createdAt || new Date().toISOString(),
    };
  };

  const resolvePreparedUserId = (v: EmployeeVoucherRecord) =>
    v.createdByUserId ||
    db.masters?.users?.find(
      (u) => u.name === v.createdBy || u.name === v.employeeName
    )?.userId ||
    v.empCode ||
    v.createdBy;

  const resetVoucherForm = () => {
    setEditingVoucherId(null);
    setVchDate(todayIso);
    setVchType('Petty Cash Voucher');
    setVchMode('Cash');
    setVchBankMode('UPI');
    setVchBankRefNo('');
    setVchBankRefDate(todayIso);
    setVchPayee('');
    setVchAmount('');
    setVchNarration('Being amount paid ');
  };

  const startModifyVoucher = (v: EmployeeVoucherRecord) => {
    if (v.status === 'Approved' || v.status === 'Paid') {
      setErrorMsg('Approved vouchers cannot be modified.');
      return;
    }
    setErrorMsg(null);
    setNotice(null);
    setEditingVoucherId(v.id);
    if (v.employeeId) setVchEmpId(v.employeeId);
    if (v.expenseHead) setVchExpenseHead(v.expenseHead);
    setVchDate(v.voucherDate || todayIso);
    setVchType(v.voucherType);
    const isBank = v.paymentMode === 'Bank';
    setVchMode(isBank ? 'Bank' : 'Cash');
    setVchBankMode(v.bankMode || 'UPI');
    setVchBankRefNo(v.bankRefNo || '');
    setVchBankRefDate(v.bankRefDate || v.voucherDate || todayIso);
    setVchPayee(v.payeeName || '');
    setVchAmount(String(v.totalAmount || ''));
    const existingNarr = (v.narration || '').trim();
    setVchNarration(
      !existingNarr
        ? 'Being amount paid '
        : /^being\s+amount\s+paid/i.test(existingNarr)
        ? existingNarr
        : `Being amount paid ${existingNarr}`
    );
    setPreviewVoucher(v);
  };

  const validateVoucherForm = () => {
    if (!vchExpenseHead || !vchPayee.trim() || vchDraftTotal <= 0) {
      setErrorMsg('Select Expenses Head, enter Paid To, and enter a valid voucher amount.');
      return false;
    }
    if (vchMode === 'Bank' && (!vchBankRefNo.trim() || !vchBankRefDate)) {
      setErrorMsg('Enter Cheque / NEFT / RTGS / UPI No and Date for Bank payment mode.');
      return false;
    }
    return true;
  };

  const saveVoucherRecord = async (): Promise<EmployeeVoucherRecord | null> => {
    setErrorMsg(null);
    if (!validateVoucherForm()) return null;
    try {
      const rawNarration = vchNarration.trim();
      const formattedNarration = !rawNarration
        ? 'Being amount paid'
        : /^being\s+amount\s+paid/i.test(rawNarration)
        ? rawNarration
        : `Being amount paid ${rawNarration}`;
      const payload = {
        employeeId: vchEmpId || defaultEmp,
        expenseHead: vchExpenseHead,
        payeeName: vchPayee.trim(),
        voucherDate: vchDate,
        voucherType: vchType,
        paymentMode: vchMode,
        bankMode: vchMode === 'Bank' ? vchBankMode : undefined,
        bankRefNo: vchMode === 'Bank' ? vchBankRefNo.trim() : undefined,
        bankRefDate: vchMode === 'Bank' ? vchBankRefDate : undefined,
        amount: vchDraftTotal,
        narration: formattedNarration,
        lineItems: [
          {
            id: `vli-${Date.now()}`,
            particulars:
              formattedNarration.toLowerCase() === 'being amount paid'
                ? `${formattedNarration} (${vchExpenseHead})`
                : formattedNarration,
            billRefNo:
              vchMode === 'Bank'
                ? `${vchBankMode} ${vchBankRefNo.trim()} (${vchBankRefDate})`
                : undefined,
            amount: vchDraftTotal,
          },
        ],
        actor: currentUser.name,
        createdByUserId: currentUser.userId,
      };
      const saved = editingVoucherId
        ? await apiRequest<EmployeeVoucherRecord>(
            `/api/employee/vouchers/${editingVoucherId}`,
            'PUT',
            payload
          )
        : await apiRequest<EmployeeVoucherRecord>(
            '/api/employee/vouchers',
            'POST',
            payload
          );
      const wasEditing = Boolean(editingVoucherId);
      resetVoucherForm();
      setPreviewVoucher(saved);
      setNotice(
        wasEditing
          ? `Modified voucher ${saved.voucherNo}.`
          : `Saved voucher ${saved.voucherNo} ready for printing.`
      );
      return saved;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save voucher.');
      return null;
    }
  };

  const todaysVouchers = useMemo(
    () => vouchers.filter((v) => v.voucherDate === todayIso),
    [vouchers, todayIso]
  );

  const filteredVouchers = useMemo(() => {
    const q = vchSearch.trim().toLowerCase();
    return todaysVouchers.filter((v) => {
      if (vchStatusFilter !== 'ALL' && v.status !== vchStatusFilter) return false;
      if (!q) return true;
      return `${v.voucherNo} ${v.expenseHead || ''} ${v.employeeName} ${v.payeeName} ${v.voucherType} ${v.costCenterOrSite || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [todaysVouchers, vchSearch, vchStatusFilter]);

  // ==================== 2. TOUR REPORT STATE ====================
  const [trEmpId, setTrEmpId] = useState(defaultEmp);
  const [trTitle, setTrTitle] = useState('');
  const [trDestination, setTrDestination] = useState('');
  const [trFromDate, setTrFromDate] = useState(todayIso);
  const [trFromTime, setTrFromTime] = useState('07:00');
  const [trToDate, setTrToDate] = useState(todayIso);
  const [trToTime, setTrToTime] = useState('20:00');
  const [trTravelMode, setTrTravelMode] = useState<TourReportRecord['travelMode']>('Train');
  const [trSelectedSites, setTrSelectedSites] = useState<string[]>([]);
  const [trCustomSite, setTrCustomSite] = useState('');
  const [trClientsMet, setTrClientsMet] = useState('');
  const [trFindings, setTrFindings] = useState('');
  const [trActions, setTrActions] = useState('');
  const [trTravelFare, setTrTravelFare] = useState('0');
  const [trLodging, setTrLodging] = useState('0');
  const [trFood, setTrFood] = useState('0');
  const [trLocalConv, setTrLocalConv] = useState('0');
  const [trOtherExp, setTrOtherExp] = useState('0');
  const [trAdvance, setTrAdvance] = useState('0');
  const [trSearch, setTrSearch] = useState('');
  const [previewTour, setPreviewTour] = useState<TourReportRecord | null>(null);

  const trTotalExpense =
    Math.max(0, Number(trTravelFare || 0)) +
    Math.max(0, Number(trLodging || 0)) +
    Math.max(0, Number(trFood || 0)) +
    Math.max(0, Number(trLocalConv || 0)) +
    Math.max(0, Number(trOtherExp || 0));
  const trNetBalance = trTotalExpense - Math.max(0, Number(trAdvance || 0));

  const filteredTours = useMemo(() => {
    const q = trSearch.trim().toLowerCase();
    if (!q) return tourReports;
    return tourReports.filter((t) =>
      `${t.reportNo} ${t.employeeName} ${t.tourTitle} ${t.destination} ${t.sitesVisited.join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }, [tourReports, trSearch]);

  // ==================== 3. BUDGET PREPARATION STATE ====================
  const [bgtEmpId, setBgtEmpId] = useState(defaultEmp);
  const [bgtTitle, setBgtTitle] = useState('');
  const [bgtCategory, setBgtCategory] =
    useState<EmployeeBudgetRecord['category']>('Operations & Maintenance');
  const [bgtPeriod, setBgtPeriod] = useState(currentMonthIso);
  const [bgtPrepDate, setBgtPrepDate] = useState(todayIso);
  const [bgtPrepDay, setBgtPrepDay] = useState(todayIso.slice(8, 10));
  const [bgtPrepMonth, setBgtPrepMonth] = useState(todayIso.slice(5, 7));
  const [bgtPrepYear, setBgtPrepYear] = useState(todayIso.slice(0, 4));
  const [bgtNotes, setBgtNotes] = useState('');
  const [bgtItems, setBgtItems] = useState<EmployeeBudgetLineItem[]>([
    {
      id: 'bgt-init-1',
      head: 'Operations',
      particulars: '',
      amountMode: 'calculated',
      qty: 1,
      unitRate: 0,
      estimatedAmount: 0,
      actualAmount: 0,
      remarks: '',
    },
  ]);
  const [bgtSearch, setBgtSearch] = useState('');
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [editingBudgetItems, setEditingBudgetItems] = useState<EmployeeBudgetLineItem[]>([]);

  const bgtDraftEstimated = useMemo(
    () =>
      bgtItems.reduce(
        (sum, li) =>
          sum + (li.estimatedAmount > 0 ? li.estimatedAmount : Math.max(1, li.qty) * Math.max(0, li.unitRate)),
        0
      ),
    [bgtItems]
  );

  const filteredBudgets = useMemo(() => {
    const q = bgtSearch.trim().toLowerCase();
    if (!q) return budgets;
    return budgets.filter((b) =>
      `${b.budgetNo} ${b.title} ${b.employeeName} ${b.department} ${b.category}`
        .toLowerCase()
        .includes(q)
    );
  }, [budgets, bgtSearch]);

  // ==================== 4. LEAVE APPLICATION STATE ====================
  const [lvEmpId, setLvEmpId] = useState(defaultEmp);
  const [lvType, setLvType] = useState<HRLeaveType>('Casual Leave');
  const [lvFrom, setLvFrom] = useState(todayIso);
  const [lvTo, setLvTo] = useState(todayIso);
  const [lvReason, setLvReason] = useState('');
  const [lvEmpFilter, setLvEmpFilter] = useState<'ALL' | string>('ALL');
  const [lvStatusFilter, setLvStatusFilter] = useState<'ALL' | 'Pending' | 'Approved' | 'Rejected'>('ALL');

  const computedLeaveDays = useMemo(() => {
    const d1 = new Date(lvFrom);
    const d2 = new Date(lvTo);
    if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime()) || d2 < d1) return 1;
    return Math.floor((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  }, [lvFrom, lvTo]);

  const filteredLeaves = useMemo(() => {
    return leaves.filter((l) => {
      if (lvEmpFilter !== 'ALL' && l.employeeId !== lvEmpFilter) return false;
      if (lvStatusFilter !== 'ALL' && l.status !== lvStatusFilter) return false;
      return true;
    });
  }, [leaves, lvEmpFilter, lvStatusFilter]);

  // ==================== 5. DAILY CONVEYANCE ENTRY STATE ====================
  const [cnvEmpId, setCnvEmpId] = useState(defaultEmp);
  const [cnvDate, setCnvDate] = useState(todayIso);
  const [cnvDay, setCnvDay] = useState(todayIso.slice(8, 10));
  const [cnvMonth, setCnvMonth] = useState(todayIso.slice(5, 7));
  const [cnvYear, setCnvYear] = useState(todayIso.slice(0, 4));
  const [cnvMode, setCnvMode] = useState<DailyConveyanceRecord['travelMode']>('Two-Wheeler');
  const [cnvFrom, setCnvFrom] = useState('Ulubari HQ');
  const [cnvTo, setCnvTo] = useState('');
  const [cnvSiteOrClient, setCnvSiteOrClient] = useState('');
  const [cnvPurpose, setCnvPurpose] = useState('');
  const [cnvKm, setCnvKm] = useState('');
  const [cnvRate, setCnvRate] = useState('5');
  const [cnvAmount, setCnvAmount] = useState('');
  const [cnvBillRef, setCnvBillRef] = useState('');
  const [cnvEmpFilter, setCnvEmpFilter] = useState<'ALL' | string>('ALL');
  const [cnvMonthFilter, setCnvMonthFilter] = useState(currentMonthIso);
  const [cnvStatusFilter, setCnvStatusFilter] = useState<
    'ALL' | DailyConveyanceRecord['status']
  >('ALL');

  useEffect(() => {
    if (!defaultEmp) return;
    setVchEmpId(defaultEmp);
    setTrEmpId(defaultEmp);
    setBgtEmpId(defaultEmp);
    setLvEmpId(defaultEmp);
    setCnvEmpId(defaultEmp);
  }, [defaultEmp]);

  useEffect(() => {
    if (expenseHeads.length > 0 && !expenseHeads.includes(vchExpenseHead)) {
      setVchExpenseHead(expenseHeads[0]);
    }
  }, [expenseHeads, vchExpenseHead]);

  const calculatedCnvAmount = useMemo(() => {
    const manual = Number(cnvAmount || 0);
    if (manual > 0) return Math.round(manual);
    const km = Math.max(0, Number(cnvKm || 0));
    const rate = Math.max(0, Number(cnvRate || 0));
    return Math.round(km * rate);
  }, [cnvAmount, cnvKm, cnvRate]);

  const filteredConveyances = useMemo(() => {
    return conveyances.filter((c) => {
      if (cnvEmpFilter !== 'ALL' && c.employeeId !== cnvEmpFilter) return false;
      if (cnvMonthFilter && !c.date.startsWith(cnvMonthFilter)) return false;
      if (cnvStatusFilter !== 'ALL' && c.status !== cnvStatusFilter) return false;
      return true;
    });
  }, [conveyances, cnvEmpFilter, cnvMonthFilter, cnvStatusFilter]);

  const cnvSummary = useMemo(() => {
    return filteredConveyances.reduce(
      (acc, c) => {
        acc.km += c.distanceKm;
        acc.total += c.amount;
        if (c.status === 'Approved' || c.status === 'Reimbursed') {
          acc.approved += c.amount;
        }
        return acc;
      },
      { km: 0, total: 0, approved: 0 }
    );
  }, [filteredConveyances]);

  // Global Dashboard KPI totals
  const totalVouchersAmount = useMemo(
    () => todaysVouchers.reduce((s, v) => s + v.totalAmount, 0),
    [todaysVouchers]
  );
  const totalToursAmount = useMemo(
    () => tourReports.reduce((s, t) => s + t.totalExpense, 0),
    [tourReports]
  );
  const totalBudgetEstimated = useMemo(
    () => budgets.reduce((s, b) => s + b.totalEstimated, 0),
    [budgets]
  );
  const totalConveyanceMonth = useMemo(
    () =>
      conveyances
        .filter((c) => c.date.startsWith(currentMonthIso))
        .reduce((s, c) => s + c.amount, 0),
    [conveyances, currentMonthIso]
  );
  const pendingLeavesCount = useMemo(
    () => leaves.filter((l) => l.status === 'Pending').length,
    [leaves]
  );

  const handleModeChange = (nextMode: DailyConveyanceRecord['travelMode']) => {
    setCnvMode(nextMode);
    if (nextMode === 'Two-Wheeler') {
      setCnvRate('5');
      setCnvAmount('');
    } else if (nextMode === 'Four-Wheeler') {
      setCnvRate('10');
      setCnvAmount('');
    } else {
      setCnvRate('0');
    }
  };

  return (
    <div className="space-y-6">
      <DashboardHeader
        title="All Employee Dashboard"
        subtitle="Employee self-service desk · Voucher printing, tour reports, budget preparation, leave applications & daily conveyance"
        metrics={[
          {
            label: 'Vouchers Today',
            value: String(todaysVouchers.length),
          },
          {
            label: 'Tour Reports',
            value: String(tourReports.length),
            tone: 'blue',
          },
          {
            label: 'Budgets',
            value: String(budgets.length),
            tone: 'emerald',
          },
          {
            label: 'Pending Leaves',
            value: String(pendingLeavesCount),
            tone: pendingLeavesCount > 0 ? 'amber' : 'default',
          },
        ]}
        activeTab={tab}
        onTabChange={(id) => {
          setTab(id as EmployeeDashboardTab);
          setErrorMsg(null);
          setNotice(null);
        }}
        tabs={TABS.map((t) => ({ id: t.id, label: t.label }))}
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Vouchers Today ({todayIso})</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {todaysVouchers.length}
          </p>
          <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
            ₹{totalVouchersAmount.toLocaleString('en-IN')} today&apos;s total
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Tour Reports Filed</p>
          <p className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums">
            {tourReports.length}
          </p>
          <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
            ₹{totalToursAmount.toLocaleString('en-IN')} claimed expenses
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Prepared Budgets</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            ₹{totalBudgetEstimated.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {budgets.length} budget plan(s) active
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            Conveyance ({currentMonthIso}) &amp; Leaves
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            ₹{totalConveyanceMonth.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-[11px] text-amber-700">
            {pendingLeavesCount} pending leave application(s)
          </p>
        </div>
      </div>

      {/* Notices */}
      {notice && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 hover:text-emerald-950"
          >
            Dismiss
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-900">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-700 hover:text-red-950"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ==================== 1. VOUCHER PRINTING ==================== */}
      {tab === 'voucher-printing' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await saveVoucherRecord();
            }}
            className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  {editingVoucherId ? 'Modify Voucher' : 'Create Printable Voucher'}
                </h2>
                <p className="text-xs text-slate-500">
                  Prepare Petty Cash, Payment, or Journal (Advance / Imprest) Vouchers
                </p>
              </div>
              {editingVoucherId && (
                <button
                  type="button"
                  onClick={resetVoucherForm}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
                >
                  <X className="h-3 w-3" />
                  Cancel
                </button>
              )}
            </div>

            <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wide text-blue-700">
                  Voucher No ({vchMode === 'Bank' ? 'Bank Series' : 'Cash Series'})
                </div>
                <div className="font-mono text-sm font-bold text-slate-900">
                  {preparedVoucherNo}
                </div>
              </div>
              <span className="rounded bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-800 border border-blue-200">
                {editingVoucherId ? 'MODIFYING' : 'AT PREPARATION'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Expenses Head *
                </label>
                <select
                  value={vchExpenseHead}
                  onChange={(e) => setVchExpenseHead(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  {expenseHeads.map((eh) => (
                    <option key={eh} value={eh}>
                      {eh}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Voucher Date *
                </label>
                <input
                  type="date"
                  min={todayIso}
                  value={vchDate}
                  onChange={(e) => setVchDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Voucher Type
                </label>
                <select
                  value={vchType}
                  onChange={(e) => setVchType(e.target.value as EmployeeVoucherType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="Petty Cash Voucher">Petty Cash Voucher</option>
                  <option value="Payment Voucher">Payment Voucher</option>
                  <option value="Journal Voucher (Advance / Imprest)">
                    Journal Voucher (Advance / Imprest)
                  </option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Payment Mode
                </label>
                <select
                  value={vchMode}
                  onChange={(e) => setVchMode(e.target.value as 'Cash' | 'Bank')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank">Bank</option>
                </select>
              </div>
            </div>

            {vchMode === 'Bank' && (
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Bank Mode (UPI / NEFT / RTGS / Cheque) *
                  </label>
                  <select
                    value={vchBankMode}
                    onChange={(e) =>
                      setVchBankMode(
                        e.target.value as 'UPI' | 'NEFT' | 'RTGS' | 'IMPS' | 'Cheque'
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="UPI">UPI</option>
                    <option value="NEFT">NEFT</option>
                    <option value="RTGS">RTGS</option>
                    <option value="IMPS">IMPS</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      {vchBankMode === 'Cheque'
                        ? 'Cheque No *'
                        : `${vchBankMode} / UTR / Ref No *`}
                    </label>
                    <input
                      type="text"
                      required
                      value={vchBankRefNo}
                      onChange={(e) => setVchBankRefNo(e.target.value)}
                      placeholder={
                        vchBankMode === 'Cheque'
                          ? 'Enter Cheque No...'
                          : `Enter ${vchBankMode} No...`
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                      {vchBankMode === 'Cheque' ? 'Cheque Date *' : `${vchBankMode} Date *`}
                    </label>
                    <input
                      type="date"
                      required
                      value={vchBankRefDate}
                      onChange={(e) => setVchBankRefDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Paid To *
                </label>
                <input
                  type="text"
                  required
                  list="voucher-payee-options"
                  value={vchPayee}
                  onChange={(e) => setVchPayee(e.target.value)}
                  placeholder="Enter payee / vendor / staff name..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                />
                <datalist id="voucher-payee-options">
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Amount (INR) *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={vchAmount}
                  onChange={(e) => setVchAmount(e.target.value)}
                  placeholder="Enter voucher amount..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Narration / Remarks (Starts with &quot;Being amount paid&quot;)
              </label>
              <input
                type="text"
                value={vchNarration}
                onChange={(e) => setVchNarration(e.target.value)}
                placeholder="Being amount paid towards..."
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              />
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <div className="flex items-center justify-between font-semibold text-slate-900">
                <span>Total Voucher Amount</span>
                <span className="font-mono tabular-nums">
                  ₹{vchDraftTotal.toLocaleString('en-IN')}
                </span>
              </div>
              <p className="mt-0.5 text-[10px] text-slate-500">
                {numberToIndianWords(vchDraftTotal)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Save className="h-3.5 w-3.5" />
                {editingVoucherId ? 'Save Changes' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setPreviewVoucher(buildDraftVoucherRecord());
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Eye className="h-3.5 w-3.5" />
                Preview
              </button>
            </div>
            <p className="text-[10px] text-slate-500">
              Save &rarr; Preview &rarr; Modify (if required) &rarr; Approve. Download &amp; Print unlock after approval.
            </p>
          </form>

          {/* Voucher Register & Print Preview */}
          <div className="lg:col-span-7 space-y-5">
            {previewVoucher && (
              <div
                id="bnas-print-sheet"
                className="rounded-xl border border-slate-300 bg-white p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src="/assets/aistudio/Screenshot__390__ce486e42.png"
                      alt="BNAS Total Outdoor Solutions"
                      className="h-11 w-auto rounded object-contain shrink-0"
                    />
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {FIRM_INFO.name}
                      </h3>
                      <p className="text-[11px] text-slate-500">{FIRM_INFO.address}</p>
                      <p className="font-mono text-[10px] text-slate-500">
                        GSTIN: {FIRM_INFO.gstin} · Accounts: {FIRM_INFO.accountsPhone}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-xs font-bold uppercase tracking-wide text-blue-700">
                      {previewVoucher.voucherType}
                    </div>
                    <div className="font-mono text-sm font-bold text-slate-900">
                      {previewVoucher.voucherNo}
                    </div>
                    <div className="font-mono text-[11px] text-slate-600">
                      Date: {previewVoucher.voucherDate}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500">Expenses Head: </span>
                    <span className="font-semibold text-slate-900">
                      {previewVoucher.expenseHead || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Paid To: </span>
                    <span className="font-semibold text-slate-900">
                      {previewVoucher.payeeName || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Payment Mode: </span>
                    <span className="font-semibold text-slate-900">
                      {previewVoucher.paymentMode === 'Bank' && previewVoucher.bankMode
                        ? `Bank (${previewVoucher.bankMode})`
                        : previewVoucher.paymentMode}
                    </span>
                    {previewVoucher.paymentMode === 'Bank' &&
                      (previewVoucher.bankRefNo || previewVoucher.bankRefDate) && (
                        <div className="mt-0.5 font-mono text-[11px] text-slate-600">
                          {previewVoucher.bankRefNo ? `Ref No: ${previewVoucher.bankRefNo}` : ''}
                          {previewVoucher.bankRefNo && previewVoucher.bankRefDate ? ' · ' : ''}
                          {previewVoucher.bankRefDate ? `Date: ${previewVoucher.bankRefDate}` : ''}
                        </div>
                      )}
                  </div>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Particulars</th>
                        <th className="px-3 py-2">Bill / Ref</th>
                        <th className="px-3 py-2 text-right">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {previewVoucher.lineItems.map((li, i) => (
                        <tr key={li.id}>
                          <td className="px-3 py-2 text-slate-900">
                            {i === 0 && previewVoucher.narration
                              ? previewVoucher.narration
                              : li.particulars}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-500">
                            {li.billRefNo || '—'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            ₹{li.amount.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50 font-bold">
                        <td colSpan={2} className="px-3 py-2 text-right text-slate-800">
                          Total Amount
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-900 tabular-nums">
                          ₹{previewVoucher.totalAmount.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="text-xs text-slate-700">
                  <span className="font-semibold">Amount in Words: </span>
                  {numberToIndianWords(previewVoucher.totalAmount)}
                </div>

                <div className="grid grid-cols-3 gap-3 pt-6 text-center text-[11px] text-slate-600">
                  <div className="border-t border-slate-300 pt-1">
                    <div>Prepared By</div>
                    <div className="mt-0.5 font-mono text-[10px] font-semibold text-slate-800">
                      User ID: {resolvePreparedUserId(previewVoucher)}
                    </div>
                  </div>
                  <div className="border-t border-slate-300 pt-1">Checked and Paid (Accounts)</div>
                  <div className="border-t border-slate-300 pt-1">Receiver Signature</div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3 print:hidden">
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {previewVoucher.id === '__draft_preview__' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await saveVoucherRecord();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Save Voucher
                      </button>
                    ) : previewVoucher.status === 'Approved' || previewVoucher.status === 'Paid' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Print Voucher
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            exportEmployeeVoucherPdf(
                              previewVoucher,
                              resolvePreparedUserId(previewVoucher)
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download PDF
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => startModifyVoucher(previewVoucher)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Modify
                        </button>
                        {isApprover && (
                          <button
                            type="button"
                            onClick={async () => {
                              const updated = await apiRequest<EmployeeVoucherRecord>(
                                `/api/employee/vouchers/${previewVoucher.id}/status`,
                                'PATCH',
                                { status: 'Approved', actor: currentUser.name }
                              );
                              setPreviewVoucher(updated);
                              setNotice(
                                `Approved ${updated.voucherNo}. Download & Print are now enabled.`
                              );
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setPreviewVoucher(null)}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      Close Preview
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Today&apos;s Voucher Register ({filteredVouchers.length})
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Showing today&apos;s entries only ({todayIso}) · Back-date history hidden
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={vchSearch}
                      onChange={(e) => setVchSearch(e.target.value)}
                      placeholder="Search today's voucher..."
                      className="rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                  <select
                    value={vchStatusFilter}
                    onChange={(e) =>
                      setVchStatusFilter(
                        e.target.value as 'ALL' | EmployeeVoucherRecord['status']
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">All Status (Today)</option>
                    <option value="Submitted">Submitted</option>
                    <option value="Approved">Approved</option>
                    <option value="Paid">Paid</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">Voucher No &amp; Date</th>
                      <th className="px-3 py-2.5">Expenses Head &amp; Paid To</th>
                      <th className="px-3 py-2.5">Type &amp; Mode</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredVouchers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-8 text-center text-xs text-slate-500"
                        >
                          No vouchers created for today ({todayIso}). Save a voucher to preview, modify, approve, and print.
                        </td>
                      </tr>
                    ) : (
                      filteredVouchers.map((v) => (
                        <tr key={v.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                            <div className="font-bold text-slate-900">{v.voucherNo}</div>
                            <div className="text-[10px] text-slate-500">{v.voucherDate}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-slate-900">
                              {v.expenseHead || v.employeeName}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              Paid To: <span className="font-medium text-slate-900">{v.payeeName}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-slate-800">{v.voucherType}</div>
                            <div className="text-[11px] text-slate-500">
                              {v.paymentMode === 'Bank' && v.bankMode
                                ? `Bank (${v.bankMode})`
                                : v.paymentMode}
                            </div>
                            {v.paymentMode === 'Bank' && (v.bankRefNo || v.bankRefDate) && (
                              <div className="font-mono text-[10px] text-slate-500">
                                {v.bankRefNo ? `${v.bankRefNo}` : ''}
                                {v.bankRefNo && v.bankRefDate ? ' · ' : ''}
                                {v.bankRefDate || ''}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                            ₹{v.totalAmount.toLocaleString('en-IN')}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                v.status === 'Paid'
                                  ? 'text-emerald-700'
                                  : v.status === 'Approved'
                                  ? 'text-blue-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {v.status}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPreviewVoucher(v)}
                                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-50"
                              >
                                <Eye className="h-3 w-3" />
                                Preview
                              </button>
                              {v.status === 'Approved' || v.status === 'Paid' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPreviewVoucher(v);
                                      setTimeout(() => window.print(), 120);
                                    }}
                                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-50"
                                  >
                                    <Printer className="h-3 w-3" />
                                    Print
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      exportEmployeeVoucherPdf(v, resolvePreparedUserId(v))
                                    }
                                    className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                                  >
                                    <Download className="h-3 w-3" />
                                    PDF
                                  </button>
                                  {isApprover && v.status === 'Approved' && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const updated = await apiRequest<EmployeeVoucherRecord>(
                                          `/api/employee/vouchers/${v.id}/status`,
                                          'PATCH',
                                          { status: 'Paid', actor: currentUser.name }
                                        );
                                        if (previewVoucher?.id === v.id) {
                                          setPreviewVoucher(updated);
                                        }
                                        setNotice(`Marked ${v.voucherNo} Paid.`);
                                      }}
                                      className="rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                                    >
                                      Mark Paid
                                    </button>
                                  )}
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => startModifyVoucher(v)}
                                    className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                                  >
                                    <Edit3 className="h-3 w-3" />
                                    Modify
                                  </button>
                                  {isApprover && v.status === 'Submitted' && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const updated = await apiRequest<EmployeeVoucherRecord>(
                                          `/api/employee/vouchers/${v.id}/status`,
                                          'PATCH',
                                          { status: 'Approved', actor: currentUser.name }
                                        );
                                        if (previewVoucher?.id === v.id) {
                                          setPreviewVoucher(updated);
                                        }
                                        setNotice(
                                          `Approved ${v.voucherNo}. Download & Print are now enabled.`
                                        );
                                      }}
                                      className="rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                                    >
                                      Approve
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await apiRequest(`/api/employee/vouchers/${v.id}`, 'DELETE', {
                                        actor: currentUser.name,
                                      });
                                      if (previewVoucher?.id === v.id) setPreviewVoucher(null);
                                      setNotice(`Removed voucher ${v.voucherNo}.`);
                                    }}
                                    className="rounded border border-red-200 bg-white px-2 py-1 text-[11px] text-red-700 hover:bg-red-50"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. TOUR REPORT GENERATION ==================== */}
      {tab === 'tour-report' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setErrorMsg(null);
              if (!trEmpId || !trTitle.trim() || !trDestination.trim() || !trFindings.trim()) {
                setErrorMsg(
                  'Employee, tour title, destination route, and visit findings summary are required.'
                );
                return;
              }
              const allSites = [
                ...trSelectedSites,
                ...(trCustomSite.trim() ? [trCustomSite.trim()] : []),
              ];
              try {
                const created = await apiRequest<TourReportRecord>(
                  '/api/employee/tour-reports',
                  'POST',
                  {
                    employeeId: trEmpId,
                    tourTitle: trTitle.trim(),
                    destination: trDestination.trim(),
                    fromDate: trFromDate,
                    fromTime: trFromTime,
                    toDate: trToDate,
                    toTime: trToTime,
                    travelMode: trTravelMode,
                    sitesVisited: allSites,
                    clientsMet: trClientsMet.trim(),
                    findingsSummary: trFindings.trim(),
                    actionItems: trActions.trim(),
                    travelFare: Number(trTravelFare || 0),
                    lodgingExpense: Number(trLodging || 0),
                    foodDailyAllowance: Number(trFood || 0),
                    localConveyance: Number(trLocalConv || 0),
                    otherExpense: Number(trOtherExp || 0),
                    advanceTaken: Number(trAdvance || 0),
                    actor: currentUser.name,
                  }
                );
                setTrTitle('');
                setTrDestination('');
                setTrSelectedSites([]);
                setTrCustomSite('');
                setTrClientsMet('');
                setTrFindings('');
                setTrActions('');
                setTrTravelFare('0');
                setTrLodging('0');
                setTrFood('0');
                setTrLocalConv('0');
                setTrOtherExp('0');
                setTrAdvance('0');
                setPreviewTour(created);
                setNotice(`Generated Tour Report ${created.reportNo}.`);
              } catch (err) {
                setErrorMsg(
                  err instanceof Error ? err.message : 'Failed to generate tour report.'
                );
              }
            }}
            className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
          >
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Generate Tour Report
              </h2>
              <p className="text-xs text-slate-500">
                Document outstation site audits, client visits &amp; tour expense settlement
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Employee *
                </label>
                <select
                  value={trEmpId}
                  onChange={(e) => setTrEmpId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.empCode} · {emp.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Travel Mode
                </label>
                <select
                  value={trTravelMode}
                  onChange={(e) =>
                    setTrTravelMode(e.target.value as TourReportRecord['travelMode'])
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="Train">Train</option>
                  <option value="Company Vehicle">Company Vehicle</option>
                  <option value="Bus / Cab">Bus / Cab</option>
                  <option value="Flight">Flight</option>
                  <option value="Two-Wheeler">Two-Wheeler</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Tour Title / Purpose *
              </label>
              <input
                type="text"
                value={trTitle}
                onChange={(e) => setTrTitle(e.target.value)}
                placeholder="e.g. Silchar & Agartala Site Verification Tour"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Destination / Route *
              </label>
              <input
                type="text"
                value={trDestination}
                onChange={(e) => setTrDestination(e.target.value)}
                placeholder="e.g. Guwahati -> Nagaon -> Jorhat"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Departure Date &amp; Time
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="date"
                    value={trFromDate}
                    onChange={(e) => setTrFromDate(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="time"
                    value={trFromTime}
                    onChange={(e) => setTrFromTime(e.target.value)}
                    className="w-24 rounded border border-slate-300 px-1.5 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Return Date &amp; Time
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="date"
                    value={trToDate}
                    onChange={(e) => setTrToDate(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="time"
                    value={trToTime}
                    onChange={(e) => setTrToTime(e.target.value)}
                    className="w-24 rounded border border-slate-300 px-1.5 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Sites Visited (select from inventory or type)
              </label>
              <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-50 p-2 max-h-24 overflow-y-auto">
                {db.inventory.map((site) => {
                  const picked = trSelectedSites.includes(site.code);
                  return (
                    <button
                      key={site.id}
                      type="button"
                      onClick={() =>
                        setTrSelectedSites((prev) =>
                          picked
                            ? prev.filter((c) => c !== site.code)
                            : [...prev, site.code]
                        )
                      }
                      className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                        picked
                          ? 'bg-blue-700 text-white'
                          : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {site.code}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={trCustomSite}
                onChange={(e) => setTrCustomSite(e.target.value)}
                placeholder="Additional site / location visited (optional)"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Clients / Landlords Met
              </label>
              <input
                type="text"
                value={trClientsMet}
                onChange={(e) => setTrClientsMet(e.target.value)}
                placeholder="Names of clients, agencies, or landlords met..."
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Visit Findings &amp; Report Summary *
              </label>
              <textarea
                rows={3}
                value={trFindings}
                onChange={(e) => setTrFindings(e.target.value)}
                placeholder="Key inspection observations, client discussions, structural/lighting checks..."
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Follow-Up Action Items
              </label>
              <input
                type="text"
                value={trActions}
                onChange={(e) => setTrActions(e.target.value)}
                placeholder="Next steps for Operations / Finance / Marketing..."
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-2">
              <div>
                <label className="mb-1 block text-[10px] font-medium text-slate-600">
                  Travel Fare (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={trTravelFare}
                  onChange={(e) => setTrTravelFare(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-mono text-right"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium text-slate-600">
                  Lodging (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={trLodging}
                  onChange={(e) => setTrLodging(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-mono text-right"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium text-slate-600">
                  Food / DA (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={trFood}
                  onChange={(e) => setTrFood(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-mono text-right"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium text-slate-600">
                  Local Conv. (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={trLocalConv}
                  onChange={(e) => setTrLocalConv(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-mono text-right"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium text-slate-600">
                  Other Exp. (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={trOtherExp}
                  onChange={(e) => setTrOtherExp(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-mono text-right"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium text-slate-600">
                  Advance Taken (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={trAdvance}
                  onChange={(e) => setTrAdvance(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-mono text-right"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <span>
                Total: <strong className="font-mono">₹{trTotalExpense.toLocaleString('en-IN')}</strong>
              </span>
              <span>
                Net {trNetBalance >= 0 ? 'Payable' : 'Refundable'}:{' '}
                <strong className="font-mono text-blue-700">
                  ₹{Math.abs(trNetBalance).toLocaleString('en-IN')}
                </strong>
              </span>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Compass className="h-3.5 w-3.5" />
              Generate &amp; Submit Tour Report
            </button>
          </form>

          <div className="lg:col-span-7 space-y-5">
            {previewTour && (
              <div
                id="bnas-print-sheet"
                className="rounded-xl border border-slate-300 bg-white p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-3">
                    <img
                      src="/assets/aistudio/Screenshot__390__ce486e42.png"
                      alt="BNAS Total Outdoor Solutions"
                      className="h-10 w-auto rounded object-contain shrink-0"
                    />
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {FIRM_INFO.name} — Official Tour Report
                      </h3>
                      <p className="text-xs text-slate-600">{previewTour.tourTitle}</p>
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs">
                    <div className="font-bold text-slate-900">{previewTour.reportNo}</div>
                    <div className="text-slate-500">
                      {previewTour.fromDate} → {previewTour.toDate}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500">Employee: </span>
                    <strong>
                      {previewTour.employeeName} ({previewTour.empCode})
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Route / Mode: </span>
                    <strong>
                      {previewTour.destination} · {previewTour.travelMode}
                    </strong>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500">Sites Visited: </span>
                    <span className="font-mono font-semibold">
                      {previewTour.sitesVisited.join(', ') || '—'}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500">Findings: </span>
                    <span>{previewTour.findingsSummary}</span>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs font-mono tabular-nums">
                  <div>Travel: ₹{previewTour.travelFare.toLocaleString('en-IN')}</div>
                  <div>Lodging: ₹{previewTour.lodgingExpense.toLocaleString('en-IN')}</div>
                  <div>Food/DA: ₹{previewTour.foodDailyAllowance.toLocaleString('en-IN')}</div>
                  <div>
                    Local/Other: ₹
                    {(previewTour.localConveyance + previewTour.otherExpense).toLocaleString(
                      'en-IN'
                    )}
                  </div>
                  <div className="col-span-2 font-bold text-slate-900">
                    Total Expense: ₹{previewTour.totalExpense.toLocaleString('en-IN')}
                  </div>
                  <div>Advance: ₹{previewTour.advanceTaken.toLocaleString('en-IN')}</div>
                  <div className="font-bold text-blue-700">
                    Net Balance: ₹{previewTour.netBalance.toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print Report
                  </button>
                  <button
                    type="button"
                    onClick={() => exportTourReportPdf(previewTour)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Tour PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTour(null)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Tour Reports Register ({filteredTours.length})
                </h2>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={trSearch}
                    onChange={(e) => setTrSearch(e.target.value)}
                    placeholder="Search route, staff, site..."
                    className="rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">Report No &amp; Dates</th>
                      <th className="px-3 py-2.5">Employee &amp; Tour</th>
                      <th className="px-3 py-2.5">Sites Visited</th>
                      <th className="px-3 py-2.5 text-right">Expense / Net</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTours.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-8 text-center text-xs text-slate-500"
                        >
                          No tour reports recorded yet.
                        </td>
                      </tr>
                    ) : (
                      filteredTours.map((t) => (
                        <tr key={t.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                            <div className="font-bold text-slate-900">{t.reportNo}</div>
                            <div className="text-[10px] text-slate-500">
                              {t.fromDate} → {t.toDate}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-slate-900">{t.tourTitle}</div>
                            <div className="text-[11px] text-slate-500">
                              {t.employeeName} · {t.destination} ({t.travelMode})
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-blue-700">
                            {t.sitesVisited.length ? t.sitesVisited.join(', ') : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            <div className="font-bold text-slate-900">
                              ₹{t.totalExpense.toLocaleString('en-IN')}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              Net: ₹{t.netBalance.toLocaleString('en-IN')}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                t.status === 'Settled' || t.status === 'Approved'
                                  ? 'text-emerald-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {t.status}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPreviewTour(t)}
                                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-50"
                              >
                                <Printer className="h-3 w-3" />
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => exportTourReportPdf(t)}
                                className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                              >
                                <Download className="h-3 w-3" />
                                PDF
                              </button>
                              {isApprover && t.status === 'Submitted' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiRequest(
                                      `/api/employee/tour-reports/${t.id}/status`,
                                      'PATCH',
                                      { status: 'Approved', actor: currentUser.name }
                                    );
                                    setNotice(`Approved Tour Report ${t.reportNo}.`);
                                  }}
                                  className="rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                                >
                                  Approve
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiRequest(
                                    `/api/employee/tour-reports/${t.id}`,
                                    'DELETE',
                                    { actor: currentUser.name }
                                  );
                                  if (previewTour?.id === t.id) setPreviewTour(null);
                                  setNotice(`Deleted Tour Report ${t.reportNo}.`);
                                }}
                                className="rounded border border-red-200 bg-white px-2 py-1 text-[11px] text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 3. BUDGET PREPARATION ==================== */}
      {tab === 'budget-prep' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setErrorMsg(null);
              const dNum = Number(bgtPrepDay);
              const mNum = Number(bgtPrepMonth);
              const yNum = Number(bgtPrepYear);
              const parsedPrep =
                bgtPrepYear.length === 4 &&
                dNum >= 1 &&
                dNum <= 31 &&
                mNum >= 1 &&
                mNum <= 12
                  ? new Date(yNum, mNum - 1, dNum)
                  : null;
              const isValidPrepDate =
                parsedPrep !== null &&
                parsedPrep.getFullYear() === yNum &&
                parsedPrep.getMonth() === mNum - 1 &&
                parsedPrep.getDate() === dNum;
              if (!isValidPrepDate) {
                setErrorMsg('Enter a valid Budget Preparation Date in DD MM YYYY format.');
                return;
              }
              const formattedPrepIso = `${bgtPrepYear}-${bgtPrepMonth.padStart(
                2,
                '0'
              )}-${bgtPrepDay.padStart(2, '0')}`;
              const cleaned = bgtItems
                .map((i) => {
                  const isDirect =
                    i.amountMode === 'direct' || (i.unitRate === 0 && i.estimatedAmount > 0);
                  const qty = isDirect ? 1 : Math.max(1, i.qty);
                  const unitRate = isDirect ? 0 : Math.max(0, i.unitRate);
                  const estimatedAmount = isDirect
                    ? Math.max(0, i.estimatedAmount)
                    : i.estimatedAmount > 0
                    ? i.estimatedAmount
                    : qty * unitRate;
                  return {
                    ...i,
                    amountMode: isDirect ? ('direct' as const) : ('calculated' as const),
                    qty,
                    unitRate,
                    estimatedAmount,
                  };
                })
                .filter((i) => i.particulars.trim() && i.estimatedAmount > 0);
              if (!bgtEmpId || !bgtTitle.trim() || cleaned.length === 0) {
                setErrorMsg(
                  'Enter budget title and at least one budget line item with particulars and rate or direct amount.'
                );
                return;
              }
              try {
                const created = await apiRequest<EmployeeBudgetRecord>(
                  '/api/employee/budgets',
                  'POST',
                  {
                    employeeId: bgtEmpId,
                    title: bgtTitle.trim(),
                    category: bgtCategory,
                    fiscalPeriod: bgtPeriod,
                    preparationDate: formattedPrepIso,
                    notes: bgtNotes.trim(),
                    lineItems: cleaned,
                    actor: currentUser.name,
                  }
                );
                setBgtTitle('');
                setBgtNotes('');
                setBgtItems([
                  {
                    id: `bgt-${Date.now()}`,
                    head: 'Operations',
                    particulars: '',
                    amountMode: 'calculated',
                    qty: 1,
                    unitRate: 0,
                    estimatedAmount: 0,
                    actualAmount: 0,
                    remarks: '',
                  },
                ]);
                setNotice(`Submitted budget ${created.budgetNo}.`);
              } catch (err) {
                setErrorMsg(err instanceof Error ? err.message : 'Failed to prepare budget.');
              }
            }}
            className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
          >
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Prepare Employee / Department Budget
              </h2>
              <p className="text-xs text-slate-500">
                Build itemized monthly, campaign, tour, or maintenance budgets with variance tracking
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Prepared By *
                </label>
                <select
                  value={bgtEmpId}
                  onChange={(e) => setBgtEmpId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.empCode} · {emp.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Budget Month / Period
                </label>
                <input
                  type="month"
                  value={bgtPeriod}
                  onChange={(e) => setBgtPeriod(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Budget Title *
              </label>
              <input
                type="text"
                value={bgtTitle}
                onChange={(e) => setBgtTitle(e.target.value)}
                placeholder="e.g. December Mounting & Fabrication Budget"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Budget Preparation Date (DD MM YYYY) *
                </label>
                <div className="flex items-center justify-between rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono focus-within:border-blue-700">
                  <div className="flex items-center gap-0.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      value={bgtPrepDay}
                      onChange={(e) => {
                        const d = e.target.value.replace(/\D/g, '').slice(0, 2);
                        setBgtPrepDay(d);
                        if (d.length === 2 && bgtPrepMonth.length === 2 && bgtPrepYear.length === 4) {
                          setBgtPrepDate(`${bgtPrepYear}-${bgtPrepMonth}-${d}`);
                        }
                      }}
                      placeholder="DD"
                      aria-label="Budget Day (DD)"
                      className="w-6 bg-transparent text-center focus:outline-none"
                    />
                    <span className="text-slate-400">/</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      value={bgtPrepMonth}
                      onChange={(e) => {
                        const m = e.target.value.replace(/\D/g, '').slice(0, 2);
                        setBgtPrepMonth(m);
                        if (bgtPrepDay.length === 2 && m.length === 2 && bgtPrepYear.length === 4) {
                          setBgtPrepDate(`${bgtPrepYear}-${m}-${bgtPrepDay}`);
                        }
                      }}
                      placeholder="MM"
                      aria-label="Budget Month (MM)"
                      className="w-6 bg-transparent text-center focus:outline-none"
                    />
                    <span className="text-slate-400">/</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={bgtPrepYear}
                      onChange={(e) => {
                        const y = e.target.value.replace(/\D/g, '').slice(0, 4);
                        setBgtPrepYear(y);
                        if (bgtPrepDay.length === 2 && bgtPrepMonth.length === 2 && y.length === 4) {
                          setBgtPrepDate(`${y}-${bgtPrepMonth}-${bgtPrepDay}`);
                        }
                      }}
                      placeholder="YYYY"
                      aria-label="Budget Year (YYYY)"
                      className="w-10 bg-transparent text-center focus:outline-none"
                    />
                  </div>
                  <div className="relative flex items-center text-slate-400 hover:text-slate-600">
                    <CalendarDays className="h-3.5 w-3.5" />
                    <input
                      type="date"
                      value={bgtPrepDate}
                      onChange={(e) => {
                        const iso = e.target.value;
                        if (!iso) return;
                        setBgtPrepDate(iso);
                        setBgtPrepYear(iso.slice(0, 4));
                        setBgtPrepMonth(iso.slice(5, 7));
                        setBgtPrepDay(iso.slice(8, 10));
                      }}
                      aria-label="Pick Budget Preparation Date"
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Budget Category
                </label>
                <select
                  value={bgtCategory}
                  onChange={(e) =>
                    setBgtCategory(e.target.value as EmployeeBudgetRecord['category'])
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="Operations & Maintenance">Operations &amp; Maintenance</option>
                  <option value="Campaign Execution">Campaign Execution</option>
                  <option value="Tour & Travel">Tour &amp; Travel</option>
                  <option value="Marketing & Client Hosting">Marketing &amp; Client Hosting</option>
                  <option value="Office Admin">Office Admin</option>
                  <option value="Capital / New Structure">Capital / New Structure</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-700">
                  Budget Line Items
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setBgtItems((prev) => [
                        ...prev,
                        {
                          id: `bgt-${Date.now()}-${prev.length}`,
                          head: 'Operations',
                          particulars: '',
                          amountMode: 'calculated',
                          qty: 1,
                          unitRate: 0,
                          estimatedAmount: 0,
                          actualAmount: 0,
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                  >
                    <Plus className="h-3 w-3" />
                    Add Qty × Rate
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBgtItems((prev) => [
                        ...prev,
                        {
                          id: `bgt-${Date.now()}-${prev.length}`,
                          head: 'Operations',
                          particulars: '',
                          amountMode: 'direct',
                          qty: 1,
                          unitRate: 0,
                          estimatedAmount: 0,
                          actualAmount: 0,
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                  >
                    <Plus className="h-3 w-3" />
                    Add Direct Amount
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-[11px]">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-2 py-1.5 font-semibold">Head</th>
                      <th className="px-2 py-1.5 font-semibold">Particulars *</th>
                      <th className="px-2 py-1.5 font-semibold">Entry</th>
                      <th className="px-2 py-1.5 text-right font-semibold">Qty</th>
                      <th className="px-2 py-1.5 text-right font-semibold">Rate (₹)</th>
                      <th className="px-2 py-1.5 text-right font-semibold">Amount (₹)</th>
                      <th className="w-7 px-1 py-1.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bgtItems.map((li, idx) => {
                      const isDirect = li.amountMode === 'direct';
                      const itemAmount = isDirect
                        ? li.estimatedAmount
                        : li.estimatedAmount > 0
                        ? li.estimatedAmount
                        : Math.max(1, li.qty) * Math.max(0, li.unitRate);
                      return (
                        <tr key={li.id} className="bg-white">
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={li.head}
                              onChange={(e) =>
                                setBgtItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, head: e.target.value } : row
                                  )
                                )
                              }
                              placeholder="Head"
                              className="w-full min-w-[70px] rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px]"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={li.particulars}
                              onChange={(e) =>
                                setBgtItems((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, particulars: e.target.value } : row
                                  )
                                )
                              }
                              placeholder="Particulars *"
                              className="w-full min-w-[105px] rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px]"
                            />
                          </td>
                          <td className="p-1.5">
                            <select
                              value={isDirect ? 'direct' : 'calculated'}
                              onChange={(e) => {
                                const nextMode = e.target.value as 'calculated' | 'direct';
                                setBgtItems((prev) =>
                                  prev.map((row, i) => {
                                    if (i !== idx) return row;
                                    if (nextMode === 'direct') {
                                      return {
                                        ...row,
                                        amountMode: 'direct',
                                        qty: 1,
                                        unitRate: 0,
                                        estimatedAmount:
                                          row.estimatedAmount > 0
                                            ? row.estimatedAmount
                                            : row.qty * row.unitRate,
                                      };
                                    }
                                    return {
                                      ...row,
                                      amountMode: 'calculated',
                                      estimatedAmount: row.qty * row.unitRate,
                                    };
                                  })
                                );
                              }}
                              className="rounded border border-slate-300 bg-white px-1 py-1 text-[10px] font-medium text-slate-700"
                            >
                              <option value="calculated">Qty × Rate</option>
                              <option value="direct">Direct Amt</option>
                            </select>
                          </td>
                          <td className="p-1.5 text-right">
                            {isDirect ? (
                              <span className="inline-block w-12 text-center font-mono text-slate-400">
                                —
                              </span>
                            ) : (
                              <input
                                type="number"
                                min="1"
                                value={li.qty}
                                onChange={(e) =>
                                  setBgtItems((prev) =>
                                    prev.map((row, i) => {
                                      if (i !== idx) return row;
                                      const qty = Math.max(1, Number(e.target.value || 1));
                                      return {
                                        ...row,
                                        qty,
                                        estimatedAmount: qty * row.unitRate,
                                      };
                                    })
                                  )
                                }
                                placeholder="Qty"
                                className="w-12 rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px] font-mono text-right"
                              />
                            )}
                          </td>
                          <td className="p-1.5 text-right">
                            {isDirect ? (
                              <span className="inline-block w-16 text-center font-mono text-slate-400">
                                —
                              </span>
                            ) : (
                              <input
                                type="number"
                                min="0"
                                value={li.unitRate || ''}
                                onChange={(e) =>
                                  setBgtItems((prev) =>
                                    prev.map((row, i) => {
                                      if (i !== idx) return row;
                                      const unitRate = Math.max(0, Number(e.target.value || 0));
                                      return {
                                        ...row,
                                        unitRate,
                                        estimatedAmount: row.qty * unitRate,
                                      };
                                    })
                                  )
                                }
                                placeholder="0"
                                className="w-16 rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px] font-mono text-right"
                              />
                            )}
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              min="0"
                              value={itemAmount || ''}
                              onChange={(e) =>
                                setBgtItems((prev) =>
                                  prev.map((row, i) => {
                                    if (i !== idx) return row;
                                    const estimatedAmount = Math.max(
                                      0,
                                      Number(e.target.value || 0)
                                    );
                                    return {
                                      ...row,
                                      amountMode: 'direct',
                                      qty: 1,
                                      unitRate: 0,
                                      estimatedAmount,
                                    };
                                  })
                                )
                              }
                              placeholder={isDirect ? 'Enter ₹' : '0'}
                              className={`w-24 rounded border px-1.5 py-1 text-[11px] font-mono font-semibold text-slate-900 text-right tabular-nums ${
                                isDirect
                                  ? 'border-blue-400 bg-white'
                                  : 'border-slate-300 bg-slate-50'
                              }`}
                            />
                          </td>
                          <td className="p-1 text-center">
                            <button
                              type="button"
                              disabled={bgtItems.length === 1}
                              onClick={() =>
                                setBgtItems((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-slate-400 hover:text-red-600 disabled:opacity-30"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Justification / Notes
              </label>
              <input
                type="text"
                value={bgtNotes}
                onChange={(e) => setBgtNotes(e.target.value)}
                placeholder="Scope & justification..."
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <span className="font-medium text-slate-700">Estimated Budget Total</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                ₹{bgtDraftEstimated.toLocaleString('en-IN')}
              </span>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Calculator className="h-3.5 w-3.5" />
              Save &amp; Submit Budget
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold text-slate-900">
                Prepared Budgets &amp; Variance ({filteredBudgets.length})
              </h2>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={bgtSearch}
                  onChange={(e) => setBgtSearch(e.target.value)}
                  placeholder="Search budgets..."
                  className="rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs focus:border-blue-700 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-4">
              {filteredBudgets.length === 0 ? (
                <div className="rounded-lg border border-slate-200 px-4 py-8 text-center text-xs text-slate-500">
                  No budgets prepared yet.
                </div>
              ) : (
                filteredBudgets.map((b) => {
                  const isEditingActuals = editingBudgetId === b.id;
                  const variance = b.totalEstimated - b.totalActual;
                  const displayItems = isEditingActuals ? editingBudgetItems : b.lineItems;

                  return (
                    <div
                      key={b.id}
                      className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-slate-900">
                              {b.budgetNo}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-slate-500">
                              Prep:{' '}
                              {(b.preparationDate || b.createdAt.slice(0, 10))
                                .split('-')
                                .reverse()
                                .join(' ')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-slate-500">{b.fiscalPeriod}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-semibold ${
                                b.status === 'Approved'
                                  ? 'text-emerald-700'
                                  : b.status === 'Revision Requested'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {b.status}
                            </span>
                          </div>
                          <h3 className="mt-1 font-display text-sm font-bold text-slate-900">
                            {b.title}
                          </h3>
                          <p className="text-[11px] text-slate-500">
                            {b.employeeName} ({b.department}) · {b.category}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => exportEmployeeBudget(b, 'pdf')}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <FileText className="h-3 w-3" />
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => exportEmployeeBudget(b, 'excel')}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <FileSpreadsheet className="h-3 w-3" />
                            Excel
                          </button>
                          {!isEditingActuals ? (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBudgetId(b.id);
                                setEditingBudgetItems(b.lineItems.map((li) => ({ ...li })));
                              }}
                              className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                            >
                              Update Actuals
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/api/employee/budgets/${b.id}`, 'PATCH', {
                                  lineItems: editingBudgetItems,
                                  actor: currentUser.name,
                                });
                                setEditingBudgetId(null);
                                setNotice(`Updated actual spend for ${b.budgetNo}.`);
                              }}
                              className="rounded bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
                            >
                              Save Actuals
                            </button>
                          )}
                          {isApprover && b.status === 'Submitted' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/api/employee/budgets/${b.id}`, 'PATCH', {
                                  status: 'Approved',
                                  actor: currentUser.name,
                                });
                                setNotice(`Approved budget ${b.budgetNo}.`);
                              }}
                              className="rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                            >
                              Approve
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/api/employee/budgets/${b.id}`, 'DELETE', {
                                actor: currentUser.name,
                              });
                              setNotice(`Removed budget ${b.budgetNo}.`);
                            }}
                            className="rounded border border-red-200 bg-white px-2 py-1 text-[11px] text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div className="overflow-x-auto rounded-lg border border-slate-200">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                            <tr>
                              <th className="px-2.5 py-2">Head &amp; Particulars</th>
                              <th className="px-2.5 py-2 text-right">Qty × Rate</th>
                              <th className="px-2.5 py-2 text-right">Estimated</th>
                              <th className="px-2.5 py-2 text-right">Actual Spent</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {displayItems.map((li, idx) => (
                              <tr key={li.id}>
                                <td className="px-2.5 py-2">
                                  <span className="font-semibold text-slate-800">
                                    {li.head}:{' '}
                                  </span>
                                  <span className="text-slate-600">{li.particulars}</span>
                                </td>
                                <td className="px-2.5 py-2 text-right font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                                  {li.amountMode === 'direct' || li.unitRate === 0
                                    ? 'Direct Amount'
                                    : `${li.qty} × ₹${li.unitRate.toLocaleString('en-IN')}`}
                                </td>
                                <td className="px-2.5 py-2 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                  ₹{li.estimatedAmount.toLocaleString('en-IN')}
                                </td>
                                <td className="px-2.5 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                                  {isEditingActuals ? (
                                    <input
                                      type="number"
                                      min="0"
                                      value={li.actualAmount}
                                      onChange={(e) =>
                                        setEditingBudgetItems((prev) =>
                                          prev.map((row, i) =>
                                            i === idx
                                              ? {
                                                  ...row,
                                                  actualAmount: Number(e.target.value || 0),
                                                }
                                              : row
                                          )
                                        )
                                      }
                                      className="w-24 rounded border border-blue-300 px-2 py-0.5 text-right text-xs font-mono"
                                    />
                                  ) : (
                                    <span>₹{li.actualAmount.toLocaleString('en-IN')}</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                        <span>
                          Est: <strong>₹{b.totalEstimated.toLocaleString('en-IN')}</strong> ·
                          Actual: <strong>₹{b.totalActual.toLocaleString('en-IN')}</strong>
                        </span>
                        <span
                          className={`font-semibold ${
                            variance >= 0 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          Variance: {variance >= 0 ? '+' : '-'}₹
                          {Math.abs(variance).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. LEAVE APPLICATION ==================== */}
      {tab === 'leave-app' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setErrorMsg(null);
              if (!lvEmpId || !lvReason.trim()) {
                setErrorMsg('Select employee and enter reason for leave.');
                return;
              }
              try {
                const createdLeave = await apiRequest<HRLeaveRequest>('/api/hr/leaves', 'POST', {
                  employeeId: lvEmpId,
                  leaveType: lvType,
                  fromDate: lvFrom,
                  toDate: lvTo,
                  days: computedLeaveDays,
                  reason: lvReason.trim(),
                  actor: currentUser.name,
                });
                exportLeaveApplicationPdf(createdLeave);
                setLvReason('');
                setNotice(
                  `Submitted ${lvType} application (${computedLeaveDays} day${
                    computedLeaveDays > 1 ? 's' : ''
                  }) & downloaded Leave Letter PDF.`
                );
              } catch (err) {
                setErrorMsg(
                  err instanceof Error ? err.message : 'Failed to submit leave application.'
                );
              }
            }}
            className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
          >
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Submit Leave Application
              </h2>
              <p className="text-xs text-slate-500">
                Synced live with HR Leave Approvals &amp; Employee Attendance
              </p>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Employee *
              </label>
              <select
                value={lvEmpId}
                onChange={(e) => setLvEmpId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.empCode} · {emp.name} ({emp.department})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Leave Type *
              </label>
              <select
                value={lvType}
                onChange={(e) => setLvType(e.target.value as HRLeaveType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              >
                <option value="Casual Leave">Casual Leave</option>
                <option value="Sick Leave">Sick Leave</option>
                <option value="Earned Leave">Earned Leave</option>
                <option value="Field Duty Off">Field Duty Off</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  From Date *
                </label>
                <input
                  type="date"
                  value={lvFrom}
                  onChange={(e) => setLvFrom(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  To Date *
                </label>
                <input
                  type="date"
                  value={lvTo}
                  onChange={(e) => setLvTo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <span className="text-slate-600">Calculated Duration</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {computedLeaveDays} day(s)
              </span>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Reason &amp; Handover Note *
              </label>
              <textarea
                rows={3}
                value={lvReason}
                onChange={(e) => setLvReason(e.target.value)}
                placeholder="Reason for leave and backup colleague during absence..."
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Download className="h-3.5 w-3.5" />
              Apply &amp; Download Leave Letter
            </button>
          </form>

          <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold text-slate-900">
                Employee Leave Register ({filteredLeaves.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={lvEmpFilter}
                  onChange={(e) => setLvEmpFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="ALL">All Employees</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
                <select
                  value={lvStatusFilter}
                  onChange={(e) =>
                    setLvStatusFilter(
                      e.target.value as 'ALL' | 'Pending' | 'Approved' | 'Rejected'
                    )
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="ALL">All Status</option>
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Employee</th>
                    <th className="px-3 py-2.5">Type &amp; Dates</th>
                    <th className="px-3 py-2.5">Reason</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLeaves.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-xs text-slate-500"
                      >
                        No leave applications match this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredLeaves.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">
                            {l.employeeName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {l.empCode} · {l.department}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="font-medium text-slate-800">{l.leaveType}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {l.fromDate} → {l.toDate} ({l.days}d)
                          </div>
                        </td>
                        <td className="px-3 py-2.5 max-w-[220px] whitespace-normal text-slate-700">
                          {l.reason}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              l.status === 'Approved'
                                ? 'text-emerald-700'
                                : l.status === 'Rejected'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {l.status}
                          </span>
                          {l.reviewedBy && (
                            <div className="text-[10px] text-slate-400">
                              {l.reviewedBy} ({l.reviewedDate})
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => exportLeaveApplicationPdf(l)}
                              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Download className="h-3 w-3" />
                              Letter
                            </button>
                            {isApprover && l.status === 'Pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiRequest(`/api/hr/leaves/${l.id}`, 'PATCH', {
                                      status: 'Approved',
                                      actor: currentUser.name,
                                    });
                                    setNotice(`Approved leave for ${l.employeeName}.`);
                                  }}
                                  className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiRequest(`/api/hr/leaves/${l.id}`, 'PATCH', {
                                      status: 'Rejected',
                                      actor: currentUser.name,
                                    });
                                    setNotice(`Rejected leave for ${l.employeeName}.`);
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                                >
                                  <XCircle className="h-3 w-3" />
                                  Reject
                                </button>
                              </>
                            )}
                            {l.status === 'Pending' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiRequest(`/api/hr/leaves/${l.id}`, 'DELETE', {
                                    actor: currentUser.name,
                                  });
                                  setNotice(`Withdrew leave request for ${l.employeeName}.`);
                                }}
                                className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-50"
                              >
                                Withdraw
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 5. DAILY CONVEYANCE ENTRY ==================== */}
      {tab === 'daily-conveyance' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setErrorMsg(null);
              const dNum = Number(cnvDay);
              const mNum = Number(cnvMonth);
              const yNum = Number(cnvYear);
              const parsedDate =
                cnvYear.length === 4 &&
                dNum >= 1 &&
                dNum <= 31 &&
                mNum >= 1 &&
                mNum <= 12
                  ? new Date(yNum, mNum - 1, dNum)
                  : null;
              const isValidCnvDate =
                parsedDate !== null &&
                parsedDate.getFullYear() === yNum &&
                parsedDate.getMonth() === mNum - 1 &&
                parsedDate.getDate() === dNum;
              if (!isValidCnvDate) {
                setErrorMsg('Enter a valid Date in DD MM YYYY format.');
                return;
              }
              const formattedCnvIsoDate = `${cnvYear}-${cnvMonth.padStart(
                2,
                '0'
              )}-${cnvDay.padStart(2, '0')}`;
              if (
                !cnvEmpId ||
                !cnvFrom.trim() ||
                !cnvTo.trim() ||
                !cnvPurpose.trim() ||
                calculatedCnvAmount <= 0
              ) {
                setErrorMsg(
                  'Enter employee, route (From -> To), purpose, and valid distance × rate or fare amount.'
                );
                return;
              }
              try {
                const created = await apiRequest<DailyConveyanceRecord>(
                  '/api/employee/conveyance',
                  'POST',
                  {
                    employeeId: cnvEmpId,
                    date: formattedCnvIsoDate,
                    travelMode: cnvMode,
                    fromLocation: cnvFrom.trim(),
                    toLocation: cnvTo.trim(),
                    siteOrClientVisited: cnvSiteOrClient.trim(),
                    purpose: cnvPurpose.trim(),
                    distanceKm: Number(cnvKm || 0),
                    ratePerKm: Number(cnvRate || 0),
                    amount: calculatedCnvAmount,
                    billRefNo: cnvBillRef.trim(),
                    actor: currentUser.name,
                  }
                );
                setCnvTo('');
                setCnvSiteOrClient('');
                setCnvPurpose('');
                setCnvKm('');
                setCnvAmount('');
                setCnvBillRef('');
                setNotice(
                  `Logged Daily Conveyance ${created.entryNo} (₹${created.amount.toLocaleString(
                    'en-IN'
                  )}).`
                );
              } catch (err) {
                setErrorMsg(
                  err instanceof Error ? err.message : 'Failed to log daily conveyance.'
                );
              }
            }}
            className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
          >
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Daily Conveyance Entry
              </h2>
              <p className="text-xs text-slate-500">
                Log local field visits, client calls &amp; fuel/fare reimbursement claims
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Employee *
                </label>
                <select
                  value={cnvEmpId}
                  onChange={(e) => setCnvEmpId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.empCode} · {emp.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Date (DD MM YYYY) *
                </label>
                <div className="flex items-center justify-between rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono focus-within:border-blue-700">
                  <div className="flex items-center gap-0.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      value={cnvDay}
                      onChange={(e) => {
                        const d = e.target.value.replace(/\D/g, '').slice(0, 2);
                        setCnvDay(d);
                        if (d.length === 2 && cnvMonth.length === 2 && cnvYear.length === 4) {
                          setCnvDate(`${cnvYear}-${cnvMonth}-${d}`);
                        }
                      }}
                      placeholder="DD"
                      aria-label="Day (DD)"
                      className="w-6 bg-transparent text-center focus:outline-none"
                    />
                    <span className="text-slate-400">/</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      value={cnvMonth}
                      onChange={(e) => {
                        const m = e.target.value.replace(/\D/g, '').slice(0, 2);
                        setCnvMonth(m);
                        if (cnvDay.length === 2 && m.length === 2 && cnvYear.length === 4) {
                          setCnvDate(`${cnvYear}-${m}-${cnvDay}`);
                        }
                      }}
                      placeholder="MM"
                      aria-label="Month (MM)"
                      className="w-6 bg-transparent text-center focus:outline-none"
                    />
                    <span className="text-slate-400">/</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={cnvYear}
                      onChange={(e) => {
                        const y = e.target.value.replace(/\D/g, '').slice(0, 4);
                        setCnvYear(y);
                        if (cnvDay.length === 2 && cnvMonth.length === 2 && y.length === 4) {
                          setCnvDate(`${y}-${cnvMonth}-${cnvDay}`);
                        }
                      }}
                      placeholder="YYYY"
                      aria-label="Year (YYYY)"
                      className="w-10 bg-transparent text-center focus:outline-none"
                    />
                  </div>
                  <div className="relative flex items-center text-slate-400 hover:text-slate-600">
                    <CalendarDays className="h-3.5 w-3.5" />
                    <input
                      type="date"
                      value={cnvDate}
                      onChange={(e) => {
                        const iso = e.target.value;
                        if (!iso) return;
                        setCnvDate(iso);
                        setCnvYear(iso.slice(0, 4));
                        setCnvMonth(iso.slice(5, 7));
                        setCnvDay(iso.slice(8, 10));
                      }}
                      aria-label="Pick Date"
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Travel Mode *
              </label>
              <select
                value={cnvMode}
                onChange={(e) =>
                  handleModeChange(e.target.value as DailyConveyanceRecord['travelMode'])
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              >
                <option value="Two-Wheeler">Two-Wheeler (₹5/km)</option>
                <option value="Four-Wheeler">Four-Wheeler (₹10/km)</option>
                <option value="Auto / E-Rickshaw">Auto / E-Rickshaw</option>
                <option value="Cab / Taxi">Cab / Taxi</option>
                <option value="City Bus / Ferry">City Bus / Ferry</option>
                <option value="Train">Train</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  From Location *
                </label>
                <input
                  type="text"
                  value={cnvFrom}
                  onChange={(e) => setCnvFrom(e.target.value)}
                  placeholder="Ulubari HQ"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  To Location *
                </label>
                <input
                  type="text"
                  value={cnvTo}
                  onChange={(e) => setCnvTo(e.target.value)}
                  placeholder="e.g. Dispur / Airport"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Site Code / Client Visited
              </label>
              <input
                type="text"
                list="bnas-site-codes"
                value={cnvSiteOrClient}
                onChange={(e) => setCnvSiteOrClient(e.target.value)}
                placeholder="e.g. BNAS-GHY-001 or Client Name"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Purpose of Visit *
              </label>
              <input
                type="text"
                value={cnvPurpose}
                onChange={(e) => setCnvPurpose(e.target.value)}
                placeholder="e.g. Flex monitoring, bill submission, landlord visit..."
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[10px] font-medium text-slate-600">
                  Distance (Km)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={cnvKm}
                  onChange={(e) => setCnvKm(e.target.value)}
                  placeholder="0"
                  className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs font-mono text-right"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium text-slate-600">
                  Rate / Km (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={cnvRate}
                  onChange={(e) => setCnvRate(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs font-mono text-right"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium text-slate-600">
                  Fare Override (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={cnvAmount}
                  onChange={(e) => setCnvAmount(e.target.value)}
                  placeholder={String(calculatedCnvAmount)}
                  className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs font-mono text-right"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Ticket / Cab Bill Ref No
              </label>
              <input
                type="text"
                value={cnvBillRef}
                onChange={(e) => setCnvBillRef(e.target.value)}
                placeholder="Optional receipt number"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <span className="font-medium text-slate-700">Conveyance Claim Amount</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                ₹{calculatedCnvAmount.toLocaleString('en-IN')}
              </span>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Car className="h-3.5 w-3.5" />
              Save Conveyance Entry
            </button>
          </form>

          <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Daily Conveyance Register ({filteredConveyances.length})
                </h2>
                <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                  Total Distance: {cnvSummary.km} Km · Claim Total: ₹
                  {cnvSummary.total.toLocaleString('en-IN')} · Approved/Reimbursed: ₹
                  {cnvSummary.approved.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="month"
                  value={cnvMonthFilter}
                  onChange={(e) => setCnvMonthFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono"
                />
                <select
                  value={cnvEmpFilter}
                  onChange={(e) => setCnvEmpFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="ALL">All Employees</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
                <select
                  value={cnvStatusFilter}
                  onChange={(e) =>
                    setCnvStatusFilter(
                      e.target.value as 'ALL' | DailyConveyanceRecord['status']
                    )
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="ALL">All Status</option>
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Reimbursed">Reimbursed</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    exportDailyConveyance(
                      filteredConveyances,
                      'pdf',
                      cnvMonthFilter || 'All'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportDailyConveyance(
                      filteredConveyances,
                      'excel',
                      cnvMonthFilter || 'All'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Excel
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Entry &amp; Date</th>
                    <th className="px-3 py-2.5">Employee</th>
                    <th className="px-3 py-2.5">Route &amp; Purpose</th>
                    <th className="px-3 py-2.5 text-right">Km &amp; Claim</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredConveyances.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-xs text-slate-500"
                      >
                        No conveyance entries match the selected month/filter.
                      </td>
                    </tr>
                  ) : (
                    filteredConveyances.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                          <div className="font-bold text-slate-900">{c.entryNo}</div>
                          <div className="text-[10px] text-slate-500">
                            {c.date.split('-').reverse().join(' ')}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">
                            {c.employeeName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {c.travelMode}
                            {c.billRefNo ? ` · Ref ${c.billRefNo}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-800">
                            {c.fromLocation} → {c.toLocation}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {c.purpose}
                            {c.siteOrClientVisited ? ` · ${c.siteOrClientVisited}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="font-bold text-slate-900">
                            ₹{c.amount.toLocaleString('en-IN')}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {c.distanceKm} Km
                            {c.ratePerKm > 0 ? ` @ ₹${c.ratePerKm}/km` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              c.status === 'Reimbursed'
                                ? 'text-emerald-700'
                                : c.status === 'Approved'
                                ? 'text-blue-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {c.status}
                          </span>
                          {c.approvedBy && (
                            <div className="text-[10px] text-slate-400">
                              By {c.approvedBy}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {isApprover && c.status === 'Pending' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiRequest(
                                    `/api/employee/conveyance/${c.id}/status`,
                                    'PATCH',
                                    { status: 'Approved', actor: currentUser.name }
                                  );
                                  setNotice(`Approved conveyance ${c.entryNo}.`);
                                }}
                                className="rounded bg-blue-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
                              >
                                Approve
                              </button>
                            )}
                            {isApprover && c.status === 'Approved' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiRequest(
                                    `/api/employee/conveyance/${c.id}/status`,
                                    'PATCH',
                                    { status: 'Reimbursed', actor: currentUser.name }
                                  );
                                  setNotice(`Marked ${c.entryNo} Reimbursed.`);
                                }}
                                className="rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                              >
                                Mark Reimbursed
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/api/employee/conveyance/${c.id}`, 'DELETE', {
                                  actor: currentUser.name,
                                });
                                setNotice(`Removed conveyance ${c.entryNo}.`);
                              }}
                              className="rounded border border-red-200 bg-white px-2 py-1 text-[11px] text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Shared Site Code Datalist */}
      <datalist id="bnas-site-codes">
        {db.inventory.map((s) => (
          <option key={s.id} value={s.code}>
            {s.location}
          </option>
        ))}
      </datalist>
    </div>
  );
};
