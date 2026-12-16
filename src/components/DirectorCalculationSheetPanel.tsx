import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  Lock,
  Minus,
  Plus,
  Printer,
  Save,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  DirectorCalcOperation,
  DirectorCalcRow,
  DirectorCalcTemplateType,
  DirectorCalculationSheetRecord,
} from '../types';
import {
  buildClientLedgerBreakup,
  computeBankAccountSummary,
  computeDirectorCalcSummary,
  exportDirectorCalcSheetExcel,
  exportDirectorCalcSheetPdf,
  formatLedgerDdMmYyyy,
  numberToIndianWords,
} from '../utils/exporters';
import { FIRM_INFO } from '../utils/seedData';

const TEMPLATE_OPTIONS: {
  type: DirectorCalcTemplateType;
  label: string;
  desc: string;
}[] = [
  {
    type: 'General Working',
    label: 'Blank Working Sheet',
    desc: 'Flexible scratchpad for custom additions, deductions, qty × rate & GST',
  },
  {
    type: 'Campaign P&L',
    label: 'Campaign Deal & Margin',
    desc: 'Client billing vs landlord rent, flex printing, mounting, electricity & GMC tax',
  },
  {
    type: 'Cash Flow Working',
    label: 'Cash Flow & Payments',
    desc: 'Opening bank balance + expected collections minus priority vendor & rent releases',
  },
  {
    type: 'New Site Capex ROI',
    label: 'New Hoarding Erection ROI',
    desc: 'Structure steel, foundation, lighting & permission capex vs projected rent payback',
  },
];

const makeRowId = () =>
  `dcr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

const recalcRow = (row: DirectorCalcRow): DirectorCalcRow => {
  const qty = Number.isFinite(Number(row.quantity)) ? Math.max(0, Number(row.quantity)) : 0;
  const rate = Number.isFinite(Number(row.rate)) ? Number(row.rate) : 0;
  const gstPct = Number.isFinite(Number(row.gstPercent))
    ? Math.max(0, Math.min(100, Number(row.gstPercent)))
    : 0;
  const baseAmount = Math.round(qty * rate * 100) / 100;
  const gstAmount = Math.round(((baseAmount * gstPct) / 100) * 100) / 100;
  const totalAmount = Math.round((baseAmount + gstAmount) * 100) / 100;
  return {
    ...row,
    quantity: qty,
    rate,
    gstPercent: gstPct,
    baseAmount,
    gstAmount,
    totalAmount,
  };
};

const createTemplateRows = (template: DirectorCalcTemplateType): DirectorCalcRow[] => {
  if (template === 'Campaign P&L') {
    return [
      recalcRow({
        id: makeRowId(),
        section: 'Revenue / Billing',
        particulars: 'Hoarding Display Charges',
        operation: 'ADD',
        quantity: 1,
        unitLabel: 'Months',
        rate: 0,
        gstPercent: 18,
        baseAmount: 0,
        gstAmount: 0,
        totalAmount: 0,
        remarks: '',
      }),
      recalcRow({
        id: makeRowId(),
        section: 'Revenue / Billing',
        particulars: 'Flex Printing & Mounting Recovery',
        operation: 'ADD',
        quantity: 1,
        unitLabel: 'Job',
        rate: 0,
        gstPercent: 18,
        baseAmount: 0,
        gstAmount: 0,
        totalAmount: 0,
        remarks: '',
      }),
      recalcRow({
        id: makeRowId(),
        section: 'Direct Costs',
        particulars: 'Landlord / Hired Agency Site Rent',
        operation: 'LESS',
        quantity: 1,
        unitLabel: 'Months',
        rate: 0,
        gstPercent: 0,
        baseAmount: 0,
        gstAmount: 0,
        totalAmount: 0,
        remarks: '',
      }),
      recalcRow({
        id: makeRowId(),
        section: 'Direct Costs',
        particulars: 'Flex Printing & Mounting Labour Cost',
        operation: 'LESS',
        quantity: 1,
        unitLabel: 'Job',
        rate: 0,
        gstPercent: 18,
        baseAmount: 0,
        gstAmount: 0,
        totalAmount: 0,
        remarks: '',
      }),
      recalcRow({
        id: makeRowId(),
        section: 'Operating Overheads',
        particulars: 'Electricity, GMC Tax & Supervision',
        operation: 'LESS',
        quantity: 1,
        unitLabel: 'Lumpsum',
        rate: 0,
        gstPercent: 0,
        baseAmount: 0,
        gstAmount: 0,
        totalAmount: 0,
        remarks: '',
      }),
    ];
  }
  if (template === 'Cash Flow Working') {
    return [
      recalcRow({
        id: makeRowId(),
        section: 'Available Funds',
        particulars: 'Opening Available Bank / Cash Balance',
        operation: 'ADD',
        quantity: 1,
        unitLabel: 'Lumpsum',
        rate: 0,
        gstPercent: 0,
        baseAmount: 0,
        gstAmount: 0,
        totalAmount: 0,
        remarks: '',
      }),
      recalcRow({
        id: makeRowId(),
        section: 'Expected Inflows',
        particulars: 'Expected Client Collection',
        operation: 'ADD',
        quantity: 1,
        unitLabel: 'Tranche',
        rate: 0,
        gstPercent: 0,
        baseAmount: 0,
        gstAmount: 0,
        totalAmount: 0,
        remarks: '',
      }),
      recalcRow({
        id: makeRowId(),
        section: 'Planned Outflows',
        particulars: 'Priority Landlord & Vendor Releases',
        operation: 'LESS',
        quantity: 1,
        unitLabel: 'Batch',
        rate: 0,
        gstPercent: 0,
        baseAmount: 0,
        gstAmount: 0,
        totalAmount: 0,
        remarks: '',
      }),
    ];
  }
  if (template === 'New Site Capex ROI') {
    return [
      recalcRow({
        id: makeRowId(),
        section: 'Projected Revenue',
        particulars: 'Expected Annual Display Billing (12 Months)',
        operation: 'ADD',
        quantity: 12,
        unitLabel: 'Months',
        rate: 0,
        gstPercent: 0,
        baseAmount: 0,
        gstAmount: 0,
        totalAmount: 0,
        remarks: '',
      }),
      recalcRow({
        id: makeRowId(),
        section: 'Capex — Erection',
        particulars: 'Steel Structure, Fabrication & Erection',
        operation: 'LESS',
        quantity: 1,
        unitLabel: 'Site',
        rate: 0,
        gstPercent: 18,
        baseAmount: 0,
        gstAmount: 0,
        totalAmount: 0,
        remarks: '',
      }),
      recalcRow({
        id: makeRowId(),
        section: 'Capex — Setup',
        particulars: 'Lighting, APDCL Meter & Municipal Permission',
        operation: 'LESS',
        quantity: 1,
        unitLabel: 'Site',
        rate: 0,
        gstPercent: 0,
        baseAmount: 0,
        gstAmount: 0,
        totalAmount: 0,
        remarks: '',
      }),
      recalcRow({
        id: makeRowId(),
        section: 'Annual Operating Cost',
        particulars: 'Annual Landlord Rent & Electricity',
        operation: 'LESS',
        quantity: 12,
        unitLabel: 'Months',
        rate: 0,
        gstPercent: 0,
        baseAmount: 0,
        gstAmount: 0,
        totalAmount: 0,
        remarks: '',
      }),
    ];
  }
  return [
    recalcRow({
      id: makeRowId(),
      section: 'Additions',
      particulars: '',
      operation: 'ADD',
      quantity: 1,
      unitLabel: 'Nos',
      rate: 0,
      gstPercent: 0,
      baseAmount: 0,
      gstAmount: 0,
      totalAmount: 0,
      remarks: '',
    }),
    recalcRow({
      id: makeRowId(),
      section: 'Deductions',
      particulars: '',
      operation: 'LESS',
      quantity: 1,
      unitLabel: 'Nos',
      rate: 0,
      gstPercent: 0,
      baseAmount: 0,
      gstAmount: 0,
      totalAmount: 0,
      remarks: '',
    }),
  ];
};

// Safe deterministic recursive-descent arithmetic expression parser (no eval / no Function)
function evaluateSafeArithmetic(expr: string): { value: number | null; error: string | null } {
  const cleaned = expr.replace(/,/g, '').trim();
  if (!cleaned) return { value: null, error: null };
  if (cleaned.length > 160) return { value: null, error: 'Expression too long' };
  if (!/^[0-9+\-*/().%\s]+$/.test(cleaned)) {
    return { value: null, error: 'Only numbers and + − * / ( ) % allowed' };
  }

  const tokens: string[] = [];
  let i = 0;
  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (ch === ' ' || ch === '\t') {
      i++;
      continue;
    }
    if ('+-*/()%'.includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let numStr = '';
      let dotCount = 0;
      while (
        i < cleaned.length &&
        ((cleaned[i] >= '0' && cleaned[i] <= '9') || cleaned[i] === '.')
      ) {
        if (cleaned[i] === '.') dotCount++;
        if (dotCount > 1) return { value: null, error: 'Invalid decimal number' };
        numStr += cleaned[i];
        i++;
      }
      tokens.push(numStr);
      continue;
    }
    return { value: null, error: 'Unexpected character' };
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseFactor();
      if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  };

  const parseFactor = (): number => {
    if (peek() === '+') {
      consume();
      return parseFactor();
    }
    if (peek() === '-') {
      consume();
      return -parseFactor();
    }
    let val: number;
    if (peek() === '(') {
      consume();
      val = parseExpression();
      if (peek() !== ')') throw new Error('Missing closing parenthesis');
      consume();
    } else {
      const tok = consume();
      if (tok === undefined) throw new Error('Incomplete expression');
      const parsed = Number(tok);
      if (!Number.isFinite(parsed)) throw new Error('Invalid number');
      val = parsed;
    }
    while (peek() === '%') {
      consume();
      val = val / 100;
    }
    return val;
  };

  try {
    const result = parseExpression();
    if (pos !== tokens.length) {
      return { value: null, error: 'Unexpected token at end' };
    }
    if (!Number.isFinite(result)) {
      return { value: null, error: 'Result is out of range' };
    }
    return { value: Math.round(result * 100) / 100, error: null };
  } catch (err) {
    return {
      value: null,
      error: err instanceof Error ? err.message : 'Invalid expression',
    };
  }
}

export const DirectorCalculationSheetPanel: React.FC = () => {
  const { db, currentUser, apiRequest, refreshState } = useApp();
  const sheets = db.directorCalculationSheets || [];

  const [selectedSheetId, setSelectedSheetId] = useState<string>(sheets[0]?.id || '');
  const [draft, setDraft] = useState<DirectorCalculationSheetRecord | null>(
    sheets[0] ? { ...sheets[0], rows: sheets[0].rows.map((r) => ({ ...r })) } : null
  );
  const [dirty, setDirty] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  // New Sheet Modal
  const [newModalOpen, setNewModalOpen] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newProject, setNewProject] = useState<string>('');
  const [newDate, setNewDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [newTemplate, setNewTemplate] = useState<DirectorCalcTemplateType>('Campaign P&L');
  const [creating, setCreating] = useState<boolean>(false);

  // Quick Formula Scratchpad
  const [formulaInput, setFormulaInput] = useState<string>('');
  const [formulaLabel, setFormulaLabel] = useState<string>('');
  const formulaEval = useMemo(() => evaluateSafeArithmetic(formulaInput), [formulaInput]);

  // Preview Modal
  const [previewOpen, setPreviewOpen] = useState<boolean>(false);

  // Sync draft when sheets list changes and no active draft or selectedSheetId changed
  useEffect(() => {
    if (!selectedSheetId && sheets[0]) {
      setSelectedSheetId(sheets[0].id);
      setDraft({ ...sheets[0], rows: sheets[0].rows.map((r) => ({ ...r })) });
      setDirty(false);
    } else if (selectedSheetId && !sheets.some((s) => s.id === selectedSheetId)) {
      const next = sheets[0] || null;
      setSelectedSheetId(next?.id || '');
      setDraft(next ? { ...next, rows: next.rows.map((r) => ({ ...r })) } : null);
      setDirty(false);
    }
  }, [sheets, selectedSheetId]);

  const handleSelectSheet = (sheetId: string) => {
    const target = sheets.find((s) => s.id === sheetId);
    if (!target) return;
    setSelectedSheetId(target.id);
    setDraft({ ...target, rows: target.rows.map((r) => ({ ...r })) });
    setDirty(false);
    setNotice(null);
  };

  // Live ERP figures for One-Click Pull into Director Working Sheet
  const liveErpSnapshots = useMemo(() => {
    // 1. Latest Bank Balance Report total available
    const latestBank = [...(db.bankBalanceReports || [])].sort((a, b) =>
      (b.asOnDate || '').localeCompare(a.asOnDate || '')
    )[0];
    const bankAvailable = latestBank
      ? latestBank.accounts.reduce(
          (sum, acc) => sum + computeBankAccountSummary(acc).availableBankBalance,
          0
        )
      : 0;

    // 2. Live Client Receivable Total
    const todayIso = new Date().toISOString().slice(0, 10);
    const totalReceivable = db.masters.clients.reduce((sum, client) => {
      const ledger = buildClientLedgerBreakup(
        client,
        db.actualBillings,
        db.moneyReceipts,
        todayIso,
        db.clientAdjustments || []
      );
      return sum + ledger.closingBalance;
    }, 0);

    // 3. Latest Total Liability Sheet payable
    const latestLiab = [...(db.liabilitySheets || [])].sort((a, b) =>
      (b.asOnDate || '').localeCompare(a.asOnDate || '')
    )[0];
    const totalLiabilities = latestLiab
      ? latestLiab.items.reduce((s, it) => s + (Number(it.amountPayable) || 0), 0)
      : 0;

    // 4. Current Month Hoarding Electricity Total
    const elecRecords = db.hoardingElectricityExpenses || [];
    const latestElecMonth =
      [...elecRecords]
        .map((r) => r.billingMonth)
        .sort((a, b) => b.localeCompare(a))[0] || todayIso.slice(0, 7);
    const electricityTotal = elecRecords
      .filter((r) => r.billingMonth === latestElecMonth)
      .reduce((s, r) => s + (Number(r.amount) || 0), 0);

    return {
      bankAvailable: Math.round(bankAvailable * 100) / 100,
      bankDate: latestBank?.asOnDate || '',
      totalReceivable: Math.round(totalReceivable * 100) / 100,
      totalLiabilities: Math.round(totalLiabilities * 100) / 100,
      liabDate: latestLiab?.asOnDate || '',
      electricityTotal: Math.round(electricityTotal * 100) / 100,
      elecMonth: latestElecMonth,
    };
  }, [
    db.bankBalanceReports,
    db.masters.clients,
    db.actualBillings,
    db.moneyReceipts,
    db.clientAdjustments,
    db.liabilitySheets,
    db.hoardingElectricityExpenses,
  ]);

  const summary = useMemo(
    () =>
      draft
        ? computeDirectorCalcSummary(draft.rows, draft.tdsPercent || 0)
        : computeDirectorCalcSummary([], 0),
    [draft]
  );

  // Section-wise subtotals
  const sectionSubtotals = useMemo(() => {
    if (!draft) return [];
    const map = new Map<string, { section: string; add: number; less: number; count: number }>();
    for (const r of draft.rows) {
      const key = r.section.trim() || 'General';
      const cur = map.get(key) || { section: key, add: 0, less: 0, count: 0 };
      const calc = recalcRow(r);
      cur.count += 1;
      if (r.operation === 'ADD') cur.add += calc.totalAmount;
      else if (r.operation === 'LESS') cur.less += calc.totalAmount;
      map.set(key, cur);
    }
    return Array.from(map.values());
  }, [draft]);

  const updateDraft = (
    updater: (prev: DirectorCalculationSheetRecord) => DirectorCalculationSheetRecord
  ) => {
    setDraft((prev) => (prev ? updater(prev) : prev));
    setDirty(true);
  };

  const updateRowField = (
    rowId: string,
    patch: Partial<DirectorCalcRow>
  ) => {
    updateDraft((prev) => ({
      ...prev,
      rows: prev.rows.map((r) =>
        r.id === rowId ? recalcRow({ ...r, ...patch }) : r
      ),
    }));
  };

  const addRow = (
    operation: DirectorCalcOperation,
    preset?: Partial<DirectorCalcRow>
  ) => {
    const newRow = recalcRow({
      id: makeRowId(),
      section:
        preset?.section ||
        (operation === 'ADD'
          ? 'Additions / Inflow'
          : operation === 'LESS'
          ? 'Deductions / Cost'
          : 'Notes / Memo'),
      particulars: preset?.particulars || '',
      operation,
      quantity: preset?.quantity ?? 1,
      unitLabel: preset?.unitLabel || 'Nos',
      rate: preset?.rate ?? 0,
      gstPercent: preset?.gstPercent ?? 0,
      baseAmount: 0,
      gstAmount: 0,
      totalAmount: 0,
      remarks: preset?.remarks || '',
    });
    updateDraft((prev) => ({ ...prev, rows: [...prev.rows, newRow] }));
  };

  const duplicateRow = (row: DirectorCalcRow) => {
    const copy = recalcRow({ ...row, id: makeRowId() });
    updateDraft((prev) => {
      const idx = prev.rows.findIndex((r) => r.id === row.id);
      const next = [...prev.rows];
      next.splice(idx + 1, 0, copy);
      return { ...prev, rows: next };
    });
  };

  const removeRow = (rowId: string) => {
    updateDraft((prev) => ({
      ...prev,
      rows: prev.rows.filter((r) => r.id !== rowId),
    }));
  };

  const moveRow = (index: number, delta: -1 | 1) => {
    updateDraft((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.rows.length) return prev;
      const next = [...prev.rows];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, rows: next };
    });
  };

  const handleInsertFormulaResult = (op: 'ADD' | 'LESS') => {
    if (formulaEval.value === null) return;
    const absVal = Math.abs(formulaEval.value);
    addRow(op, {
      section: op === 'ADD' ? 'Formula Working (+)' : 'Formula Working (−)',
      particulars: formulaLabel.trim() || `Calculated: ${formulaInput.trim()}`,
      quantity: 1,
      unitLabel: 'Calc',
      rate: absVal,
      gstPercent: 0,
      remarks: `Formula: ${formulaInput.trim()}`,
    });
    setFormulaInput('');
    setFormulaLabel('');
  };

  const handleSaveSheet = async (statusOverride?: 'Working' | 'Finalized') => {
    if (!draft || saving) return;
    if (!draft.title.trim()) {
      setNotice('Please enter a title for the calculation sheet before saving.');
      return;
    }
    setSaving(true);
    try {
      const updated = await apiRequest<DirectorCalculationSheetRecord>(
        `/api/management/calculation-sheets/${draft.id}`,
        'PUT',
        {
          title: draft.title.trim(),
          sheetDate: draft.sheetDate,
          templateType: draft.templateType,
          status: statusOverride || draft.status,
          clientOrProject: draft.clientOrProject || '',
          rows: draft.rows.map(recalcRow),
          tdsPercent: draft.tdsPercent || 0,
          directorNotes: draft.directorNotes || '',
          actor: currentUser.name,
        }
      );
      await refreshState();
      setDraft({ ...updated, rows: updated.rows.map((r) => ({ ...r })) });
      setDirty(false);
      setNotice(
        statusOverride === 'Finalized'
          ? `Finalized & saved ${updated.sheetNo}.`
          : statusOverride === 'Working'
          ? `Re-opened ${updated.sheetNo} for editing.`
          : `Saved calculation sheet ${updated.sheetNo}.`
      );
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : 'Failed to save calculation sheet.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateNewSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || creating) return;
    setCreating(true);
    try {
      const created = await apiRequest<DirectorCalculationSheetRecord>(
        '/api/management/calculation-sheets',
        'POST',
        {
          title: newTitle.trim(),
          sheetDate: newDate,
          templateType: newTemplate,
          clientOrProject: newProject.trim(),
          rows: createTemplateRows(newTemplate),
          tdsPercent: newTemplate === 'Campaign P&L' ? 2 : 0,
          directorNotes: '',
          actor: currentUser.name,
        }
      );
      await refreshState();
      setSelectedSheetId(created.id);
      setDraft({ ...created, rows: created.rows.map((r) => ({ ...r })) });
      setDirty(false);
      setNewTitle('');
      setNewProject('');
      setNewModalOpen(false);
      setNotice(`Created new working sheet ${created.sheetNo}.`);
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : 'Failed to create calculation sheet.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleDuplicateSheet = async () => {
    if (!draft || creating) return;
    setCreating(true);
    try {
      const created = await apiRequest<DirectorCalculationSheetRecord>(
        '/api/management/calculation-sheets',
        'POST',
        {
          title: `${draft.title} (Copy)`,
          sheetDate: new Date().toISOString().slice(0, 10),
          templateType: draft.templateType,
          clientOrProject: draft.clientOrProject || '',
          rows: draft.rows.map((r) => ({ ...recalcRow(r), id: makeRowId() })),
          tdsPercent: draft.tdsPercent || 0,
          directorNotes: draft.directorNotes || '',
          actor: currentUser.name,
        }
      );
      await refreshState();
      setSelectedSheetId(created.id);
      setDraft({ ...created, rows: created.rows.map((r) => ({ ...r })) });
      setDirty(false);
      setNotice(`Duplicated working sheet as ${created.sheetNo}.`);
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : 'Failed to duplicate calculation sheet.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteSheet = async () => {
    if (!draft) return;
    try {
      await apiRequest(`/api/management/calculation-sheets/${draft.id}`, 'DELETE', {
        actor: currentUser.name,
      });
      await refreshState();
      const remaining = sheets.filter((s) => s.id !== draft.id);
      const next = remaining[0] || null;
      setSelectedSheetId(next?.id || '');
      setDraft(next ? { ...next, rows: next.rows.map((r) => ({ ...r })) } : null);
      setDirty(false);
      setNotice(`Deleted calculation sheet ${draft.sheetNo}.`);
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : 'Failed to delete calculation sheet.'
      );
    }
  };

  const isLocked = draft?.status === 'Finalized';

  return (
    <div className="space-y-5">
      {notice && (
        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-800">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-semibold text-slate-500 hover:text-slate-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Executive Toolbar: Sheet Switcher & Primary Actions */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-blue-300">
              <Calculator className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900">
                Director Working Calculation Sheet
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>Interactive multi-sheet working pad</span>
                <span aria-hidden="true">·</span>
                <span>{sheets.length} saved sheets</span>
                {draft && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-700">{draft.sheetNo}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        draft.status === 'Finalized'
                          ? 'font-semibold text-emerald-700'
                          : dirty
                          ? 'font-semibold text-amber-700'
                          : 'text-slate-600'
                      }
                    >
                      {draft.status === 'Finalized'
                        ? 'Finalized'
                        : dirty
                        ? 'Unsaved changes'
                        : 'Saved'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select Director Calculation Sheet"
              value={selectedSheetId}
              onChange={(e) => handleSelectSheet(e.target.value)}
              className="max-w-[260px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {sheets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.sheetNo} — {s.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setNewModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              New Sheet
            </button>

            {draft && (
              <>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() => exportDirectorCalcSheetExcel(draft)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => exportDirectorCalcSheetPdf(draft)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5 text-blue-700" />
                  PDF
                </button>
              </>
            )}
          </div>
        </div>

        {/* Editable Sheet Metadata + Save / Finalize Controls */}
        {draft && (
          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Working Sheet Title
              </label>
              <input
                type="text"
                disabled={isLocked}
                value={draft.title}
                onChange={(e) =>
                  updateDraft((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="Enter calculation sheet title..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-blue-700 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <div className="lg:col-span-3">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Client / Campaign / Context
              </label>
              <input
                type="text"
                disabled={isLocked}
                value={draft.clientOrProject || ''}
                onChange={(e) =>
                  updateDraft((prev) => ({ ...prev, clientOrProject: e.target.value }))
                }
                placeholder="Client, site cluster, or period..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-700 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Working Date
              </label>
              <input
                type="date"
                disabled={isLocked}
                value={draft.sheetDate}
                onChange={(e) =>
                  updateDraft((prev) => ({ ...prev, sheetDate: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 disabled:bg-slate-50"
              />
            </div>

            <div className="lg:col-span-1">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                TDS %
              </label>
              <input
                type="number"
                min="0"
                max="50"
                step="0.5"
                disabled={isLocked}
                value={draft.tdsPercent ?? 0}
                onChange={(e) =>
                  updateDraft((prev) => ({
                    ...prev,
                    tdsPercent: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                  }))
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs text-right tabular-nums text-slate-900 disabled:bg-slate-50"
              />
            </div>

            <div className="lg:col-span-2 flex items-end justify-end gap-1.5">
              {!isLocked ? (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveSheet()}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveSheet('Finalized')}
                    title="Lock & Finalize Sheet"
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Finalize
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveSheet('Working')}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  Unlock to Edit
                </button>
              )}
              <button
                type="button"
                onClick={handleDuplicateSheet}
                title="Duplicate this calculation sheet"
                className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              {sheets.length > 1 && (
                <button
                  type="button"
                  onClick={handleDeleteSheet}
                  title="Delete this sheet"
                  className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {!draft ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-800">
            No Director calculation sheets created yet.
          </p>
          <p className="text-xs text-slate-500">
            Start a new working sheet for campaign margins, cash flow planning, or hoarding capex ROI.
          </p>
          <button
            type="button"
            onClick={() => setNewModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Create First Calculation Sheet
          </button>
        </div>
      ) : (
        <>
          {/* 4-Column Executive KPI Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">
                Total Additions / Inflow (+)
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums">
                ₹{summary.addTotal.toLocaleString('en-IN')}
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                Base ₹{summary.addBase.toLocaleString('en-IN')} · GST ₹
                {summary.addGst.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">
                Total Deductions / Outflow (−)
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-rose-700 tabular-nums">
                ₹{summary.lessTotal.toLocaleString('en-IN')}
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                Base ₹{summary.lessBase.toLocaleString('en-IN')} · GST ₹
                {summary.lessGst.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">
                Net Base &amp; Tax Impact
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {summary.netBase < 0 ? '−' : ''}₹
                {Math.abs(summary.netBase).toLocaleString('en-IN')}
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                Net GST ₹{summary.netGst.toLocaleString('en-IN')} · TDS ({draft.tdsPercent || 0}
                %) ₹{summary.tdsAmount.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-white">
              <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                <span>Net Working Result</span>
                {summary.marginPercent !== null && (
                  <span className="font-mono font-semibold text-blue-300 tabular-nums">
                    Margin {summary.marginPercent}%
                  </span>
                )}
              </div>
              <div
                className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                  summary.netAfterTds >= 0 ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {summary.netAfterTds < 0 ? '−' : ''}₹
                {Math.abs(summary.netAfterTds).toLocaleString('en-IN')}
              </div>
              <div className="mt-1 truncate text-[11px] text-slate-400">
                {summary.netAfterTds === 0
                  ? 'Balanced / Zero'
                  : `${summary.netAfterTds < 0 ? 'Deficit: ' : ''}${numberToIndianWords(
                      Math.round(Math.abs(summary.netAfterTds))
                    )}`}
              </div>
            </div>
          </div>

          {/* Quick Formula Scratchpad + Live ERP Data Pull Strip */}
          {!isLocked && (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              {/* Safe Formula Scratchpad */}
              <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">
                    Quick Formula Scratchpad
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Try: (40*20*45)*3 or 750000*18%
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={formulaLabel}
                    onChange={(e) => setFormulaLabel(e.target.value)}
                    placeholder="Line label (optional)"
                    className="w-40 flex-1 min-w-[130px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-700 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={formulaInput}
                    onChange={(e) => setFormulaInput(e.target.value)}
                    placeholder="Enter math formula..."
                    className="w-48 flex-1 min-w-[160px] rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-900 focus:border-blue-700 focus:bg-white focus:outline-none"
                  />
                  <div className="min-w-[110px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-right font-mono text-xs font-bold tabular-nums text-slate-900">
                    {formulaEval.error
                      ? 'Err'
                      : formulaEval.value !== null
                      ? `= ₹${formulaEval.value.toLocaleString('en-IN')}`
                      : '= 0'}
                  </div>
                  <button
                    type="button"
                    disabled={formulaEval.value === null}
                    onClick={() => handleInsertFormulaResult('ADD')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40 whitespace-nowrap"
                  >
                    <Plus className="h-3 w-3" />
                    Add (+)
                  </button>
                  <button
                    type="button"
                    disabled={formulaEval.value === null}
                    onClick={() => handleInsertFormulaResult('LESS')}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-40 whitespace-nowrap"
                  >
                    <Minus className="h-3 w-3" />
                    Less (−)
                  </button>
                </div>
                {formulaEval.error && (
                  <div className="text-[11px] font-medium text-rose-700">
                    {formulaEval.error}
                  </div>
                )}
              </div>

              {/* One-Click Live ERP Figures Pull */}
              <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Database className="h-3.5 w-3.5 text-blue-700" />
                  Pull Live ERP Figures into Sheet
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      addRow(liveErpSnapshots.bankAvailable >= 0 ? 'ADD' : 'LESS', {
                        section: 'Live ERP Data',
                        particulars: `Available Bank Balance (As on ${
                          liveErpSnapshots.bankDate
                            ? formatLedgerDdMmYyyy(liveErpSnapshots.bankDate).replace(/-/g, '.')
                            : 'Latest'
                        })`,
                        quantity: 1,
                        unitLabel: 'Net',
                        rate: Math.abs(liveErpSnapshots.bankAvailable),
                        remarks: 'Pulled from Bank Balance Report',
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left hover:border-blue-300 hover:bg-blue-50/50 transition"
                  >
                    <div className="text-[10px] font-medium text-slate-500">Bank Balance</div>
                    <div className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                      ₹{liveErpSnapshots.bankAvailable.toLocaleString('en-IN')}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      addRow('ADD', {
                        section: 'Live ERP Data',
                        particulars: 'Total Client Receivables (Portfolio)',
                        quantity: 1,
                        unitLabel: 'Ledger',
                        rate: Math.max(0, liveErpSnapshots.totalReceivable),
                        remarks: 'Pulled from Client Outstanding Ledgers',
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left hover:border-blue-300 hover:bg-blue-50/50 transition"
                  >
                    <div className="text-[10px] font-medium text-slate-500">Client Receivable</div>
                    <div className="font-mono text-xs font-bold text-emerald-800 tabular-nums">
                      ₹{liveErpSnapshots.totalReceivable.toLocaleString('en-IN')}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      addRow('LESS', {
                        section: 'Live ERP Data',
                        particulars: `Total Liability Sheet Payable (${
                          liveErpSnapshots.liabDate
                            ? formatLedgerDdMmYyyy(liveErpSnapshots.liabDate).replace(/-/g, '.')
                            : 'Latest'
                        })`,
                        quantity: 1,
                        unitLabel: 'Sheet',
                        rate: liveErpSnapshots.totalLiabilities,
                        remarks: 'Pulled from Finance Total Liability List',
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left hover:border-rose-300 hover:bg-rose-50/50 transition"
                  >
                    <div className="text-[10px] font-medium text-slate-500">Total Liabilities</div>
                    <div className="font-mono text-xs font-bold text-rose-800 tabular-nums">
                      ₹{liveErpSnapshots.totalLiabilities.toLocaleString('en-IN')}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      addRow('LESS', {
                        section: 'Live ERP Data',
                        particulars: `Hoarding Electricity Expenses (${liveErpSnapshots.elecMonth})`,
                        quantity: 1,
                        unitLabel: 'Month',
                        rate: liveErpSnapshots.electricityTotal,
                        remarks: 'Pulled from Operations Electricity Register',
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left hover:border-amber-300 hover:bg-amber-50/50 transition"
                  >
                    <div className="text-[10px] font-medium text-slate-500">
                      Electricity ({liveErpSnapshots.elecMonth})
                    </div>
                    <div className="font-mono text-xs font-bold text-amber-900 tabular-nums">
                      ₹{liveErpSnapshots.electricityTotal.toLocaleString('en-IN')}
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Main Interactive Working Calculation Grid */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span className="font-bold text-slate-900">Calculation Working Grid</span>
                <span aria-hidden="true">·</span>
                <span>{draft.rows.length} lines</span>
                <span aria-hidden="true">·</span>
                <span>Base = Qty × Rate, Total = Base + GST</span>
              </div>
              {!isLocked && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => addRow('ADD')}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Inflow (+)
                  </button>
                  <button
                    type="button"
                    onClick={() => addRow('LESS')}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-100 whitespace-nowrap"
                  >
                    <Minus className="h-3.5 w-3.5" />
                    Add Cost / Less (−)
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="border-b border-slate-300 bg-slate-100 text-[11px] font-semibold text-slate-600">
                  <tr>
                    <th className="px-2.5 py-2.5 text-center w-9">#</th>
                    <th className="px-2.5 py-2.5 w-36">Section</th>
                    <th className="px-2.5 py-2.5 min-w-[210px]">Particulars / Line Item</th>
                    <th className="px-2.5 py-2.5 text-center w-24">Effect</th>
                    <th className="px-2.5 py-2.5 text-right w-20">Qty</th>
                    <th className="px-2.5 py-2.5 w-20">Unit</th>
                    <th className="px-2.5 py-2.5 text-right w-28">Rate (₹)</th>
                    <th className="px-2.5 py-2.5 text-right w-20">GST %</th>
                    <th className="px-2.5 py-2.5 text-right w-28">Total (₹)</th>
                    <th className="px-2.5 py-2.5 min-w-[140px]">Remarks</th>
                    {!isLocked && (
                      <th className="px-2.5 py-2.5 text-right w-24">Row</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {draft.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={isLocked ? 10 : 11}
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        No calculation rows yet. Use &ldquo;Add Inflow (+)&rdquo;, &ldquo;Add Cost / Less (−)&rdquo;, or pull a live ERP figure above.
                      </td>
                    </tr>
                  ) : (
                    draft.rows.map((row, idx) => {
                      const calc = recalcRow(row);
                      return (
                        <tr
                          key={row.id}
                          className={`hover:bg-slate-50/80 ${
                            row.operation === 'LESS'
                              ? 'bg-rose-50/20'
                              : row.operation === 'ADD'
                              ? 'bg-emerald-50/15'
                              : 'bg-white'
                          }`}
                        >
                          <td className="px-2.5 py-1.5 text-center font-mono text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="px-1.5 py-1.5">
                            <input
                              type="text"
                              disabled={isLocked}
                              value={row.section}
                              onChange={(e) =>
                                updateRowField(row.id, { section: e.target.value })
                              }
                              placeholder="Section"
                              className="w-full rounded border border-transparent bg-transparent px-2 py-1 text-xs font-medium text-slate-700 hover:border-slate-200 focus:border-blue-600 focus:bg-white focus:outline-none disabled:hover:border-transparent"
                            />
                          </td>
                          <td className="px-1.5 py-1.5">
                            <input
                              type="text"
                              disabled={isLocked}
                              value={row.particulars}
                              onChange={(e) =>
                                updateRowField(row.id, { particulars: e.target.value })
                              }
                              placeholder="Enter calculation item..."
                              className="w-full rounded border border-transparent bg-transparent px-2 py-1 text-xs font-semibold text-slate-900 hover:border-slate-200 focus:border-blue-600 focus:bg-white focus:outline-none disabled:hover:border-transparent"
                            />
                          </td>
                          <td className="px-1.5 py-1.5 text-center">
                            <button
                              type="button"
                              disabled={isLocked}
                              onClick={() => {
                                const nextOp: DirectorCalcOperation =
                                  row.operation === 'ADD'
                                    ? 'LESS'
                                    : row.operation === 'LESS'
                                    ? 'INFO'
                                    : 'ADD';
                                updateRowField(row.id, { operation: nextOp });
                              }}
                              title="Click to cycle: ADD (+) → LESS (−) → MEMO"
                              className={`w-20 rounded-md border px-2 py-1 font-mono text-[11px] font-bold transition ${
                                row.operation === 'ADD'
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                  : row.operation === 'LESS'
                                  ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                                  : 'border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              {row.operation === 'ADD'
                                ? 'ADD (+)'
                                : row.operation === 'LESS'
                                ? 'LESS (−)'
                                : 'MEMO'}
                            </button>
                          </td>
                          <td className="px-1.5 py-1.5">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              disabled={isLocked}
                              value={row.quantity}
                              onChange={(e) =>
                                updateRowField(row.id, {
                                  quantity: Number(e.target.value) || 0,
                                })
                              }
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-50"
                            />
                          </td>
                          <td className="px-1.5 py-1.5">
                            <input
                              type="text"
                              disabled={isLocked}
                              value={row.unitLabel || ''}
                              onChange={(e) =>
                                updateRowField(row.id, { unitLabel: e.target.value })
                              }
                              placeholder="Unit"
                              className="w-full rounded border border-transparent bg-transparent px-2 py-1 text-xs text-slate-600 hover:border-slate-200 focus:border-blue-600 focus:bg-white focus:outline-none"
                            />
                          </td>
                          <td className="px-1.5 py-1.5">
                            <input
                              type="number"
                              step="any"
                              disabled={isLocked}
                              value={row.rate}
                              onChange={(e) =>
                                updateRowField(row.id, {
                                  rate: Number(e.target.value) || 0,
                                })
                              }
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-50"
                            />
                          </td>
                          <td className="px-1.5 py-1.5">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.5"
                              disabled={isLocked}
                              value={row.gstPercent}
                              onChange={(e) =>
                                updateRowField(row.id, {
                                  gstPercent: Number(e.target.value) || 0,
                                })
                              }
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-700 focus:border-blue-600 focus:outline-none disabled:bg-slate-50"
                            />
                          </td>
                          <td className="px-2.5 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                            <div
                              className={`font-bold ${
                                row.operation === 'LESS'
                                  ? 'text-rose-700'
                                  : row.operation === 'ADD'
                                  ? 'text-emerald-800'
                                  : 'text-slate-500'
                              }`}
                            >
                              {row.operation === 'LESS'
                                ? '−'
                                : row.operation === 'ADD'
                                ? '+'
                                : ''}
                              ₹{calc.totalAmount.toLocaleString('en-IN')}
                            </div>
                            {calc.gstAmount > 0 && (
                              <div className="text-[10px] text-slate-400">
                                Base ₹{calc.baseAmount.toLocaleString('en-IN')} + GST ₹
                                {calc.gstAmount.toLocaleString('en-IN')}
                              </div>
                            )}
                          </td>
                          <td className="px-1.5 py-1.5">
                            <input
                              type="text"
                              disabled={isLocked}
                              value={row.remarks || ''}
                              onChange={(e) =>
                                updateRowField(row.id, { remarks: e.target.value })
                              }
                              placeholder="Note..."
                              className="w-full rounded border border-transparent bg-transparent px-2 py-1 text-xs text-slate-600 hover:border-slate-200 focus:border-blue-600 focus:bg-white focus:outline-none"
                            />
                          </td>
                          {!isLocked && (
                            <td className="px-2 py-1.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-0.5">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveRow(idx, -1)}
                                  title="Move Up"
                                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === draft.rows.length - 1}
                                  onClick={() => moveRow(idx, 1)}
                                  title="Move Down"
                                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => duplicateRow(row)}
                                  title="Duplicate Row"
                                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                >
                                  <Copy className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeRow(row.id)}
                                  title="Delete Row"
                                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 bg-slate-900 font-bold text-white">
                    <td colSpan={6} className="px-3 py-2.5 text-right text-xs">
                      NET WORKING TOTAL
                      {summary.tdsAmount > 0
                        ? ` (After Less TDS ${draft.tdsPercent}%: ₹${summary.tdsAmount.toLocaleString('en-IN')})`
                        : ''}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-[11px] text-slate-300 tabular-nums whitespace-nowrap">
                      Base ₹{summary.netBase.toLocaleString('en-IN')}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-[11px] text-slate-300 tabular-nums whitespace-nowrap">
                      GST ₹{summary.netGst.toLocaleString('en-IN')}
                    </td>
                    <td
                      className={`px-2.5 py-2.5 text-right font-mono text-sm tabular-nums whitespace-nowrap ${
                        summary.netAfterTds >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {summary.netAfterTds < 0 ? '−' : ''}₹
                      {Math.abs(summary.netAfterTds).toLocaleString('en-IN')}
                    </td>
                    <td colSpan={isLocked ? 1 : 2} className="px-2.5 py-2.5 text-[11px] font-normal text-slate-300">
                      {summary.marginPercent !== null
                        ? `Base Margin: ${summary.marginPercent}%`
                        : '—'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Section Subtotals & Director Working Notes */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
              <h3 className="text-xs font-bold text-slate-900">
                Section-Wise Breakup
              </h3>
              {sectionSubtotals.length === 0 ? (
                <p className="text-xs text-slate-400">No sections yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {sectionSubtotals.map((sec) => {
                    const net = sec.add - sec.less;
                    return (
                      <div
                        key={sec.section}
                        className="flex items-center justify-between py-2 gap-2"
                      >
                        <div>
                          <span className="font-semibold text-slate-800">{sec.section}</span>
                          <span className="ml-2 text-[11px] text-slate-400">
                            {sec.count} {sec.count === 1 ? 'line' : 'lines'}
                          </span>
                        </div>
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            net > 0
                              ? 'text-emerald-700'
                              : net < 0
                              ? 'text-rose-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {net < 0 ? '−' : net > 0 ? '+' : ''}₹
                          {Math.abs(Math.round(net * 100) / 100).toLocaleString('en-IN')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="director-calc-notes"
                  className="text-xs font-bold text-slate-900"
                >
                  Director Working Notes &amp; Decisions
                </label>
                <span className="text-[11px] text-slate-400">
                  Included in A4 PDF &amp; Excel exports
                </span>
              </div>
              <textarea
                id="director-calc-notes"
                rows={4}
                disabled={isLocked}
                value={draft.directorNotes || ''}
                onChange={(e) =>
                  updateDraft((prev) => ({ ...prev, directorNotes: e.target.value }))
                }
                placeholder="Write negotiation margins, payment release priority, approval conditions, or follow-up notes..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-xs text-slate-800 focus:border-blue-700 focus:bg-white focus:outline-none disabled:bg-slate-50"
              />
            </div>
          </div>
        </>
      )}

      {/* New Sheet Modal */}
      {newModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <Calculator className="h-4 w-4 text-blue-300" />
                <h3 className="font-display text-sm font-bold">
                  New Director Working Calculation Sheet
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateNewSheet} className="p-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Choose Working Template
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {TEMPLATE_OPTIONS.map((tpl) => {
                    const active = newTemplate === tpl.type;
                    return (
                      <button
                        key={tpl.type}
                        type="button"
                        onClick={() => setNewTemplate(tpl.type)}
                        className={`rounded-lg border p-3 text-left transition ${
                          active
                            ? 'border-blue-700 bg-blue-50/70'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-900">{tpl.label}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                          {tpl.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Sheet Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g. Shillong Unipole Expansion ROI Working"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Client / Project Reference (Optional)
                </label>
                <input
                  type="text"
                  value={newProject}
                  onChange={(e) => setNewProject(e.target.value)}
                  placeholder="e.g. Reliance Jio NE · 5 Hoardings · Q1 2027"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setNewModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {creating ? 'Creating...' : 'Create Working Sheet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* A4 Preview & Print Modal */}
      {previewOpen && draft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-5xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 print:hidden">
              <div className="text-sm font-bold text-slate-900">
                A4 Preview — {draft.sheetNo} · {draft.title}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportDirectorCalcSheetExcel(draft)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => exportDirectorCalcSheetPdf(draft)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" />
                  Close
                </button>
              </div>
            </div>

            <div className="overflow-y-auto bg-slate-100 p-5">
              <div className="mx-auto rounded-lg border border-slate-300 bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-900 px-5 py-4 text-white border-b-4 border-blue-500">
                  <div>
                    <div className="font-display text-base font-bold">{FIRM_INFO.name}</div>
                    <div className="text-[11px] text-slate-300">{FIRM_INFO.address}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Director Working Calculation Sheet · {draft.templateType}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm font-bold text-blue-300">
                      {draft.sheetNo}
                    </div>
                    <div className="font-mono text-xs text-white">
                      Date: {formatLedgerDdMmYyyy(draft.sheetDate).replace(/-/g, '.')}
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    {draft.title}
                  </h3>
                  {draft.clientOrProject && (
                    <p className="text-xs text-slate-600">{draft.clientOrProject}</p>
                  )}
                </div>

                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white text-[11px]">
                      <th className="border border-slate-700 px-2 py-2 text-center">SL</th>
                      <th className="border border-slate-700 px-2 py-2 text-left">Section</th>
                      <th className="border border-slate-700 px-2 py-2 text-left">Particulars</th>
                      <th className="border border-slate-700 px-2 py-2 text-center">Effect</th>
                      <th className="border border-slate-700 px-2 py-2 text-right">Qty</th>
                      <th className="border border-slate-700 px-2 py-2 text-right">Rate</th>
                      <th className="border border-slate-700 px-2 py-2 text-right">Base</th>
                      <th className="border border-slate-700 px-2 py-2 text-right">GST</th>
                      <th className="border border-slate-700 px-2 py-2 text-right">Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draft.rows.map((r, idx) => {
                      const c = recalcRow(r);
                      return (
                        <tr key={r.id} className="even:bg-slate-50">
                          <td className="border border-slate-200 px-2 py-1.5 text-center font-mono">
                            {idx + 1}
                          </td>
                          <td className="border border-slate-200 px-2 py-1.5 text-slate-600">
                            {r.section}
                          </td>
                          <td className="border border-slate-200 px-2 py-1.5 font-medium text-slate-900">
                            {r.particulars || '—'}
                            {r.remarks && (
                              <div className="text-[10px] text-slate-500">{r.remarks}</div>
                            )}
                          </td>
                          <td className="border border-slate-200 px-2 py-1.5 text-center font-mono text-[11px] font-bold">
                            {r.operation === 'ADD'
                              ? 'ADD (+)'
                              : r.operation === 'LESS'
                              ? 'LESS (−)'
                              : 'MEMO'}
                          </td>
                          <td className="border border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums">
                            {c.quantity} {r.unitLabel || ''}
                          </td>
                          <td className="border border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums">
                            ₹{c.rate.toLocaleString('en-IN')}
                          </td>
                          <td className="border border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums">
                            ₹{c.baseAmount.toLocaleString('en-IN')}
                          </td>
                          <td className="border border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums">
                            {c.gstPercent > 0
                              ? `${c.gstPercent}% (₹${c.gstAmount.toLocaleString('en-IN')})`
                              : '—'}
                          </td>
                          <td className="border border-slate-200 px-2 py-1.5 text-right font-mono font-bold tabular-nums">
                            {r.operation === 'LESS' ? '−' : r.operation === 'ADD' ? '+' : ''}₹
                            {c.totalAmount.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 font-bold text-slate-900">
                      <td colSpan={6} className="border border-slate-300 px-2 py-2 text-right">
                        NET WORKING RESULT
                        {summary.tdsAmount > 0 ? ` (Less TDS ${draft.tdsPercent}%)` : ''}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-right font-mono tabular-nums">
                        ₹{summary.netBase.toLocaleString('en-IN')}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-right font-mono tabular-nums">
                        ₹{summary.netGst.toLocaleString('en-IN')}
                      </td>
                      <td className="border border-slate-300 px-2 py-2 text-right font-mono tabular-nums">
                        {summary.netAfterTds < 0 ? '−' : ''}₹
                        {Math.abs(summary.netAfterTds).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                {draft.directorNotes?.trim() && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                    <div className="font-bold text-slate-900 mb-1">Director Working Notes</div>
                    <p className="whitespace-pre-line">{draft.directorNotes}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
