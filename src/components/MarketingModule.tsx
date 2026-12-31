import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Lock,
  Plus,
  Presentation,
  Search,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  BillingMode,
  BookingLineItem,
  BookingRecord,
  InventorySite,
  MountingOption,
  PPTProposalRecord,
  PurchaseOrderLineItem,
  RateBasis,
  SitePhotos,
} from '../types';
import {
  exportBillingAdviceExcel,
  exportBookingExcel,
  exportBookingPdf,
  exportPPTProposal,
  exportPPTProposalExcel,
  exportPPTProposalPdf,
  exportPurchaseOrderPdf,
} from '../utils/exporters';
import { resolveSiteImage } from '../utils/siteAssets';
import { getOwnershipTheme } from '../utils/ownershipColors';
import { BillingDespatchedRegister } from './BillingDespatchedRegister';
import {
  DepartmentTasksBanner,
  DepartmentTasksPanel,
} from './DepartmentTasksPanel';
import { DashboardHeader } from './DashboardHeader';
import { PPTProposalPreviewModal } from './PPTProposalPreviewModal';

type MarketingTab =
  | 'booking'
  | 'billing-advice'
  | 'issue-po'
  | 'ppt-proposal'
  | 'client-proposal'
  | 'billing-despatched'
  | 'dept-tasks';

function calcDaysBetween(from: string, to: string): number {
  if (!from || !to) return 0;
  const d1 = new Date(from);
  const d2 = new Date(to);
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return 0;
  const diff = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return diff > 0 ? diff : 0;
}

function addDaysToIso(isoDate: string, daysToAdd: number): string {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setUTCDate(d.getUTCDate() + daysToAdd);
  return d.toISOString().slice(0, 10);
}

function computeLineItemMath(item: BookingLineItem): BookingLineItem {
  const isDisplay =
    item.revenueHead === '1. Display' ||
    (item.revenueHead === 'Not Applicable' && Boolean(item.periodFrom));
  const days = isDisplay ? calcDaysBetween(item.periodFrom, item.periodTo) : 0;
  let monthlyRate30 = 0;

  if (isDisplay) {
    if (item.rateBasis === 'Monthly (30 Days)') {
      monthlyRate30 = item.totalSqFt * item.rate;
    } else if (item.rateBasis === 'Yearly') {
      monthlyRate30 = Math.round((item.totalSqFt * item.rate) / 12);
    } else if (item.rateBasis === 'Per Day') {
      monthlyRate30 = item.totalSqFt * item.rate * 30;
    } else {
      monthlyRate30 = item.totalSqFt * item.rate;
    }
  }

  let autoAmount = 0;
  if (!isDisplay) {
    autoAmount = Math.round(item.totalSqFt * item.rate);
  } else if (item.rateBasis === 'Per Day') {
    autoAmount = Math.round(item.totalSqFt * item.rate * (days || 1));
  } else if (item.rateBasis === 'Per Sq Ft') {
    autoAmount = Math.round(item.totalSqFt * item.rate);
  } else {
    autoAmount = Math.round((monthlyRate30 / 30) * (days || 30));
  }

  const finalAmount = item.isManualAmount
    ? Math.max(0, Number(item.amount || 0))
    : autoAmount;

  if (isDisplay && item.isManualAmount) {
    const effectiveDays = days > 0 ? days : 30;
    monthlyRate30 = Math.round((finalAmount / effectiveDays) * 30);
  }

  return {
    ...item,
    daysOfBooking: days,
    monthlyRate30Days: monthlyRate30,
    amount: finalAmount,
  };
}

export const MarketingModule: React.FC = () => {
  const { db, currentUser, requestSuperAdmin, apiRequest, sectionTabs, setSectionTab } =
    useApp();
  const tab = (sectionTabs.marketing as MarketingTab) || 'booking';
  const setTab = (next: MarketingTab) => setSectionTab('marketing', next);
  const [notice, setNotice] = useState<string | null>(null);

  // Booking & Proposal builder shared state
  const [clientId, setClientId] = useState(db.masters.clients[0]?.id || '');
  const [campaignId, setCampaignId] = useState(db.masters.campaigns[0]?.id || '');
  const [siteSearch, setSiteSearch] = useState('');
  const [lineItems, setLineItems] = useState<BookingLineItem[]>([]);
  const [applyGst18, setApplyGst18] = useState(true);
  const [billingMode, setBillingMode] = useState<BillingMode>('PO by Client');
  const [billingAdviceNotes, setBillingAdviceNotes] = useState('');
  const [remarks, setRemarks] = useState('');
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null);
  const [modifyDate, setModifyDate] = useState('2026-11-12');
  const [viewingBooking, setViewingBooking] = useState<BookingRecord | null>(null);
  const [extendingBooking, setExtendingBooking] = useState<BookingRecord | null>(null);
  const [extendDraftItems, setExtendDraftItems] = useState<BookingLineItem[]>([]);
  const [extendRemovedIds, setExtendRemovedIds] = useState<string[]>([]);
  const [extendExtraDays, setExtendExtraDays] = useState('15');
  const [extendGlobalEndDate, setExtendGlobalEndDate] = useState('');
  const [extendNewSiteSearch, setExtendNewSiteSearch] = useState('');
  const [extendNewSiteId, setExtendNewSiteId] = useState('');
  const [extendApplyGst18, setExtendApplyGst18] = useState(true);
  const [extendBillingMode, setExtendBillingMode] = useState<BillingMode>('PO by Client');
  const [extendBookingRemarks, setExtendBookingRemarks] = useState('');
  const [extendBillingNotes, setExtendBillingNotes] = useState('');
  const [extendRemarks, setExtendRemarks] = useState('');
  const [cancellingBooking, setCancellingBooking] = useState<BookingRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Re-assign mounting job modal
  const [reassignTarget, setReassignTarget] = useState<{
    bookingId: string;
    lineItemId: string;
    siteCode: string;
  } | null>(null);
  const [reassignRemarks, setReassignRemarks] = useState('');

  // Issue PO state
  const [poCategory, setPoCategory] = useState<
    'Hired Inventory' | 'Flex Printing' | 'Flex Other'
  >('Hired Inventory');
  const [poDocType, setPoDocType] = useState<'PO' | 'Work Order'>('PO');
  const [poVendor, setPoVendor] = useState('');
  const [poSiteId, setPoSiteId] = useState(
    () =>
      db.inventory.find((s) => s.ownership === 'HIRED')?.id ||
      db.inventory[0]?.id ||
      ''
  );
  const [poLineItems, setPoLineItems] = useState<PurchaseOrderLineItem[]>([]);
  const [poCampaign, setPoCampaign] = useState(db.masters.campaigns[0]?.name || '');
  const [poFrom, setPoFrom] = useState('2026-11-15');
  const [poTo, setPoTo] = useState('2026-12-14');
  const [poRate, setPoRate] = useState('65');
  const [poFixedHiredRate, setPoFixedHiredRate] = useState<number | null>(null);
  const [poDesc, setPoDesc] = useState('');
  const [poLinkedLineItemIds, setPoLinkedLineItemIds] = useState<string[]>([]);
  const [poLinkedBookingNos, setPoLinkedBookingNos] = useState<string[]>([]);
  const [hiredRowRates, setHiredRowRates] = useState<Record<string, string>>({});
  const [hiredRowVendors, setHiredRowVendors] = useState<Record<string, string>>({});
  const [selectedFlexIds, setSelectedFlexIds] = useState<string[]>([]);
  const [flexBatchVendor, setFlexBatchVendor] = useState('');
  const [flexRowRates, setFlexRowRates] = useState<Record<string, string>>({});

  // Auto-populate Vendor / Hired Agency Name from Inventory Master when issuing Hired Inventory PO
  useEffect(() => {
    if (poCategory !== 'Hired Inventory') {
      setPoFixedHiredRate(null);
      return;
    }
    const selected = db.inventory.find((s) => s.id === poSiteId);
    if (!selected) return;
    if (selected.ownership === 'HIRED' && selected.hiredAgencyName) {
      setPoVendor(selected.hiredAgencyName);
    } else if (selected.landlordName && selected.landlordName !== 'N/A') {
      setPoVendor(selected.landlordName);
    } else {
      setPoVendor('');
    }
    const fixedHiredLine = db.bookings
      .filter((b) => b.status !== 'Cancelled')
      .flatMap((b) => b.lineItems)
      .find((li) => li.siteId === selected.id && Number(li.hiredPoRate) > 0);
    if (fixedHiredLine?.hiredPoRate) {
      setPoFixedHiredRate(fixedHiredLine.hiredPoRate);
      setPoRate(String(fixedHiredLine.hiredPoRate));
    } else {
      setPoFixedHiredRate(null);
    }
  }, [poCategory, poSiteId, db.inventory, db.bookings]);

  // PPT Proposal state
  const [pptTitle, setPptTitle] = useState('MEDIA PROPOSAL');
  const [pptClient, setPptClient] = useState(db.masters.clients[0]?.name || '');
  const [pptSearch, setPptSearch] = useState('');
  const [previewingPpt, setPreviewingPpt] = useState<PPTProposalRecord | null>(null);
  const [pptItems, setPptItems] = useState<
    {
      siteId: string;
      siteCode: string;
      location: string;
      dimensions: string;
      totalSqFt: number;
      primaryPhotoKey: keyof SitePhotos;
      secondaryPhotoKey: keyof SitePhotos;
    }[]
  >([]);

  const filteredSitePicker = useMemo(() => {
    const q = siteSearch.trim().toLowerCase();
    return db.inventory.filter(
      (s) =>
        !q ||
        s.code.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q) ||
        s.zone.toLowerCase().includes(q)
    );
  }, [db.inventory, siteSearch]);

  const flexVendorSuggestions = useMemo(() => {
    const names = new Set<string>([
      'Assam Digital Graphics, Ulubari',
      'Brahmaputra Print Hub, Fancy Bazar',
      'Guwahati Sign & Flex Works',
    ]);
    db.purchaseOrders
      .filter((po) => po.department === 'Marketing' && po.poCategory === 'Flex Printing')
      .forEach((po) => {
        if (po.vendorOrWorkerName?.trim()) names.add(po.vendorOrWorkerName.trim());
      });
    return Array.from(names);
  }, [db.purchaseOrders]);

  const flexPrintingQueue = useMemo(() => {
    const marketingFlexPos = db.purchaseOrders.filter(
      (po) => po.department === 'Marketing' && po.poCategory === 'Flex Printing'
    );
    return db.bookings
      .filter((b) => b.status !== 'Cancelled')
      .flatMap((b) =>
      b.lineItems
        .filter(
          (li) =>
            li.mountingOption === 'Flex Printing' ||
            li.revenueHead === '2. Flex Printing'
        )
        .map((li) => {
          const matchesLine = (po: (typeof marketingFlexPos)[number]) =>
            po.linkedLineItemIds?.includes(li.id) ||
            (Boolean(po.description?.includes(b.bookingNo)) &&
              (po.siteId === li.siteId ||
                po.items?.some((item) => item.siteId === li.siteId)));
          const matchedPo = marketingFlexPos.find(
            (po) =>
              (po.documentType || 'PO') === 'PO' &&
              !po.poNumber.includes('-WO-') &&
              matchesLine(po)
          );
          const matchedWo = marketingFlexPos.find(
            (po) =>
              (po.documentType === 'Work Order' || po.poNumber.includes('-WO-')) &&
              matchesLine(po)
          );
          return {
            booking: b,
            lineItem: li,
            issuedPo: matchedPo,
            issuedWo: matchedWo,
          };
        })
    );
  }, [db.bookings, db.purchaseOrders]);

  const hiredSitesQueue = useMemo(() => {
    const hiredPos = db.purchaseOrders.filter(
      (po) => po.department === 'Marketing' && po.poCategory === 'Hired Inventory'
    );
    return db.inventory
      .filter((s) => (s.ownership || '').toUpperCase() === 'HIRED')
      .map((site) => {
        const latestPo = hiredPos.find(
          (po) =>
            po.siteId === site.id ||
            po.siteCode === site.code ||
            po.items?.some((item) => item.siteId === site.id)
        );
        const linkedBookings = db.bookings.filter(
          (b) =>
            b.status !== 'Cancelled' &&
            b.lineItems.some((li) => li.siteId === site.id)
        );
        const latestBooking = linkedBookings[0];
        const latestLineItem = latestBooking?.lineItems.find(
          (li) => li.siteId === site.id
        );
        const fixedRateLineItem = linkedBookings
          .flatMap((b) => b.lineItems)
          .find((li) => li.siteId === site.id && Number(li.hiredPoRate) > 0);
        return {
          site,
          latestPo,
          latestBooking,
          latestLineItem,
          fixedHiredRate: fixedRateLineItem?.hiredPoRate,
        };
      });
  }, [db.inventory, db.purchaseOrders, db.bookings]);

  const addSiteLineItem = (site: InventorySite) => {
    const newItem = computeLineItemMath({
      id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      siteId: site.id,
      siteCode: site.code,
      siteLocation: site.location,
      revenueHead: '1. Display',
      periodFrom: '2026-11-15',
      periodTo: '2026-12-14',
      totalSqFt: site.totalSqFt,
      rate: site.defaultRatePerSqFt,
      rateBasis: 'Monthly (30 Days)',
      monthlyRate30Days: site.totalSqFt * site.defaultRatePerSqFt,
      daysOfBooking: 30,
      isManualAmount: false,
      amount: site.totalSqFt * site.defaultRatePerSqFt,
      mountingOption: 'Mounting Execution',
    });
    setLineItems((prev) => [...prev, newItem]);
  };

  const updateLineItem = (id: string, patch: Partial<BookingLineItem>) => {
    setLineItems((prev) =>
      prev.map((item) =>
        item.id === id ? computeLineItemMath({ ...item, ...patch }) : item
      )
    );
  };

  const subtotal = lineItems.reduce((s, i) => s + Number(i.amount || 0), 0);
  const gstAmount = applyGst18 ? Math.round(subtotal * 0.18) : 0;
  const totalAmount = subtotal + gstAmount;

  const submitBookingOrProposal = async (
    sourceType: 'Booking' | 'Proposal',
    confirmImmediately: boolean
  ) => {
    const missingFields: string[] = [];
    const client = db.masters.clients.find((c) => c.id === clientId);
    const campaign = db.masters.campaigns.find((c) => c.id === campaignId);
    if (!clientId || !client) {
      missingFields.push('Selection of Client');
    }
    if (!campaignId || !campaign) {
      missingFields.push('Selection of Campaign');
    }
    if (!remarks.trim()) {
      missingFields.push('Notes / Remarks');
    }
    if (missingFields.length > 0) {
      setNotice(`Please fill mandatory field(s): ${missingFields.join(', ')}.`);
      return;
    }
    if (lineItems.length === 0) {
      setNotice('Please select at least one hoarding site from inventory search.');
      return;
    }

    if (editingBookingId) {
      requestSuperAdmin(async (auth) => {
        try {
          await apiRequest(
            `/api/bookings/${editingBookingId}`,
            'PUT',
            {
              modifiedDate: modifyDate,
              modifiedBy: currentUser.name,
              booking: {
                clientId,
                clientName: client?.name || '',
                campaignId,
                campaignName: campaign?.name || '',
                lineItems,
                applyGst18,
                subtotal,
                gstAmount,
                totalAmount,
                status: confirmImmediately ? 'Confirmed' : 'Draft',
                billingMode,
                billingAdviceNotes,
                remarks,
              },
            },
            auth
          );
          setEditingBookingId(null);
          setLineItems([]);
          setNotice(`Modified ${sourceType} saved with Super Admin authorisation (${modifyDate}).`);
        } catch (err) {
          setNotice(err instanceof Error ? err.message : `Failed to update ${sourceType}.`);
        }
      });
      return;
    }

    try {
      const res = await apiRequest<BookingRecord>('/api/bookings', 'POST', {
        sourceType,
        clientId,
        clientName: client?.name || '',
        campaignId,
        campaignName: campaign?.name || '',
        lineItems,
        applyGst18,
        subtotal,
        gstAmount,
        totalAmount,
        status: confirmImmediately ? 'Confirmed' : 'Draft',
        billingMode,
        billingAdviceNotes,
        remarks,
        createdBy: currentUser.name,
      });
      setLineItems([]);
      setRemarks('');
      setBillingAdviceNotes('');
      setNotice(
        confirmImmediately
          ? `${res.bookingNo} finalised & pushed to Operations Booking Confirmation and Finance Billing Advice.`
          : `${res.bookingNo} saved as Draft.`
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : `Failed to save ${sourceType}.`);
    }
  };

  const handleLoadForSuperAdminModify = (b: BookingRecord) => {
    requestSuperAdmin(() => {
      setEditingBookingId(b.id);
      setClientId(b.clientId);
      setCampaignId(b.campaignId);
      setLineItems(b.lineItems);
      setApplyGst18(b.applyGst18);
      setBillingMode(b.billingMode);
      setBillingAdviceNotes(b.billingAdviceNotes);
      setRemarks(b.remarks);
      setTab(b.sourceType === 'Proposal' ? 'client-proposal' : 'booking');
      setNotice(`Unlocked ${b.bookingNo} for modification. Adjust line items & date, then save.`);
    });
  };

  const openExtendModal = (b: BookingRecord) => {
    let maxDate = '';
    for (const li of b.lineItems) {
      if (li.periodTo && (!maxDate || li.periodTo > maxDate)) {
        maxDate = li.periodTo;
      }
    }
    setExtendDraftItems(b.lineItems.map((li) => ({ ...li })));
    setExtendRemovedIds([]);
    setExtendExtraDays('15');
    setExtendGlobalEndDate(maxDate);
    setExtendNewSiteSearch('');
    setExtendNewSiteId(
      db.inventory.find((s) => s.status === 'Available')?.id ||
        db.inventory[0]?.id ||
        ''
    );
    setExtendApplyGst18(b.applyGst18);
    setExtendBillingMode(b.billingMode);
    setExtendBookingRemarks(b.remarks || '');
    setExtendBillingNotes(b.billingAdviceNotes || '');
    setExtendRemarks(b.extensionRemarks || '');
    setExtendingBooking(b);
  };

  const openCancelModal = (b: BookingRecord) => {
    setCancelReason('');
    setCancellingBooking(b);
  };

  const handleAddFlexPoSite = () => {
    const site = db.inventory.find((s) => s.id === poSiteId);
    if (!site) return;
    if (poLineItems.some((item) => item.siteId === site.id)) {
      setNotice(`Site ${site.code} is already added to this Flex Printing PO.`);
      return;
    }
    const rate = Number(poRate || 0);
    setPoLineItems((prev) => [
      ...prev,
      {
        siteId: site.id,
        siteCode: site.code,
        siteLocation: site.location,
        totalSqFt: site.totalSqFt,
        rate,
        amount: Math.round(site.totalSqFt * rate),
      },
    ]);
  };

  const handleIssueMarketingPO = async (e: React.FormEvent) => {
    e.preventDefault();
    const rate = Number(poRate || 0);

    if (poCategory === 'Flex Printing') {
      const selectedSite = db.inventory.find((s) => s.id === poSiteId);
      const effectiveItems: PurchaseOrderLineItem[] =
        poLineItems.length > 0
          ? poLineItems
          : selectedSite
          ? [
              {
                siteId: selectedSite.id,
                siteCode: selectedSite.code,
                siteLocation: selectedSite.location,
                totalSqFt: selectedSite.totalSqFt,
                rate,
                amount: Math.round(selectedSite.totalSqFt * rate),
              },
            ]
          : [];

      if (effectiveItems.length === 0) {
        setNotice('Please add at least one hoarding site for Flex Printing PO.');
        return;
      }

      const combinedSqFt = effectiveItems.reduce((s, i) => s + i.totalSqFt, 0);
      const combinedAmount = effectiveItems.reduce((s, i) => s + i.amount, 0);
      const siteCodeSummary = effectiveItems.map((i) => i.siteCode).join(', ');
      const avgRate =
        combinedSqFt > 0 ? Math.round((combinedAmount / combinedSqFt) * 100) / 100 : rate;

      const isWorkOrder = poDocType === 'Work Order';
      try {
        const po = await apiRequest('/api/purchase-orders', 'POST', {
          department: 'Marketing',
          poCategory,
          documentType: poDocType,
          vendorOrWorkerName: poVendor,
          siteId: effectiveItems[0].siteId,
          siteCode: siteCodeSummary,
          items: effectiveItems,
          linkedBookingNos: poLinkedBookingNos.length > 0 ? poLinkedBookingNos : undefined,
          linkedLineItemIds:
            poLinkedLineItemIds.length > 0 ? poLinkedLineItemIds : undefined,
          campaignName: poCampaign,
          totalSqFt: combinedSqFt,
          rate: avgRate,
          amount: combinedAmount,
          description:
            poDesc ||
            `Flex Printing ${isWorkOrder ? 'Work Order' : 'PO'} for ${effectiveItems.length} site(s): ${siteCodeSummary}${
              poLinkedBookingNos.length > 0 ? ` (${poLinkedBookingNos.join(', ')})` : ''
            }`,
          createdBy: currentUser.name,
        });
        setPoVendor('');
        setPoDesc('');
        setPoLineItems([]);
        setPoLinkedLineItemIds([]);
        setPoLinkedBookingNos([]);
        setNotice(
          `${isWorkOrder ? 'Work Order' : 'Purchase Order'} ${(po as { poNumber: string }).poNumber} created for ${effectiveItems.length} site(s) & ready for PDF download.`
        );
      } catch (err) {
        setNotice(err instanceof Error ? err.message : 'Failed to create Purchase Order.');
      }
      return;
    }

    const site = db.inventory.find((s) => s.id === poSiteId);
    const sqFt = site?.totalSqFt || 0;
    const days = poCategory === 'Hired Inventory' ? calcDaysBetween(poFrom, poTo) || 30 : 0;
    const amount =
      poCategory === 'Hired Inventory'
        ? Math.round((sqFt * rate * days) / 30)
        : Math.round(sqFt * rate);

    try {
      const po = await apiRequest('/api/purchase-orders', 'POST', {
        department: 'Marketing',
        poCategory,
        vendorOrWorkerName: poVendor,
        siteId: site?.id,
        siteCode: site?.code,
        campaignName: poCampaign,
        periodFrom: poCategory === 'Hired Inventory' ? poFrom : undefined,
        periodTo: poCategory === 'Hired Inventory' ? poTo : undefined,
        totalSqFt: sqFt,
        rate,
        amount,
        description: poDesc || `${poCategory} PO for ${site?.code || ''}`,
        createdBy: currentUser.name,
      });
      if (poCategory !== 'Hired Inventory') {
        setPoVendor('');
      }
      setPoDesc('');
      setNotice(`Purchase Order ${(po as { poNumber: string }).poNumber} created & ready for PDF download.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to create Purchase Order.');
    }
  };

  return (
    <div className="space-y-6">
      <DashboardHeader
        title="Marketing Dashboard"
        subtitle="Bookings, billing advice, vendor purchase orders, PPT decks, client proposals & billing despatched register"
        metrics={[
          {
            label: 'Active Bookings',
            value: String(
              db.bookings.filter((b) => b.status !== 'Cancelled').length
            ),
            tone: 'blue',
          },
          {
            label: 'Purchase Orders',
            value: String(
              db.purchaseOrders.filter((p) => p.department === 'Marketing').length
            ),
          },
          {
            label: 'PPT Decks',
            value: String(db.pptProposals.length),
            tone: 'emerald',
          },
          {
            label: 'Open Tasks',
            value: String(
              db.tasks.filter(
                (tk) => tk.department === 'Marketing' && tk.status !== 'Done'
              ).length
            ),
            tone:
              db.tasks.filter(
                (tk) => tk.department === 'Marketing' && tk.status !== 'Done'
              ).length > 0
                ? 'amber'
                : 'default',
          },
        ]}
        activeTab={tab}
        onTabChange={(id) => setTab(id as MarketingTab)}
        tabs={[
          { id: 'booking', label: 'Add Booking' },
          { id: 'billing-advice', label: 'Billing Advice' },
          { id: 'issue-po', label: 'Issue PO' },
          { id: 'ppt-proposal', label: 'PPT Proposal' },
          { id: 'client-proposal', label: 'Client Proposal' },
          { id: 'billing-despatched', label: 'Billing Despatched' },
          {
            id: 'dept-tasks',
            label: 'To-Do Tasks',
            meta:
              db.tasks.filter(
                (tk) => tk.department === 'Marketing' && tk.status !== 'Done'
              ).length || undefined,
          },
        ]}
      />

      {tab !== 'dept-tasks' && (
        <DepartmentTasksBanner
          department="Marketing"
          onOpenTasks={() => setTab('dept-tasks')}
        />
      )}

      {notice && (
        <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-medium text-blue-900">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1 & TAB 5: Booking / Client Proposal Builder */}
      {(tab === 'booking' || tab === 'client-proposal') && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  {editingBookingId
                    ? 'Modify Existing Record (Super Admin Authorised)'
                    : tab === 'client-proposal'
                    ? 'Make Proposal for Client'
                    : 'Add New Campaign Booking'}
                </h2>
                <p className="text-xs text-slate-500">
                  Display bookings compute prorated 30-day rates by period; Flex Printing / Mounting / Other Job calculate Rate × Total Sq Ft
                </p>
              </div>
              {editingBookingId && (
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-blue-700" />
                  <label className="text-xs font-medium text-slate-700">
                    Modification Date:
                  </label>
                  <input
                    type="date"
                    value={modifyDate}
                    onChange={(e) => setModifyDate(e.target.value)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 font-mono text-xs"
                  />
                </div>
              )}
            </div>

            {/* Client & Campaign Selection */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Selection of Client <span className="text-red-600">*</span>
                </label>
                <select
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  required
                  aria-required="true"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-900"
                >
                  <option value="">-- Select Client --</option>
                  {db.masters.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Selection of Campaign <span className="text-red-600">*</span>
                </label>
                <select
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                  required
                  aria-required="true"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-900"
                >
                  <option value="">-- Select Campaign --</option>
                  {db.masters.campaigns.map((cmp) => (
                    <option key={cmp.id} value={cmp.id}>
                      {cmp.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Billing Mode
                </label>
                <select
                  value={billingMode}
                  onChange={(e) => setBillingMode(e.target.value as BillingMode)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-900"
                >
                  <option value="PO by Client">PO by Client</option>
                  <option value="Mail Confirmation">Mail Confirmation</option>
                  <option value="Verbal">Verbal</option>
                  <option value="Other Mode">Other Mode</option>
                </select>
              </div>
            </div>

            {/* Search & Add Site Inventory */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-800">
                  Search & Add Hoarding Site Inventory
                </span>
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={siteSearch}
                    onChange={(e) => setSiteSearch(e.target.value)}
                    placeholder="Filter code, location, zone..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs"
                  />
                </div>
              </div>
              <div className="mt-3 flex max-h-36 flex-wrap gap-2 overflow-y-auto">
                {filteredSitePicker.map((s) => {
                  const ownTheme = getOwnershipTheme(s.ownership);
                  return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => addSiteLineItem(s)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${ownTheme.pickerClass}`}
                  >
                    <Plus className="h-3 w-3" />
                    <span className="font-mono font-semibold">{s.code}</span>
                    <span className={`font-semibold text-[10px] ${ownTheme.textClass}`}>
                      {s.ownership}
                    </span>
                    <span className="text-slate-600">
                      ({s.totalSqFt} Sq Ft · {s.status})
                    </span>
                  </button>
                  );
                })}
              </div>
            </div>

            {/* Line Items Table matching Page 2 layout */}
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">SL</th>
                    <th className="px-3 py-2.5">Particulars</th>
                    <th className="px-3 py-2.5">Revenue Head</th>
                    <th className="px-3 py-2.5">Job Assign for Execution</th>
                    <th className="px-3 py-2.5">Fix PO Rate (HIRED / Flex)</th>
                    <th className="px-3 py-2.5">Period From / To</th>
                    <th className="px-3 py-2.5 text-right">Sq Ft</th>
                    <th className="px-3 py-2.5">Rate & Basis</th>
                    <th className="px-3 py-2.5 text-right">30D Monthly</th>
                    <th className="px-3 py-2.5 text-right">Days</th>
                    <th className="px-3 py-2.5 text-right">Amount (Auto/Manual)</th>
                    <th className="px-3 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lineItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={12}
                        className="px-4 py-8 text-center text-xs text-slate-500"
                      >
                        Click any hoarding site above to add particulars to this{' '}
                        {tab === 'client-proposal' ? 'proposal' : 'booking'}.
                      </td>
                    </tr>
                  ) : (
                    lineItems.map((li, idx) => {
                      const isDisplay = li.revenueHead === '1. Display';
                      const mountingOpt = li.mountingOption || 'Mounting Execution';
                      const siteObj = db.inventory.find((s) => s.id === li.siteId);
                      const ownTheme = getOwnershipTheme(siteObj?.ownership);
                      const isHiredSite =
                        (siteObj?.ownership || '').toUpperCase() === 'HIRED';
                      const isFlexPrint =
                        mountingOpt === 'Flex Printing' ||
                        li.revenueHead === '2. Flex Printing';
                      return (
                        <tr key={li.id} className={ownTheme.rowClass}>
                          <td className="px-3 py-2.5 font-mono text-slate-600">
                            {idx + 1}
                          </td>
                          <td className="px-3 py-2.5 min-w-[170px]">
                            <div className="font-mono font-semibold text-slate-900">
                              {li.siteCode}
                              {siteObj?.ownership && (
                                <span
                                  className={`ml-1.5 text-[10px] font-semibold ${ownTheme.textClass}`}
                                >
                                  [{siteObj.ownership}]
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-600 truncate max-w-[180px]">
                              {li.siteLocation}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <select
                              value={li.revenueHead}
                              onChange={(e) => {
                                const nextHead = e.target.value;
                                const nextFlex =
                                  mountingOpt === 'Flex Printing' ||
                                  nextHead === '2. Flex Printing';
                                updateLineItem(li.id, {
                                  revenueHead: nextHead,
                                  flexPrintPoRate: nextFlex
                                    ? li.flexPrintPoRate
                                    : undefined,
                                });
                              }}
                              className="rounded border border-slate-200 px-2 py-1 text-xs"
                            >
                              {db.masters.revenueHeads.map((rh) => (
                                <option key={rh} value={rh}>
                                  {rh}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-2.5 min-w-[175px]">
                            <select
                              value={mountingOpt}
                              onChange={(e) => {
                                const nextOpt = e.target.value as MountingOption;
                                const nextFlex =
                                  nextOpt === 'Flex Printing' ||
                                  li.revenueHead === '2. Flex Printing';
                                updateLineItem(li.id, {
                                  mountingOption: nextOpt,
                                  flexPrintPoRate: nextFlex
                                    ? li.flexPrintPoRate
                                    : undefined,
                                });
                              }}
                              className={`w-full rounded border px-2 py-1 text-xs font-medium ${
                                mountingOpt === 'Mounting by Client'
                                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                                  : mountingOpt === 'Mounting Not Applicable'
                                  ? 'border-slate-300 bg-slate-100 text-slate-800'
                                  : mountingOpt === 'Flex Printing'
                                  ? 'border-indigo-300 bg-indigo-50/70 text-indigo-900'
                                  : 'border-blue-200 bg-blue-50/50 text-blue-900'
                              }`}
                            >
                              <option value="Mounting Execution">
                                1. Mounting Execution
                              </option>
                              <option value="Mounting by Client">
                                2. Mounting by Client
                              </option>
                              <option value="Mounting Not Applicable">
                                3. Mounting Not Applicable
                              </option>
                              <option value="Flex Printing">
                                4. Flex Printing
                              </option>
                            </select>
                            <div className="mt-0.5 text-[10px] text-slate-500">
                              {mountingOpt === 'Mounting by Client'
                                ? 'Shows in Ops · No Work Order'
                                : mountingOpt === 'Mounting Not Applicable'
                                ? 'No Mounting · No Work Order'
                                : mountingOpt === 'Flex Printing'
                                ? 'Shows under Marketing PO'
                                : 'Shows in Ops · Work Order enabled'}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 min-w-[165px]">
                            {!isHiredSite && !isFlexPrint ? (
                              <span className="text-[11px] text-slate-400">
                                Only HIRED / Flex Print
                              </span>
                            ) : (
                              <div className="space-y-1.5">
                                {isHiredSite && (
                                  <div className="flex items-center gap-1">
                                    <span className="text-[10px] font-semibold text-blue-700 w-10 shrink-0">
                                      Hired ₹
                                    </span>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.5"
                                      placeholder="PO Rate"
                                      value={li.hiredPoRate ?? ''}
                                      onChange={(e) =>
                                        updateLineItem(li.id, {
                                          hiredPoRate:
                                            e.target.value === ''
                                              ? undefined
                                              : Number(e.target.value),
                                        })
                                      }
                                      className="w-20 rounded border border-blue-200 bg-blue-50/40 px-1.5 py-1 font-mono text-xs text-right"
                                      title="Fix Hired Inventory PO Rate per Sq Ft"
                                    />
                                  </div>
                                )}
                                {isFlexPrint && (
                                  <div className="flex items-center gap-1">
                                    <span className="text-[10px] font-semibold text-indigo-700 w-10 shrink-0">
                                      Flex ₹
                                    </span>
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.5"
                                      placeholder="PO Rate"
                                      value={li.flexPrintPoRate ?? ''}
                                      onChange={(e) =>
                                        updateLineItem(li.id, {
                                          flexPrintPoRate:
                                            e.target.value === ''
                                              ? undefined
                                              : Number(e.target.value),
                                        })
                                      }
                                      className="w-20 rounded border border-indigo-200 bg-indigo-50/40 px-1.5 py-1 font-mono text-xs text-right"
                                      title="Fix Flex Printing PO Rate per Sq Ft"
                                    />
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            {isDisplay ? (
                              <div className="flex flex-col gap-1">
                                <input
                                  type="date"
                                  value={li.periodFrom}
                                  onChange={(e) =>
                                    updateLineItem(li.id, { periodFrom: e.target.value })
                                  }
                                  className="rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[11px]"
                                />
                                <input
                                  type="date"
                                  value={li.periodTo}
                                  onChange={(e) =>
                                    updateLineItem(li.id, { periodTo: e.target.value })
                                  }
                                  className="rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[11px]"
                                />
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                Sq Ft Rate Only
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold">
                            {li.totalSqFt}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                value={li.rate}
                                onChange={(e) =>
                                  updateLineItem(li.id, { rate: Number(e.target.value) })
                                }
                                className="w-16 rounded border border-slate-200 px-1.5 py-1 font-mono text-xs"
                              />
                              <select
                                value={li.rateBasis}
                                onChange={(e) =>
                                  updateLineItem(li.id, {
                                    rateBasis: e.target.value as RateBasis,
                                  })
                                }
                                className="rounded border border-slate-200 px-1.5 py-1 text-[11px]"
                              >
                                <option value="Monthly (30 Days)">Monthly (30D)</option>
                                <option value="Yearly">Yearly</option>
                                <option value="Per Day">Per Day</option>
                                <option value="Per Sq Ft">Per Sq Ft</option>
                              </select>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                            {isDisplay ? (
                              <div>
                                <div
                                  className={
                                    li.isManualAmount
                                      ? 'font-semibold text-blue-700'
                                      : undefined
                                  }
                                >
                                  ₹{li.monthlyRate30Days.toLocaleString('en-IN')}
                                </div>
                                {li.isManualAmount && (
                                  <div className="font-sans text-[10px] text-blue-600">
                                    Auto from Manual
                                  </div>
                                )}
                              </div>
                            ) : (
                              '-'
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {li.daysOfBooking || '-'}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <input
                                type="number"
                                disabled={!li.isManualAmount}
                                value={li.amount}
                                onChange={(e) =>
                                  updateLineItem(li.id, {
                                    amount: Number(e.target.value),
                                  })
                                }
                                className="w-24 rounded border border-slate-200 px-2 py-1 text-right font-mono text-xs font-semibold disabled:bg-slate-50"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateLineItem(li.id, {
                                    isManualAmount: !li.isManualAmount,
                                  })
                                }
                                className="rounded border border-slate-200 px-1.5 py-1 text-[10px] font-medium text-slate-600 hover:bg-slate-100"
                              >
                                {li.isManualAmount ? 'Manual' : 'Auto'}
                              </button>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setLineItems((prev) =>
                                  prev.filter((item) => item.id !== li.id)
                                )
                              }
                              className="text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Remarks, GST 18%, Totals & Submit */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="lg:col-span-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Notes / Remarks <span className="text-red-600">*</span>
                  </label>
                  <input
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    required
                    aria-required="true"
                    placeholder="Campaign remarks, illumination notes..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Billing Advice Notes (for Finance)
                  </label>
                  <input
                    value={billingAdviceNotes}
                    onChange={(e) => setBillingAdviceNotes(e.target.value)}
                    placeholder="PO ref, billing schedule..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="font-mono font-semibold tabular-nums">
                    ₹{subtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      checked={applyGst18}
                      onChange={(e) => setApplyGst18(e.target.checked)}
                    />
                    Add GST @ 18%
                  </label>
                  <span className="font-mono font-semibold tabular-nums">
                    ₹{gstAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                  <span>Total Amount</span>
                  <span className="font-mono tabular-nums text-blue-700">
                    ₹{totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              {editingBookingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingBookingId(null);
                    setLineItems([]);
                  }}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  submitBookingOrProposal(
                    tab === 'client-proposal' ? 'Proposal' : 'Booking',
                    false
                  )
                }
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() =>
                  submitBookingOrProposal(
                    tab === 'client-proposal' ? 'Proposal' : 'Booking',
                    true
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {tab === 'client-proposal'
                  ? 'Finalise & Confirm Proposal (Send to Operations*)'
                  : 'Finalise & Confirm Booking (Send to Operations)'}
              </button>
            </div>
          </div>

          {/* Saved Bookings & Proposals Ledger */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Confirmed Bookings & Client Proposals Register
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Ref No</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5">Client & Campaign</th>
                    <th className="px-3 py-2.5">Sites</th>
                    <th className="px-3 py-2.5 text-right">Total (Incl. GST)</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.bookings.map((b) => {
                    const isActiveConfirmed =
                      b.status === 'Confirmed' || b.status === 'Sent to Execution';
                    const isCancelled = b.status === 'Cancelled';
                    return (
                    <tr
                      key={b.id}
                      className={
                        isCancelled ? 'bg-red-50/30 hover:bg-red-50/50' : 'hover:bg-slate-50'
                      }
                    >
                      <td className="px-3 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {b.bookingNo}
                        {b.extendedTo && !isCancelled && (
                          <div className="text-[10px] font-normal text-emerald-700">
                            Ext to: {b.extendedTo}
                          </div>
                        )}
                        {b.cancelledDate && isCancelled && (
                          <div className="text-[10px] font-normal text-red-700">
                            Canc: {b.cancelledDate}
                          </div>
                        )}
                        {b.modifiedDate && (
                          <div className="text-[10px] font-normal text-amber-700">
                            Mod: {b.modifiedDate}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">{b.sourceType}</td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-slate-900">{b.clientName}</div>
                        <div className="text-[11px] text-slate-500">{b.campaignName}</div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] text-slate-600">
                        {b.lineItems
                          .map(
                            (l) =>
                              `${l.siteCode} (${
                                l.mountingOption === 'Mounting by Client'
                                  ? 'Client Mounting'
                                  : l.mountingOption === 'Mounting Not Applicable'
                                  ? 'Mounting N/A'
                                  : l.mountingOption === 'Flex Printing'
                                  ? 'Flex Printing'
                                  : 'BNAS Execution'
                              })`
                          )
                          .join(', ')}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums">
                        <div>₹{b.totalAmount.toLocaleString('en-IN')}</div>
                        {b.previousConfirmedAmount !== undefined && (
                          <div className="text-[10px] font-normal text-slate-500">
                            Prev Conf: ₹{b.previousConfirmedAmount.toLocaleString('en-IN')}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div
                          className={`font-semibold ${
                            isCancelled
                              ? 'text-red-700'
                              : b.status === 'Draft'
                              ? 'text-slate-600'
                              : 'text-blue-700'
                          }`}
                        >
                          {b.status}
                        </div>
                        {b.extensionCount && !isCancelled ? (
                          <div className="text-[10px] font-medium text-emerald-700">
                            Extended (×{b.extensionCount})
                          </div>
                        ) : null}
                        {isCancelled && b.cancellationReason ? (
                          <div
                            className="text-[10px] text-red-600 max-w-[150px] truncate"
                            title={b.cancellationReason}
                          >
                            {b.cancellationReason}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setViewingBooking(b)}
                            className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                          >
                            <Eye className="h-3 w-3" />
                            View
                          </button>
                          {isActiveConfirmed && (
                            <>
                              <button
                                type="button"
                                onClick={() => openExtendModal(b)}
                                className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                              >
                                <Calendar className="h-3 w-3" />
                                Extend
                              </button>
                              <button
                                type="button"
                                onClick={() => openCancelModal(b)}
                                className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                              >
                                <Ban className="h-3 w-3" />
                                Cancel Booking
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => exportBookingPdf(b)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900"
                          >
                            <Download className="h-3 w-3" />
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => exportBookingExcel(b)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900"
                          >
                            <FileSpreadsheet className="h-3 w-3" />
                            Excel
                          </button>
                          {!isCancelled && (
                            <button
                              type="button"
                              onClick={() => handleLoadForSuperAdminModify(b)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800"
                            >
                              <Lock className="h-3 w-3" />
                              Modify
                            </button>
                          )}
                          {!isCancelled && b.lineItems[0] && (
                            <button
                              type="button"
                              onClick={() => {
                                setReassignTarget({
                                  bookingId: b.id,
                                  lineItemId: b.lineItems[0].id,
                                  siteCode: b.lineItems[0].siteCode,
                                });
                                setReassignRemarks('');
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
                            >
                              <Send className="h-3 w-3" />
                              Re-assign Mounting
                            </button>
                          )}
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
      )}

      {/* TAB 2: Attached Billing Advice (Connected to Finance) */}
      {tab === 'billing-advice' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Attached Billing Advice (Synced with Finance Dashboard)
              </h2>
              <p className="text-xs text-slate-500">
                Upload PO / Mail confirmation attachments and export billing advice ledger
              </p>
            </div>
            <button
              type="button"
              onClick={() => exportBillingAdviceExcel(db.bookings)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export Excel
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Booking ID</th>
                  <th className="px-3 py-2.5">Name of Client</th>
                  <th className="px-3 py-2.5 text-right">Booking Amount</th>
                  <th className="px-3 py-2.5">Billing Mode</th>
                  <th className="px-3 py-2.5">Attached Details (Upload)</th>
                  <th className="px-3 py-2.5">Notes / Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="px-3 py-3 font-mono font-semibold text-slate-900">
                      {b.bookingNo}
                      {b.status === 'Cancelled' && (
                        <div className="text-[10px] font-semibold text-red-600">
                          Cancelled ({b.cancelledDate || '—'})
                        </div>
                      )}
                      {b.status !== 'Cancelled' && b.extendedTo && (
                        <div className="text-[10px] font-normal text-emerald-700">
                          Ext to: {b.extendedTo}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-900">
                      {b.clientName}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums">
                      ₹{b.totalAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-3">
                      <select
                        value={b.billingMode}
                        onChange={(e) =>
                          apiRequest(`/api/bookings/${b.id}/billing-advice`, 'PATCH', {
                            billingMode: e.target.value,
                            actor: currentUser.name,
                          })
                        }
                        className="rounded border border-slate-200 px-2 py-1 text-xs"
                      >
                        <option value="PO by Client">PO by Client</option>
                        <option value="Mail Confirmation">Mail Confirmation</option>
                        <option value="Verbal">Verbal</option>
                        <option value="Other Mode">Other Mode</option>
                      </select>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <span className="truncate max-w-[140px] font-mono text-[11px] text-slate-600">
                          {b.attachedDetailsName || 'No file'}
                        </span>
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-50">
                          <Upload className="h-3 w-3" />
                          Upload
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const reader = new FileReader();
                              reader.onload = () => {
                                apiRequest(
                                  `/api/bookings/${b.id}/billing-advice`,
                                  'PATCH',
                                  {
                                    attachedDetailsName: file.name,
                                    attachedDetailsDataUrl: reader.result,
                                    actor: currentUser.name,
                                  }
                                );
                              };
                              reader.readAsDataURL(file);
                            }}
                          />
                        </label>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {b.billingAdviceNotes || b.remarks || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Issue Purchase Order (PO) */}
      {tab === 'issue-po' && (
        <div className="space-y-6">
          {/* Flex Printing Jobs Assigned from Bookings / Proposals */}
          {(() => {
            const pendingFlexEntries = flexPrintingQueue.filter(
              (q) => !q.issuedPo && !q.issuedWo
            );
            const selectableEntries = flexPrintingQueue.filter(
              (q) => !q.issuedPo || !q.issuedWo
            );
            const selectedEntries = selectableEntries.filter((q) =>
              selectedFlexIds.includes(q.lineItem.id)
            );
            const selectedForPo = selectedEntries.filter((q) => !q.issuedPo);
            const selectedForWo = selectedEntries.filter((q) => !q.issuedWo);
            const allPendingSelected =
              pendingFlexEntries.length > 0 &&
              pendingFlexEntries.every((q) => selectedFlexIds.includes(q.lineItem.id));
            const getFlexEntryRate = (entry: (typeof flexPrintingQueue)[number]) => {
              const hasFixed = Number(entry.lineItem.flexPrintPoRate) > 0;
              if (hasFixed) return Number(entry.lineItem.flexPrintPoRate);
              const override = flexRowRates[entry.lineItem.id];
              return override !== undefined
                ? Number(override || 0)
                : Number(
                    entry.lineItem.rate > 0 &&
                      entry.lineItem.revenueHead === '2. Flex Printing'
                      ? entry.lineItem.rate
                      : 12
                  );
            };
            const selectedTotalSqFt = selectedEntries.reduce(
              (sum, e) => sum + e.lineItem.totalSqFt,
              0
            );
            const selectedTotalAmount = selectedEntries.reduce(
              (sum, e) => sum + Math.round(e.lineItem.totalSqFt * getFlexEntryRate(e)),
              0
            );

            const issueFlexDocumentForEntries = async (
              entries: (typeof flexPrintingQueue),
              docType: 'PO' | 'Work Order'
            ) => {
              const vendor = flexBatchVendor.trim();
              if (!vendor) {
                setNotice(
                  `Please enter or select a Flex Printer / Vendor Name before generating ${docType === 'Work Order' ? 'Work Order' : 'Printing PO'}.`
                );
                return;
              }
              if (entries.length === 0) {
                setNotice(
                  `Please select at least one site that needs a ${docType === 'Work Order' ? 'Work Order' : 'PO'}.`
                );
                return;
              }
              const items: PurchaseOrderLineItem[] = entries.map((entry) => {
                const hasFixed = Number(entry.lineItem.flexPrintPoRate) > 0;
                const effRate = getFlexEntryRate(entry);
                return {
                  siteId: entry.lineItem.siteId,
                  siteCode: entry.lineItem.siteCode,
                  siteLocation: entry.lineItem.siteLocation,
                  totalSqFt: entry.lineItem.totalSqFt,
                  rate: effRate,
                  amount: Math.round(entry.lineItem.totalSqFt * effRate),
                  isFixedRate: hasFixed,
                };
              });
              const combinedSqFt = items.reduce((s, i) => s + i.totalSqFt, 0);
              const combinedAmount = items.reduce((s, i) => s + i.amount, 0);
              const avgRate =
                combinedSqFt > 0
                  ? Math.round((combinedAmount / combinedSqFt) * 100) / 100
                  : 0;
              const siteCodeSummary = items.map((i) => i.siteCode).join(', ');
              const bookingNos = Array.from(
                new Set(entries.map((e) => e.booking.bookingNo))
              );
              const lineItemIds = entries.map((e) => e.lineItem.id);
              const campaignSummary = Array.from(
                new Set(entries.map((e) => e.booking.campaignName).filter(Boolean))
              ).join(', ');

              const po = (await apiRequest('/api/purchase-orders', 'POST', {
                department: 'Marketing',
                poCategory: 'Flex Printing',
                documentType: docType,
                vendorOrWorkerName: vendor,
                siteId: items[0].siteId,
                siteCode: siteCodeSummary,
                items,
                linkedBookingNos: bookingNos,
                linkedLineItemIds: lineItemIds,
                campaignName: campaignSummary || poCampaign,
                totalSqFt: combinedSqFt,
                rate: avgRate,
                amount: combinedAmount,
                description: `Flex Printing ${docType} for ${items.length} site(s): ${siteCodeSummary} (${bookingNos.join(', ')})`,
                createdBy: currentUser.name,
              })) as { poNumber: string };

              setSelectedFlexIds((prev) =>
                prev.filter((id) => !lineItemIds.includes(id))
              );
              setNotice(
                `Flex Printing ${docType} ${po.poNumber} generated for ${vendor} covering ${items.length} site(s) (${siteCodeSummary}) — ₹${combinedAmount.toLocaleString('en-IN')}.`
              );
            };

            return (
              <div className="rounded-xl border border-indigo-200 bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Flex Printing Jobs (From Booking — Multi-Site PO / Work Order to One Vendor)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Select multiple different site codes, choose one Printer / Vendor, and generate either one combined PO or one combined Work Order
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-indigo-700 tabular-nums">
                    {pendingFlexEntries.length} Pending · {flexPrintingQueue.length} Total
                  </span>
                </div>

                {flexPrintingQueue.length > 0 && (
                  <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-indigo-100 bg-indigo-50/50 p-3">
                    <div className="flex flex-wrap items-end gap-3 flex-1 min-w-[240px]">
                      <div className="flex-1 min-w-[220px] max-w-sm">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          Flex Printer / Vendor Name (For Selected Site(s) PO / Work Order) *
                        </label>
                        <input
                          list="flex-printer-vendor-list"
                          value={flexBatchVendor}
                          onChange={(e) => setFlexBatchVendor(e.target.value)}
                          placeholder="Select or type printer / vendor name..."
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        />
                        <datalist id="flex-printer-vendor-list">
                          {flexVendorSuggestions.map((v) => (
                            <option key={v} value={v} />
                          ))}
                        </datalist>
                      </div>
                      {selectedEntries.length > 0 && (
                        <div className="text-xs text-slate-700 pb-1 font-mono tabular-nums">
                          Selected:{' '}
                          <strong className="text-indigo-800">
                            {selectedEntries.length} site(s)
                          </strong>{' '}
                          · {selectedTotalSqFt.toLocaleString('en-IN')} Sq Ft ·{' '}
                          <strong className="text-slate-900">
                            ₹{selectedTotalAmount.toLocaleString('en-IN')}
                          </strong>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {selectedEntries.length > 0 && (
                        <>
                          {selectedForPo.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                issueFlexDocumentForEntries(selectedForPo, 'PO')
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 whitespace-nowrap shrink-0"
                            >
                              <Send className="h-3.5 w-3.5" />
                              Issue Combined PO ({selectedForPo.length} Site
                              {selectedForPo.length > 1 ? 's' : ''})
                            </button>
                          )}
                          {selectedForWo.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                issueFlexDocumentForEntries(
                                  selectedForWo,
                                  'Work Order'
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Generate One Work Order ({selectedForWo.length} Site
                              {selectedForWo.length > 1 ? 's' : ''})
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setPoCategory('Flex Printing');
                              setPoDocType(
                                selectedForWo.length > 0 && selectedForPo.length === 0
                                  ? 'Work Order'
                                  : 'PO'
                              );
                              if (flexBatchVendor.trim()) {
                                setPoVendor(flexBatchVendor.trim());
                              }
                              if (selectedEntries[0]) {
                                setPoCampaign(selectedEntries[0].booking.campaignName);
                              }
                              setPoLineItems(
                                selectedEntries.map((entry) => {
                                  const hasFixed =
                                    Number(entry.lineItem.flexPrintPoRate) > 0;
                                  const effRate = getFlexEntryRate(entry);
                                  return {
                                    siteId: entry.lineItem.siteId,
                                    siteCode: entry.lineItem.siteCode,
                                    siteLocation: entry.lineItem.siteLocation,
                                    totalSqFt: entry.lineItem.totalSqFt,
                                    rate: effRate,
                                    amount: Math.round(
                                      entry.lineItem.totalSqFt * effRate
                                    ),
                                    isFixedRate: hasFixed,
                                  };
                                })
                              );
                              setPoLinkedLineItemIds(
                                selectedEntries.map((e) => e.lineItem.id)
                              );
                              setPoLinkedBookingNos(
                                Array.from(
                                  new Set(
                                    selectedEntries.map((e) => e.booking.bookingNo)
                                  )
                                )
                              );
                              setNotice(
                                `Loaded ${selectedEntries.length} selected Flex Printing site(s) into lower form.`
                              );
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 whitespace-nowrap shrink-0"
                          >
                            Load Selected to Form
                          </button>
                        </>
                      )}
                      {pendingFlexEntries.length > 0 && selectedEntries.length === 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedFlexIds(
                              pendingFlexEntries.map((p) => p.lineItem.id)
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 whitespace-nowrap shrink-0"
                        >
                          Select All Pending ({pendingFlexEntries.length})
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {flexPrintingQueue.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-xs text-slate-500">
                    No sites currently assigned as <strong>4. Flex Printing</strong> in Bookings or Client Proposals. Select <strong>4. Flex Printing</strong> under <strong>Job Assign for Execution</strong> when creating a booking to see them here.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2 w-8 text-center">
                            <input
                              type="checkbox"
                              checked={allPendingSelected}
                              disabled={pendingFlexEntries.length === 0}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedFlexIds(
                                    pendingFlexEntries.map((p) => p.lineItem.id)
                                  );
                                } else {
                                  setSelectedFlexIds([]);
                                }
                              }}
                              title="Select all pending Flex Printing sites"
                              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-700"
                            />
                          </th>
                          <th className="px-3 py-2">Booking Ref</th>
                          <th className="px-3 py-2">Client &amp; Campaign</th>
                          <th className="px-3 py-2">Site Code</th>
                          <th className="px-3 py-2">Location</th>
                          <th className="px-3 py-2 text-right">Sq Ft</th>
                          <th className="px-3 py-2 text-right">Rate (Fixed / Sq Ft)</th>
                          <th className="px-3 py-2 text-right">Amount (INR)</th>
                          <th className="px-3 py-2">PO / Work Order No &amp; Date</th>
                          <th className="px-3 py-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {flexPrintingQueue.map(
                          ({ booking, lineItem, issuedPo, issuedWo }) => {
                            const hasFixedFlex = Number(lineItem.flexPrintPoRate) > 0;
                            const refDoc = issuedPo || issuedWo;
                            const issuedItem = refDoc?.items?.find(
                              (i) => i.siteId === lineItem.siteId
                            );
                            const effRate = refDoc
                              ? issuedItem?.rate ??
                                (hasFixedFlex
                                  ? Number(lineItem.flexPrintPoRate)
                                  : refDoc.rate ?? 12)
                              : getFlexEntryRate({
                                  booking,
                                  lineItem,
                                  issuedPo,
                                  issuedWo,
                                });
                            const rowAmount = refDoc
                              ? issuedItem?.amount ??
                                Math.round(lineItem.totalSqFt * effRate)
                              : Math.round(lineItem.totalSqFt * effRate);
                            const isChecked = selectedFlexIds.includes(lineItem.id);
                            const poDate = issuedPo
                              ? (issuedPo.createdAt || '').slice(0, 10) || '—'
                              : '';
                            const woDate = issuedWo
                              ? (issuedWo.createdAt || '').slice(0, 10) || '—'
                              : '';
                            const bothDone = Boolean(issuedPo && issuedWo);

                            return (
                              <tr
                                key={`${booking.id}-${lineItem.id}`}
                                className={
                                  isChecked
                                    ? 'bg-indigo-50/40 hover:bg-indigo-50/60'
                                    : 'hover:bg-slate-50'
                                }
                              >
                                <td className="px-3 py-2.5 text-center">
                                  {bothDone ? (
                                    <CheckCircle2 className="mx-auto h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={(e) => {
                                        setSelectedFlexIds((prev) =>
                                          e.target.checked
                                            ? [...prev, lineItem.id]
                                            : prev.filter((id) => id !== lineItem.id)
                                        );
                                      }}
                                      title={
                                        issuedPo && !issuedWo
                                          ? 'Select to generate combined Work Order'
                                          : !issuedPo && issuedWo
                                          ? 'Select to issue combined PO'
                                          : 'Select site for combined PO or Work Order'
                                      }
                                      className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-700"
                                    />
                                  )}
                                </td>
                                <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                                  {booking.bookingNo}
                                  <div className="text-[10px] font-normal text-slate-500">
                                    {booking.sourceType} · {booking.status}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5">
                                  <div className="font-medium text-slate-900">
                                    {booking.clientName}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {booking.campaignName}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 font-mono font-semibold text-indigo-700 whitespace-nowrap">
                                  {lineItem.siteCode}
                                </td>
                                <td className="px-3 py-2.5 text-slate-600">
                                  {lineItem.siteLocation}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold">
                                  {lineItem.totalSqFt}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                                  {refDoc || hasFixedFlex ? (
                                    <div>
                                      <span className="font-semibold text-indigo-700">
                                        ₹{effRate}/Sq Ft
                                      </span>
                                      <div className="text-[10px] font-sans font-semibold text-indigo-600">
                                        {hasFixedFlex ? 'Fixed at Booking' : 'Doc Rate'}
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="inline-flex items-center justify-end gap-1">
                                      <span className="text-slate-400">₹</span>
                                      <input
                                        type="number"
                                        min="0"
                                        step="0.5"
                                        value={
                                          flexRowRates[lineItem.id] ?? String(effRate)
                                        }
                                        onChange={(e) =>
                                          setFlexRowRates((prev) => ({
                                            ...prev,
                                            [lineItem.id]: e.target.value,
                                          }))
                                        }
                                        className="w-16 rounded border border-slate-200 px-1.5 py-1 text-right font-mono text-xs"
                                      />
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                                  ₹{rowAmount.toLocaleString('en-IN')}
                                </td>
                                <td className="px-3 py-2.5 text-[11px] whitespace-nowrap">
                                  {!issuedPo && !issuedWo ? (
                                    <span className="font-mono font-semibold text-amber-700">
                                      Pending PO / WO
                                    </span>
                                  ) : (
                                    <div className="space-y-1">
                                      {issuedPo && (
                                        <div>
                                          <div className="font-mono font-semibold text-emerald-700">
                                            PO: {issuedPo.poNumber}
                                          </div>
                                          <div className="font-mono text-[10px] text-slate-600">
                                            Date: {poDate} · {issuedPo.vendorOrWorkerName}
                                          </div>
                                        </div>
                                      )}
                                      {issuedWo && (
                                        <div>
                                          <div className="font-mono font-semibold text-indigo-700">
                                            WO: {issuedWo.poNumber}
                                          </div>
                                          <div className="font-mono text-[10px] text-slate-600">
                                            Date: {woDate} · {issuedWo.vendorOrWorkerName}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 text-right whitespace-nowrap">
                                  <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                    {issuedPo ? (
                                      <button
                                        type="button"
                                        onClick={() => exportPurchaseOrderPdf(issuedPo)}
                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 whitespace-nowrap"
                                      >
                                        <FileText className="h-3 w-3" />
                                        PO PDF
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          issueFlexDocumentForEntries(
                                            [{ booking, lineItem, issuedPo, issuedWo }],
                                            'PO'
                                          )
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 px-2 py-1 text-xs font-semibold text-white hover:bg-indigo-800 whitespace-nowrap"
                                      >
                                        <Send className="h-3 w-3" />
                                        Issue PO
                                      </button>
                                    )}
                                    {issuedWo ? (
                                      <button
                                        type="button"
                                        onClick={() => exportPurchaseOrderPdf(issuedWo)}
                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-900 hover:bg-slate-50 whitespace-nowrap"
                                      >
                                        <FileText className="h-3 w-3" />
                                        WO PDF
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          issueFlexDocumentForEntries(
                                            [{ booking, lineItem, issuedPo, issuedWo }],
                                            'Work Order'
                                          )
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2 py-1 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                                      >
                                        <FileText className="h-3 w-3" />
                                        Work Order
                                      </button>
                                    )}
                                    {(!issuedPo || !issuedWo) && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setPoCategory('Flex Printing');
                                          setPoSiteId(lineItem.siteId);
                                          setPoCampaign(booking.campaignName);
                                          if (flexBatchVendor.trim()) {
                                            setPoVendor(flexBatchVendor.trim());
                                          }
                                          setPoRate(String(effRate));
                                          setPoLineItems((prev) =>
                                            prev.some((x) => x.siteId === lineItem.siteId)
                                              ? prev
                                              : [
                                                  ...prev,
                                                  {
                                                    siteId: lineItem.siteId,
                                                    siteCode: lineItem.siteCode,
                                                    siteLocation: lineItem.siteLocation,
                                                    totalSqFt: lineItem.totalSqFt,
                                                    rate: effRate,
                                                    amount: rowAmount,
                                                    isFixedRate: hasFixedFlex,
                                                  },
                                                ]
                                          );
                                          setPoLinkedLineItemIds((prev) =>
                                            prev.includes(lineItem.id)
                                              ? prev
                                              : [...prev, lineItem.id]
                                          );
                                          setPoLinkedBookingNos((prev) =>
                                            prev.includes(booking.bookingNo)
                                              ? prev
                                              : [...prev, booking.bookingNo]
                                          );
                                          setNotice(
                                            `Added ${lineItem.siteCode} (${booking.bookingNo}) to lower PO / Work Order form.`
                                          );
                                        }}
                                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 whitespace-nowrap"
                                      >
                                        + Form
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          }
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })()}

          {/* All HIRED Sites for Marketing Hired Inventory PO */}
          <div className="rounded-xl border border-blue-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  All HIRED Hoarding Sites (For Hired Inventory Marketing PO)
                </h2>
                <p className="text-xs text-slate-500">
                  Shows every HIRED site with its fixed rate, calculated PO amount, direct Issue PO button, and issued PO No &amp; Date
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                {hiredSitesQueue.length} HIRED Site(s)
              </span>
            </div>

            {hiredSitesQueue.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-xs text-slate-500">
                No sites with Ownership <strong>HIRED</strong> found in Inventory Master.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">SL</th>
                      <th className="px-3 py-2">Site Code</th>
                      <th className="px-3 py-2">Location &amp; Zone</th>
                      <th className="px-3 py-2">Hired Agency Name (Master)</th>
                      <th className="px-3 py-2 text-right">Sq Ft</th>
                      <th className="px-3 py-2 text-right">Rate (Fixed / Sq Ft)</th>
                      <th className="px-3 py-2 text-right">Amount (INR)</th>
                      <th className="px-3 py-2">PO No &amp; Date</th>
                      <th className="px-3 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {hiredSitesQueue.map(
                      ({ site, latestPo, latestBooking, latestLineItem, fixedHiredRate }, idx) => {
                        const effectiveRate = latestPo
                          ? latestPo.rate ?? fixedHiredRate ?? site.defaultRatePerSqFt ?? 65
                          : fixedHiredRate
                          ? Number(fixedHiredRate)
                          : Number(
                              hiredRowRates[site.id] ?? site.defaultRatePerSqFt ?? 65
                            );
                        const pFrom = latestLineItem?.periodFrom || poFrom;
                        const pTo = latestLineItem?.periodTo || poTo;
                        const days = calcDaysBetween(pFrom, pTo) || 30;
                        const computedAmount = latestPo
                          ? latestPo.amount
                          : Math.round((site.totalSqFt * effectiveRate * days) / 30);
                        const poDate = latestPo
                          ? (latestPo.createdAt || '').slice(0, 10) || '—'
                          : '';
                        const effectiveVendor = (
                          site.hiredAgencyName ||
                          hiredRowVendors[site.id] ||
                          ''
                        ).trim();

                        return (
                          <tr key={site.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2.5 font-mono text-slate-500 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2.5 font-mono font-semibold text-blue-700 whitespace-nowrap">
                              {site.code}
                              <div className="text-[10px] font-normal text-slate-500">
                                {site.inventoryStatus || 'Active'} · {site.status}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-medium text-slate-900">
                                {site.location}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {site.zone}, {site.state}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 font-medium text-slate-900">
                              {site.hiredAgencyName ? (
                                site.hiredAgencyName
                              ) : (
                                <input
                                  type="text"
                                  value={hiredRowVendors[site.id] ?? ''}
                                  onChange={(e) =>
                                    setHiredRowVendors((prev) => ({
                                      ...prev,
                                      [site.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Enter agency name..."
                                  className="w-40 rounded border border-slate-200 px-2 py-1 text-xs"
                                />
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold">
                              {site.totalSqFt}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                              {latestPo || fixedHiredRate ? (
                                <div>
                                  <span className="font-semibold text-blue-700">
                                    ₹{effectiveRate}/Sq Ft
                                  </span>
                                  <div className="text-[10px] font-sans font-semibold text-blue-600">
                                    {fixedHiredRate ? 'Fixed at Booking' : 'PO Rate'}
                                  </div>
                                </div>
                              ) : (
                                <div className="inline-flex items-center justify-end gap-1">
                                  <span className="text-slate-400">₹</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.5"
                                    value={
                                      hiredRowRates[site.id] ??
                                      String(site.defaultRatePerSqFt || 65)
                                    }
                                    onChange={(e) =>
                                      setHiredRowRates((prev) => ({
                                        ...prev,
                                        [site.id]: e.target.value,
                                      }))
                                    }
                                    className="w-16 rounded border border-slate-200 px-1.5 py-1 text-right font-mono text-xs"
                                  />
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                              <div className="font-semibold text-slate-900">
                                ₹{computedAmount.toLocaleString('en-IN')}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {latestPo?.periodFrom && latestPo?.periodTo
                                  ? `${latestPo.periodFrom} → ${latestPo.periodTo}`
                                  : `${days} Days`}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-[11px] whitespace-nowrap">
                              {latestPo ? (
                                <div className="space-y-0.5">
                                  <div className="font-mono font-semibold text-emerald-700">
                                    {latestPo.poNumber}
                                  </div>
                                  <div className="font-mono text-slate-700">
                                    Date: {poDate}
                                  </div>
                                  {latestBooking && (
                                    <div className="text-[10px] text-slate-500">
                                      Bkg: {latestBooking.bookingNo}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div>
                                  <div className="font-mono font-semibold text-amber-700">
                                    Pending Hired PO
                                  </div>
                                  {latestBooking && (
                                    <div className="text-[10px] text-slate-500">
                                      Bkg: {latestBooking.bookingNo} ({latestBooking.clientName})
                                    </div>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              {latestPo ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => exportPurchaseOrderPdf(latestPo)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 whitespace-nowrap"
                                  >
                                    <FileText className="h-3 w-3" />
                                    Export PDF
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const nextRate =
                                        fixedHiredRate || site.defaultRatePerSqFt || 65;
                                      setPoCategory('Hired Inventory');
                                      setPoSiteId(site.id);
                                      setPoVendor(site.hiredAgencyName || effectiveVendor);
                                      setPoLineItems([]);
                                      if (latestBooking) {
                                        setPoCampaign(latestBooking.campaignName);
                                      }
                                      if (latestLineItem?.periodFrom) {
                                        setPoFrom(latestLineItem.periodFrom);
                                      }
                                      if (latestLineItem?.periodTo) {
                                        setPoTo(latestLineItem.periodTo);
                                      }
                                      setPoFixedHiredRate(fixedHiredRate || null);
                                      setPoRate(String(nextRate));
                                      setNotice(
                                        `Loaded ${site.code} into lower PO form for issuing an additional PO.`
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                                  >
                                    + New PO
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (!effectiveVendor) {
                                        setNotice(
                                          `Please enter Hired Agency / Vendor Name for ${site.code} before issuing PO.`
                                        );
                                        return;
                                      }
                                      if (!effectiveRate || effectiveRate <= 0) {
                                        setNotice(
                                          `Please enter a valid Rate per Sq Ft for ${site.code}.`
                                        );
                                        return;
                                      }
                                      const po = (await apiRequest(
                                        '/api/purchase-orders',
                                        'POST',
                                        {
                                          department: 'Marketing',
                                          poCategory: 'Hired Inventory',
                                          vendorOrWorkerName: effectiveVendor,
                                          siteId: site.id,
                                          siteCode: site.code,
                                          campaignName:
                                            latestBooking?.campaignName || poCampaign,
                                          periodFrom: pFrom,
                                          periodTo: pTo,
                                          totalSqFt: site.totalSqFt,
                                          rate: effectiveRate,
                                          amount: computedAmount,
                                          description: latestBooking
                                            ? `Hired Inventory PO for ${site.code} (${latestBooking.bookingNo})`
                                            : `Hired Inventory PO for ${site.code}`,
                                          createdBy: currentUser.name,
                                        }
                                      )) as { poNumber: string };
                                      setNotice(
                                        `Hired Inventory PO ${po.poNumber} issued for ${site.code} (${effectiveVendor}) — ₹${computedAmount.toLocaleString('en-IN')}.`
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                                  >
                                    <Send className="h-3 w-3" />
                                    Issue PO
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPoCategory('Hired Inventory');
                                      setPoSiteId(site.id);
                                      setPoVendor(effectiveVendor);
                                      setPoLineItems([]);
                                      if (latestBooking) {
                                        setPoCampaign(latestBooking.campaignName);
                                      }
                                      setPoFrom(pFrom);
                                      setPoTo(pTo);
                                      setPoFixedHiredRate(fixedHiredRate || null);
                                      setPoRate(String(effectiveRate));
                                      setNotice(
                                        `Loaded HIRED site ${site.code} into lower PO form.`
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                                  >
                                    Form
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            <form
              onSubmit={handleIssueMarketingPO}
              className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
            >
              <h2 className="font-display text-base font-bold text-slate-900">
                Issue Purchase Order (PO)
              </h2>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  PO Type
                </label>
                <select
                  value={poCategory}
                  onChange={(e) => {
                    const next = e.target.value as
                      | 'Hired Inventory'
                      | 'Flex Printing'
                      | 'Flex Other';
                    setPoCategory(next);
                    if (next !== 'Flex Printing') {
                      setPoDocType('PO');
                    }
                    if (next === 'Hired Inventory') {
                      const current = db.inventory.find((s) => s.id === poSiteId);
                      if (!current || current.ownership !== 'HIRED') {
                        const firstHired = db.inventory.find(
                          (s) => s.ownership === 'HIRED'
                        );
                        if (firstHired) setPoSiteId(firstHired.id);
                      }
                    } else {
                      setPoVendor('');
                      if (next === 'Flex Printing' && poRate === '65') {
                        setPoRate('12');
                      }
                    }
                    if (next !== 'Flex Printing') {
                      setPoLineItems([]);
                      setPoLinkedLineItemIds([]);
                      setPoLinkedBookingNos([]);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="Hired Inventory">For Hired Inventory</option>
                  <option value="Flex Printing">For Flex Printing</option>
                  <option value="Flex Other">For Flex Other</option>
                </select>
              </div>
              {poCategory === 'Flex Printing' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Document Type (For Multi-Site Vendor Order)
                  </label>
                  <select
                    value={poDocType}
                    onChange={(e) =>
                      setPoDocType(e.target.value as 'PO' | 'Work Order')
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold"
                  >
                    <option value="PO">Purchase Order (PO)</option>
                    <option value="Work Order">Work Order (WO)</option>
                  </select>
                </div>
              )}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="block text-xs font-medium text-slate-700">
                  {poCategory === 'Hired Inventory'
                    ? 'Hired Agency / Vendor Name *'
                    : 'Vendor / Printer Name *'}
                </label>
                {poCategory === 'Hired Inventory' && poVendor && (
                  <span className="text-[10px] font-semibold text-blue-700">
                    Auto-filled from Inventory Master
                  </span>
                )}
              </div>
              <input
                required
                value={poVendor}
                onChange={(e) => setPoVendor(e.target.value)}
                placeholder={
                  poCategory === 'Hired Inventory'
                    ? 'Auto-fills when a HIRED site is selected...'
                    : 'Assam Digital Graphics / Flex Printer'
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {poCategory === 'Flex Printing'
                  ? 'Select & Add Hoarding Sites (Multi-Site)'
                  : 'Inventory Selection'}
              </label>
              <div className="flex gap-2">
                <select
                  value={poSiteId}
                  onChange={(e) => setPoSiteId(e.target.value)}
                  className="flex-1 min-w-0 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  {db.inventory.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code}
                      {s.ownership === 'HIRED'
                        ? ` [HIRED · ${s.hiredAgencyName || 'Unassigned'}]`
                        : ''}{' '}
                      — {s.location} ({s.totalSqFt} Sq Ft)
                    </option>
                  ))}
                </select>
                {poCategory === 'Flex Printing' && (
                  <button
                    type="button"
                    onClick={handleAddFlexPoSite}
                    className="inline-flex items-center gap-1 rounded-lg border border-blue-700 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Site
                  </button>
                )}
              </div>
            </div>

            {poCategory === 'Flex Printing' && poLineItems.length > 0 && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                  <span>Added Sites for Flex Printing ({poLineItems.length})</span>
                  <span className="font-mono tabular-nums text-blue-700">
                    {poLineItems
                      .reduce((s, i) => s + i.totalSqFt, 0)
                      .toLocaleString('en-IN')}{' '}
                    Sq Ft · ₹
                    {poLineItems
                      .reduce((s, i) => s + i.amount, 0)
                      .toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-200 bg-white rounded border border-slate-200">
                  {poLineItems.map((item) => (
                    <div
                      key={item.siteId}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-mono font-semibold text-slate-900">
                          {item.siteCode}{' '}
                          <span className="font-normal text-slate-500">
                            ({item.totalSqFt} Sq Ft)
                          </span>
                        </div>
                        <div className="truncate text-[11px] text-slate-500">
                          {item.siteLocation}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] text-slate-400">₹</span>
                        <input
                          type="number"
                          readOnly={Boolean(item.isFixedRate)}
                          value={item.rate}
                          onChange={(e) => {
                            if (item.isFixedRate) return;
                            const nextRate = Number(e.target.value || 0);
                            setPoLineItems((prev) =>
                              prev.map((x) =>
                                x.siteId === item.siteId
                                  ? {
                                      ...x,
                                      rate: nextRate,
                                      amount: Math.round(x.totalSqFt * nextRate),
                                    }
                                  : x
                              )
                            );
                          }}
                          className={`w-16 rounded border px-1.5 py-1 font-mono text-xs text-right ${
                            item.isFixedRate
                              ? 'border-indigo-200 bg-indigo-50 text-indigo-800 font-semibold'
                              : 'border-slate-200'
                          }`}
                          title={
                            item.isFixedRate
                              ? 'Fixed PO Rate from Booking'
                              : 'Rate per Sq. Ft.'
                          }
                        />
                        {item.isFixedRate && (
                          <span className="text-[10px] font-semibold text-indigo-700">
                            Fixed
                          </span>
                        )}
                        <span className="w-20 text-right font-mono font-semibold tabular-nums text-slate-900">
                          ₹{item.amount.toLocaleString('en-IN')}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPoLineItems((prev) =>
                              prev.filter((x) => x.siteId !== item.siteId)
                            )
                          }
                          className="p-1 text-slate-400 hover:text-red-600"
                          title="Remove site"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {poCategory === 'Hired Inventory' ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Period From
                  </label>
                  <input
                    type="date"
                    value={poFrom}
                    onChange={(e) => setPoFrom(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Period To
                  </label>
                  <input
                    type="date"
                    value={poTo}
                    onChange={(e) => setPoTo(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Campaign Details
                </label>
                <select
                  value={poCampaign}
                  onChange={(e) => setPoCampaign(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  {db.masters.campaigns.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="block text-xs font-medium text-slate-700">
                  {poCategory === 'Flex Printing'
                    ? 'Default Rate per Sq. Ft. (INR) for Added Sites'
                    : 'Rate per Sq. Ft. (INR)'}
                </label>
                {poCategory === 'Hired Inventory' && poFixedHiredRate !== null && (
                  <span className="text-[10px] font-semibold text-blue-700">
                    Fixed at Booking (₹{poFixedHiredRate}/Sq Ft)
                  </span>
                )}
              </div>
              <input
                type="number"
                required
                readOnly={poCategory === 'Hired Inventory' && poFixedHiredRate !== null}
                value={poRate}
                onChange={(e) => {
                  if (poCategory === 'Hired Inventory' && poFixedHiredRate !== null) return;
                  setPoRate(e.target.value);
                }}
                className={`w-full rounded-lg border px-3 py-2 font-mono text-xs ${
                  poCategory === 'Hired Inventory' && poFixedHiredRate !== null
                    ? 'border-blue-200 bg-blue-50/50 font-semibold text-blue-900'
                    : 'border-slate-200'
                }`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Job Description
              </label>
              <input
                value={poDesc}
                onChange={(e) => setPoDesc(e.target.value)}
                placeholder="Specifications, media GSM, timeline..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              {poCategory === 'Flex Printing' && poDocType === 'Work Order'
                ? 'Generate Marketing Work Order'
                : 'Generate Marketing Purchase Order'}
            </button>
          </form>

          <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Issued Marketing POs &amp; Work Orders (Export PDF)
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">PO / WO Number &amp; Date</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5">Vendor &amp; Site(s)</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                    <th className="px-3 py-2.5 text-right">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.purchaseOrders
                    .filter((p) => p.department === 'Marketing')
                    .map((po) => {
                      const isWo =
                        po.documentType === 'Work Order' ||
                        po.poNumber.includes('-WO-');
                      return (
                      <tr key={po.id} className="hover:bg-slate-50">
                        <td className="px-3 py-3 font-mono whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            {po.poNumber}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {(po.createdAt || '').slice(0, 10) || '—'}
                          </div>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <div>{po.poCategory}</div>
                          <div
                            className={`text-[10px] font-semibold ${
                              isWo ? 'text-indigo-700' : 'text-slate-500'
                            }`}
                          >
                            {isWo ? 'Work Order' : 'Purchase Order'}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-slate-900">
                            {po.vendorOrWorkerName}
                          </div>
                          {po.items && po.items.length > 0 ? (
                            <div className="text-[11px] text-slate-500">
                              <span className="font-mono">
                                {po.items.map((i) => i.siteCode).join(', ')}
                              </span>{' '}
                              · {po.items.length} site(s) ·{' '}
                              {(
                                po.totalSqFt ||
                                po.items.reduce((s, i) => s + i.totalSqFt, 0)
                              ).toLocaleString('en-IN')}{' '}
                              Sq Ft
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-500">
                              {po.siteCode} · {po.totalSqFt} Sq Ft @ ₹{po.rate}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                          ₹{po.amount.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => exportPurchaseOrderPdf(po)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 whitespace-nowrap shrink-0"
                          >
                            <FileText className="h-3 w-3" />
                            Export PDF
                          </button>
                        </td>
                      </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        </div>
      )}

      {/* TAB 4: PPT Presentation Proposal */}
      {tab === 'ppt-proposal' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  PPT Presentation Proposal Builder
                </h2>
                <p className="text-xs text-slate-500">
                  Official BNAS 4:3 Media Proposal deck (Cover, Zone Chapters, Hero + Inset Site Photos &amp; Thank You slide) — preview live or export as .PPTX / .PDF / Excel
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={pptItems.length === 0}
                  onClick={() => {
                    if (pptItems.length === 0) return;
                    setPreviewingPpt({
                      id: 'draft-preview',
                      title: pptTitle || 'MEDIA PROPOSAL',
                      clientName: pptClient || 'Valued Client',
                      items: pptItems,
                      createdAt: new Date().toISOString(),
                      createdBy: currentUser.name,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Eye className="h-3.5 w-3.5 text-blue-700" />
                  Preview Slides
                </button>
                <button
                  type="button"
                  disabled={pptItems.length === 0}
                  onClick={async () => {
                    if (pptItems.length === 0) return;
                    const saved = await apiRequest('/api/ppt-proposals', 'POST', {
                      title: pptTitle || 'MEDIA PROPOSAL',
                      clientName: pptClient,
                      items: pptItems,
                      createdBy: currentUser.name,
                    });
                    await exportPPTProposal(saved as PPTProposalRecord, db.inventory);
                    setNotice('BNAS Media Proposal exported (.pptx) and saved.');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Presentation className="h-3.5 w-3.5" />
                  Finalise PPT &amp; Export
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Proposal Deck Title
                </label>
                <input
                  value={pptTitle}
                  onChange={(e) => setPptTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Client Name
                </label>
                <input
                  value={pptClient}
                  onChange={(e) => setPptClient(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Search Inventory Sites
                </label>
                <input
                  value={pptSearch}
                  onChange={(e) => setPptSearch(e.target.value)}
                  placeholder="Search code or zone..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex max-h-32 flex-wrap gap-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3">
              {db.inventory
                .filter(
                  (s) =>
                    !pptSearch ||
                    s.code.toLowerCase().includes(pptSearch.toLowerCase()) ||
                    s.location.toLowerCase().includes(pptSearch.toLowerCase())
                )
                .map((s) => {
                  const ownTheme = getOwnershipTheme(s.ownership);
                  return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      if (pptItems.some((i) => i.siteId === s.id)) return;
                      setPptItems((prev) => [
                        ...prev,
                        {
                          siteId: s.id,
                          siteCode: s.code,
                          location: s.location,
                          dimensions: `${s.widthFt}ft × ${s.heightFt}ft`,
                          totalSqFt: s.totalSqFt,
                          primaryPhotoKey: 'gpsLongView',
                          secondaryPhotoKey: 'normalShortView',
                        },
                      ]);
                    }}
                    className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs transition-colors ${ownTheme.pickerClass}`}
                  >
                    <Plus className="h-3 w-3" />
                    <span className="font-mono font-semibold">{s.code}</span>
                    <span className={`text-[10px] font-semibold ${ownTheme.textClass}`}>
                      {s.ownership}
                    </span>
                    <span className="text-slate-600">· {s.zone}</span>
                  </button>
                  );
                })}
            </div>

            {pptItems.length > 0 && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {pptItems.map((it, idx) => {
                  const site = db.inventory.find((s) => s.id === it.siteId);
                  const cardTheme = getOwnershipTheme(site?.ownership);
                  return (
                    <div
                      key={it.siteId}
                      className={`rounded-lg border p-4 space-y-3 ${cardTheme.cardClass}`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-mono text-xs font-bold text-slate-900">
                            {it.siteCode}
                            {site?.ownership && (
                              <span className={`ml-1.5 text-[10px] font-semibold ${cardTheme.textClass}`}>
                                [{site.ownership}]
                              </span>
                            )}{' '}
                            · {it.dimensions} ({it.totalSqFt} Sq Ft)
                          </p>
                          <p className="text-xs text-slate-700">{it.location}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPptItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-600">
                            Primary Photo
                          </label>
                          <select
                            value={it.primaryPhotoKey}
                            onChange={(e) => {
                              const val = e.target.value as keyof SitePhotos;
                              setPptItems((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, primaryPhotoKey: val } : x
                                )
                              );
                            }}
                            className="mb-1.5 w-full rounded border border-slate-200 px-2 py-1 text-[11px]"
                          >
                            <option value="gpsShortView">GPS Short View</option>
                            <option value="gpsLongView">GPS Long View</option>
                            <option value="normalShortView">Normal Short View</option>
                            <option value="normalLongView">Normal Long View</option>
                            <option value="paperDatedPhoto">Paper Dated Photo</option>
                          </select>
                          {site &&
                            (resolveSiteImage(site.photos[it.primaryPhotoKey]) ? (
                              <img
                                src={resolveSiteImage(site.photos[it.primaryPhotoKey])}
                                alt="Primary"
                                referrerPolicy="no-referrer"
                                className="h-24 w-full rounded object-cover"
                              />
                            ) : (
                              <div className="flex h-24 w-full items-center justify-center rounded border border-dashed border-slate-300 bg-slate-50 text-[11px] text-slate-400">
                                No photo uploaded
                              </div>
                            ))}
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-600">
                            Secondary Photo
                          </label>
                          <select
                            value={it.secondaryPhotoKey}
                            onChange={(e) => {
                              const val = e.target.value as keyof SitePhotos;
                              setPptItems((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, secondaryPhotoKey: val } : x
                                )
                              );
                            }}
                            className="mb-1.5 w-full rounded border border-slate-200 px-2 py-1 text-[11px]"
                          >
                            <option value="gpsShortView">GPS Short View</option>
                            <option value="gpsLongView">GPS Long View</option>
                            <option value="normalShortView">Normal Short View</option>
                            <option value="normalLongView">Normal Long View</option>
                            <option value="paperDatedPhoto">Paper Dated Photo</option>
                          </select>
                          {site &&
                            (resolveSiteImage(site.photos[it.secondaryPhotoKey]) ? (
                              <img
                                src={resolveSiteImage(site.photos[it.secondaryPhotoKey])}
                                alt="Secondary"
                                referrerPolicy="no-referrer"
                                className="h-24 w-full rounded object-cover"
                              />
                            ) : (
                              <div className="flex h-24 w-full items-center justify-center rounded border border-dashed border-slate-300 bg-slate-50 text-[11px] text-slate-400">
                                No photo uploaded
                              </div>
                            ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Saved PPT Presentation Proposals
            </h3>
            <div className="mt-3 space-y-2">
              {db.pptProposals.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{p.title}</p>
                    <p className="text-slate-500">
                      Client: {p.clientName} · {p.items.length} site(s) ·{' '}
                      {p.createdAt.slice(0, 10)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewingPpt(p)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-3 py-1.5 font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5 text-blue-700" />
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => void exportPPTProposal(p, db.inventory)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-3 py-1.5 font-medium text-blue-700 hover:bg-blue-50"
                    >
                      <Presentation className="h-3.5 w-3.5" />
                      Export PPTX
                    </button>
                    <button
                      type="button"
                      onClick={() => void exportPPTProposalPdf(p, db.inventory)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-3 py-1.5 font-medium text-red-700 hover:bg-red-50"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Export PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => exportPPTProposalExcel(p, db.inventory)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      Export Excel
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {previewingPpt && (
        <PPTProposalPreviewModal
          proposal={previewingPpt}
          inventory={db.inventory}
          onClose={() => setPreviewingPpt(null)}
        />
      )}

      {/* TAB 6: Billing Despatched Register */}
      {tab === 'billing-despatched' && (
        <BillingDespatchedRegister onNotice={setNotice} />
      )}

      {/* TAB 7: Marketing Department To-Do Tasks (Synced with Management) */}
      {tab === 'dept-tasks' && (
        <DepartmentTasksPanel department="Marketing" onNotice={setNotice} />
      )}

      {/* Re-assign Flex Mounting Modal */}
      {reassignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="font-display text-base font-bold text-slate-900">
              Assign / Re-assign Flex Mounting Job
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Site: <span className="font-mono font-semibold">{reassignTarget.siteCode}</span> — pushes directly to Operations Mounting Execution tab
            </p>
            <textarea
              rows={3}
              value={reassignRemarks}
              onChange={(e) => setReassignRemarks(e.target.value)}
              placeholder="Enter mounting/remounting instructions & remarks..."
              className="mt-4 w-full rounded-lg border border-slate-200 p-3 text-xs"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReassignTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await apiRequest(
                    `/api/bookings/${reassignTarget.bookingId}/assign-mounting`,
                    'POST',
                    {
                      lineItemId: reassignTarget.lineItemId,
                      remarks: reassignRemarks,
                      actor: currentUser.name,
                    }
                  );
                  setReassignTarget(null);
                  setNotice(
                    `Re-assigned Flex Mounting job for ${reassignTarget.siteCode} to Operations.`
                  );
                }}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Send to Operations
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Confirmed Booking / Client Proposal Modal */}
      {viewingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="font-mono text-xs font-bold text-blue-700">
                  {viewingBooking.bookingNo} · {viewingBooking.sourceType} ·{' '}
                  {viewingBooking.status}
                </p>
                <h3 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                  {viewingBooking.clientName}
                </h3>
                <p className="text-xs text-slate-600">
                  Campaign: <strong>{viewingBooking.campaignName}</strong> · Created by{' '}
                  {viewingBooking.createdBy} on{' '}
                  <span className="font-mono">{viewingBooking.createdAt.slice(0, 10)}</span>
                  {viewingBooking.modifiedDate && (
                    <span className="text-amber-700">
                      {' '}
                      · Modified {viewingBooking.modifiedDate} ({viewingBooking.modifiedBy || 'Super Admin'})
                    </span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingBooking(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-4">
              <div>
                <span className="text-slate-500">Billing Mode</span>
                <div className="mt-0.5 font-semibold text-slate-900">
                  {viewingBooking.billingMode}
                </div>
              </div>
              <div>
                <span className="text-slate-500">Billing Status</span>
                <div className="mt-0.5 font-semibold text-slate-900">
                  {viewingBooking.billingStatus}
                </div>
              </div>
              <div>
                <span className="text-slate-500">Attached Confirmation</span>
                <div className="mt-0.5 font-mono text-[11px] font-medium text-slate-800 truncate">
                  {viewingBooking.attachedDetailsName || 'None'}
                </div>
              </div>
              <div>
                <span className="text-slate-500">Total Sites / Line Items</span>
                <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {viewingBooking.lineItems.length} item(s)
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">SL</th>
                    <th className="px-3 py-2.5">Site Code & Location</th>
                    <th className="px-3 py-2.5">Revenue Head</th>
                    <th className="px-3 py-2.5">Job Assign for Execution</th>
                    <th className="px-3 py-2.5">Fixed PO Rate</th>
                    <th className="px-3 py-2.5">Period</th>
                    <th className="px-3 py-2.5 text-right">Sq Ft</th>
                    <th className="px-3 py-2.5 text-right">Rate</th>
                    <th className="px-3 py-2.5 text-right">Days</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                    <th className="px-3 py-2.5">Ops Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viewingBooking.lineItems.map((li, idx) => (
                    <tr key={li.id}>
                      <td className="px-3 py-2.5 font-mono text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-mono font-semibold text-slate-900">
                          {li.siteCode}
                        </div>
                        <div className="text-[11px] text-slate-500">{li.siteLocation}</div>
                      </td>
                      <td className="px-3 py-2.5">{li.revenueHead}</td>
                      <td className="px-3 py-2.5 font-medium text-slate-800">
                        {li.mountingOption || 'Mounting Execution'}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700">
                        {li.hiredPoRate || li.flexPrintPoRate ? (
                          <div className="space-y-0.5">
                            {li.hiredPoRate ? (
                              <div className="font-semibold text-blue-700">
                                Hired PO: ₹{li.hiredPoRate}/Sq Ft
                              </div>
                            ) : null}
                            {li.flexPrintPoRate ? (
                              <div className="font-semibold text-indigo-700">
                                Flex PO: ₹{li.flexPrintPoRate}/Sq Ft
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">
                        {li.periodFrom ? `${li.periodFrom} → ${li.periodTo}` : 'Job Only'}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {li.totalSqFt}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        ₹{li.rate} ({li.rateBasis})
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {li.daysOfBooking || '-'}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                        ₹{li.amount.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700">
                        {li.mountingStatus || 'Pending'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Extended Details Summary (when booking has been extended) */}
            {(() => {
              const liveBooking =
                db.bookings.find((b) => b.id === viewingBooking.id) || viewingBooking;
              const history = liveBooking.extensionHistory || [];
              const hasExtension =
                Boolean(liveBooking.extensionCount) ||
                Boolean(liveBooking.extendedTo) ||
                liveBooking.previousConfirmedAmount !== undefined ||
                history.length > 0;
              if (!hasExtension) return null;
              const latestSnap =
                history.length > 0 ? history[history.length - 1] : undefined;
              const prevTotal =
                latestSnap?.previousTotalAmount ??
                liveBooking.previousConfirmedAmount;
              const prevSub =
                latestSnap?.previousSubtotal ??
                liveBooking.previousConfirmedSubtotal;
              const prevGst =
                latestSnap?.previousGstAmount ??
                liveBooking.previousConfirmedGstAmount;
              const netDiff =
                prevTotal !== undefined
                  ? liveBooking.totalAmount - prevTotal
                  : undefined;

              return (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-2">
                    <div>
                      <h4 className="font-display text-sm font-bold text-emerald-950">
                        Extended Details Summary
                      </h4>
                      <p className="text-[11px] text-emerald-800">
                        Extensions Recorded: {liveBooking.extensionCount || history.length || 1}
                        {liveBooking.extendedDate ? ` · Last Extended On: ${liveBooking.extendedDate}` : ''}
                        {latestSnap?.extendedBy ? ` by ${latestSnap.extendedBy}` : ''}
                        {liveBooking.extendedTo ? ` · Extended To: ${liveBooking.extendedTo}` : ''}
                      </p>
                    </div>
                    {netDiff !== undefined && (
                      <div className="font-mono text-xs font-bold tabular-nums">
                        <span className="text-slate-600 mr-1.5">Net Extension Change:</span>
                        <span
                          className={
                            netDiff >= 0 ? 'text-emerald-700' : 'text-red-700'
                          }
                        >
                          {netDiff >= 0 ? '+' : ''}₹{netDiff.toLocaleString('en-IN')}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <div className="rounded border border-slate-200 bg-white p-2.5">
                      <span className="text-[11px] text-slate-500">
                        Confirmed Previous Amount
                      </span>
                      <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {prevTotal !== undefined
                          ? `₹${prevTotal.toLocaleString('en-IN')}`
                          : '—'}
                      </div>
                      {prevSub !== undefined && (
                        <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                          Sub: ₹{prevSub.toLocaleString('en-IN')} · GST: ₹
                          {(prevGst || 0).toLocaleString('en-IN')}
                        </div>
                      )}
                    </div>
                    <div className="rounded border border-blue-200 bg-white p-2.5">
                      <span className="text-[11px] text-blue-700">
                        Current Extended Amount
                      </span>
                      <div className="mt-0.5 font-mono text-sm font-bold text-blue-700 tabular-nums">
                        ₹{liveBooking.totalAmount.toLocaleString('en-IN')}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                        Sub: ₹{liveBooking.subtotal.toLocaleString('en-IN')} · GST: ₹
                        {liveBooking.gstAmount.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="rounded border border-slate-200 bg-white p-2.5">
                      <span className="text-[11px] text-slate-500">
                        Previous → Extended Period
                      </span>
                      <div className="mt-0.5 font-mono text-[11px] font-semibold text-slate-800">
                        {latestSnap?.previousPeriodTo || 'Original'} →{' '}
                        {liveBooking.extendedTo || latestSnap?.extendedPeriodTo || '—'}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Active Sites: {liveBooking.lineItems.length}
                      </div>
                    </div>
                    <div className="rounded border border-slate-200 bg-white p-2.5">
                      <span className="text-[11px] text-slate-500">
                        Site Additions / Removals
                      </span>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-800">
                        +{latestSnap?.addedSiteCodes?.length || 0} Added · -
                        {latestSnap?.removedSiteCodes?.length || 0} Removed
                      </div>
                      <div className="text-[10px] text-slate-500 truncate" title={liveBooking.extensionRemarks || ''}>
                        {liveBooking.extensionRemarks || 'No extension remarks'}
                      </div>
                    </div>
                  </div>

                  {history.length > 0 && (
                    <div className="space-y-2.5">
                      {[...history].reverse().map((snap) => (
                        <div
                          key={snap.extensionNo}
                          className="rounded border border-emerald-200 bg-white p-3 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <div className="font-semibold text-slate-900">
                              Extension #{snap.extensionNo} ·{' '}
                              <span className="font-mono text-slate-600">
                                {snap.extendedDate}
                              </span>{' '}
                              by {snap.extendedBy}
                              {snap.extensionRemarks ? ` — ${snap.extensionRemarks}` : ''}
                            </div>
                            <div className="font-mono font-semibold tabular-nums">
                              ₹{snap.previousTotalAmount.toLocaleString('en-IN')} → ₹
                              {snap.newTotalAmount.toLocaleString('en-IN')} (
                              <span
                                className={
                                  snap.netDifferenceAmount >= 0
                                    ? 'text-emerald-700'
                                    : 'text-red-700'
                                }
                              >
                                {snap.netDifferenceAmount >= 0 ? '+' : ''}₹
                                {snap.netDifferenceAmount.toLocaleString('en-IN')}
                              </span>
                              )
                            </div>
                          </div>
                          {(snap.addedSiteCodes.length > 0 ||
                            snap.removedSiteCodes.length > 0) && (
                            <div className="flex flex-wrap gap-3 text-[11px]">
                              {snap.addedSiteCodes.length > 0 && (
                                <span className="font-mono text-blue-700">
                                  Added Sites: {snap.addedSiteCodes.join(', ')}
                                </span>
                              )}
                              {snap.removedSiteCodes.length > 0 && (
                                <span className="font-mono text-red-700">
                                  Removed Sites: {snap.removedSiteCodes.join(', ')}
                                </span>
                              )}
                            </div>
                          )}
                          {snap.lineChanges && snap.lineChanges.length > 0 && (
                            <div className="overflow-x-auto rounded border border-slate-200">
                              <table className="w-full text-left text-[11px]">
                                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                                  <tr>
                                    <th className="px-2.5 py-1.5">Site Code</th>
                                    <th className="px-2.5 py-1.5">Action</th>
                                    <th className="px-2.5 py-1.5">Previous Period</th>
                                    <th className="px-2.5 py-1.5">Extended Period</th>
                                    <th className="px-2.5 py-1.5 text-right">Prev Amt</th>
                                    <th className="px-2.5 py-1.5 text-right">New Amt</th>
                                    <th className="px-2.5 py-1.5 text-right">Diff</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {snap.lineChanges.map((lc, idx) => (
                                    <tr key={`${snap.extensionNo}-${lc.siteCode}-${idx}`}>
                                      <td className="px-2.5 py-1.5 font-mono font-semibold text-slate-900">
                                        {lc.siteCode}
                                      </td>
                                      <td className="px-2.5 py-1.5 font-medium">
                                        <span
                                          className={
                                            lc.changeType === 'Added'
                                              ? 'text-blue-700'
                                              : lc.changeType === 'Removed'
                                              ? 'text-red-700'
                                              : lc.changeType === 'Extended'
                                              ? 'text-emerald-700'
                                              : 'text-slate-500'
                                          }
                                        >
                                          {lc.changeType}
                                        </span>
                                      </td>
                                      <td className="px-2.5 py-1.5 font-mono text-slate-600">
                                        {lc.previousPeriod || '—'}
                                      </td>
                                      <td className="px-2.5 py-1.5 font-mono text-slate-800">
                                        {lc.extendedPeriod || '—'}
                                      </td>
                                      <td className="px-2.5 py-1.5 text-right font-mono tabular-nums text-slate-600">
                                        ₹{lc.previousAmount.toLocaleString('en-IN')}
                                      </td>
                                      <td className="px-2.5 py-1.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                                        ₹{lc.newAmount.toLocaleString('en-IN')}
                                      </td>
                                      <td
                                        className={`px-2.5 py-1.5 text-right font-mono tabular-nums font-semibold ${
                                          lc.diffAmount > 0
                                            ? 'text-emerald-700'
                                            : lc.diffAmount < 0
                                            ? 'text-red-700'
                                            : 'text-slate-500'
                                        }`}
                                      >
                                        {lc.diffAmount > 0 ? '+' : ''}₹
                                        {lc.diffAmount.toLocaleString('en-IN')}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-2 space-y-2 rounded-lg border border-slate-200 p-3.5 text-xs">
                <div>
                  <span className="font-semibold text-slate-700">Remarks: </span>
                  <span className="text-slate-600">{viewingBooking.remarks || '—'}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Billing Advice Notes: </span>
                  <span className="text-slate-600">
                    {viewingBooking.billingAdviceNotes || '—'}
                  </span>
                </div>
                {viewingBooking.extendedTo && (
                  <div className="text-emerald-800">
                    <span className="font-semibold">Extension Info: </span>
                    Extended to <span className="font-mono">{viewingBooking.extendedTo}</span> on{' '}
                    <span className="font-mono">{viewingBooking.extendedDate}</span>
                    {viewingBooking.extensionRemarks
                      ? ` — ${viewingBooking.extensionRemarks}`
                      : ''}
                  </div>
                )}
                {viewingBooking.status === 'Cancelled' && (
                  <div className="text-red-700">
                    <span className="font-semibold">Cancelled: </span>
                    {viewingBooking.cancelledDate || '—'} by{' '}
                    {viewingBooking.cancelledBy || 'Marketing'} —{' '}
                    {viewingBooking.cancellationReason || 'No reason recorded'}
                  </div>
                )}
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="font-mono font-semibold tabular-nums">
                    ₹{viewingBooking.subtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    GST {viewingBooking.applyGst18 ? '(18%)' : '(Exempt)'}
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    ₹{viewingBooking.gstAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
                  <span>Total Amount</span>
                  <span className="font-mono text-blue-700 tabular-nums">
                    ₹{viewingBooking.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                {viewingBooking.previousConfirmedAmount !== undefined && (
                  <div className="flex justify-between pt-1 text-[11px] text-slate-600">
                    <span>Confirmed Previous Amount</span>
                    <span className="font-mono font-semibold tabular-nums">
                      ₹{viewingBooking.previousConfirmedAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4">
              {(viewingBooking.status === 'Confirmed' ||
                viewingBooking.status === 'Sent to Execution') && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewingBooking;
                      setViewingBooking(null);
                      openExtendModal(target);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    Extend Booking
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewingBooking;
                      setViewingBooking(null);
                      openCancelModal(target);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    Cancel Booking
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => exportBookingPdf(viewingBooking)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export PDF
              </button>
              <button
                type="button"
                onClick={() => exportBookingExcel(viewingBooking)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export Excel
              </button>
              {viewingBooking.status !== 'Cancelled' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingBooking;
                    setViewingBooking(null);
                    handleLoadForSuperAdminModify(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Modify (Super Admin)
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewingBooking(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extend Confirmed Booking Modal */}
      {extendingBooking && (() => {
        const origById = new Map<string, BookingLineItem>(
          extendingBooking.lineItems.map((li) => [li.id, li])
        );
        const activeDrafts = extendDraftItems.filter(
          (li) => !extendRemovedIds.includes(li.id)
        );
        const newSubtotal = activeDrafts.reduce(
          (s, li) => s + Number(li.amount || 0),
          0
        );
        const newGst = extendApplyGst18 ? Math.round(newSubtotal * 0.18) : 0;
        const newTotal = newSubtotal + newGst;
        const prevSubtotal = extendingBooking.subtotal;
        const prevGst = extendingBooking.gstAmount;
        const prevTotal = extendingBooking.totalAmount;
        const deltaSubtotal = newSubtotal - prevSubtotal;
        const deltaTotal = newTotal - prevTotal;

        const filteredExtendSites = db.inventory.filter((s) => {
          const q = extendNewSiteSearch.trim().toLowerCase();
          return (
            !q ||
            s.code.toLowerCase().includes(q) ||
            s.location.toLowerCase().includes(q) ||
            s.zone.toLowerCase().includes(q)
          );
        });

        const updateExtendDraftItem = (
          id: string,
          patch: Partial<BookingLineItem>
        ) => {
          setExtendDraftItems((prev) =>
            prev.map((item) =>
              item.id === id ? computeLineItemMath({ ...item, ...patch }) : item
            )
          );
        };

        const applyExtraDaysToActive = (extraDays: number) => {
          if (!Number.isFinite(extraDays) || extraDays === 0) return;
          let maxTo = '';
          setExtendDraftItems((prev) =>
            prev.map((item) => {
              if (extendRemovedIds.includes(item.id) || !item.periodFrom) {
                return item;
              }
              const orig = origById.get(item.id);
              const baseEnd = orig?.periodTo || item.periodTo || item.periodFrom;
              const nextTo = addDaysToIso(baseEnd, extraDays);
              if (!maxTo || nextTo > maxTo) maxTo = nextTo;
              return computeLineItemMath({
                ...item,
                periodTo: nextTo,
                isManualAmount: false,
              });
            })
          );
          if (maxTo) setExtendGlobalEndDate(maxTo);
        };

        const handleAddNewSiteToExtension = () => {
          const site =
            db.inventory.find((s) => s.id === extendNewSiteId) ||
            filteredExtendSites[0];
          if (!site) return;
          const firstDated = activeDrafts.find((li) => Boolean(li.periodFrom));
          const pFrom =
            firstDated?.periodTo
              ? addDaysToIso(firstDated.periodTo, 1)
              : firstDated?.periodFrom || '2026-11-15';
          const pTo =
            extendGlobalEndDate && extendGlobalEndDate >= pFrom
              ? extendGlobalEndDate
              : addDaysToIso(pFrom, Math.max(Number(extendExtraDays || 15) - 1, 14));
          const newItem = computeLineItemMath({
            id: `li-ext-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            siteId: site.id,
            siteCode: site.code,
            siteLocation: site.location,
            revenueHead: '1. Display',
            periodFrom: pFrom,
            periodTo: pTo,
            totalSqFt: site.totalSqFt,
            rate: site.defaultRatePerSqFt,
            rateBasis: 'Monthly (30 Days)',
            monthlyRate30Days: site.totalSqFt * site.defaultRatePerSqFt,
            daysOfBooking: calcDaysBetween(pFrom, pTo),
            isManualAmount: false,
            amount: site.totalSqFt * site.defaultRatePerSqFt,
            mountingOption: 'Mounting Execution',
          });
          setExtendDraftItems((prev) => [...prev, newItem]);
        };

        const addedSitesCount = activeDrafts.filter(
          (li) => !origById.has(li.id)
        ).length;
        const removedSitesCount = extendRemovedIds.length;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
                <div>
                  <p className="font-mono text-xs font-bold text-emerald-700">
                    BOOKING EXTENSION &amp; COMPARISON · {extendingBooking.bookingNo}
                  </p>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Extend Booking — {extendingBooking.clientName} (
                    {extendingBooking.campaignName})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Add extra extension period, add new hoarding sites, remove/restore previous booking sites &amp; details, and compare Previous vs New Extension Amount
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setExtendingBooking(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Confirmed Previous Amount Banner */}
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-300 bg-slate-100/90 p-3.5 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Confirmed Previous Amount
                  </span>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
                    ₹{prevTotal.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-slate-500">
                    Confirmed Previous Subtotal
                  </span>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-slate-800 tabular-nums">
                    ₹{prevSubtotal.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-slate-500">
                    Confirmed Previous GST
                  </span>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-slate-800 tabular-nums">
                    ₹{prevGst.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-slate-500">
                    Confirmed Sites · Prior Record
                  </span>
                  <div className="mt-0.5 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                    {extendingBooking.lineItems.length} site(s)
                    {extendingBooking.previousConfirmedAmount !== undefined
                      ? ` · Earlier: ₹${extendingBooking.previousConfirmedAmount.toLocaleString('en-IN')}`
                      : ''}
                  </div>
                </div>
              </div>

              {/* Extra Extension Period & Add New Site Controls */}
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 space-y-2 text-xs">
                  <div className="font-semibold text-emerald-900">
                    1. Extra Extension Period (Apply to Active Sites)
                  </div>
                  <div className="flex flex-wrap items-end gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-700">
                        + Extra Days
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="1"
                          value={extendExtraDays}
                          onChange={(e) => setExtendExtraDays(e.target.value)}
                          className="w-16 rounded border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs text-right"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            applyExtraDaysToActive(Number(extendExtraDays || 0))
                          }
                          className="rounded bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                        >
                          Apply +{extendExtraDays || 0}d
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 pb-0.5">
                      {[7, 15, 30].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            setExtendExtraDays(String(d));
                            applyExtraDaysToActive(d);
                          }}
                          className="rounded border border-emerald-300 bg-white px-2 py-1.5 font-mono text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          +{d}d
                        </button>
                      ))}
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-700">
                        Or Set End Date (All)
                      </label>
                      <input
                        type="date"
                        value={extendGlobalEndDate}
                        onChange={(e) => {
                          const val = e.target.value;
                          setExtendGlobalEndDate(val);
                          setExtendDraftItems((prev) =>
                            prev.map((item) =>
                              extendRemovedIds.includes(item.id) || !item.periodFrom
                                ? item
                                : computeLineItemMath({
                                    ...item,
                                    periodTo: val,
                                    isManualAmount: false,
                                  })
                            )
                          );
                        }}
                        className="rounded border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3 space-y-2 text-xs">
                  <div className="font-semibold text-blue-900">
                    2. Add New Site in Extension
                  </div>
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="w-36">
                      <label className="mb-1 block text-[11px] font-medium text-slate-700">
                        Search Site
                      </label>
                      <input
                        value={extendNewSiteSearch}
                        onChange={(e) => setExtendNewSiteSearch(e.target.value)}
                        placeholder="Code / location..."
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      />
                    </div>
                    <div className="flex-1 min-w-[190px]">
                      <label className="mb-1 block text-[11px] font-medium text-slate-700">
                        Select Hoarding Site
                      </label>
                      <select
                        value={extendNewSiteId}
                        onChange={(e) => setExtendNewSiteId(e.target.value)}
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      >
                        {filteredExtendSites.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.code} ({s.status} · {s.ownership}) — {s.location} ({s.totalSqFt} Sq Ft)
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddNewSiteToExtension}
                      className="inline-flex items-center gap-1 rounded bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add New Site
                    </button>
                  </div>
                </div>
              </div>

              {/* Site-by-Site Comparison Table */}
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Site &amp; Origin</th>
                      <th className="px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <span>Head &amp; Job Assign</span>
                          <button
                            type="button"
                            onClick={() => {
                              const allCurrentlyNA =
                                activeDrafts.length > 0 &&
                                activeDrafts.every(
                                  (item) =>
                                    item.revenueHead === 'Not Applicable' &&
                                    item.mountingOption === 'Mounting Not Applicable'
                                );
                              setExtendDraftItems((prev) =>
                                prev.map((item) => {
                                  if (extendRemovedIds.includes(item.id)) return item;
                                  const origItem = origById.get(item.id);
                                  return computeLineItemMath({
                                    ...item,
                                    revenueHead: allCurrentlyNA
                                      ? origItem?.revenueHead || '1. Display'
                                      : 'Not Applicable',
                                    mountingOption: allCurrentlyNA
                                      ? origItem?.mountingOption || 'Mounting Execution'
                                      : 'Mounting Not Applicable',
                                    hiredPoRate: allCurrentlyNA
                                      ? origItem?.hiredPoRate
                                      : undefined,
                                    flexPrintPoRate: allCurrentlyNA
                                      ? origItem?.flexPrintPoRate
                                      : undefined,
                                  });
                                })
                              );
                            }}
                            className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                          >
                            {activeDrafts.length > 0 &&
                            activeDrafts.every(
                              (item) =>
                                item.revenueHead === 'Not Applicable' &&
                                item.mountingOption === 'Mounting Not Applicable'
                            )
                              ? 'Reset All'
                              : 'All N/A'}
                          </button>
                        </div>
                      </th>
                      <th className="px-3 py-2">Confirmed Previous Period &amp; Amount</th>
                      <th className="px-3 py-2">Extended Period (From / To)</th>
                      <th className="px-3 py-2 text-right">Rate (₹)</th>
                      <th className="px-3 py-2 text-right">New Amount</th>
                      <th className="px-3 py-2 text-right">Add / Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {extendDraftItems.map((li) => {
                      const orig = origById.get(li.id);
                      const isRemoved = extendRemovedIds.includes(li.id);
                      const isNewSite = !orig;
                      const newAmt = isRemoved ? 0 : li.amount;
                      const extraDays =
                        !isRemoved && orig?.periodTo && li.periodTo
                          ? calcDaysBetween(orig.periodTo, li.periodTo) - 1
                          : 0;
                      const siteMeta = db.inventory.find((s) => s.id === li.siteId);
                      const extOwnTheme = getOwnershipTheme(siteMeta?.ownership);
                      const isHiredSite =
                        (siteMeta?.ownership || '').toUpperCase() === 'HIRED';
                      const isFlexPrint =
                        li.mountingOption === 'Flex Printing' ||
                        li.revenueHead === '2. Flex Printing';

                      return (
                        <tr
                          key={li.id}
                          className={
                            isRemoved
                              ? 'bg-red-50/40 text-slate-400'
                              : extOwnTheme.rowClass
                          }
                        >
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div
                              className={`font-mono font-semibold ${
                                isRemoved
                                  ? 'line-through text-red-700'
                                  : 'text-slate-900'
                              }`}
                            >
                              {li.siteCode}
                              {siteMeta?.ownership && !isRemoved && (
                                <span
                                  className={`ml-1.5 text-[10px] font-semibold ${extOwnTheme.textClass}`}
                                >
                                  [{siteMeta.ownership}]
                                </span>
                              )}
                            </div>
                            <div className="text-[10px]">
                              {isRemoved ? (
                                <span className="font-semibold text-red-700">
                                  Removed from Booking
                                </span>
                              ) : isNewSite ? (
                                <span className="font-semibold text-blue-700">
                                  New Site Added · {li.totalSqFt} Sq Ft
                                </span>
                              ) : (
                                <span className="text-slate-500">
                                  Previous Site · {li.totalSqFt} Sq Ft
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 space-y-1">
                            {(() => {
                              const isHeadJobNA =
                                li.revenueHead === 'Not Applicable' &&
                                li.mountingOption === 'Mounting Not Applicable';
                              return (
                                <>
                                  {!isHeadJobNA && (
                                    <>
                                      <select
                                        disabled={isRemoved}
                                        value={li.revenueHead}
                                        onChange={(e) => {
                                          const nextHead = e.target.value;
                                          const nextFlex =
                                            li.mountingOption === 'Flex Printing' ||
                                            nextHead === '2. Flex Printing';
                                          updateExtendDraftItem(li.id, {
                                            revenueHead: nextHead,
                                            flexPrintPoRate: nextFlex
                                              ? li.flexPrintPoRate
                                              : undefined,
                                          });
                                        }}
                                        className="w-36 rounded border border-slate-200 px-1.5 py-1 text-[11px] disabled:opacity-50"
                                      >
                                        {db.masters.revenueHeads.map((rh) => (
                                          <option key={rh} value={rh}>
                                            {rh}
                                          </option>
                                        ))}
                                        <option value="Not Applicable">
                                          Not Applicable
                                        </option>
                                      </select>
                                      <select
                                        disabled={isRemoved}
                                        value={li.mountingOption || 'Mounting Execution'}
                                        onChange={(e) => {
                                          const nextOpt = e.target.value as MountingOption;
                                          const nextFlex =
                                            nextOpt === 'Flex Printing' ||
                                            li.revenueHead === '2. Flex Printing';
                                          updateExtendDraftItem(li.id, {
                                            mountingOption: nextOpt,
                                            flexPrintPoRate: nextFlex
                                              ? li.flexPrintPoRate
                                              : undefined,
                                          });
                                        }}
                                        className="block w-36 rounded border border-slate-200 px-1.5 py-1 text-[11px] disabled:opacity-50"
                                      >
                                        <option value="Mounting Execution">
                                          1. Mounting Execution
                                        </option>
                                        <option value="Mounting by Client">
                                          2. Mounting by Client
                                        </option>
                                        <option value="Mounting Not Applicable">
                                          3. Mounting Not Applicable
                                        </option>
                                        <option value="Flex Printing">
                                          4. Flex Printing
                                        </option>
                                      </select>
                                      {(isHiredSite || isFlexPrint) && !isRemoved && (
                                        <div className="flex items-center gap-1 text-[10px]">
                                          <span className="text-slate-500">
                                            {isHiredSite ? 'Hired PO:' : 'Flex PO:'}
                                          </span>
                                          <input
                                            type="number"
                                            min="0"
                                            placeholder="Rate"
                                            value={
                                              isHiredSite
                                                ? li.hiredPoRate ?? ''
                                                : li.flexPrintPoRate ?? ''
                                            }
                                            onChange={(e) =>
                                              updateExtendDraftItem(
                                                li.id,
                                                isHiredSite
                                                  ? {
                                                      hiredPoRate: e.target.value
                                                        ? Number(e.target.value)
                                                        : undefined,
                                                    }
                                                  : {
                                                      flexPrintPoRate: e.target.value
                                                        ? Number(e.target.value)
                                                        : undefined,
                                                    }
                                              )
                                            }
                                            className="w-16 rounded border border-slate-200 px-1 py-0.5 font-mono text-[10px]"
                                          />
                                        </div>
                                      )}
                                    </>
                                  )}
                                  {!isRemoved && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateExtendDraftItem(
                                          li.id,
                                          isHeadJobNA
                                            ? {
                                                revenueHead:
                                                  orig?.revenueHead || '1. Display',
                                                mountingOption:
                                                  orig?.mountingOption ||
                                                  'Mounting Execution',
                                                hiredPoRate: orig?.hiredPoRate,
                                                flexPrintPoRate: orig?.flexPrintPoRate,
                                              }
                                            : {
                                                revenueHead: 'Not Applicable',
                                                mountingOption: 'Mounting Not Applicable',
                                                hiredPoRate: undefined,
                                                flexPrintPoRate: undefined,
                                              }
                                        )
                                      }
                                      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                        isHeadJobNA
                                          ? 'border-slate-700 bg-slate-800 text-white hover:bg-slate-700'
                                          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                                      }`}
                                    >
                                      {isHeadJobNA
                                        ? 'Not Applicable Selected'
                                        : 'Set Not Applicable'}
                                    </button>
                                  )}
                                </>
                              );
                            })()}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {orig ? (
                              <div className="space-y-0.5">
                                <div className="font-mono text-[11px] text-slate-600">
                                  {orig.periodFrom
                                    ? `${orig.periodFrom} → ${orig.periodTo}`
                                    : 'Job Only'}
                                </div>
                                <div className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                                  {orig.daysOfBooking ? `${orig.daysOfBooking}d · ` : ''}
                                  ₹{orig.amount.toLocaleString('en-IN')}
                                </div>
                              </div>
                            ) : (
                              <span className="text-[11px] text-blue-700 font-medium">
                                — (New Site)
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {isRemoved ? (
                              <span className="font-mono text-[11px] text-red-600">
                                Removed
                              </span>
                            ) : li.revenueHead === '1. Display' ||
                              (li.revenueHead === 'Not Applicable' &&
                                Boolean(li.periodFrom)) ? (
                              <div className="space-y-1">
                                <div className="flex items-center gap-1">
                                  <input
                                    type="date"
                                    value={li.periodFrom}
                                    onChange={(e) =>
                                      updateExtendDraftItem(li.id, {
                                        periodFrom: e.target.value,
                                        isManualAmount: false,
                                      })
                                    }
                                    className="rounded border border-slate-300 px-1.5 py-1 font-mono text-[11px]"
                                  />
                                  <span className="text-slate-400">→</span>
                                  <input
                                    type="date"
                                    min={li.periodFrom}
                                    value={li.periodTo}
                                    onChange={(e) =>
                                      updateExtendDraftItem(li.id, {
                                        periodTo: e.target.value,
                                        isManualAmount: false,
                                      })
                                    }
                                    className="rounded border border-slate-300 px-1.5 py-1 font-mono text-[11px]"
                                  />
                                </div>
                                <div className="font-mono text-[10px] text-slate-600 tabular-nums">
                                  {li.daysOfBooking} day(s)
                                  {extraDays > 0 && (
                                    <span className="ml-1.5 font-semibold text-emerald-700">
                                      (+{extraDays} extra days)
                                    </span>
                                  )}
                                  {extraDays < 0 && (
                                    <span className="ml-1.5 font-semibold text-amber-700">
                                      ({extraDays} days)
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-500">Job Only</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <input
                              type="number"
                              disabled={isRemoved}
                              value={li.rate}
                              onChange={(e) =>
                                updateExtendDraftItem(li.id, {
                                  rate: Number(e.target.value || 0),
                                  isManualAmount: false,
                                })
                              }
                              className="w-16 rounded border border-slate-200 px-1.5 py-1 text-right font-mono text-xs disabled:opacity-50"
                            />
                            <div className="mt-0.5 text-[10px] text-slate-400">
                              {li.rateBasis}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                            <span
                              className={
                                isRemoved ? 'line-through text-red-600' : 'text-slate-900'
                              }
                            >
                              ₹{newAmt.toLocaleString('en-IN')}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            {isNewSite ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setExtendDraftItems((prev) =>
                                    prev.filter((x) => x.id !== li.id)
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="h-3 w-3" />
                                Remove
                              </button>
                            ) : isRemoved ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setExtendRemovedIds((prev) =>
                                    prev.filter((id) => id !== li.id)
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                              >
                                Restore
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setExtendRemovedIds((prev) => [...prev, li.id])
                                }
                                className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="h-3 w-3" />
                                Remove
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Add / Edit / Remove Previous Booking Details */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800">
                    3. Previous Booking Details (Edit, Add or Clear Previous Notes)
                  </span>
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={extendApplyGst18}
                        onChange={(e) => setExtendApplyGst18(e.target.checked)}
                      />
                      Apply GST @ 18%
                    </label>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-600">Billing Mode:</span>
                      <select
                        value={extendBillingMode}
                        onChange={(e) =>
                          setExtendBillingMode(e.target.value as BillingMode)
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        <option value="PO by Client">PO by Client</option>
                        <option value="Mail Confirmation">Mail Confirmation</option>
                        <option value="Verbal">Verbal</option>
                        <option value="Other Mode">Other Mode</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="font-medium text-slate-700">
                        Booking Remarks
                      </label>
                      {extendBookingRemarks && (
                        <button
                          type="button"
                          onClick={() => setExtendBookingRemarks('')}
                          className="text-[11px] font-semibold text-red-600 hover:underline"
                        >
                          Remove Previous
                        </button>
                      )}
                    </div>
                    <input
                      value={extendBookingRemarks}
                      onChange={(e) => setExtendBookingRemarks(e.target.value)}
                      placeholder="Booking remarks..."
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="font-medium text-slate-700">
                        Billing Advice Notes
                      </label>
                      {extendBillingNotes && (
                        <button
                          type="button"
                          onClick={() => setExtendBillingNotes('')}
                          className="text-[11px] font-semibold text-red-600 hover:underline"
                        >
                          Remove Previous
                        </button>
                      )}
                    </div>
                    <input
                      value={extendBillingNotes}
                      onChange={(e) => setExtendBillingNotes(e.target.value)}
                      placeholder="Billing advice notes..."
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      Extension Remarks / Client Approval Ref
                    </label>
                    <input
                      value={extendRemarks}
                      onChange={(e) => setExtendRemarks(e.target.value)}
                      placeholder="e.g., Client mail approval for +15 days & extra site..."
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Confirmed Previous Amount vs New Extended Amount Comparison Summary */}
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs md:grid-cols-3">
                <div className="rounded-lg border border-slate-300 bg-white p-3.5 space-y-1.5 shadow-sm">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
                    Confirmed Previous Amount
                  </div>
                  <div className="flex justify-between font-mono tabular-nums">
                    <span className="text-slate-600">
                      Sites ({extendingBooking.lineItems.length}) · Subtotal
                    </span>
                    <span>₹{prevSubtotal.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between font-mono tabular-nums">
                    <span className="text-slate-600">Confirmed GST</span>
                    <span>₹{prevGst.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-1.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
                    <span>Confirmed Previous Total</span>
                    <span>₹{prevTotal.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <div className="rounded-lg border border-blue-200 bg-white p-3.5 space-y-1.5 shadow-sm">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-blue-700">
                    New Extended Amount
                  </div>
                  <div className="flex justify-between font-mono tabular-nums">
                    <span className="text-slate-600">
                      Sites ({activeDrafts.length}) · Subtotal
                    </span>
                    <span>₹{newSubtotal.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between font-mono tabular-nums">
                    <span className="text-slate-600">
                      GST {extendApplyGst18 ? '(18%)' : '(Exempt)'}
                    </span>
                    <span>₹{newGst.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between border-t border-blue-100 pt-1.5 font-mono text-sm font-bold text-blue-700 tabular-nums">
                    <span>New Extended Total</span>
                    <span>₹{newTotal.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <div className="rounded-lg border border-emerald-200 bg-white p-3.5 space-y-1.5 flex flex-col justify-between shadow-sm">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                      Extension Amount Difference
                    </div>
                    <div className="mt-1 flex justify-between font-mono tabular-nums text-[11px] text-slate-600">
                      <span>Subtotal Change</span>
                      <span>
                        {deltaSubtotal >= 0 ? '+' : ''}₹
                        {deltaSubtotal.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      +{addedSitesCount} new site(s) · -{removedSitesCount} removed site(s)
                    </div>
                  </div>
                  <div className="flex justify-between border-t border-emerald-100 pt-1.5 font-mono text-sm font-bold tabular-nums">
                    <span className="text-slate-800">Net Diff vs Confirmed Previous</span>
                    <span
                      className={
                        deltaTotal >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }
                    >
                      {deltaTotal >= 0 ? '+' : ''}₹{deltaTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setExtendingBooking(null)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (activeDrafts.length === 0) {
                      setNotice(
                        'At least one active site is required for extension. Use Cancel Booking to cancel all sites.'
                      );
                      return;
                    }
                    for (const li of activeDrafts) {
                      if (li.periodFrom && li.periodTo && li.periodTo < li.periodFrom) {
                        setNotice(
                          `Extended end date cannot be earlier than ${li.periodFrom} for ${li.siteCode}.`
                        );
                        return;
                      }
                    }
                    const updated = (await apiRequest(
                      `/api/bookings/${extendingBooking.id}/extend`,
                      'POST',
                      {
                        lineItems: activeDrafts,
                        applyGst18: extendApplyGst18,
                        billingMode: extendBillingMode,
                        remarks: extendBookingRemarks,
                        billingAdviceNotes: extendBillingNotes,
                        extensionRemarks: extendRemarks,
                        actor: currentUser.name,
                      }
                    )) as BookingRecord;
                    setExtendingBooking(null);
                    setNotice(
                      `${updated.bookingNo} extended (${deltaTotal >= 0 ? '+' : ''}₹${deltaTotal.toLocaleString('en-IN')} vs previous; New Total: ₹${updated.totalAmount.toLocaleString('en-IN')}).`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  Confirm Booking Extension
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Cancel Confirmed Booking Modal */}
      {cancellingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-red-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <div>
                <p className="font-mono text-xs font-bold text-red-700">
                  BOOKING CANCELLATION · {cancellingBooking.bookingNo}
                </p>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Cancel Confirmed Booking — {cancellingBooking.clientName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCancellingBooking(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-lg border border-red-100 bg-red-50/50 p-3 text-xs text-slate-700 space-y-1">
              <p>
                Cancelling <strong>{cancellingBooking.bookingNo}</strong> (₹
                {cancellingBooking.totalAmount.toLocaleString('en-IN')}) will release its
                Display hoarding sites back to <strong>Available</strong> in Inventory and
                clear pending Operations execution jobs:
              </p>
              <p className="font-mono text-[11px] font-semibold text-slate-900">
                Sites:{' '}
                {cancellingBooking.lineItems.map((li) => li.siteCode).join(', ')}
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Cancellation Reason *
              </label>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Enter reason (e.g., Client dropped campaign, Budget hold, Schedule cancelled)..."
                className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancellingBooking(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Keep Booking
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!cancelReason.trim()) {
                    setNotice('Please enter a Cancellation Reason to cancel the booking.');
                    return;
                  }
                  const res = (await apiRequest(
                    `/api/bookings/${cancellingBooking.id}/cancel`,
                    'POST',
                    {
                      reason: cancelReason.trim(),
                      actor: currentUser.name,
                    }
                  )) as BookingRecord;
                  setCancellingBooking(null);
                  setNotice(
                    `${res.bookingNo} cancelled (${res.cancellationReason}). Display sites released back to Available.`
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
              >
                <Ban className="h-3.5 w-3.5" />
                Confirm Booking Cancellation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
