import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckCircle2,
  Download,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { sanitizeDownloadHref, sanitizeImageSrc } from '../utils/siteAssets';
import {
  Department,
  HRAttendanceStatus,
  HREmployeeRecord,
  HRLeaveType,
} from '../types';
import {
  DepartmentTasksBanner,
  DepartmentTasksPanel,
} from './DepartmentTasksPanel';
import { DashboardHeader } from './DashboardHeader';

type HRTab = 'directory' | 'attendance' | 'leaves' | 'payroll' | 'dept-tasks';

const DEPARTMENTS: Department[] = [
  'Management',
  'Marketing',
  'Operations',
  'Finance',
  'HR',
];

const ATTENDANCE_STATUSES: { value: HRAttendanceStatus; label: string }[] = [
  { value: 'Present', label: 'Present' },
  { value: 'On Field Duty', label: 'Field Duty' },
  { value: 'Half Day', label: 'Half Day' },
  { value: 'Leave', label: 'Leave' },
  { value: 'Absent', label: 'Absent' },
];

export const HRModule: React.FC = () => {
  const { db, currentUser, apiRequest, sectionTabs, setSectionTab } = useApp();
  const tab = (sectionTabs.hr as HRTab) || 'directory';
  const setTab = (next: HRTab) => setSectionTab('hr', next);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const currentMonthIso = todayIso.slice(0, 7);

  const employees = db.hrEmployees || [];
  const attendanceList = db.hrAttendance || [];
  const leaveList = db.hrLeaves || [];
  const payrollList = db.hrPayrolls || [];

  // Staff Directory state
  const [showEmpForm, setShowEmpForm] = useState(false);
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null);
  const [empName, setEmpName] = useState('');
  const [empDesignation, setEmpDesignation] = useState('');
  const [empDept, setEmpDept] = useState<Department>('Operations');
  const [empType, setEmpType] = useState<'Full-Time' | 'Field Contract' | 'Probation'>('Full-Time');
  const [empLocation, setEmpLocation] = useState('Guwahati HQ (Ulubari)');
  const [empSalary, setEmpSalary] = useState('');
  const [empJoiningDate, setEmpJoiningDate] = useState(todayIso);
  const [empPhone, setEmpPhone] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empBankAcc, setEmpBankAcc] = useState('');
  const [empPan, setEmpPan] = useState('');
  const [empAadharNo, setEmpAadharNo] = useState('');
  const [empPhotoUrl, setEmpPhotoUrl] = useState('');
  const [empPhotoName, setEmpPhotoName] = useState('');
  const [empAadharDocName, setEmpAadharDocName] = useState('');
  const [empAadharDocUrl, setEmpAadharDocUrl] = useState('');
  const [empPanDocName, setEmpPanDocName] = useState('');
  const [empPanDocUrl, setEmpPanDocUrl] = useState('');
  const [empStatus, setEmpStatus] = useState<'Active' | 'On Leave' | 'Inactive'>('Active');

  const readFileAsDataUrl = (
    file: File | undefined,
    onLoaded: (name: string, dataUrl: string) => void
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoaded(file.name, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const [empSearch, setEmpSearch] = useState('');
  const [empDeptFilter, setEmpDeptFilter] = useState<'ALL' | Department>('ALL');
  const [empStatusFilter, setEmpStatusFilter] = useState<
    'ALL' | 'Active' | 'On Leave' | 'Inactive'
  >('ALL');

  // Attendance state
  const [attDate, setAttDate] = useState(todayIso);
  const [attRemarksByEmp, setAttRemarksByEmp] = useState<Record<string, string>>({});
  const [attCheckInByEmp, setAttCheckInByEmp] = useState<Record<string, string>>({});

  // Leave state
  const [leaveEmpId, setLeaveEmpId] = useState(employees[0]?.id || '');
  const [leaveType, setLeaveType] = useState<HRLeaveType>('Casual Leave');
  const [leaveFrom, setLeaveFrom] = useState(todayIso);
  const [leaveTo, setLeaveTo] = useState(todayIso);
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveStatusFilter, setLeaveStatusFilter] = useState<
    'ALL' | 'Pending' | 'Approved' | 'Rejected'
  >('ALL');

  // Payroll state
  const [payMonth, setPayMonth] = useState(currentMonthIso);
  const [payWorkingDays, setPayWorkingDays] = useState('26');
  const [payEmpId, setPayEmpId] = useState(employees[0]?.id || '');
  const [payPresentDays, setPayPresentDays] = useState('26');
  const [payAllowances, setPayAllowances] = useState('0');
  const [payDeductions, setPayDeductions] = useState('0');
  const [payingSlipId, setPayingSlipId] = useState<string | null>(null);
  const [payMode, setPayMode] = useState('NEFT');
  const [payRefNo, setPayRefNo] = useState('');

  // KPI Metrics
  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status === 'Active'),
    [employees]
  );
  const contractCount = useMemo(
    () => employees.filter((e) => e.employmentType === 'Field Contract').length,
    [employees]
  );

  const dateAttendance = useMemo(
    () => attendanceList.filter((a) => a.date === attDate),
    [attendanceList, attDate]
  );
  const presentOrFieldCount = useMemo(
    () =>
      dateAttendance.filter(
        (a) => a.status === 'Present' || a.status === 'On Field Duty'
      ).length,
    [dateAttendance]
  );

  const pendingLeavesCount = useMemo(
    () => leaveList.filter((l) => l.status === 'Pending').length,
    [leaveList]
  );
  const approvedLeavesDays = useMemo(
    () =>
      leaveList
        .filter((l) => l.status === 'Approved')
        .reduce((sum, l) => sum + l.days, 0),
    [leaveList]
  );

  const monthPayrolls = useMemo(
    () => payrollList.filter((p) => p.month === payMonth),
    [payrollList, payMonth]
  );
  const monthPayrollTotal = useMemo(
    () => monthPayrolls.reduce((sum, p) => sum + p.netPayable, 0),
    [monthPayrolls]
  );
  const monthPaidCount = useMemo(
    () => monthPayrolls.filter((p) => p.paymentStatus === 'Paid').length,
    [monthPayrolls]
  );

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    return employees.filter((e) => {
      if (empDeptFilter !== 'ALL' && e.department !== empDeptFilter) return false;
      if (empStatusFilter !== 'ALL' && e.status !== empStatusFilter) return false;
      if (q) {
        const hay = `${e.empCode} ${e.name} ${e.designation} ${e.department} ${e.workLocation} ${e.phone} ${e.aadharNo || ''} ${e.panNo || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [employees, empSearch, empDeptFilter, empStatusFilter]);

  const filteredLeaves = useMemo(() => {
    if (leaveStatusFilter === 'ALL') return leaveList;
    return leaveList.filter((l) => l.status === leaveStatusFilter);
  }, [leaveList, leaveStatusFilter]);

  const resetEmpForm = () => {
    setEditingEmpId(null);
    setEmpName('');
    setEmpDesignation('');
    setEmpDept('Operations');
    setEmpType('Full-Time');
    setEmpLocation('Guwahati HQ (Ulubari)');
    setEmpSalary('');
    setEmpJoiningDate(todayIso);
    setEmpPhone('');
    setEmpEmail('');
    setEmpBankAcc('');
    setEmpPan('');
    setEmpAadharNo('');
    setEmpPhotoUrl('');
    setEmpPhotoName('');
    setEmpAadharDocName('');
    setEmpAadharDocUrl('');
    setEmpPanDocName('');
    setEmpPanDocUrl('');
    setEmpStatus('Active');
  };

  const openEditEmployee = (emp: HREmployeeRecord) => {
    setEditingEmpId(emp.id);
    setEmpName(emp.name);
    setEmpDesignation(emp.designation);
    setEmpDept(emp.department);
    setEmpType(emp.employmentType);
    setEmpLocation(emp.workLocation);
    setEmpSalary(String(emp.monthlySalary));
    setEmpJoiningDate(emp.joiningDate);
    setEmpPhone(emp.phone);
    setEmpEmail(emp.email);
    setEmpBankAcc(emp.bankAccountNo || '');
    setEmpPan(emp.panNo || '');
    setEmpAadharNo(emp.aadharNo || '');
    setEmpPhotoUrl(emp.passportPhotoUrl || '');
    setEmpPhotoName(emp.passportPhotoName || '');
    setEmpAadharDocName(emp.aadharDocName || '');
    setEmpAadharDocUrl(emp.aadharDocUrl || '');
    setEmpPanDocName(emp.panDocName || '');
    setEmpPanDocUrl(emp.panDocUrl || '');
    setEmpStatus(emp.status);
    setShowEmpForm(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!empName.trim() || !empDesignation.trim()) {
      setErrorMsg('Employee name and designation are required.');
      return;
    }
    try {
      const payload = {
        name: empName.trim(),
        designation: empDesignation.trim(),
        department: empDept,
        employmentType: empType,
        workLocation: empLocation.trim() || 'Guwahati HQ (Ulubari)',
        monthlySalary: Number(empSalary || 0),
        joiningDate: empJoiningDate,
        phone: empPhone.trim(),
        email: empEmail.trim(),
        bankAccountNo: empBankAcc.trim() || undefined,
        panNo: empPan.trim().toUpperCase() || undefined,
        aadharNo: empAadharNo.trim() || undefined,
        passportPhotoUrl: empPhotoUrl || undefined,
        passportPhotoName: empPhotoName || undefined,
        aadharDocName: empAadharDocName || undefined,
        aadharDocUrl: empAadharDocUrl || undefined,
        panDocName: empPanDocName || undefined,
        panDocUrl: empPanDocUrl || undefined,
        status: empStatus,
        actor: currentUser.name,
      };
      if (editingEmpId) {
        await apiRequest(`/api/hr/employees/${editingEmpId}`, 'PATCH', payload);
        setNotice(`Updated staff profile & KYC documents for ${payload.name}.`);
      } else {
        const created = await apiRequest<HREmployeeRecord>(
          '/api/hr/employees',
          'POST',
          payload
        );
        setNotice(`Added ${created.name} (${created.empCode}) to Staff Directory.`);
      }
      resetEmpForm();
      setShowEmpForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save employee.');
    }
  };

  const selectedPayEmp =
    employees.find((e) => e.id === payEmpId) || employees[0];
  const previewGross = selectedPayEmp
    ? Math.round(
        (selectedPayEmp.monthlySalary *
          Math.max(0, Number(payPresentDays || 0))) /
          Math.max(1, Number(payWorkingDays || 26))
      )
    : 0;
  const previewNet = Math.max(
    0,
    previewGross +
      Math.max(0, Number(payAllowances || 0)) -
      Math.max(0, Number(payDeductions || 0))
  );

  const exportPayrollCsv = () => {
    const header = [
      'Payroll No',
      'Month',
      'Emp Code',
      'Employee Name',
      'Department',
      'Designation',
      'Working Days',
      'Present Days',
      'Gross Salary',
      'Allowances',
      'Deductions',
      'Net Payable',
      'Payment Status',
      'Paid Date',
      'Payment Mode',
      'Reference No',
    ];
    const rows = monthPayrolls.map((p) => [
      p.payrollNo,
      p.month,
      p.empCode,
      p.employeeName,
      p.department,
      p.designation,
      p.workingDays,
      p.presentDays,
      p.grossSalary,
      p.allowances,
      p.deductions,
      p.netPayable,
      p.paymentStatus,
      p.paidDate || '',
      p.paymentMode || '',
      p.referenceNo || '',
    ]);
    const csv = [header, ...rows]
      .map((r) =>
        r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BNAS_Payroll_${payMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <DashboardHeader
        title="HR Dashboard"
        subtitle="Staff directory, daily attendance register, leave approvals & monthly payroll"
        metrics={[
          {
            label: 'Active Staff',
            value: `${activeEmployees.length} / ${employees.length}`,
            tone: 'blue',
          },
          {
            label: 'Pending Leaves',
            value: String(
              db.hrLeaves.filter((l) => l.status === 'Pending').length
            ),
            tone:
              db.hrLeaves.filter((l) => l.status === 'Pending').length > 0
                ? 'amber'
                : 'default',
          },
          {
            label: 'Open Tasks',
            value: String(
              db.tasks.filter(
                (tk) => tk.department === 'HR' && tk.status !== 'Done'
              ).length
            ),
            tone:
              db.tasks.filter(
                (tk) => tk.department === 'HR' && tk.status !== 'Done'
              ).length > 0
                ? 'amber'
                : 'default',
          },
        ]}
        activeTab={tab}
        onTabChange={(id) => setTab(id as HRTab)}
        tabs={[
          { id: 'directory', label: 'Staff Directory', meta: employees.length },
          { id: 'attendance', label: 'Daily Attendance' },
          {
            id: 'leaves',
            label: 'Leave Requests',
            meta:
              db.hrLeaves.filter((l) => l.status === 'Pending').length ||
              undefined,
          },
          { id: 'payroll', label: 'Monthly Payroll' },
          {
            id: 'dept-tasks',
            label: 'To-Do Tasks',
            meta:
              db.tasks.filter(
                (tk) => tk.department === 'HR' && tk.status !== 'Done'
              ).length || undefined,
          },
        ]}
      />

      {tab !== 'dept-tasks' && (
        <DepartmentTasksBanner
          department="HR"
          onOpenTasks={() => setTab('dept-tasks')}
        />
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Headcount</span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {activeEmployees.length} / {employees.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {contractCount} field contract · {employees.length - activeEmployees.length} leave/inactive
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Attendance ({attDate})</span>
            <UserCheck className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {presentOrFieldCount} / {employees.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {dateAttendance.filter((a) => a.status === 'On Field Duty').length} on field duty ·{' '}
            {dateAttendance.filter((a) => a.status === 'Leave' || a.status === 'Absent').length} away
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pending Leave Requests</span>
            <CalendarCheck2 className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {pendingLeavesCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {approvedLeavesDays} approved leave day(s) logged
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Payroll ({payMonth})</span>
            <CheckCircle2 className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-blue-700 tabular-nums">
            ₹{monthPayrollTotal.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {monthPaidCount}/{monthPayrolls.length} payslip(s) disbursed
          </p>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-bold whitespace-nowrap shrink-0"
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
            className="font-bold whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 1. Staff Directory */}
      {tab === 'directory' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Staff &amp; Field Personnel Directory
              </h2>
              <p className="text-xs text-slate-500">
                Manage full-time HQ staff and Northeast zone field coordinators
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (showEmpForm) {
                  resetEmpForm();
                  setShowEmpForm(false);
                } else {
                  resetEmpForm();
                  setShowEmpForm(true);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {showEmpForm ? 'Close Form' : 'Add Employee'}
            </button>
          </div>

          {showEmpForm && (
            <form
              onSubmit={handleSaveEmployee}
              className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-800">
                  {editingEmpId ? 'Edit Staff Profile' : 'New Employee Onboarding'}
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Full Name *
                  </label>
                  <input
                    required
                    value={empName}
                    onChange={(e) => setEmpName(e.target.value)}
                    placeholder="e.g. Rupam Sarma"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Designation *
                  </label>
                  <input
                    required
                    value={empDesignation}
                    onChange={(e) => setEmpDesignation(e.target.value)}
                    placeholder="e.g. Field Coordinator"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Department
                  </label>
                  <select
                    value={empDept}
                    onChange={(e) => setEmpDept(e.target.value as Department)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Employment Type
                  </label>
                  <select
                    value={empType}
                    onChange={(e) =>
                      setEmpType(
                        e.target.value as 'Full-Time' | 'Field Contract' | 'Probation'
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="Full-Time">Full-Time</option>
                    <option value="Field Contract">Field Contract</option>
                    <option value="Probation">Probation</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Work Location
                  </label>
                  <input
                    value={empLocation}
                    onChange={(e) => setEmpLocation(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Gross Monthly Salary (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={empSalary}
                    onChange={(e) => setEmpSalary(e.target.value)}
                    placeholder="35000"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Joining Date
                  </label>
                  <input
                    type="date"
                    value={empJoiningDate}
                    onChange={(e) => setEmpJoiningDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Status
                  </label>
                  <select
                    value={empStatus}
                    onChange={(e) =>
                      setEmpStatus(
                        e.target.value as 'Active' | 'On Leave' | 'Inactive'
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="Active">Active</option>
                    <option value="On Leave">On Leave</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Phone Number
                  </label>
                  <input
                    value={empPhone}
                    onChange={(e) => setEmpPhone(e.target.value)}
                    placeholder="98640..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Work Email
                  </label>
                  <input
                    type="email"
                    value={empEmail}
                    onChange={(e) => setEmpEmail(e.target.value)}
                    placeholder="name@bnas.in"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Bank A/C Reference
                  </label>
                  <input
                    value={empBankAcc}
                    onChange={(e) => setEmpBankAcc(e.target.value)}
                    placeholder="SBI-XXXX"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    PAN Number
                  </label>
                  <input
                    value={empPan}
                    onChange={(e) => setEmpPan(e.target.value.toUpperCase())}
                    placeholder="ABCDE1234F"
                    maxLength={10}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    Aadhaar Card No
                  </label>
                  <input
                    value={empAadharNo}
                    onChange={(e) => setEmpAadharNo(e.target.value)}
                    placeholder="4821 9034 1120"
                    maxLength={14}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>

              {/* Passport Size Photo & Aadhaar / PAN Document Uploads */}
              <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 md:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                  <div className="text-[11px] font-bold text-slate-800">
                    Passport Size Photo
                  </div>
                  <div className="flex items-center gap-3">
                    {empPhotoUrl ? (
                      <img
                        src={sanitizeImageSrc(empPhotoUrl)}
                        alt="Passport Preview"
                        referrerPolicy="no-referrer"
                        className="h-16 w-12 shrink-0 rounded border border-slate-300 object-cover"
                      />
                    ) : (
                      <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded border border-dashed border-slate-300 bg-slate-50 text-[10px] font-medium text-slate-400 text-center px-1">
                        35×45 Photo
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100">
                        <Upload className="h-3 w-3" />
                        <span>{empPhotoUrl ? 'Change Photo' : 'Upload Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            readFileAsDataUrl(file, (name, url) => {
                              setEmpPhotoName(name);
                              setEmpPhotoUrl(url);
                            });
                          }}
                        />
                      </label>
                      {empPhotoUrl && (
                        <div className="flex items-center gap-2 text-[11px]">
                          <a
                            href={sanitizeDownloadHref(empPhotoUrl)}
                            download={empPhotoName || `${empName || 'employee'}_photo.jpg`}
                            className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                          >
                            <Download className="h-3 w-3" />
                            Download
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              setEmpPhotoUrl('');
                              setEmpPhotoName('');
                            }}
                            className="text-slate-500 hover:text-red-700"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                      {empPhotoName && (
                        <p className="truncate text-[10px] text-slate-500">
                          {empPhotoName}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                  <div className="text-[11px] font-bold text-slate-800">
                    Upload Aadhaar Document
                  </div>
                  <p className="text-[11px] text-slate-500">
                    PDF or image scan of Aadhaar Card
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100">
                      <Upload className="h-3 w-3" />
                      <span>{empAadharDocUrl ? 'Replace Aadhaar' : 'Upload Aadhaar'}</span>
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          readFileAsDataUrl(file, (name, url) => {
                            setEmpAadharDocName(name);
                            setEmpAadharDocUrl(url);
                          });
                        }}
                      />
                    </label>
                    {empAadharDocUrl && (
                      <>
                        <a
                          href={sanitizeDownloadHref(empAadharDocUrl)}
                          download={empAadharDocName || `${empName || 'employee'}_Aadhaar`}
                          className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                        >
                          <Download className="h-3 w-3" />
                          Download
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setEmpAadharDocUrl('');
                            setEmpAadharDocName('');
                          }}
                          className="text-[11px] text-slate-500 hover:text-red-700"
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                  {empAadharDocName && (
                    <p className="truncate font-mono text-[10px] text-slate-600">
                      {empAadharDocName}
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                  <div className="text-[11px] font-bold text-slate-800">
                    Upload PAN Document
                  </div>
                  <p className="text-[11px] text-slate-500">
                    PDF or image scan of PAN Card
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100">
                      <Upload className="h-3 w-3" />
                      <span>{empPanDocUrl ? 'Replace PAN' : 'Upload PAN'}</span>
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          readFileAsDataUrl(file, (name, url) => {
                            setEmpPanDocName(name);
                            setEmpPanDocUrl(url);
                          });
                        }}
                      />
                    </label>
                    {empPanDocUrl && (
                      <>
                        <a
                          href={sanitizeDownloadHref(empPanDocUrl)}
                          download={empPanDocName || `${empName || 'employee'}_PAN`}
                          className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                        >
                          <Download className="h-3 w-3" />
                          Download
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setEmpPanDocUrl('');
                            setEmpPanDocName('');
                          }}
                          className="text-[11px] text-slate-500 hover:text-red-700"
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                  {empPanDocName && (
                    <p className="truncate font-mono text-[10px] text-slate-600">
                      {empPanDocName}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    resetEmpForm();
                    setShowEmpForm(false);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  {editingEmpId ? 'Save Changes' : 'Create Employee'}
                </button>
              </div>
            </form>
          )}

          {/* Directory Filter Bar */}
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder="Search by employee code, name, role, or zone..."
                className="w-full rounded-md border border-slate-300 bg-white pl-8 pr-3 py-1 text-xs"
              />
            </div>
            <select
              value={empDeptFilter}
              onChange={(e) => setEmpDeptFilter(e.target.value as 'ALL' | Department)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs"
            >
              <option value="ALL">All Departments</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <select
              value={empStatusFilter}
              onChange={(e) =>
                setEmpStatusFilter(
                  e.target.value as 'ALL' | 'Active' | 'On Leave' | 'Inactive'
                )
              }
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs"
            >
              <option value="ALL">All Statuses</option>
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Emp Code</th>
                  <th className="px-3 py-2.5">Photo &amp; Employee</th>
                  <th className="px-3 py-2.5">Department &amp; Zone</th>
                  <th className="px-3 py-2.5">Aadhaar &amp; PAN No</th>
                  <th className="px-3 py-2.5">Documents (Download)</th>
                  <th className="px-3 py-2.5 text-right">Monthly Salary</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-500">
                      No staff records match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => {
                    const initials = emp.name
                      .split(' ')
                      .map((p) => p[0])
                      .filter(Boolean)
                      .slice(0, 2)
                      .join('')
                      .toUpperCase();

                    return (
                      <tr key={emp.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          <div>{emp.empCode}</div>
                          <div className="text-[10px] font-normal text-slate-500">
                            {emp.joiningDate}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2.5">
                            {emp.passportPhotoUrl ? (
                              <img
                                src={sanitizeImageSrc(emp.passportPhotoUrl)}
                                alt={emp.name}
                                referrerPolicy="no-referrer"
                                className="h-11 w-9 shrink-0 rounded border border-slate-300 object-cover"
                              />
                            ) : (
                              <div className="flex h-11 w-9 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-100 text-[11px] font-bold text-slate-600">
                                {initials}
                              </div>
                            )}
                            <div>
                              <div className="font-semibold text-slate-900">{emp.name}</div>
                              <div className="text-[11px] text-slate-500">
                                {emp.designation}
                                {emp.phone ? ` · ${emp.phone}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-800">
                            {emp.department} · {emp.employmentType}
                          </div>
                          <div className="text-[11px] text-slate-500">{emp.workLocation}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums whitespace-nowrap">
                          <div className="text-slate-800">
                            Aadhaar: <span className="font-semibold">{emp.aadharNo || '—'}</span>
                          </div>
                          <div className="text-slate-600">
                            PAN: <span className="font-semibold">{emp.panNo || '—'}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {emp.passportPhotoUrl && (
                              <a
                                href={sanitizeDownloadHref(emp.passportPhotoUrl)}
                                download={emp.passportPhotoName || `${emp.empCode}_Photo.jpg`}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-blue-700 hover:bg-blue-50"
                              >
                                <Download className="h-3 w-3" />
                                Photo
                              </a>
                            )}
                            {emp.aadharDocUrl && (
                              <a
                                href={sanitizeDownloadHref(emp.aadharDocUrl)}
                                download={emp.aadharDocName || `${emp.empCode}_Aadhaar`}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-blue-700 hover:bg-blue-50"
                              >
                                <FileText className="h-3 w-3" />
                                Aadhaar ↓
                              </a>
                            )}
                            {emp.panDocUrl && (
                              <a
                                href={sanitizeDownloadHref(emp.panDocUrl)}
                                download={emp.panDocName || `${emp.empCode}_PAN`}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-blue-700 hover:bg-blue-50"
                              >
                                <FileText className="h-3 w-3" />
                                PAN ↓
                              </a>
                            )}
                            {(!emp.passportPhotoUrl || !emp.aadharDocUrl || !emp.panDocUrl) && (
                              <button
                                type="button"
                                onClick={() => openEditEmployee(emp)}
                                className="inline-flex items-center gap-1 rounded border border-dashed border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                              >
                                <Upload className="h-3 w-3" />
                                Upload
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          ₹{emp.monthlySalary.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <span
                            className={`text-xs font-semibold ${
                              emp.status === 'Active'
                                ? 'text-emerald-700'
                                : emp.status === 'On Leave'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {emp.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditEmployee(emp)}
                              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/api/hr/employees/${emp.id}`, 'DELETE', {
                                  actor: currentUser.name,
                                });
                                setNotice(`Removed ${emp.name} (${emp.empCode}).`);
                              }}
                              className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-3 w-3" />
                              Remove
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
      )}

      {/* 2. Daily Attendance */}
      {tab === 'attendance' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Daily Staff Attendance Register
              </h2>
              <p className="text-xs text-slate-500">
                Mark HQ presence, field duty deployments, half days, or leaves by date
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                <span className="font-medium text-slate-600">Date:</span>
                <input
                  type="date"
                  value={attDate}
                  onChange={(e) => setAttDate(e.target.value)}
                  className="bg-transparent font-mono font-semibold text-slate-900 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await apiRequest<{ markedCount: number }>(
                    '/api/hr/attendance/mark-all-present',
                    'POST',
                    { date: attDate, actor: currentUser.name }
                  );
                  setNotice(
                    `Marked ${res.markedCount} unmarked active staff Present for ${attDate}.`
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <UserCheck className="h-3.5 w-3.5" />
                Mark All Active Present
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Emp Code &amp; Name</th>
                  <th className="px-3 py-2.5">Department / Zone</th>
                  <th className="px-3 py-2.5">Status ({attDate})</th>
                  <th className="px-3 py-2.5">Check-In</th>
                  <th className="px-3 py-2.5">Remarks</th>
                  <th className="px-3 py-2.5 text-right">Mark Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                      No employees available. Add staff in Staff Directory first.
                    </td>
                  </tr>
                ) : (
                  employees.map((emp) => {
                    const rec = dateAttendance.find((a) => a.employeeId === emp.id);
                    const checkInVal =
                      attCheckInByEmp[emp.id] ?? rec?.checkInTime ?? '09:45';
                    const remarksVal = attRemarksByEmp[emp.id] ?? rec?.remarks ?? '';

                    return (
                      <tr key={emp.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5">
                          <div className="font-mono text-[11px] font-semibold text-slate-500">
                            {emp.empCode}
                          </div>
                          <div className="font-semibold text-slate-900">{emp.name}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-800">{emp.department}</div>
                          <div className="text-[11px] text-slate-500">{emp.workLocation}</div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {rec ? (
                            <div>
                              <span
                                className={`font-semibold ${
                                  rec.status === 'Present'
                                    ? 'text-emerald-700'
                                    : rec.status === 'On Field Duty'
                                    ? 'text-blue-700'
                                    : rec.status === 'Half Day' || rec.status === 'Leave'
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                                }`}
                              >
                                {rec.status}
                              </span>
                              <div className="text-[10px] text-slate-400">
                                Marked by {rec.markedBy}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">Not Marked</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="time"
                            value={checkInVal}
                            onChange={(e) =>
                              setAttCheckInByEmp((prev) => ({
                                ...prev,
                                [emp.id]: e.target.value,
                              }))
                            }
                            className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[11px]"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="text"
                            value={remarksVal}
                            onChange={(e) =>
                              setAttRemarksByEmp((prev) => ({
                                ...prev,
                                [emp.id]: e.target.value,
                              }))
                            }
                            placeholder="Site / note..."
                            className="w-40 rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1">
                            {ATTENDANCE_STATUSES.map((st) => {
                              const isActive = rec?.status === st.value;
                              return (
                                <button
                                  key={st.value}
                                  type="button"
                                  onClick={async () => {
                                    await apiRequest('/api/hr/attendance', 'POST', {
                                      employeeId: emp.id,
                                      date: attDate,
                                      status: st.value,
                                      checkInTime: checkInVal,
                                      remarks: remarksVal,
                                      actor: currentUser.name,
                                    });
                                    setNotice(
                                      `Marked ${emp.name} as ${st.value} on ${attDate}.`
                                    );
                                  }}
                                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                                    isActive
                                      ? 'bg-slate-900 text-white'
                                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  {st.label}
                                </button>
                              );
                            })}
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
      )}

      {/* 3. Leave Requests */}
      {tab === 'leaves' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setErrorMsg(null);
              if (!leaveEmpId || !leaveReason.trim()) {
                setErrorMsg('Select employee and enter leave reason.');
                return;
              }
              try {
                await apiRequest('/api/hr/leaves', 'POST', {
                  employeeId: leaveEmpId,
                  leaveType,
                  fromDate: leaveFrom,
                  toDate: leaveTo,
                  reason: leaveReason.trim(),
                  actor: currentUser.name,
                });
                setLeaveReason('');
                setNotice('Leave request submitted for HR review.');
              } catch (err) {
                setErrorMsg(
                  err instanceof Error ? err.message : 'Failed to submit leave request.'
                );
              }
            }}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 h-fit"
          >
            <h2 className="font-display text-base font-bold text-slate-900">
              Apply Leave / Comp-Off
            </h2>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Employee
              </label>
              <select
                value={leaveEmpId}
                onChange={(e) => setLeaveEmpId(e.target.value)}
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
                Leave Type
              </label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as HRLeaveType)}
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
                  From Date
                </label>
                <input
                  type="date"
                  value={leaveFrom}
                  onChange={(e) => setLeaveFrom(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  To Date
                </label>
                <input
                  type="date"
                  value={leaveTo}
                  onChange={(e) => setLeaveTo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                Reason *
              </label>
              <textarea
                required
                rows={3}
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                placeholder="Reason for leave or field comp-off..."
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Submit Leave Request
            </button>
          </form>

          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold text-slate-900">
                Leave Approval Register
              </h2>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(['ALL', 'Pending', 'Approved', 'Rejected'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setLeaveStatusFilter(st)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                      leaveStatusFilter === st
                        ? 'bg-white text-slate-900 shadow-sm font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'ALL' ? 'All' : st}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Employee</th>
                    <th className="px-3 py-2.5">Leave Type &amp; Dates</th>
                    <th className="px-3 py-2.5 text-right">Days</th>
                    <th className="px-3 py-2.5">Reason</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLeaves.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                        No leave requests found for the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredLeaves.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">{l.employeeName}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {l.empCode} · {l.department}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-800">{l.leaveType}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {l.fromDate} → {l.toDate}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                          {l.days}d
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 max-w-[220px]">
                          {l.reason}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div
                            className={`font-semibold ${
                              l.status === 'Approved'
                                ? 'text-emerald-700'
                                : l.status === 'Rejected'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {l.status}
                          </div>
                          {l.reviewedBy && (
                            <div className="text-[10px] text-slate-400">
                              By {l.reviewedBy} ({l.reviewedDate})
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {l.status === 'Pending' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiRequest(`/api/hr/leaves/${l.id}`, 'PATCH', {
                                    status: 'Approved',
                                    actor: currentUser.name,
                                  });
                                  setNotice(`Approved leave for ${l.employeeName}.`);
                                }}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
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
                                className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                              >
                                <XCircle className="h-3 w-3" />
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">Reviewed</span>
                          )}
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

      {/* 4. Monthly Payroll */}
      {tab === 'payroll' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Monthly Salary &amp; Payroll Register
                </h2>
                <p className="text-xs text-slate-500">
                  Generate monthly payslips from staff attendance, adjust allowances/deductions &amp; record disbursement
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                  <span className="font-medium text-slate-600">Month:</span>
                  <input
                    type="month"
                    value={payMonth}
                    onChange={(e) => setPayMonth(e.target.value)}
                    className="bg-transparent font-mono font-semibold text-slate-900 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiRequest<{ generatedCount: number }>(
                      '/api/hr/payroll/generate-month',
                      'POST',
                      {
                        month: payMonth,
                        workingDays: Number(payWorkingDays || 26),
                        actor: currentUser.name,
                      }
                    );
                    setNotice(
                      `Generated ${res.generatedCount} new payslip(s) for ${payMonth}.`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Generate {payMonth} Payroll
                </button>
                <button
                  type="button"
                  onClick={exportPayrollCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>
            </div>

            {/* Individual Payslip Form */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setErrorMsg(null);
                try {
                  await apiRequest('/api/hr/payroll', 'POST', {
                    employeeId: payEmpId || employees[0]?.id,
                    month: payMonth,
                    workingDays: Number(payWorkingDays || 26),
                    presentDays: Number(payPresentDays || 26),
                    allowances: Number(payAllowances || 0),
                    deductions: Number(payDeductions || 0),
                    actor: currentUser.name,
                  });
                  setNotice(
                    `Created custom payslip for ${selectedPayEmp?.name || 'employee'} (${payMonth}).`
                  );
                } catch (err) {
                  setErrorMsg(
                    err instanceof Error ? err.message : 'Failed to generate payslip.'
                  );
                }
              }}
              className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-2 lg:grid-cols-6 items-end"
            >
              <div className="lg:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Add Individual Payslip
                </label>
                <select
                  value={payEmpId || employees[0]?.id || ''}
                  onChange={(e) => setPayEmpId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.empCode} · {emp.name} (₹{emp.monthlySalary.toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Present / Working
                </label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={payPresentDays}
                    onChange={(e) => setPayPresentDays(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono tabular-nums"
                  />
                  <span className="text-slate-400">/</span>
                  <input
                    type="number"
                    min="1"
                    value={payWorkingDays}
                    onChange={(e) => setPayWorkingDays(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Field TA / Allowances (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={payAllowances}
                  onChange={(e) => setPayAllowances(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  TDS / Deductions (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={payDeductions}
                  onChange={(e) => setPayDeductions(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1">
                <div className="text-[11px] font-mono font-semibold text-slate-700 tabular-nums">
                  Net: ₹{previewNet.toLocaleString('en-IN')}
                </div>
                <button
                  type="submit"
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Create Payslip
                </button>
              </div>
            </form>

            {/* Payroll Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Payslip No</th>
                    <th className="px-3 py-2.5">Employee &amp; Dept</th>
                    <th className="px-3 py-2.5 text-right">Attendance</th>
                    <th className="px-3 py-2.5 text-right">Gross (₹)</th>
                    <th className="px-3 py-2.5 text-right">Allowances / Ded.</th>
                    <th className="px-3 py-2.5 text-right">Net Payable (₹)</th>
                    <th className="px-3 py-2.5 text-right">Disbursement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthPayrolls.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">
                        No payslips generated for {payMonth}. Click Generate {payMonth} Payroll to populate active staff payslips.
                      </td>
                    </tr>
                  ) : (
                    monthPayrolls.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {p.payrollNo}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">{p.employeeName}</div>
                          <div className="text-[11px] text-slate-500">
                            {p.empCode} · {p.department} · {p.designation}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          {p.presentDays} / {p.workingDays}d
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          ₹{p.grossSalary.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[11px] tabular-nums whitespace-nowrap">
                          <span className="text-emerald-700">
                            +₹{p.allowances.toLocaleString('en-IN')}
                          </span>{' '}
                          /{' '}
                          <span className="text-red-700">
                            -₹{p.deductions.toLocaleString('en-IN')}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          ₹{p.netPayable.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          {p.paymentStatus === 'Paid' ? (
                            <div className="text-right">
                              <span className="font-semibold text-emerald-700">
                                Paid · {p.paymentMode || 'NEFT'}
                              </span>
                              <div className="font-mono text-[10px] text-slate-500">
                                {p.paidDate} · {p.referenceNo}
                              </div>
                            </div>
                          ) : payingSlipId === p.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <select
                                value={payMode}
                                onChange={(e) => setPayMode(e.target.value)}
                                className="rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px]"
                              >
                                <option value="NEFT">NEFT</option>
                                <option value="IMPS">IMPS</option>
                                <option value="UPI">UPI</option>
                                <option value="Cheque">Cheque</option>
                              </select>
                              <input
                                value={payRefNo}
                                onChange={(e) => setPayRefNo(e.target.value)}
                                placeholder="UTR / Ref No"
                                className="w-28 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-mono"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiRequest(
                                    `/api/hr/payroll/${p.id}/mark-paid`,
                                    'PATCH',
                                    {
                                      paidDate: todayIso,
                                      paymentMode: payMode,
                                      referenceNo: payRefNo,
                                      actor: currentUser.name,
                                    }
                                  );
                                  setPayingSlipId(null);
                                  setPayRefNo('');
                                  setNotice(`Disbursed ${p.payrollNo} to ${p.employeeName}.`);
                                }}
                                className="rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setPayingSlipId(null)}
                                className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-600"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setPayingSlipId(p.id);
                                setPayMode('NEFT');
                                setPayRefNo('');
                              }}
                              className="rounded-md bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                            >
                              Mark Paid
                            </button>
                          )}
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

      {/* HR Department To-Do Tasks (Synced with Management) */}
      {tab === 'dept-tasks' && (
        <DepartmentTasksPanel department="HR" onNotice={setNotice} />
      )}
    </div>
  );
};
