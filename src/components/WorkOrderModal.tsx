import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileText,
  Plus,
  Printer,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  InventorySite,
  MountingExecutionJob,
  MountingExecutionMode,
  PurchaseOrderLineItem,
  PurchaseOrderRecord,
  WorkerRecord,
} from '../types';
import {
  exportPurchaseOrderPdf,
  formatLedgerDdMmYyyy,
  numberToIndianWords,
  PO_WO_ACCEPTANCE_NOTE,
  PO_WO_ANNEXURE_TERMS,
} from '../utils/exporters';
import { FIRM_INFO } from '../utils/seedData';

interface WorkOrderModalProps {
  po: PurchaseOrderRecord;
  initialMode: 'view' | 'edit';
  workers: WorkerRecord[];
  guwahatiJobs: MountingExecutionJob[];
  inventory?: InventorySite[];
  actorName: string;
  adminAuth?: { userId: string; password: string } | null;
  onRequestAdminModify: (
    onSuccess: (auth: { userId: string; password: string }) => void
  ) => void;
  onClose: () => void;
  onSaved: (updated: PurchaseOrderRecord) => Promise<void> | void;
  apiRequest: <T = unknown>(
    url: string,
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    body?: unknown
  ) => Promise<T>;
}

const EXECUTION_MODES: MountingExecutionMode[] = [
  'Direct from HO',
  'Despatched to Worker',
];

const JOB_STATUSES: MountingExecutionJob['status'][] = [
  'Queued for Execution',
  'Worker Assigned',
  'Mounted',
  'Remounting Required',
];

const LIGHTING_TYPES = ['Frontlit', 'Backlit', 'Non-Lit', 'LED'];

export const WorkOrderModal: React.FC<WorkOrderModalProps> = ({
  po,
  initialMode,
  workers,
  guwahatiJobs,
  inventory = [],
  actorName,
  adminAuth,
  onRequestAdminModify,
  onClose,
  onSaved,
  apiRequest,
}) => {
  const isWorkOrder =
    po.documentType === 'Work Order' ||
    po.poNumber.includes('-WO-') ||
    po.department === 'Operations';
  const isMountingWorkOrder =
    po.poCategory === 'Mounting Execution' ||
    Boolean(po.mountingJobId || (po.mountingJobIds && po.mountingJobIds.length > 0));
  const [mode, setMode] = useState<'view' | 'edit'>(initialMode);
  const [activeAdminAuth, setActiveAdminAuth] = useState<{
    userId: string;
    password: string;
  } | null>(adminAuth || null);

  // Independent optional print flags (live preview + PDF export + saved on modify)
  const [printClientName, setPrintClientName] = useState<boolean>(
    po.printClientName !== undefined
      ? po.printClientName
      : po.printClientAndCampaign !== undefined
      ? po.printClientAndCampaign
      : true
  );
  const [printCampaignName, setPrintCampaignName] = useState<boolean>(
    po.printCampaignName !== undefined
      ? po.printCampaignName
      : po.printClientAndCampaign !== undefined
      ? po.printClientAndCampaign
      : true
  );

  // Editable form state
  const [workerId, setWorkerId] = useState<string>(po.workerId || '');
  const [vendorOrWorkerName, setVendorOrWorkerName] = useState<string>(
    po.vendorOrWorkerName || ''
  );
  const [workerMobile, setWorkerMobile] = useState<string>(po.workerMobile || '');
  const [executionMode, setExecutionMode] = useState<MountingExecutionMode>(
    po.executionMode || 'Direct from HO'
  );
  const [description, setDescription] = useState<string>(po.description || '');
  const [jobBookRefNo, setJobBookRefNo] = useState<string>(po.jobBookRefNo || '');
  const [removeBookRefNo, setRemoveBookRefNo] = useState<string>(
    po.removeBookRefNo || ''
  );
  const [singleClientName, setSingleClientName] = useState<string>(po.clientName || '');
  const [singleCampaignName, setSingleCampaignName] = useState<string>(
    po.campaignName || ''
  );
  const [singleAmount, setSingleAmount] = useState<number>(Number(po.amount || 0));
  const [items, setItems] = useState<PurchaseOrderLineItem[]>(() =>
    Array.isArray(po.items) && po.items.length > 0
      ? po.items.map((it) => ({ ...it }))
      : []
  );
  const [addJobId, setAddJobId] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    if (adminAuth) {
      setActiveAdminAuth(adminAuth);
    }
  }, [initialMode, po.id, adminAuth]);

  // Re-sync when external `po` updates
  useEffect(() => {
    setWorkerId(po.workerId || '');
    setVendorOrWorkerName(po.vendorOrWorkerName || '');
    setWorkerMobile(po.workerMobile || '');
    setExecutionMode(po.executionMode || 'Direct from HO');
    setDescription(po.description || '');
    setJobBookRefNo(po.jobBookRefNo || '');
    setRemoveBookRefNo(po.removeBookRefNo || '');
    setSingleClientName(po.clientName || '');
    setSingleCampaignName(po.campaignName || '');
    setSingleAmount(Number(po.amount || 0));
    setItems(
      Array.isArray(po.items) && po.items.length > 0
        ? po.items.map((it) => ({ ...it }))
        : []
    );
  }, [po]);

  const hasItems = items.length > 0;
  const computedTotalSqFt = useMemo(
    () =>
      hasItems
        ? items.reduce((sum, it) => sum + Number(it.totalSqFt || 0), 0)
        : Number(po.totalSqFt || 0),
    [hasItems, items, po.totalSqFt]
  );
  const budgetItemsList = useMemo(
    () => (Array.isArray(po.budgetLineItems) ? po.budgetLineItems : []),
    [po.budgetLineItems]
  );
  const computedBudgetTotal = useMemo(
    () => budgetItemsList.reduce((sum, li) => sum + Number(li.amount || 0), 0),
    [budgetItemsList]
  );
  const computedTotalAmount = useMemo(() => {
    if (hasItems) {
      const sitesTotal = items.reduce((sum, it) => sum + Number(it.amount || 0), 0);
      return sitesTotal + computedBudgetTotal;
    }
    if (budgetItemsList.length > 0 && computedBudgetTotal > 0) {
      return computedBudgetTotal;
    }
    return Number(singleAmount || 0);
  }, [hasItems, items, budgetItemsList.length, computedBudgetTotal, singleAmount]);

  // Eligible Guwahati HO mounting jobs that can be added to this Work Order (same worker or unassigned)
  const addableGuwahatiJobs = useMemo(() => {
    if (!isMountingWorkOrder) return [];
    const currentJobIds = new Set(
      items.map((it) => it.mountingJobId).filter(Boolean) as string[]
    );
    return guwahatiJobs.filter((j) => {
      if (currentJobIds.has(j.id)) return false;
      if (
        j.mountingOption === 'Mounting by Client' ||
        j.mountingOption === 'Mounting Not Applicable'
      ) {
        return false;
      }
      if (!workerId) return true;
      return !j.workerId || j.workerId === workerId;
    });
  }, [guwahatiJobs, isWorkOrder, items, po.poCategory, workerId]);

  const handleWorkerChange = (newWorkerId: string) => {
    setWorkerId(newWorkerId);
    const found = workers.find((w) => w.id === newWorkerId);
    if (found) {
      setVendorOrWorkerName(found.name);
      setWorkerMobile(found.mobileNo || '');
    }
  };

  const updateItemField = (
    idx: number,
    patch: Partial<PurchaseOrderLineItem>
  ) => {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if (next.isFixedRate) {
          if (patch.amount !== undefined) {
            next.amount = Number(patch.amount || 0);
          } else if (patch.isFixedRate === true && !next.amount) {
            next.amount = Math.round(Number(next.totalSqFt || 0) * Number(next.rate || 0));
          }
        } else if (
          patch.totalSqFt !== undefined ||
          patch.rate !== undefined ||
          patch.isFixedRate === false
        ) {
          next.amount = Math.round(
            Number(next.totalSqFt || 0) * Number(next.rate || 0)
          );
        }
        return next;
      })
    );
  };

  const resolveSiteSpec = (
    siteId?: string,
    siteCode?: string,
    explicitSize?: string,
    widthFt?: number,
    heightFt?: number,
    explicitLighting?: string
  ) => {
    const matchedSite = inventory.find(
      (s) => (siteId && s.id === siteId) || (siteCode && s.code === siteCode)
    );
    const size =
      (explicitSize && explicitSize.trim()) ||
      (widthFt && heightFt ? `${widthFt} x ${heightFt} ft` : '') ||
      (matchedSite && matchedSite.widthFt && matchedSite.heightFt
        ? `${matchedSite.widthFt} x ${matchedSite.heightFt} ft`
        : '');
    const lightingType =
      (explicitLighting && explicitLighting.trim()) || matchedSite?.type || '';
    return {
      size,
      widthFt: widthFt || matchedSite?.widthFt,
      heightFt: heightFt || matchedSite?.heightFt,
      lightingType,
    };
  };

  const handleAddGuwahatiJob = () => {
    if (!addJobId) return;
    const job = guwahatiJobs.find((j) => j.id === addJobId);
    if (!job) return;
    const isFixed = Boolean(job.isFixedRate);
    const rate = Number(job.ratePerSqFt || 4.5);
    const sqFt = Number(job.totalSqFt || 0);
    const amount = isFixed
      ? Number(job.jobAmount || 0)
      : job.jobAmount || Math.round(sqFt * rate);
    const spec = resolveSiteSpec(job.siteId, job.siteCode);
    setItems((prev) => [
      ...prev,
      {
        mountingJobId: job.id,
        bookingNo: job.bookingNo,
        siteId: job.siteId,
        siteCode: job.siteCode,
        siteLocation: job.siteLocation,
        size: spec.size || undefined,
        widthFt: spec.widthFt,
        heightFt: spec.heightFt,
        lightingType: spec.lightingType || undefined,
        clientName: job.clientName,
        campaignName: job.campaignName,
        executionMode: job.executionMode || executionMode,
        jobStatus: job.status,
        totalSqFt: sqFt,
        rate: isFixed ? 0 : rate,
        amount,
        isFixedRate: isFixed,
      },
    ]);
    setAddJobId('');
  };

  const handleRemoveItem = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    setError(null);
    setSaveSuccess(null);
    if (!vendorOrWorkerName.trim()) {
      setError('Worker / Vendor name is required.');
      return;
    }
    if (hasItems && items.length === 0) {
      setError('At least one job item is required.');
      return;
    }

    setSaving(true);
    try {
      const mountingJobIds = hasItems
        ? (items.map((i) => i.mountingJobId).filter(Boolean) as string[])
        : po.mountingJobIds;

      const uniqueClients = hasItems
        ? Array.from(
            new Set(items.map((i) => (i.clientName || '').trim()).filter(Boolean))
          ).join(', ')
        : singleClientName.trim();

      const uniqueCampaigns = hasItems
        ? Array.from(
            new Set(items.map((i) => (i.campaignName || '').trim()).filter(Boolean))
          ).join(', ')
        : singleCampaignName.trim();

      const updated = await apiRequest<PurchaseOrderRecord>(
        `/api/purchase-orders/${po.id}`,
        'PATCH',
        {
          workerId: workerId || undefined,
          vendorOrWorkerName: vendorOrWorkerName.trim(),
          workerMobile: workerMobile.trim() || undefined,
          executionMode,
          description: description.trim(),
          jobBookRefNo: jobBookRefNo.trim(),
          removeBookRefNo: removeBookRefNo.trim(),
          clientName: uniqueClients,
          campaignName: uniqueCampaigns,
          printClientName,
          printCampaignName,
          printClientAndCampaign: printClientName && printCampaignName,
          items: hasItems ? items : undefined,
          mountingJobIds:
            mountingJobIds && mountingJobIds.length > 0 ? mountingJobIds : undefined,
          totalSqFt: computedTotalSqFt,
          amount: computedTotalAmount,
          modifiedBy: actorName,
          ...(activeAdminAuth
            ? {
                superAdminId: activeAdminAuth.userId,
                superAdminPassword: activeAdminAuth.password,
              }
            : {}),
        }
      );

      await onSaved(updated);
      setSaveSuccess(
        `${isWorkOrder ? 'Work Order' : 'Purchase Order'} ${updated.poNumber} updated successfully.`
      );
      setMode('view');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to save Work Order modifications.'
      );
    } finally {
      setSaving(false);
    }
  };

  // Build live preview record reflecting current saved state (or latest edits in view)
  const previewRecord: PurchaseOrderRecord = useMemo(
    () => ({
      ...po,
      workerId: workerId || undefined,
      vendorOrWorkerName: vendorOrWorkerName || po.vendorOrWorkerName,
      workerMobile: workerMobile || undefined,
      executionMode,
      description,
      jobBookRefNo: jobBookRefNo.trim() || undefined,
      removeBookRefNo: removeBookRefNo.trim() || undefined,
      printClientName,
      printCampaignName,
      printClientAndCampaign: printClientName && printCampaignName,
      items: hasItems ? items : po.items,
      totalSqFt: computedTotalSqFt,
      amount: computedTotalAmount,
      clientName: hasItems
        ? Array.from(
            new Set(items.map((i) => (i.clientName || '').trim()).filter(Boolean))
          ).join(', ')
        : singleClientName,
      campaignName: hasItems
        ? Array.from(
            new Set(items.map((i) => (i.campaignName || '').trim()).filter(Boolean))
          ).join(', ')
        : singleCampaignName,
    }),
    [
      po,
      workerId,
      vendorOrWorkerName,
      workerMobile,
      executionMode,
      description,
      jobBookRefNo,
      removeBookRefNo,
      printClientName,
      printCampaignName,
      hasItems,
      items,
      computedTotalSqFt,
      computedTotalAmount,
      singleClientName,
      singleCampaignName,
    ]
  );

  const uniqueModes = useMemo(
    () =>
      Array.from(
        new Set(
          [
            ...(previewRecord.items || []).map((i) => i.executionMode || ''),
            previewRecord.executionMode || '',
          ]
            .map((s) => s.trim())
            .filter(Boolean)
        )
      ),
    [previewRecord]
  );

  const showAnyClientCampaign = printClientName || printCampaignName;
  const clientCampaignColHeader =
    printClientName && printCampaignName
      ? 'Client & Campaign'
      : printClientName
      ? 'Client Name'
      : 'Campaign Name';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-5">
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-2xl">
        {/* Top Modal Header & Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-yellow-300">
              <FileText className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  {isWorkOrder ? 'Work Order' : 'Purchase Order'}: {po.poNumber}
                </h3>
                <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-900">
                  <CheckCircle2 className="h-3 w-3 text-emerald-700" />
                  {isWorkOrder ? 'WO Issued' : 'PO Issued'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                A4 Portrait (210mm × 297mm) · Issued {formatLedgerDdMmYyyy((po.createdAt || '').slice(0, 10))} by {po.createdBy}
                {po.modifiedBy && po.updatedAt
                  ? ` · Modified by ${po.modifiedBy} (${formatLedgerDdMmYyyy(po.updatedAt.slice(0, 10))})`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('view');
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                  mode === 'view'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                View Work Order
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  if (activeAdminAuth) {
                    setMode('edit');
                    setSaveSuccess(null);
                  } else {
                    onRequestAdminModify((auth) => {
                      setActiveAdminAuth(auth);
                      setMode('edit');
                      setSaveSuccess(null);
                    });
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                  mode === 'edit'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-amber-500" />
                Modify (Admin)
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                exportPurchaseOrderPdf(previewRecord, {
                  printClientName,
                  printCampaignName,
                  jobBookRefNo: jobBookRefNo.trim() || undefined,
                  removeBookRefNo: removeBookRefNo.trim() || undefined,
                  inventory,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Download A4 PDF
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Work Order modal"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Optional Print Controls Bar (Independent Client Name, Campaign Name & Book Ref Nos) */}
        <div className="space-y-2 border-b border-slate-200 bg-blue-50/70 px-5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold uppercase tracking-wide text-slate-700 text-[11px]">
              Print &amp; Reference Options (Optional):
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-blue-200 bg-white px-3 py-1 font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={printClientName}
                  onChange={(e) => setPrintClientName(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                />
                <span>Print Client Name (Optional)</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-blue-200 bg-white px-3 py-1 font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={printCampaignName}
                  onChange={(e) => setPrintCampaignName(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                />
                <span>Print Campaign Name (Optional)</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex flex-1 min-w-[210px] items-center gap-2 rounded-md border border-blue-200 bg-white px-2.5 py-1">
              <span className="whitespace-nowrap text-[11px] font-bold text-slate-700">
                Job Book Ref. No:
              </span>
              <input
                type="text"
                value={jobBookRefNo}
                onChange={(e) => setJobBookRefNo(e.target.value)}
                placeholder="Add Job Book Ref. No (Optional)"
                className="w-full bg-transparent font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none"
              />
            </label>
            <label className="flex flex-1 min-w-[210px] items-center gap-2 rounded-md border border-blue-200 bg-white px-2.5 py-1">
              <span className="whitespace-nowrap text-[11px] font-bold text-slate-700">
                Remove Book Ref. No:
              </span>
              <input
                type="text"
                value={removeBookRefNo}
                onChange={(e) => setRemoveBookRefNo(e.target.value)}
                placeholder="Add Remove Book Ref. No (Optional)"
                className="w-full bg-transparent font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* Status Messages */}
        {(error || saveSuccess) && (
          <div className="px-5 pt-3">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                {error}
              </div>
            )}
            {saveSuccess && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                {saveSuccess}
              </div>
            )}
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {mode === 'view' ? (
            /* A4 Portrait Document Preview Sheet */
            <div className="mx-auto max-w-[794px] rounded-xl border border-slate-300 bg-white shadow-md overflow-hidden">
              {/* BNAS Letterhead */}
              <div className="bg-slate-900 px-6 py-4 text-white">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display text-base font-bold tracking-tight">
                      {FIRM_INFO.name}
                    </h4>
                    <p className="text-[11px] text-slate-300">{FIRM_INFO.address}</p>
                    <p className="text-[10px] text-slate-400">
                      GSTIN: {FIRM_INFO.gstin} | Sales: {FIRM_INFO.salesPhone} | Accounts &amp; Admin: {FIRM_INFO.accountsPhone}
                    </p>
                  </div>
                  <div className="rounded-lg border border-yellow-400/50 bg-slate-800 px-3 py-1.5 text-right">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-yellow-300">
                      {isWorkOrder ? 'WORK ORDER' : 'PURCHASE ORDER'}
                    </div>
                    <div className="font-mono text-xs font-bold text-white">
                      {previewRecord.poNumber}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-5">
                {/* Title & Date */}
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2.5">
                  <div>
                    <h5 className="font-display text-sm font-bold text-slate-900">
                      {isWorkOrder ? 'WORK ORDER' : 'PURCHASE ORDER'}: {previewRecord.poNumber}
                    </h5>
                    <p className="text-xs font-medium text-slate-600">
                      Purpose: <strong className="text-slate-900">{previewRecord.poCategory}</strong> ({previewRecord.department})
                    </p>
                  </div>
                  <div className="text-right text-xs text-slate-600">
                    Date:{' '}
                    <strong className="font-mono text-slate-900">
                      {formatLedgerDdMmYyyy((previewRecord.createdAt || '').slice(0, 10))}
                    </strong>
                  </div>
                </div>

                {/* Metadata & Summary Box */}
                <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
                  <div className="space-y-1 text-xs sm:col-span-2">
                    <p className="font-bold text-slate-900">
                      To Worker / Vendor: {previewRecord.vendorOrWorkerName}
                      {previewRecord.workerMobile ? ` (${previewRecord.workerMobile})` : ''}
                    </p>
                    {previewRecord.poCategory && (
                      <p className="text-slate-700">
                        <span className="font-semibold">
                          {isWorkOrder ? 'WO Purpose:' : 'WO / PO Purpose:'}
                        </span>{' '}
                        <span className="font-bold text-slate-900">
                          {previewRecord.poCategory}
                        </span>
                      </p>
                    )}
                    {isMountingWorkOrder && (
                      <p className="text-slate-700">
                        <span className="font-semibold">Execution Branch:</span> Sent to Guwahati HO FOR MOUNTING
                      </p>
                    )}
                    {uniqueModes.length > 0 && (
                      <p className="text-slate-700">
                        <span className="font-semibold">Mode of Execution:</span> {uniqueModes.join(' / ')}
                      </p>
                    )}
                    {previewRecord.jobBookRefNo && (
                      <p className="text-slate-700">
                        <span className="font-semibold">Job Book Ref. No:</span>{' '}
                        <span className="font-mono font-semibold text-slate-900">
                          {previewRecord.jobBookRefNo}
                        </span>
                      </p>
                    )}
                    {previewRecord.removeBookRefNo && (
                      <p className="text-slate-700">
                        <span className="font-semibold">Remove Book Ref. No:</span>{' '}
                        <span className="font-mono font-semibold text-slate-900">
                          {previewRecord.removeBookRefNo}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="border-t border-slate-200 pt-3 text-xs sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      {isWorkOrder ? 'Work Order Summary' : 'Order Summary'}
                    </div>
                    <p className="text-slate-700">
                      Total Jobs:{' '}
                      <strong className="font-mono text-slate-900">
                        {previewRecord.items && previewRecord.items.length > 0
                          ? previewRecord.items.length
                          : 1}
                      </strong>
                    </p>
                    {computedTotalSqFt > 0 && (
                      <p className="text-slate-700">
                        Total Area:{' '}
                        <strong className="font-mono text-slate-900">
                          {computedTotalSqFt.toLocaleString('en-IN')} Sq Ft
                        </strong>
                      </p>
                    )}
                    <p className="text-sm font-bold text-emerald-800 font-mono">
                      Total: ₹{previewRecord.amount.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                {previewRecord.description && (
                  <p className="text-xs text-slate-700">
                    <strong className="text-slate-900">Remarks / Scope:</strong>{' '}
                    {previewRecord.description}
                  </p>
                )}

                {/* Itemised A4 Table(s) */}
                {(() => {
                  const hasSiteItems = Boolean(
                    previewRecord.items && previewRecord.items.length > 0
                  );
                  const budgetItems = Array.isArray(previewRecord.budgetLineItems)
                    ? previewRecord.budgetLineItems
                    : [];
                  const hasBudgetItems = budgetItems.length > 0;
                  const siteSubtotal = hasSiteItems
                    ? (previewRecord.items || []).reduce(
                        (s, it) => s + Number(it.amount || 0),
                        0
                      )
                    : 0;
                  const budgetSubtotal = budgetItems.reduce(
                    (s, li) => s + Number(li.amount || 0),
                    0
                  );

                  return (
                    <div className="space-y-4">
                      {(hasSiteItems || !hasBudgetItems) && (
                        <div className="overflow-x-auto rounded-lg border border-slate-200">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-900 text-white">
                              <tr>
                                <th className="px-2.5 py-2">SL</th>
                                <th className="px-2.5 py-2">Site Code &amp; Location</th>
                                <th className="px-2.5 py-2">Size &amp; Lighting</th>
                                {showAnyClientCampaign && (
                                  <th className="px-2.5 py-2">
                                    {clientCampaignColHeader}
                                  </th>
                                )}
                                <th className="px-2.5 py-2">Mode / Status</th>
                                <th className="px-2.5 py-2 text-right">Sq Ft</th>
                                <th className="px-2.5 py-2 text-right">Rate</th>
                                <th className="px-2.5 py-2 text-right">Amount (₹)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                              {hasSiteItems && previewRecord.items ? (
                                previewRecord.items.map((it, idx) => {
                                  const spec = resolveSiteSpec(
                                    it.siteId,
                                    it.siteCode,
                                    it.size,
                                    it.widthFt,
                                    it.heightFt,
                                    it.lightingType
                                  );
                                  return (
                                    <tr key={`${it.siteCode}-${idx}`} className="bg-white">
                                      <td className="px-2.5 py-2 font-mono">{idx + 1}</td>
                                      <td className="px-2.5 py-2">
                                        <div className="font-mono font-bold text-slate-900">
                                          {it.siteCode}
                                          {it.bookingNo ? (
                                            <span className="ml-1 font-normal text-slate-500">
                                              ({it.bookingNo})
                                            </span>
                                          ) : null}
                                        </div>
                                        <div className="text-[11px] text-slate-600">
                                          {it.siteLocation}
                                        </div>
                                      </td>
                                      <td className="px-2.5 py-2 whitespace-nowrap">
                                        <div className="font-mono font-semibold text-slate-900">
                                          {spec.size || '—'}
                                        </div>
                                        <div className="text-[11px] font-medium text-amber-800">
                                          {spec.lightingType || '—'}
                                        </div>
                                      </td>
                                      {showAnyClientCampaign && (
                                        <td className="px-2.5 py-2">
                                          {printClientName && it.clientName && (
                                            <div className="font-semibold text-slate-900">
                                              {it.clientName}
                                            </div>
                                          )}
                                          {printCampaignName && it.campaignName && (
                                            <div className="text-[11px] text-slate-600">
                                              {it.campaignName}
                                            </div>
                                          )}
                                          {!(
                                            (printClientName && it.clientName) ||
                                            (printCampaignName && it.campaignName)
                                          ) && <span className="text-slate-400">—</span>}
                                        </td>
                                      )}
                                      <td className="px-2.5 py-2">
                                        <div className="font-medium text-slate-800">
                                          {it.executionMode || 'Direct from HO'}
                                        </div>
                                        <div className="text-[10px] font-semibold text-emerald-700">
                                          {it.jobStatus || 'Worker Assigned'}
                                        </div>
                                      </td>
                                      <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                                        {it.totalSqFt.toLocaleString('en-IN')}
                                      </td>
                                      <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                                        {it.isFixedRate ? (
                                          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                                            Fix Rate
                                          </span>
                                        ) : (
                                          `₹${it.rate}`
                                        )}
                                      </td>
                                      <td className="px-2.5 py-2 text-right font-mono font-semibold tabular-nums">
                                        ₹{it.amount.toLocaleString('en-IN')}
                                      </td>
                                    </tr>
                                  );
                                })
                              ) : (
                                (() => {
                                  const singleSpec = resolveSiteSpec(
                                    previewRecord.siteId,
                                    previewRecord.siteCode,
                                    previewRecord.size,
                                    undefined,
                                    undefined,
                                    previewRecord.lightingType
                                  );
                                  return (
                                    <tr className="bg-white">
                                      <td className="px-2.5 py-2 font-mono">1</td>
                                      <td className="px-2.5 py-2 font-mono font-semibold">
                                        {previewRecord.siteCode || 'General / Office'}
                                      </td>
                                      <td className="px-2.5 py-2 whitespace-nowrap">
                                        <div className="font-mono font-semibold text-slate-900">
                                          {singleSpec.size || '—'}
                                        </div>
                                        <div className="text-[11px] font-medium text-amber-800">
                                          {singleSpec.lightingType || '—'}
                                        </div>
                                      </td>
                                      {showAnyClientCampaign && (
                                        <td className="px-2.5 py-2">
                                          {printClientName && previewRecord.clientName && (
                                            <div className="font-semibold text-slate-900">
                                              {previewRecord.clientName}
                                            </div>
                                          )}
                                          {printCampaignName &&
                                            previewRecord.campaignName && (
                                              <div className="text-[11px] text-slate-600">
                                                {previewRecord.campaignName}
                                              </div>
                                            )}
                                        </td>
                                      )}
                                      <td className="px-2.5 py-2">
                                        {previewRecord.periodFrom && previewRecord.periodTo
                                          ? `${previewRecord.periodFrom} to ${previewRecord.periodTo}`
                                          : previewRecord.executionMode || '—'}
                                      </td>
                                      <td className="px-2.5 py-2 text-right font-mono">
                                        {previewRecord.totalSqFt
                                          ? previewRecord.totalSqFt.toLocaleString('en-IN')
                                          : '—'}
                                      </td>
                                      <td className="px-2.5 py-2 text-right font-mono">
                                        {previewRecord.rate
                                          ? `₹${previewRecord.rate}`
                                          : '—'}
                                      </td>
                                      <td className="px-2.5 py-2 text-right font-mono font-semibold">
                                        ₹{previewRecord.amount.toLocaleString('en-IN')}
                                      </td>
                                    </tr>
                                  );
                                })()
                              )}
                              <tr className="bg-slate-100 font-bold text-slate-900">
                                <td className="px-2.5 py-2" />
                                <td className="px-2.5 py-2">
                                  {hasBudgetItems ? 'SITES SUBTOTAL' : 'TOTAL'} (
                                  {hasSiteItems && previewRecord.items
                                    ? `${previewRecord.items.length} Site${
                                        previewRecord.items.length > 1 ? 's' : ''
                                      }`
                                    : '1 Entry'}
                                  )
                                </td>
                                <td className="px-2.5 py-2" />
                                {showAnyClientCampaign && <td className="px-2.5 py-2" />}
                                <td className="px-2.5 py-2" />
                                <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                                  {computedTotalSqFt > 0
                                    ? computedTotalSqFt.toLocaleString('en-IN')
                                    : '—'}
                                </td>
                                <td className="px-2.5 py-2 text-right">—</td>
                                <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                                  ₹
                                  {(hasBudgetItems
                                    ? siteSubtotal
                                    : previewRecord.amount
                                  ).toLocaleString('en-IN')}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      )}

                      {hasBudgetItems && (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
                            Budget Line Items
                          </div>
                          <div className="overflow-x-auto rounded-lg border border-slate-200">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-slate-900 text-white">
                                <tr>
                                  <th className="px-2.5 py-2">SL</th>
                                  <th className="px-2.5 py-2">Head</th>
                                  <th className="px-2.5 py-2">Particulars</th>
                                  <th className="px-2.5 py-2">Entry</th>
                                  <th className="px-2.5 py-2 text-right">Qty</th>
                                  <th className="px-2.5 py-2 text-right">Rate (₹)</th>
                                  <th className="px-2.5 py-2 text-right">Amount (₹)</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200">
                                {budgetItems.map((li, idx) => {
                                  const isDirect = li.amountMode === 'direct';
                                  return (
                                    <tr key={li.id || idx} className="bg-white">
                                      <td className="px-2.5 py-2 font-mono">{idx + 1}</td>
                                      <td className="px-2.5 py-2 font-semibold text-slate-800">
                                        {li.head || 'Operations'}
                                      </td>
                                      <td className="px-2.5 py-2 text-slate-900">
                                        {li.particulars || '—'}
                                      </td>
                                      <td className="px-2.5 py-2">
                                        <span
                                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                            isDirect
                                              ? 'bg-emerald-50 text-emerald-800'
                                              : 'bg-blue-50 text-blue-800'
                                          }`}
                                        >
                                          {isDirect ? 'Direct Amt' : 'Qty × Rate'}
                                        </span>
                                      </td>
                                      <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                                        {isDirect ? '—' : li.qty}
                                      </td>
                                      <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                                        {isDirect
                                          ? '—'
                                          : `₹${Number(li.unitRate || 0).toLocaleString('en-IN')}`}
                                      </td>
                                      <td className="px-2.5 py-2 text-right font-mono font-semibold tabular-nums">
                                        ₹{Number(li.amount || 0).toLocaleString('en-IN')}
                                      </td>
                                    </tr>
                                  );
                                })}
                                <tr className="bg-slate-100 font-bold text-slate-900">
                                  <td className="px-2.5 py-2" />
                                  <td className="px-2.5 py-2" colSpan={5}>
                                    {hasSiteItems
                                      ? `BUDGET ITEMS SUBTOTAL (${budgetItems.length} Item${
                                          budgetItems.length > 1 ? 's' : ''
                                        })`
                                      : `TOTAL (${budgetItems.length} Budget Line Item${
                                          budgetItems.length > 1 ? 's' : ''
                                        })`}
                                  </td>
                                  <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                                    ₹
                                    {(hasSiteItems
                                      ? budgetSubtotal
                                      : previewRecord.amount
                                    ).toLocaleString('en-IN')}
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {hasSiteItems && hasBudgetItems && (
                        <div className="flex items-center justify-between rounded-lg bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-white">
                          <span>GRAND TOTAL (HOARDING SITES + BUDGET LINE ITEMS)</span>
                          <span className="font-mono text-sm text-yellow-300 tabular-nums">
                            ₹{(siteSubtotal + budgetSubtotal).toLocaleString('en-IN')}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Amount in Words */}
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-900">
                  Amount in Words: {numberToIndianWords(previewRecord.amount)}
                </div>

                {/* PO/WO Acceptance Clause (Attached Annexure) */}
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-800">
                  <p className="font-semibold text-slate-900">
                    {PO_WO_ACCEPTANCE_NOTE}
                  </p>
                </div>

                {/* Dual Signature Block (Page 1) */}
                <div className="grid grid-cols-2 gap-8 pt-8 text-xs">
                  <div className="border-t border-slate-400 pt-1.5">
                    <p className="font-bold text-slate-900">
                      Worker / Vendor Acceptance Signature
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {previewRecord.vendorOrWorkerName}
                    </p>
                  </div>
                  <div className="border-t border-slate-400 pt-1.5 text-right">
                    <p className="font-bold text-slate-900">
                      Authorised Signatory ({FIRM_INFO.name})
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Issued By: {previewRecord.createdBy}
                    </p>
                  </div>
                </div>
              </div>

              {/* Page 2: Attached Annexure — Terms and Conditions (Clauses 1 to 14) */}
              <div className="border-t-2 border-dashed border-slate-300 bg-white px-6 py-6 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-900 pb-2">
                  <div>
                    <h5 className="font-display text-sm font-bold uppercase tracking-wide text-slate-900">
                      Annexure
                    </h5>
                    <p className="text-xs font-bold text-slate-800">
                      Terms and Conditions:
                    </p>
                  </div>
                  <span className="font-mono text-[10px] font-semibold text-slate-500">
                    Attached to {previewRecord.poNumber} · Page 2
                  </span>
                </div>

                <ol className="space-y-2 text-[11px] leading-relaxed text-slate-700">
                  {PO_WO_ANNEXURE_TERMS.map((clause, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="w-5 shrink-0 font-mono font-bold text-slate-900">
                        {idx + 1}.
                      </span>
                      <span>{clause}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          ) : (
            /* MODIFY WORK ORDER FORM */
            <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    1. Select Worker (From Master)
                  </label>
                  <select
                    value={workerId}
                    onChange={(e) => handleWorkerChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
                  >
                    <option value="">-- Custom / Manual Vendor --</option>
                    {workers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.mobileNo})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    Worker / Vendor Display Name
                  </label>
                  <input
                    type="text"
                    value={vendorOrWorkerName}
                    onChange={(e) => setVendorOrWorkerName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    placeholder="Worker or Vendor Name"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    Worker Contact Mobile
                  </label>
                  <input
                    type="text"
                    value={workerMobile}
                    onChange={(e) => setWorkerMobile(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    placeholder="Mobile number"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    2. Default Mode of Execution
                  </label>
                  <select
                    value={executionMode}
                    onChange={(e) =>
                      setExecutionMode(e.target.value as MountingExecutionMode)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    {EXECUTION_MODES.map((m, i) => (
                      <option key={m} value={m}>
                        {i + 1}. {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    Remarks / Execution Scope
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    placeholder="Work Order remarks or execution instructions"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    Job Book Ref. No (Optional)
                  </label>
                  <input
                    type="text"
                    value={jobBookRefNo}
                    onChange={(e) => setJobBookRefNo(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
                    placeholder="e.g. JB-2026-104"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    Remove Book Ref. No (Optional)
                  </label>
                  <input
                    type="text"
                    value={removeBookRefNo}
                    onChange={(e) => setRemoveBookRefNo(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
                    placeholder="e.g. RB-2026-042"
                  />
                </div>
              </div>

              {hasItems ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-xs font-bold uppercase tracking-wide text-slate-900">
                      Work Order Mounting Jobs ({items.length})
                    </h4>

                    {addableGuwahatiJobs.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={addJobId}
                          onChange={(e) => setAddJobId(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                        >
                          <option value="">
                            + Add Guwahati HO Mounting Job (Same Worker)...
                          </option>
                          {addableGuwahatiJobs.map((j) => (
                            <option key={j.id} value={j.id}>
                              {j.siteCode} · {j.bookingNo} · {j.clientName} ({j.totalSqFt} Sq Ft)
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!addJobId}
                          onClick={handleAddGuwahatiJob}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Job
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 text-[11px] font-bold text-slate-700">
                        <tr>
                          <th className="px-2.5 py-2">Site &amp; Location</th>
                          <th className="px-2.5 py-2">Size &amp; Lighting</th>
                          <th className="px-2.5 py-2">Client Name</th>
                          <th className="px-2.5 py-2">Campaign Name</th>
                          <th className="px-2.5 py-2">Mode &amp; Status</th>
                          <th className="px-2.5 py-2 text-right">Sq Ft</th>
                          <th className="px-2.5 py-2 text-right">Rate (₹)</th>
                          <th className="px-2.5 py-2 text-right">Amount (₹)</th>
                          <th className="px-2 py-2 text-center">Del</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {items.map((it, idx) => {
                          const spec = resolveSiteSpec(
                            it.siteId,
                            it.siteCode,
                            it.size,
                            it.widthFt,
                            it.heightFt,
                            it.lightingType
                          );
                          const lightingOptions =
                            spec.lightingType && !LIGHTING_TYPES.includes(spec.lightingType)
                              ? [spec.lightingType, ...LIGHTING_TYPES]
                              : LIGHTING_TYPES;
                          return (
                          <tr key={`${it.siteCode}-${idx}`} className="bg-white">
                            <td className="px-2.5 py-2 min-w-[155px]">
                              <div className="font-mono font-bold text-slate-900">
                                {it.siteCode}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {it.siteLocation}
                              </div>
                            </td>
                            <td className="px-2 py-2 min-w-[130px] space-y-1">
                              <input
                                type="text"
                                value={it.size ?? spec.size}
                                placeholder="e.g. 40 x 20 ft"
                                onChange={(e) =>
                                  updateItemField(idx, { size: e.target.value })
                                }
                                className="w-full rounded border border-slate-300 px-2 py-1 font-mono text-[11px]"
                              />
                              <select
                                value={it.lightingType ?? spec.lightingType}
                                onChange={(e) =>
                                  updateItemField(idx, { lightingType: e.target.value })
                                }
                                className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                              >
                                <option value="">-- Lighting --</option>
                                {lightingOptions.map((lt) => (
                                  <option key={lt} value={lt}>
                                    {lt}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-2 py-2 min-w-[140px]">
                              <input
                                type="text"
                                value={it.clientName || ''}
                                onChange={(e) =>
                                  updateItemField(idx, { clientName: e.target.value })
                                }
                                className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                              />
                            </td>
                            <td className="px-2 py-2 min-w-[145px]">
                              <input
                                type="text"
                                value={it.campaignName || ''}
                                onChange={(e) =>
                                  updateItemField(idx, { campaignName: e.target.value })
                                }
                                className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                              />
                            </td>
                            <td className="px-2 py-2 min-w-[165px] space-y-1">
                              <select
                                value={it.executionMode || 'Direct from HO'}
                                onChange={(e) =>
                                  updateItemField(idx, {
                                    executionMode: e.target.value as MountingExecutionMode,
                                  })
                                }
                                className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                              >
                                {EXECUTION_MODES.map((m, i) => (
                                  <option key={m} value={m}>
                                    {i + 1}. {m}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={it.jobStatus || 'Worker Assigned'}
                                onChange={(e) =>
                                  updateItemField(idx, { jobStatus: e.target.value })
                                }
                                className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                              >
                                {JOB_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-2 py-2 w-20">
                              <input
                                type="number"
                                min={0}
                                value={it.totalSqFt}
                                onChange={(e) =>
                                  updateItemField(idx, {
                                    totalSqFt: Number(e.target.value || 0),
                                  })
                                }
                                className="w-20 rounded border border-slate-300 px-2 py-1 text-right font-mono text-xs"
                              />
                            </td>
                            <td className="px-2 py-2 w-28 space-y-1">
                              <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(it.isFixedRate)}
                                  onChange={(e) =>
                                    updateItemField(idx, {
                                      isFixedRate: e.target.checked,
                                    })
                                  }
                                  className="h-3 w-3 rounded border-slate-300 text-blue-700"
                                />
                                <span>Fix Rate</span>
                              </label>
                              {!it.isFixedRate && (
                                <input
                                  type="number"
                                  min={0}
                                  step="0.5"
                                  value={it.rate}
                                  onChange={(e) =>
                                    updateItemField(idx, {
                                      rate: Number(e.target.value || 0),
                                    })
                                  }
                                  className="w-24 rounded border border-slate-300 px-2 py-1 text-right font-mono text-xs"
                                />
                              )}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono font-bold text-emerald-800 whitespace-nowrap">
                              {it.isFixedRate ? (
                                <input
                                  type="number"
                                  min={0}
                                  value={it.amount}
                                  onChange={(e) =>
                                    updateItemField(idx, {
                                      amount: Number(e.target.value || 0),
                                    })
                                  }
                                  className="w-24 rounded border border-emerald-300 bg-emerald-50/40 px-2 py-1 text-right font-mono text-xs font-bold text-emerald-900"
                                />
                              ) : (
                                `₹${it.amount.toLocaleString('en-IN')}`
                              )}
                            </td>
                            <td className="px-2 py-2 text-center">
                              <button
                                type="button"
                                disabled={items.length <= 1}
                                onClick={() => handleRemoveItem(idx)}
                                title={
                                  items.length <= 1
                                    ? 'At least one job is required'
                                    : 'Remove job from this Work Order'
                                }
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                      Client Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={singleClientName}
                      onChange={(e) => setSingleClientName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                      Campaign Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={singleCampaignName}
                      onChange={(e) => setSingleCampaignName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-700">
                      Total Amount (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={singleAmount}
                      onChange={(e) => setSingleAmount(Number(e.target.value || 0))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                <div className="text-xs text-slate-700">
                  Total Sq Ft:{' '}
                  <strong className="font-mono text-slate-900">
                    {computedTotalSqFt.toLocaleString('en-IN')}
                  </strong>{' '}
                  · Grand Total:{' '}
                  <strong className="font-mono text-sm text-emerald-800">
                    ₹{computedTotalAmount.toLocaleString('en-IN')}
                  </strong>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('view');
                      setError(null);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSave}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? 'Saving Changes...' : 'Save Work Order Changes'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
