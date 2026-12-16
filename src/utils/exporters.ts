import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import PptxGenJS from 'pptxgenjs';
import {
  ActualBillingRecord,
  BankAccountBalanceSheet,
  BankBalanceReportRecord,
  BillingDespatchRecord,
  BookingRecord,
  ClientAdjustmentRecord,
  ClientRecord,
  DailyConveyanceRecord,
  DirectorCalcRow,
  DirectorCalculationSheetRecord,
  EmployeeBudgetRecord,
  EmployeeVoucherRecord,
  ExpenseRecord,
  FlexReceiptRecord,
  HRLeaveRequest,
  HoardingElectricityExpenseRecord,
  InventorySite,
  LandlordAgreementRecord,
  LandlordPaymentRecord,
  LandlordRecord,
  LiabilityCategory,
  MoneyReceiptRecord,
  MountingExecutionJob,
  PPTProposalRecord,
  PurchaseOrderRecord,
  TaskItem,
  TotalLiabilitySheetRecord,
  TourReportRecord,
} from '../types';
import { FIRM_INFO } from './seedData';
import { resolveSiteImage } from './siteAssets';

const BNAS_LOGO_PATH = '/assets/aistudio/Screenshot__390__ce486e42.png';
const BNAS_LOGO_ASPECT = 425 / 211;
let cachedBnasLogoDataUrl: string | null = null;
let bnasLogoLoadPromise: Promise<string | null> | null = null;

export function ensureBnasLogo(): Promise<string | null> {
  if (cachedBnasLogoDataUrl) return Promise.resolve(cachedBnasLogoDataUrl);
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return Promise.resolve(null);
  }
  if (!bnasLogoLoadPromise) {
    bnasLogoLoadPromise = fetch(BNAS_LOGO_PATH)
      .then((res) => (res.ok ? res.blob() : null))
      .then(
        (blob) =>
          new Promise<string | null>((resolve) => {
            if (!blob) {
              resolve(null);
              return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = typeof reader.result === 'string' ? reader.result : null;
              if (result) cachedBnasLogoDataUrl = result;
              resolve(result);
            };
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
          })
      )
      .catch(() => null);
  }
  return bnasLogoLoadPromise;
}

if (typeof window !== 'undefined') {
  void ensureBnasLogo();
}

function addBnasLogoToPdf(doc: jsPDF, x: number, y: number, heightMm: number): number {
  if (!cachedBnasLogoDataUrl) return 0;
  const widthMm = heightMm * BNAS_LOGO_ASPECT;
  try {
    doc.addImage(cachedBnasLogoDataUrl, 'PNG', x, y, widthMm, heightMm);
    return widthMm;
  } catch {
    return 0;
  }
}

function addPdfLetterhead(doc: jsPDF, title: string, subtitle?: string) {
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, 'F');

  const logoW = addBnasLogoToPdf(doc, 12, 5, 17);
  const textX = logoW > 0 ? 12 + logoW + 5 : 14;

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(FIRM_INFO.name, textX, 11);

  doc.setFontSize(7.8);
  doc.setFont('helvetica', 'normal');
  doc.text(FIRM_INFO.address, textX, 17);
  doc.text(
    `GSTIN: ${FIRM_INFO.gstin}  |  Sales: ${FIRM_INFO.salesPhone}  |  Accounts & Admin: ${FIRM_INFO.accountsPhone}`,
    textX,
    22
  );

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 14, 38);

  if (subtitle) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(subtitle, 14, 44);
  }
}

export function exportInventoryExcel(
  sites: InventorySite[],
  filename = 'BNAS_Inventory_Master.xlsx',
  sheetName = 'Inventory'
) {
  const rows = sites.map((s, idx) => ({
    'SL No': idx + 1,
    Code: s.code,
    Location: s.location,
    'Facing Direction / Visibility': s.facingDirection,
    State: s.state,
    Zone: s.zone,
    'Media Type': s.mediaType,
    Type: s.type,
    'Inventory Status': s.inventoryStatus || 'Active',
    'Reason for Inactive': s.inventoryStatus === 'Inactive' ? s.inactiveReason || '' : '',
    'Date of Erection': s.dateOfErection || '',
    'Occupancy Status': s.status,
    'Width (Ft)': s.widthFt,
    'Height (Ft)': s.heightFt,
    'Total Sq. Ft.': s.totalSqFt,
    Position: s.position,
    Ownership: s.ownership,
    'Landlord Name': s.landlordName,
    'Hired Agency Name': s.hiredAgencyName || '',
    Latitude: s.lat,
    Longitude: s.lng,
    'Default Rate / Sq Ft': s.defaultRatePerSqFt,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename);
}

function toSafeSheetName(name: string, used: Set<string>): string {
  const cleaned = name.replace(/[\\/*?:[\]]/g, '').trim() || 'Zone';
  let candidate = cleaned.slice(0, 31);
  let counter = 2;
  while (used.has(candidate.toLowerCase())) {
    const suffix = `_${counter}`;
    candidate = `${cleaned.slice(0, 31 - suffix.length)}${suffix}`;
    counter += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

export function exportZonewiseInventoryExcel(
  sites: InventorySite[],
  filename = 'BNAS_Zonewise_Inventory.xlsx'
) {
  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>(['zone summary', 'all sites (zonewise)']);

  // Group sites by State + Zone
  const zoneGroups = new Map<string, { state: string; zone: string; sites: InventorySite[] }>();
  for (const s of sites) {
    const key = `${s.state}::${s.zone}`;
    if (!zoneGroups.has(key)) {
      zoneGroups.set(key, { state: s.state, zone: s.zone, sites: [] });
    }
    zoneGroups.get(key)!.sites.push(s);
  }

  const orderedGroups = Array.from(zoneGroups.values()).sort((a, b) =>
    a.state === b.state ? a.zone.localeCompare(b.zone) : a.state.localeCompare(b.state)
  );

  // Sheet 1: Zone-wise Summary with SL No
  const summaryRows = orderedGroups.map((g, idx) => {
    const totalSqFt = g.sites.reduce((sum, s) => sum + s.totalSqFt, 0);
    const bookedSqFt = g.sites
      .filter((s) => s.status === 'Booked')
      .reduce((sum, s) => sum + s.totalSqFt, 0);
    const bnasSqFt = g.sites
      .filter((s) => s.ownership === 'BNAS')
      .reduce((sum, s) => sum + s.totalSqFt, 0);
    const bestSqFt = g.sites
      .filter((s) => s.ownership === 'BEST')
      .reduce((sum, s) => sum + s.totalSqFt, 0);
    const hiredSqFt = g.sites
      .filter((s) => s.ownership === 'HIRED')
      .reduce((sum, s) => sum + s.totalSqFt, 0);
    const bookingPct = totalSqFt > 0 ? Math.round((bookedSqFt / totalSqFt) * 100) : 0;

    return {
      'SL No': idx + 1,
      State: g.state,
      Zone: g.zone,
      'Total Sites': g.sites.length,
      'Booked Sites': g.sites.filter((s) => s.status === 'Booked').length,
      'Available Sites': g.sites.filter((s) => s.status === 'Available').length,
      'BNAS Sq. Ft.': bnasSqFt,
      'BEST Sq. Ft.': bestSqFt,
      'HIRED Sq. Ft.': hiredSqFt,
      'Total Sq. Ft.': totalSqFt,
      'Booked Sq. Ft.': bookedSqFt,
      'Booking %': `${bookingPct}%`,
    };
  });

  const summaryWs = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, summaryWs, 'Zone Summary');

  // Sheet 2: Combined Zone-sorted Sites with SL No
  const sortedSites = orderedGroups.flatMap((g) => g.sites);
  const allRows = sortedSites.map((s, idx) => ({
    'SL No': idx + 1,
    Zone: s.zone,
    State: s.state,
    Code: s.code,
    Location: s.location,
    'Facing Direction / Visibility': s.facingDirection,
    'Media Type': s.mediaType,
    Type: s.type,
    'Inventory Status': s.inventoryStatus || 'Active',
    'Reason for Inactive': s.inventoryStatus === 'Inactive' ? s.inactiveReason || '' : '',
    'Date of Erection': s.dateOfErection || '',
    'Occupancy Status': s.status,
    'Width (Ft)': s.widthFt,
    'Height (Ft)': s.heightFt,
    'Total Sq. Ft.': s.totalSqFt,
    Position: s.position,
    Ownership: s.ownership,
    'Landlord Name': s.landlordName,
    'Hired Agency Name': s.hiredAgencyName || '',
    Latitude: s.lat,
    Longitude: s.lng,
    'Default Rate / Sq Ft': s.defaultRatePerSqFt,
  }));
  const allWs = XLSX.utils.json_to_sheet(allRows);
  XLSX.utils.book_append_sheet(wb, allWs, 'All Sites (Zonewise)');

  // Per-Zone Worksheets (each starts at SL No 1)
  for (const g of orderedGroups) {
    const zRows = g.sites.map((s, idx) => ({
      'SL No': idx + 1,
      Code: s.code,
      Location: s.location,
      'Facing Direction / Visibility': s.facingDirection,
      State: s.state,
      Zone: s.zone,
      'Media Type': s.mediaType,
      Type: s.type,
      'Inventory Status': s.inventoryStatus || 'Active',
      'Reason for Inactive': s.inventoryStatus === 'Inactive' ? s.inactiveReason || '' : '',
      'Date of Erection': s.dateOfErection || '',
      'Occupancy Status': s.status,
      'Width (Ft)': s.widthFt,
      'Height (Ft)': s.heightFt,
      'Total Sq. Ft.': s.totalSqFt,
      Position: s.position,
      Ownership: s.ownership,
      'Landlord Name': s.landlordName,
      'Hired Agency Name': s.hiredAgencyName || '',
      Latitude: s.lat,
      Longitude: s.lng,
      'Default Rate / Sq Ft': s.defaultRatePerSqFt,
    }));
    const zWs = XLSX.utils.json_to_sheet(zRows);
    const sheetTitle = toSafeSheetName(`${g.zone} (${g.state})`, usedNames);
    XLSX.utils.book_append_sheet(wb, zWs, sheetTitle);
  }

  XLSX.writeFile(wb, filename);
}

export function downloadInventoryTemplateExcel() {
  const sample = [
    {
      Code: 'BNAS-GHY-901',
      Location: 'Six Mile Flyover Junction, G.S. Road',
      'Facing Direction / Visibility': 'Facing Khanapara Traffic',
      State: 'Assam',
      Zone: 'Guwahati',
      'Media Type': 'Hoarding',
      Type: 'Frontlit',
      'Inventory Status': 'Active',
      'Reason for Inactive': '',
      'Date of Erection': '2024-06-15',
      'Occupancy Status': 'Available',
      'Width (Ft)': 40,
      'Height (Ft)': 20,
      Position: 'Rooftop',
      Ownership: 'BNAS',
      'Landlord Name': 'Kamakhya Prasad Guha & Sons',
      'Hired Agency Name': '',
      Latitude: 26.1338,
      Longitude: 91.8022,
      'Default Rate / Sq Ft': 95,
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template');
  XLSX.writeFile(wb, 'BNAS_Inventory_Import_Template.xlsx');
}

export async function parseInventoryExcelFile(file: File): Promise<Partial<InventorySite>[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
  return rows.map((r) => {
    const widthFt = Number(r['Width (Ft)'] ?? r['widthFt'] ?? 30);
    const heightFt = Number(r['Height (Ft)'] ?? r['heightFt'] ?? 20);
    const ownership = String(r['Ownership'] ?? r['ownership'] ?? 'BNAS').toUpperCase();
    const rawInvStatus = String(
      r['Inventory Status'] ?? r['inventoryStatus'] ?? 'Active'
    ).trim();
    const inventoryStatus =
      rawInvStatus.toLowerCase() === 'inactive' ? 'Inactive' : 'Active';
    return {
      code: String(r['Code'] ?? r['code'] ?? '').trim(),
      location: String(r['Location'] ?? r['location'] ?? '').trim(),
      facingDirection: String(
        r['Facing Direction / Visibility'] ?? r['facingDirection'] ?? 'Main Road'
      ),
      state: String(r['State'] ?? r['state'] ?? 'Assam'),
      zone: String(r['Zone'] ?? r['zone'] ?? 'Guwahati'),
      mediaType: String(r['Media Type'] ?? r['mediaType'] ?? 'Hoarding'),
      type: String(r['Type'] ?? r['type'] ?? 'Frontlit'),
      status:
        (String(r['Occupancy Status'] ?? r['Status'] ?? 'Available') as InventorySite['status']) ||
        'Available',
      inventoryStatus,
      inactiveReason:
        inventoryStatus === 'Inactive'
          ? String(r['Reason for Inactive'] ?? r['inactiveReason'] ?? '').trim()
          : '',
      dateOfErection: String(r['Date of Erection'] ?? r['dateOfErection'] ?? '').trim(),
      widthFt,
      heightFt,
      totalSqFt: Number(r['Total Sq. Ft.'] ?? widthFt * heightFt),
      position: String(r['Position'] ?? 'Rooftop') === 'Ground' ? 'Ground' : 'Rooftop',
      ownership,
      landlordName:
        ownership === 'HIRED' ? 'N/A' : String(r['Landlord Name'] ?? 'Unassigned'),
      hiredAgencyName:
        ownership === 'HIRED'
          ? String(r['Hired Agency Name'] ?? r['hiredAgencyName'] ?? '')
          : '',
      lat: Number(r['Latitude'] ?? r['lat'] ?? 26.15),
      lng: Number(r['Longitude'] ?? r['lng'] ?? 91.75),
      defaultRatePerSqFt: Number(r['Default Rate / Sq Ft'] ?? 85),
    };
  });
}

export function exportBookingPdf(booking: BookingRecord) {
  const doc = new jsPDF();
  addPdfLetterhead(
    doc,
    `${booking.sourceType === 'Proposal' ? 'CLIENT PROPOSAL' : 'BOOKING SUMMARY'}: ${booking.bookingNo}`,
    `Client: ${booking.clientName}  |  Campaign: ${booking.campaignName}  |  Status: ${booking.status}`
  );

  autoTable(doc, {
    startY: 50,
    head: [['SL', 'Site & Particulars', 'Revenue Head', 'Period', 'Sq Ft', 'Rate', 'Days', 'Amount (INR)']],
    body: booking.lineItems.map((li, i) => [
      i + 1,
      `${li.siteCode} - ${li.siteLocation}`,
      li.revenueHead,
      li.periodFrom && li.periodTo ? `${li.periodFrom} to ${li.periodTo}` : 'Per Sq Ft Job',
      li.totalSqFt,
      `Rs ${li.rate}`,
      li.daysOfBooking || '-',
      `Rs ${li.amount.toLocaleString('en-IN')}`,
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [29, 78, 216] },
  });

  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  doc.setFontSize(10);
  doc.text(`Subtotal: Rs ${booking.subtotal.toLocaleString('en-IN')}`, 135, finalY);
  doc.text(
    `GST @ 18%: Rs ${booking.gstAmount.toLocaleString('en-IN')}`,
    135,
    finalY + 6
  );
  doc.setFont('helvetica', 'bold');
  doc.text(
    `Grand Total: Rs ${booking.totalAmount.toLocaleString('en-IN')}`,
    135,
    finalY + 13
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Billing Mode: ${booking.billingMode}  |  Notes: ${booking.remarks || '-'}`, 14, finalY + 22);

  doc.save(`${booking.bookingNo}.pdf`);
}

export function exportBookingExcel(booking: BookingRecord) {
  const rows = booking.lineItems.map((li, i) => ({
    SL: i + 1,
    'Ref No': booking.bookingNo,
    Client: booking.clientName,
    Campaign: booking.campaignName,
    'Site Code': li.siteCode,
    Location: li.siteLocation,
    'Revenue Head': li.revenueHead,
    'From Date': li.periodFrom || '-',
    'To Date': li.periodTo || '-',
    'Total Sq Ft': li.totalSqFt,
    Rate: li.rate,
    'Rate Basis': li.rateBasis,
    'Monthly Rate (30D)': li.monthlyRate30Days,
    Days: li.daysOfBooking,
    'Amount (INR)': li.amount,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Schedule');
  XLSX.writeFile(wb, `${booking.bookingNo}.xlsx`);
}

export const PO_WO_ACCEPTANCE_NOTE =
  'Acceptance of this PO/WO indicates agreement to the PO/WO Terms and Conditions mentioned in attached Annexure, a signed copy of this PO and Annexure needs to be attached with the invoice.';

export const PO_WO_ANNEXURE_TERMS: string[] = [
  'The Supplier has warranted certain standards of quality based on which the Agency is issuing this RO to the Supplier. The final delivery of the services/goods from the Supplier shall meet those warranted standards of quality. Commencement of contract shall be deemed effective from the date of display or contract date whichever is later.',
  'The Supplier shall own the sole marketing rights of the ordered sites and shall obtain and comply with all approvals and licences required under the law from the relevant authorities and shall ensure timely and full payment of license fees till the end date of display tenure to the municipal authorities.',
  'Any change in the ownership pattern of the Supplier or loss of marketing/license rights over the site during the tenure of services must be informed to the Agency immediately. If there is any change or loss of rights/licenses during the tenure of the services, then the Agency will not be liable to pay any fee for the entire tenure of the services rendered till then.',
  'The Supplier shall be solely responsible to ensure that the site is erected in a safe and secured manner. The Supplier shall be responsible for any injury or death due to any accidents caused to any of its personnel during the tenure of the services and shall take adequate insurance coverage for the same.',
  'All invoices raised under this RO should be supported by a copy of the RO duly signed by the Supplier. The invoice raised under this RO shall contain full details of services performed or goods delivered, along with the dated photographs of each site of start date. The Supplier further waives any rights under terms and conditions under any invoice or other documents issued by the Supplier, whether or not acknowledged by the Agency. Agency shall make payment of undisputed invoices raised by supplier with reference to this RO.',
  'The Supplier shall mention its PAN No as per the IT Act, 1961. If the Supplier is charging GST then GSTIN No. along with all the other mandatory details as per rule 7 of Section 31 of the GST Act 2017 should also be mentioned on the Invoice. The Supplier shall do all such compliances with respect to GST rules and regulation, so that there is no loss of input tax credit to Agency. If there is any loss of input tax credit penalty/ to Agency due to any action /In action of the Supplier same shall be deducted from the amount payable to the Supplier.',
  'It shall be the responsibility of the Supplier to generate and comply with the e-way bill provisions prescribed under the GST Legislation, as applicable. Further, Supplier shall be solely responsible for performing and duly complying with all compliances prescribed under GST Legislation in this regard including but not limited to issuance of e-way bill, determining accurate consignment value, HSN code etc. In case the Supplier fails to perform/ duly undertake the necessary compliance, and/or any loss is suffered by Agency on this account, then Supplier would indemnify Agency for any loss suffered.',
  'Each invoice raised under this RO shall be sent to and received by the Agency within 7 (seven) days from the end of the campaign. In case of long term sites or campaign period exceeding 30 days of tenure, bills shall be sent to and received by the Agency within 7 (seven) days from the end of the calendar month or after completion of 30 days. Any dispute in the RO should be raised on or before 7 working days, else it shall be deemed to be accepted by the Supplier.',
  'Agency will have the right to cancel the ordered sites or part thereof under this RO by giving prior notice as mutually agreed between the Supplier and Agency. The Supplier shall provide Agency the first right of refusal on renewals of ordered sites under this RO provided Agency communicates its intention to renew the offer to the Supplier, 7 (seven) days prior to the completion of the activity.',
  'Supplier shall send properly dated photographs of each ordered sites within 48 hours (2 days) of start date of the display. If there is any suspected/alleged fudging/misappropriation of the supporting documents, then the Agency shall be entitled to withhold the entire fee and the Supplier shall refund the money if any paid in advance. Agency shall not be liable to make any payments to the Supplier over and above the amounts specified under this RO for any reasons/claims whatsoever.',
  'During and after performance of the RO, the Supplier shall not commit, authorize or permit any action which would cause the Supplier to be in violation of any applicable anti-bribery and anti-corruption laws or regulations, including but not limited to the Prevention of Corruption, Act 1988 and it has and shall maintain in place throughout the term all policies and procedures necessary to ensure compliance with the relevant anti-bribery laws.',
  'The Supplier shall maintain all information/data relating to the client or the Agency as confidential and shall not disclose the same to any third party or parties.',
  'This RO shall be governed by the laws of India and any dispute under the RO shall be subject to the jurisdiction of courts in Kamrup, Metro Guwahati, Assam.',
  '"BNAS PRIVATE LIMITED" will not be liable for any claim/damage/taxes for any department/person/institution arising out of this work/purchase order. All claim/damages/taxes if any will be sole responsibility of the Vendor.',
];

export function exportPurchaseOrderPdf(
  po: PurchaseOrderRecord,
  options?: {
    printClientName?: boolean;
    printCampaignName?: boolean;
    printClientAndCampaign?: boolean;
    jobBookRefNo?: string;
    removeBookRefNo?: string;
    inventory?: InventorySite[];
  }
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const isWorkOrder =
    po.documentType === 'Work Order' ||
    po.poNumber.includes('-WO-') ||
    po.department === 'Operations';
  const isMountingWorkOrder =
    po.poCategory === 'Mounting Execution' ||
    Boolean(po.mountingJobId || (po.mountingJobIds && po.mountingJobIds.length > 0));
  const docLabel = isWorkOrder ? 'WORK ORDER' : 'PURCHASE ORDER';
  const showClientName =
    options?.printClientName !== undefined
      ? options.printClientName
      : options?.printClientAndCampaign !== undefined
      ? options.printClientAndCampaign
      : po.printClientName !== undefined
      ? po.printClientName
      : po.printClientAndCampaign !== undefined
      ? po.printClientAndCampaign
      : true;
  const showCampaignName =
    options?.printCampaignName !== undefined
      ? options.printCampaignName
      : options?.printClientAndCampaign !== undefined
      ? options.printClientAndCampaign
      : po.printCampaignName !== undefined
      ? po.printCampaignName
      : po.printClientAndCampaign !== undefined
      ? po.printClientAndCampaign
      : true;
  const showAnyClientCampaign = showClientName || showCampaignName;
  const clientCampaignHeaderLabel =
    showClientName && showCampaignName
      ? 'Client & Campaign'
      : showClientName
      ? 'Client Name'
      : 'Campaign Name';

  addPdfLetterhead(
    doc,
    `${docLabel}: ${po.poNumber}`,
    `Purpose: ${po.poCategory} (${po.department})  |  Date: ${formatLedgerDdMmYyyy(
      (po.createdAt || '').slice(0, 10)
    )}`
  );

  // Meta information box (A4 width: 210mm, margins: 14mm -> 182mm box)
  const hasItems = Array.isArray(po.items) && po.items.length > 0;
  const totalJobsCount = hasItems && po.items ? po.items.length : 1;
  const uniqueModes = Array.from(
    new Set(
      [
        ...(po.items || []).map((i) => i.executionMode || ''),
        po.executionMode || '',
      ]
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );

  let y = 50;
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  const metaLinesLeft: string[] = [
    `To Worker / Vendor: ${po.vendorOrWorkerName}${po.workerMobile ? ` (${po.workerMobile})` : ''}`,
  ];
  if (po.poCategory) {
    metaLinesLeft.push(
      `${isWorkOrder ? 'WO Purpose' : 'WO / PO Purpose'}: ${po.poCategory}`
    );
  }
  if (isMountingWorkOrder) {
    metaLinesLeft.push(`Execution Branch: Sent to Guwahati HO FOR MOUNTING`);
  }
  if (uniqueModes.length > 0) {
    metaLinesLeft.push(`Mode of Execution: ${uniqueModes.join(' / ')}`);
  }
  const effectiveJobBookRef = (
    options?.jobBookRefNo !== undefined ? options.jobBookRefNo : po.jobBookRefNo || ''
  ).trim();
  const effectiveRemoveBookRef = (
    options?.removeBookRefNo !== undefined
      ? options.removeBookRefNo
      : po.removeBookRefNo || ''
  ).trim();
  if (effectiveJobBookRef) {
    metaLinesLeft.push(`Job Book Ref. No: ${effectiveJobBookRef}`);
  }
  if (effectiveRemoveBookRef) {
    metaLinesLeft.push(`Remove Book Ref. No: ${effectiveRemoveBookRef}`);
  }

  const wrappedMetaLines: string[] = [];
  doc.setFontSize(9);
  for (const line of metaLinesLeft) {
    const split = doc.splitTextToSize(line, 126) as string[];
    wrappedMetaLines.push(...split);
  }
  const boxHeight = Math.max(24, wrappedMetaLines.length * 4.8 + 7);
  doc.roundedRect(14, y, 182, boxHeight, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  let metaY = y + 6;
  wrappedMetaLines.forEach((line, idx) => {
    doc.setFont('helvetica', idx === 0 ? 'bold' : 'normal');
    doc.text(line, 18, metaY);
    metaY += 4.8;
  });

  // Right summary stats inside meta box
  doc.setDrawColor(226, 232, 240);
  doc.line(148, y + 3, 148, y + boxHeight - 3);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(isWorkOrder ? 'WORK ORDER SUMMARY' : 'ORDER SUMMARY', 152, y + 6.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  doc.text(`Total Jobs: ${totalJobsCount}`, 152, y + 12);
  const totalSqFtSum =
    po.totalSqFt ||
    (hasItems && po.items
      ? po.items.reduce((s, i) => s + Number(i.totalSqFt || 0), 0)
      : 0);
  if (totalSqFtSum > 0) {
    doc.text(`Total Area: ${totalSqFtSum.toLocaleString('en-IN')} Sq Ft`, 152, y + 17);
  }
  const budgetItems = Array.isArray(po.budgetLineItems) ? po.budgetLineItems : [];
  const hasBudgetItems = budgetItems.length > 0;
  const siteSubtotalPdf =
    hasItems && po.items
      ? po.items.reduce((s, it) => s + Number(it.amount || 0), 0)
      : 0;
  const budgetSubtotalPdf = budgetItems.reduce(
    (s, li) => s + Number(li.amount || 0),
    0
  );
  const effectiveGrandTotal =
    hasItems && hasBudgetItems
      ? siteSubtotalPdf + budgetSubtotalPdf
      : hasItems
      ? siteSubtotalPdf
      : hasBudgetItems && budgetSubtotalPdf > 0
      ? budgetSubtotalPdf
      : Number(po.amount || 0);

  doc.setFont('helvetica', 'bold');
  doc.text(`Total: Rs ${effectiveGrandTotal.toLocaleString('en-IN')}`, 152, y + 22);

  y += boxHeight + 5;

  if (po.description) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    const descLines = doc.splitTextToSize(`Remarks / Scope: ${po.description}`, 182) as string[];
    doc.text(descLines, 14, y);
    y += descLines.length * 4.2 + 3;
  }

  const startY = y;

  const formatClientCampaignCell = (client?: string, campaign?: string) => {
    const parts: string[] = [];
    if (showClientName && client) parts.push(client);
    if (showCampaignName && campaign) parts.push(campaign);
    return parts.join('\n') || '-';
  };

  const resolvePdfSizeLighting = (
    siteId?: string,
    siteCode?: string,
    explicitSize?: string,
    widthFt?: number,
    heightFt?: number,
    explicitLighting?: string
  ) => {
    const matchedSite = (options?.inventory || []).find(
      (s) => (siteId && s.id === siteId) || (siteCode && s.code === siteCode)
    );
    const rawSize =
      (explicitSize && explicitSize.trim()) ||
      (widthFt && heightFt ? `${widthFt} x ${heightFt} ft` : '') ||
      (matchedSite && matchedSite.widthFt && matchedSite.heightFt
        ? `${matchedSite.widthFt} x ${matchedSite.heightFt} ft`
        : '');
    const safeSize = rawSize.replace(/×/g, 'x');
    const lighting =
      (explicitLighting && explicitLighting.trim()) || matchedSite?.type || '';
    const parts: string[] = [];
    if (safeSize) parts.push(safeSize);
    if (lighting) parts.push(lighting);
    return parts.join('\n') || '-';
  };

  if (hasItems && po.items) {
    const hasExecutionMeta = po.items.some((i) => Boolean(i.executionMode || i.jobStatus));
    const headRow = showAnyClientCampaign
      ? hasExecutionMeta
        ? [
            'SL',
            'Site Code & Location',
            'Size & Lighting',
            clientCampaignHeaderLabel,
            'Mode / Status',
            'Sq Ft',
            'Rate',
            'Amount (INR)',
          ]
        : [
            'SL',
            'Site Code & Location',
            'Size & Lighting',
            clientCampaignHeaderLabel,
            'Sq Ft',
            'Rate',
            'Amount (INR)',
          ]
      : hasExecutionMeta
      ? [
          'SL',
          'Site Code & Location',
          'Size & Lighting',
          'Mode / Status',
          'Sq Ft',
          'Rate',
          'Amount (INR)',
        ]
      : [
          'SL',
          'Site Code & Location',
          'Size & Lighting',
          'Total Sq Ft',
          'Rate (INR)',
          'Amount (INR)',
        ];

    const bodyRows = po.items.map((it, idx) => {
      const siteCell = `${it.siteCode}${it.bookingNo ? ` (${it.bookingNo})` : ''}\n${it.siteLocation}`;
      const sizeLightingCell = resolvePdfSizeLighting(
        it.siteId,
        it.siteCode,
        it.size,
        it.widthFt,
        it.heightFt,
        it.lightingType
      );
      const clientCampaignCell = formatClientCampaignCell(it.clientName, it.campaignName);
      const modeStatusCell =
        [it.executionMode || 'Direct from HO', it.jobStatus || 'Worker Assigned']
          .filter(Boolean)
          .join('\n');

      const rateDisplay = it.isFixedRate ? 'Fix Rate' : `Rs ${it.rate}`;

      if (showAnyClientCampaign) {
        if (hasExecutionMeta) {
          return [
            idx + 1,
            siteCell,
            sizeLightingCell,
            clientCampaignCell,
            modeStatusCell,
            it.totalSqFt.toLocaleString('en-IN'),
            rateDisplay,
            `Rs ${it.amount.toLocaleString('en-IN')}`,
          ];
        }
        return [
          idx + 1,
          siteCell,
          sizeLightingCell,
          clientCampaignCell,
          it.totalSqFt.toLocaleString('en-IN'),
          rateDisplay,
          `Rs ${it.amount.toLocaleString('en-IN')}`,
        ];
      }

      if (hasExecutionMeta) {
        return [
          idx + 1,
          siteCell,
          sizeLightingCell,
          modeStatusCell,
          it.totalSqFt.toLocaleString('en-IN'),
          rateDisplay,
          `Rs ${it.amount.toLocaleString('en-IN')}`,
        ];
      }

      return [
        idx + 1,
        siteCell,
        sizeLightingCell,
        it.totalSqFt.toLocaleString('en-IN'),
        rateDisplay,
        `Rs ${it.amount.toLocaleString('en-IN')}`,
      ];
    });

    const sitesRowTotalAmount = hasBudgetItems ? siteSubtotalPdf : po.amount;
    const sitesRowLabel = hasBudgetItems ? 'SITES SUBTOTAL' : 'TOTAL';

    const totalRow =
      headRow.length === 8
        ? [
            '',
            sitesRowLabel,
            `${po.items.length} Site(s)`,
            '',
            '',
            totalSqFtSum.toLocaleString('en-IN'),
            '-',
            `Rs ${sitesRowTotalAmount.toLocaleString('en-IN')}`,
          ]
        : headRow.length === 7
        ? [
            '',
            sitesRowLabel,
            `${po.items.length} Site(s)`,
            '',
            totalSqFtSum.toLocaleString('en-IN'),
            '-',
            `Rs ${sitesRowTotalAmount.toLocaleString('en-IN')}`,
          ]
        : [
            '',
            sitesRowLabel,
            `${po.items.length} Site(s)`,
            totalSqFtSum.toLocaleString('en-IN'),
            '-',
            `Rs ${sitesRowTotalAmount.toLocaleString('en-IN')}`,
          ];

    autoTable(doc, {
      startY,
      margin: { left: 14, right: 14 },
      head: [headRow],
      body: [...bodyRows, totalRow],
      styles: { fontSize: 7.8, cellPadding: 2.2, valign: 'middle' },
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index === bodyRows.length) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [241, 245, 249];
        }
      },
    });
  } else if (!hasBudgetItems) {
    const singleSizeLighting = resolvePdfSizeLighting(
      po.siteId,
      po.siteCode,
      po.size,
      undefined,
      undefined,
      po.lightingType
    );
    const headRow = showAnyClientCampaign
      ? [
          'Site Code',
          'Size & Lighting',
          clientCampaignHeaderLabel,
          'Period / Mode',
          'Sq Ft',
          'Rate',
          'Amount (INR)',
        ]
      : [
          'Site Code',
          'Size & Lighting',
          'Period / Mode',
          'Total Sq Ft',
          'Rate (INR)',
          'Description',
          'Amount (INR)',
        ];

    const periodOrMode =
      po.periodFrom && po.periodTo
        ? `${po.periodFrom} to ${po.periodTo}`
        : po.executionMode || '-';

    const row = showAnyClientCampaign
      ? [
          po.siteCode || 'General / Office',
          singleSizeLighting,
          formatClientCampaignCell(po.clientName, po.campaignName),
          periodOrMode,
          po.totalSqFt ? po.totalSqFt.toLocaleString('en-IN') : '-',
          po.rate ? `Rs ${po.rate}` : '-',
          `Rs ${po.amount.toLocaleString('en-IN')}`,
        ]
      : [
          po.siteCode || 'General / Office',
          singleSizeLighting,
          periodOrMode,
          po.totalSqFt ? po.totalSqFt.toLocaleString('en-IN') : '-',
          po.rate ? `Rs ${po.rate}` : '-',
          po.description || '-',
          `Rs ${po.amount.toLocaleString('en-IN')}`,
        ];

    autoTable(doc, {
      startY,
      margin: { left: 14, right: 14 },
      head: [headRow],
      body: [row],
      styles: { fontSize: 8, cellPadding: 2.4, valign: 'middle' },
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    });
  }

  if (hasBudgetItems) {
    const budgetStartY = hasItems
      ? ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
          ?.finalY || startY + 25) + 6
      : startY;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('BUDGET LINE ITEMS', 14, budgetStartY);

    const budgetBody = budgetItems.map((li, idx) => {
      const isDirect = li.amountMode === 'direct';
      return [
        idx + 1,
        li.head || 'Operations',
        li.particulars || '-',
        isDirect ? 'Direct Amt' : 'Qty x Rate',
        isDirect ? '-' : String(li.qty),
        isDirect ? '-' : `Rs ${Number(li.unitRate || 0).toLocaleString('en-IN')}`,
        `Rs ${Number(li.amount || 0).toLocaleString('en-IN')}`,
      ];
    });
    const budgetTotalRow = [
      '',
      hasItems ? 'BUDGET SUBTOTAL' : 'TOTAL',
      `${budgetItems.length} Budget Line Item(s)`,
      '',
      '',
      '-',
      `Rs ${(hasItems ? budgetSubtotalPdf : po.amount).toLocaleString('en-IN')}`,
    ];

    autoTable(doc, {
      startY: budgetStartY + 3,
      margin: { left: 14, right: 14 },
      head: [['SL', 'Head', 'Particulars', 'Entry', 'Qty', 'Rate (INR)', 'Amount (INR)']],
      body: [...budgetBody, budgetTotalRow],
      styles: { fontSize: 7.8, cellPadding: 2.2, valign: 'middle' },
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index === budgetBody.length) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [241, 245, 249];
        }
      },
    });

    if (hasItems) {
      const grandBarY =
        ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
          ?.finalY || budgetStartY + 25) + 4;
      doc.setFillColor(15, 23, 42);
      doc.roundedRect(14, grandBarY, 182, 8.5, 1.5, 1.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(255, 255, 255);
      doc.text('GRAND TOTAL (SITES + BUDGET LINE ITEMS)', 18, grandBarY + 5.5);
      doc.setTextColor(253, 224, 71);
      doc.text(
        `Rs ${effectiveGrandTotal.toLocaleString('en-IN')}`,
        192,
        grandBarY + 5.5,
        { align: 'right' }
      );
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable = {
        finalY: grandBarY + 8.5,
      };
    }
  }

  let finalY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || startY + 25) +
    8;

  if (finalY > 245) {
    doc.addPage();
    finalY = 24;
  }

  // Amount in Words box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, finalY, 182, 11, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Amount in Words: ${numberToIndianWords(effectiveGrandTotal)}`, 18, finalY + 7);
  finalY += 18;

  // PO / WO Acceptance Clause (refers to Attached Annexure)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(30, 41, 59);
  const acceptanceLines = doc.splitTextToSize(PO_WO_ACCEPTANCE_NOTE, 182) as string[];
  doc.text(acceptanceLines, 14, finalY);
  finalY += acceptanceLines.length * 4.2 + 6;

  // Dual A4 Signature Block (Page 1)
  if (finalY > 265) {
    doc.addPage();
    finalY = 30;
  }
  doc.setDrawColor(148, 163, 184);
  doc.line(14, finalY + 12, 78, finalY + 12);
  doc.line(130, finalY + 12, 196, finalY + 12);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Worker / Vendor Acceptance Signature', 14, finalY + 17);
  doc.text(`Authorised Signatory (${FIRM_INFO.name})`, 130, finalY + 17);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(po.vendorOrWorkerName, 14, finalY + 21.5);
  doc.text(`Issued By: ${po.createdBy}`, 130, finalY + 21.5);

  // Page 2: Attached Annexure — Terms and Conditions (Clauses 1 to 14)
  doc.addPage();
  addPdfLetterhead(
    doc,
    `ANNEXURE — TERMS AND CONDITIONS`,
    `Attached to ${docLabel}: ${po.poNumber}  |  Vendor / Worker: ${po.vendorOrWorkerName}  |  Date: ${formatLedgerDdMmYyyy(
      (po.createdAt || '').slice(0, 10)
    )}`
  );

  let annY = 50;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Annexure', 14, annY);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.4);
  doc.line(14, annY + 1.5, 65, annY + 1.5);
  doc.setLineWidth(0.2);
  annY += 6;
  doc.setFontSize(8.8);
  doc.text('Terms and Conditions:', 14, annY);
  annY += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(30, 41, 59);

  PO_WO_ANNEXURE_TERMS.forEach((clause, idx) => {
    const numLabel = `${idx + 1}.`;
    const wrapped = doc.splitTextToSize(clause, 174) as string[];
    const neededHeight = wrapped.length * 3.4 + 2.4;
    if (annY + neededHeight > 268) {
      doc.addPage();
      annY = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.text(numLabel, 14, annY);
    doc.setFont('helvetica', 'normal');
    doc.text(wrapped, 21, annY);
    annY += neededHeight;
  });

  const fileSuffix =
    showClientName && showCampaignName
      ? ''
      : !showClientName && !showCampaignName
      ? '_NoClientCampaign'
      : !showClientName
      ? '_NoClient'
      : '_NoCampaign';
  const safeFileBase = po.poNumber.replace(/[\\/]+/g, '-');
  doc.save(`${safeFileBase}${fileSuffix}.pdf`);
}

export const BNAS_PPT_THEME = {
  bgHex: '004B9E',
  hexFillHex: '587EC2',
  kickerHex: '8BB4E8',
  mutedTextHex: 'B8D2F2',
  availableHex: '00C896',
  bookedHex: 'FBBF24',
  blockedHex: 'F87171',
} as const;

export interface HoneycombHex {
  cx: number; // inches on 10 x 7.5 slide
  cy: number; // inches on 10 x 7.5 slide
  r: number;  // circumradius in inches
  angleDeg: number;
}

/**
 * Deterministic tilted honeycomb hexagon clusters matching the BNAS 4:3 Media Proposal template
 * (coordinates in inches on a 10" x 7.5" 4:3 slide).
 */
export function getBnasHoneycombHexes(): HoneycombHex[] {
  const hexes: HoneycombHex[] = [];
  const r = 0.43;
  const spacing = 1.09; // creates crisp uniform royal-blue gaps between adjacent tiles
  const tiltDeg = 16;
  const rad = (tiltDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const addCluster = (ox: number, oy: number, coords: [number, number][]) => {
    for (const [q, row] of coords) {
      const lx = r * spacing * 1.5 * q;
      const ly = r * spacing * Math.sqrt(3) * (row + q / 2);
      const cx = ox + lx * cos - ly * sin;
      const cy = oy + lx * sin + ly * cos;
      hexes.push({ cx, cy, r, angleDeg: tiltDeg });
    }
  };

  // Right-side branching honeycomb constellation
  addCluster(8.35, 2.35, [
    [0, -2],
    [1, -2],
    [0, -1],
    [1, -1],
    [2, -1],
    [1, 0],
    [2, 0],
    [3, 0],
    [-2, 1],
    [-1, 1],
    [0, 1],
    [1, 1],
    [2, 1],
    [3, 1],
    [-3, 2],
    [-2, 2],
    [0, 2],
    [1, 2],
    [2, 2],
    [-3, 3],
    [-2, 3],
    [1, 3],
    [2, 3],
    [2, 4],
  ]);

  // Bottom-left honeycomb cluster
  addCluster(0.72, 5.75, [
    [0, -2],
    [0, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
    [2, 0],
    [2, 1],
    [3, 1],
    [-1, 2],
    [0, 2],
    [1, 2],
    [2, 2],
  ]);

  return hexes;
}

export function formatProposalDate(isoDate?: string): string {
  const d = isoDate ? new Date(isoDate) : new Date();
  if (Number.isNaN(d.getTime())) return '01 Oct, 2026';
  const day = String(d.getDate()).padStart(2, '0');
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  return `${day} ${months[d.getMonth()]}, ${d.getFullYear()}`;
}

export function formatSiteSizeForProposal(site: InventorySite | undefined, fallbackDim: string): string {
  if (site && site.widthFt && site.heightFt) {
    const litLabel = site.type ? ` (${site.type})` : '';
    return `${site.widthFt}'x${site.heightFt}'${litLabel}`;
  }
  return fallbackDim;
}

export interface ProposalZoneGroup {
  zone: string;
  state: string;
  entries: {
    globalIndex: number;
    item: PPTProposalRecord['items'][number];
    site?: InventorySite;
  }[];
}

export function groupProposalItemsByZone(
  proposal: PPTProposalRecord,
  inventory: InventorySite[]
): ProposalZoneGroup[] {
  const groups: ProposalZoneGroup[] = [];
  const byZone = new Map<string, ProposalZoneGroup>();

  proposal.items.forEach((item, idx) => {
    const site = inventory.find((s) => s.id === item.siteId);
    const zoneName = (site?.zone || 'GUWAHATI').trim();
    const stateName = (site?.state || 'Assam').trim();
    const key = zoneName.toLowerCase();
    let group = byZone.get(key);
    if (!group) {
      group = { zone: zoneName, state: stateName, entries: [] };
      byZone.set(key, group);
      groups.push(group);
    }
    group.entries.push({ globalIndex: idx + 1, item, site });
  });

  return groups;
}

let cachedTransparentBnasLogo: string | null = null;

export async function ensureBnasLogoTransparent(): Promise<string | null> {
  if (cachedTransparentBnasLogo) return cachedTransparentBnasLogo;
  const raw = await ensureBnasLogo();
  if (!raw || typeof window === 'undefined' || typeof document === 'undefined') {
    return raw;
  }
  return new Promise<string | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 425;
        canvas.height = img.naturalHeight || 211;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(raw);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;
        // Key out solid royal-blue background pixels while preserving crisp white text & yellow swoosh
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const blueExcess = b - Math.max(r, g);
          if (blueExcess > 55 && r < 120 && g < 140) {
            data[i + 3] = 0;
          } else if (blueExcess > 24 && r < 165 && g < 185) {
            const keepRatio = Math.max(0, Math.min(1, (55 - blueExcess) / 31));
            data[i + 3] = Math.round(data[i + 3] * keepRatio);
          }
        }
        ctx.putImageData(imgData, 0, 0);
        const out = canvas.toDataURL('image/png');
        cachedTransparentBnasLogo = out;
        resolve(out);
      } catch {
        resolve(raw);
      }
    };
    img.onerror = () => resolve(raw);
    img.src = raw;
  });
}

function loadCroppedImageDataUrl(
  src: string,
  targetW: number,
  targetH: number
): Promise<string | null> {
  if (!src || typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise<string | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const iw = img.naturalWidth || targetW;
        const ih = img.naturalHeight || targetH;
        const targetAspect = targetW / targetH;
        const imgAspect = iw / ih;

        let sx = 0;
        let sy = 0;
        let sw = iw;
        let sh = ih;
        if (imgAspect > targetAspect) {
          sw = ih * targetAspect;
          sx = (iw - sw) / 2;
        } else {
          sh = iw / targetAspect;
          sy = (ih - sh) / 2;
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function renderHoneycombBackdropDataUrl(widthPx = 1600, heightPx = 1200): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = `#${BNAS_PPT_THEME.bgHex}`;
  ctx.fillRect(0, 0, widthPx, heightPx);

  const scaleX = widthPx / 10;
  const scaleY = heightPx / 7.5;
  const hexes = getBnasHoneycombHexes();

  ctx.fillStyle = 'rgba(130, 165, 224, 0.42)';
  for (const h of hexes) {
    const cx = h.cx * scaleX;
    const cy = h.cy * scaleY;
    const rad = h.r * scaleX;
    const baseAngle = (h.angleDeg * Math.PI) / 180;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = baseAngle + (i * Math.PI) / 3;
      const vx = cx + rad * Math.cos(a);
      const vy = cy + rad * Math.sin(a);
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
  }

  return canvas.toDataURL('image/png');
}

function addBnasBrandedBackdropToSlide(
  slide: PptxGenJS.Slide,
  backdropDataUrl: string | null,
  logoDataUrl: string | null
) {
  if (backdropDataUrl) {
    slide.background = { data: backdropDataUrl };
  } else {
    slide.background = { color: BNAS_PPT_THEME.bgHex };
  }
  if (logoDataUrl) {
    const logoW = 1.68;
    const logoH = logoW / BNAS_LOGO_ASPECT;
    slide.addImage({
      data: logoDataUrl,
      x: 10 - logoW - 0.38,
      y: 7.5 - logoH - 0.34,
      w: logoW,
      h: logoH,
    });
  }
}

export async function exportPPTProposal(proposal: PPTProposalRecord, inventory: InventorySite[]) {
  const [logoDataUrl] = await Promise.all([ensureBnasLogoTransparent()]);
  const backdropDataUrl = renderHoneycombBackdropDataUrl(1600, 1200);
  const zoneGroups = groupProposalItemsByZone(proposal, inventory);
  const uniqueZonesLabel = zoneGroups.map((g) => g.zone.toUpperCase()).join(', ') || 'GUWAHATI';
  const formattedDate = formatProposalDate(proposal.createdAt);

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_4x3';
  pptx.author = FIRM_INFO.name;
  pptx.company = FIRM_INFO.name;
  pptx.title = proposal.title || 'MEDIA PROPOSAL';

  // SLIDE 1: Cover Slide (Exact BNAS Media Proposal format)
  const cover = pptx.addSlide();
  addBnasBrandedBackdropToSlide(cover, backdropDataUrl, logoDataUrl);

  cover.addText((proposal.title || 'MEDIA PROPOSAL').toUpperCase(), {
    x: 0.92,
    y: 1.35,
    w: 7.2,
    h: 0.95,
    fontFace: 'Calibri',
    fontSize: 38,
    bold: true,
    color: 'FFFFFF',
    valign: 'top',
  });

  cover.addText('PREPARED EXCLUSIVELY FOR', {
    x: 0.92,
    y: 2.58,
    w: 5.5,
    h: 0.3,
    fontFace: 'Calibri',
    fontSize: 11,
    bold: false,
    color: BNAS_PPT_THEME.kickerHex,
  });

  cover.addText((proposal.clientName || 'VALUED CLIENT').toUpperCase(), {
    x: 0.92,
    y: 2.86,
    w: 7.4,
    h: 0.65,
    fontFace: 'Calibri',
    fontSize: 26,
    bold: true,
    color: 'FFFFFF',
  });

  cover.addText(`Date: ${formattedDate}  |  Zones: ${uniqueZonesLabel}`, {
    x: 0.92,
    y: 4.35,
    w: 7.2,
    h: 0.35,
    fontFace: 'Calibri',
    fontSize: 12,
    color: BNAS_PPT_THEME.mutedTextHex,
  });

  // ZONE CHAPTER + LOCATION SLIDES
  for (const group of zoneGroups) {
    // Zone Chapter Divider Slide
    const chapter = pptx.addSlide();
    addBnasBrandedBackdropToSlide(chapter, backdropDataUrl, logoDataUrl);

    chapter.addText('LOCATION CHAPTER  •  ZONE INVENTORY', {
      x: 0.92,
      y: 1.72,
      w: 6.5,
      h: 0.32,
      fontFace: 'Calibri',
      fontSize: 11,
      bold: true,
      color: BNAS_PPT_THEME.kickerHex,
    });

    chapter.addText(group.zone.toUpperCase(), {
      x: 0.92,
      y: 2.28,
      w: 7.2,
      h: 0.85,
      fontFace: 'Calibri',
      fontSize: 40,
      bold: true,
      color: 'FFFFFF',
    });

    const siteWord = group.entries.length === 1 ? 'Billboard Site' : 'Billboard Sites';
    chapter.addText(`${group.state}  |  ${group.entries.length} ${siteWord} Proposed`, {
      x: 0.92,
      y: 3.88,
      w: 6.8,
      h: 0.38,
      fontFace: 'Calibri',
      fontSize: 14,
      color: BNAS_PPT_THEME.mutedTextHex,
    });

    // Individual Location Slides inside this Zone
    for (const entry of group.entries) {
      const { item, site, globalIndex } = entry;
      const slide = pptx.addSlide();
      slide.background = { color: BNAS_PPT_THEME.bgHex };

      const statusLabel = (site?.status || 'Available').toUpperCase();
      const statusColor =
        statusLabel === 'AVAILABLE'
          ? BNAS_PPT_THEME.availableHex
          : statusLabel === 'BOOKED'
          ? BNAS_PPT_THEME.bookedHex
          : BNAS_PPT_THEME.blockedHex;

      // Top Header: LOCATION #1 — SITE-CODE   •   AVAILABLE
      slide.addText(
        [
          {
            text: `LOCATION #${globalIndex}  —  ${item.siteCode}`,
            options: { bold: true, color: 'FFFFFF', fontSize: 14, fontFace: 'Calibri' },
          },
          {
            text: `    •    ${statusLabel}`,
            options: { bold: true, color: statusColor, fontSize: 13.5, fontFace: 'Calibri' },
          },
        ],
        {
          x: 0.48,
          y: 0.28,
          w: 9.04,
          h: 0.42,
          valign: 'middle',
        }
      );

      // Primary Hero Image (full width) + Overlapping Bottom-Right Secondary Inset Image
      const primarySrc = resolveSiteImage(site?.photos?.[item.primaryPhotoKey]);
      const secondarySrc = resolveSiteImage(site?.photos?.[item.secondaryPhotoKey]);

      const [primaryDataUrl, secondaryDataUrl] = await Promise.all([
        loadCroppedImageDataUrl(primarySrc, 1374, 777),
        loadCroppedImageDataUrl(secondarySrc, 668, 504),
      ]);

      if (primaryDataUrl) {
        slide.addImage({
          data: primaryDataUrl,
          x: 0.42,
          y: 0.84,
          w: 9.16,
          h: 5.18,
        });
      } else {
        slide.addShape(pptx.ShapeType.rect, {
          x: 0.42,
          y: 0.84,
          w: 9.16,
          h: 5.18,
          fill: { color: '1E3A5F' },
          line: { color: '60A5FA', width: 1 },
        });
      }

      if (secondaryDataUrl) {
        slide.addImage({
          data: secondaryDataUrl,
          x: 6.24,
          y: 4.56,
          w: 3.34,
          h: 2.52,
        });
      }

      // Bottom-left 5-line site specification block (exact match to BNAS PDF)
      const sizeText = formatSiteSizeForProposal(site, item.dimensions);
      const facingText = site?.facingDirection || 'Main Road';
      const specLines: PptxGenJS.TextProps[] = [
        {
          text: 'Media Code: ',
          options: { color: BNAS_PPT_THEME.kickerHex, fontSize: 11.5, fontFace: 'Calibri' },
        },
        {
          text: `${item.siteCode}\n`,
          options: { color: 'FFFFFF', fontSize: 11.5, fontFace: 'Calibri' },
        },
        {
          text: 'Size: ',
          options: { color: BNAS_PPT_THEME.kickerHex, fontSize: 11.5, fontFace: 'Calibri' },
        },
        {
          text: `${sizeText}\n`,
          options: { color: 'FFFFFF', fontSize: 11.5, fontFace: 'Calibri' },
        },
        {
          text: 'Location: ',
          options: { color: BNAS_PPT_THEME.kickerHex, fontSize: 11.5, fontFace: 'Calibri' },
        },
        {
          text: `${item.location}\n`,
          options: { color: 'FFFFFF', fontSize: 11.5, fontFace: 'Calibri' },
        },
        {
          text: 'Facing: ',
          options: { color: BNAS_PPT_THEME.kickerHex, fontSize: 11.5, fontFace: 'Calibri' },
        },
        {
          text: `${facingText}\n`,
          options: { color: 'FFFFFF', fontSize: 11.5, fontFace: 'Calibri' },
        },
        {
          text: 'Visibility: ',
          options: { color: BNAS_PPT_THEME.kickerHex, fontSize: 11.5, fontFace: 'Calibri' },
        },
        {
          text: 'High',
          options: { color: 'FFFFFF', fontSize: 11.5, fontFace: 'Calibri' },
        },
      ];

      slide.addText(specLines, {
        x: 0.48,
        y: 6.08,
        w: 5.65,
        h: 1.32,
        valign: 'top',
        lineSpacingMultiple: 1.15,
      });
    }
  }

  // FINAL SLIDE: Thank You Slide
  const thankYou = pptx.addSlide();
  addBnasBrandedBackdropToSlide(thankYou, backdropDataUrl, logoDataUrl);

  thankYou.addText('THANK YOU', {
    x: 1.0,
    y: 2.02,
    w: 8.0,
    h: 0.85,
    fontFace: 'Calibri',
    fontSize: 40,
    bold: true,
    color: 'FFFFFF',
    align: 'center',
  });

  thankYou.addText(
    "We look forward to partnering on your brand's outdoor visibility campaign.",
    {
      x: 1.0,
      y: 3.35,
      w: 8.0,
      h: 0.45,
      fontFace: 'Calibri',
      fontSize: 14,
      color: BNAS_PPT_THEME.mutedTextHex,
      align: 'center',
    }
  );

  const safeClient = (proposal.clientName || 'Proposal')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  await pptx.writeFile({ fileName: `Proposal_${safeClient || 'BNAS'}.pptx` });
}

export async function exportPPTProposalPdf(
  proposal: PPTProposalRecord,
  inventory: InventorySite[]
) {
  const [logoDataUrl] = await Promise.all([ensureBnasLogoTransparent()]);
  const backdropDataUrl = renderHoneycombBackdropDataUrl(1600, 1200);
  const zoneGroups = groupProposalItemsByZone(proposal, inventory);
  const uniqueZonesLabel = zoneGroups.map((g) => g.zone.toUpperCase()).join(', ') || 'GUWAHATI';
  const formattedDate = formatProposalDate(proposal.createdAt);

  // 4:3 presentation page size in mm: 254mm x 190.5mm (exact 10" x 7.5")
  const pageW = 254;
  const pageH = 190.5;
  const inToMm = (inches: number) => inches * 25.4;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [pageW, pageH] });

  const drawBrandedBg = () => {
    if (backdropDataUrl) {
      doc.addImage(backdropDataUrl, 'PNG', 0, 0, pageW, pageH);
    } else {
      doc.setFillColor(0, 75, 158);
      doc.rect(0, 0, pageW, pageH, 'F');
    }
    if (logoDataUrl) {
      const logoW = inToMm(1.68);
      const logoH = logoW / BNAS_LOGO_ASPECT;
      doc.addImage(
        logoDataUrl,
        'PNG',
        pageW - logoW - inToMm(0.38),
        pageH - logoH - inToMm(0.34),
        logoW,
        logoH
      );
    }
  };

  // SLIDE 1: Cover
  drawBrandedBg();
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(34);
  doc.text((proposal.title || 'MEDIA PROPOSAL').toUpperCase(), inToMm(0.92), inToMm(1.9));

  doc.setTextColor(139, 180, 232);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text('PREPARED EXCLUSIVELY FOR', inToMm(0.92), inToMm(2.74));

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(23);
  doc.text((proposal.clientName || 'VALUED CLIENT').toUpperCase(), inToMm(0.92), inToMm(3.22));

  doc.setTextColor(184, 210, 242);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  doc.text(
    `Date: ${formattedDate}  |  Zones: ${uniqueZonesLabel}`,
    inToMm(0.92),
    inToMm(4.55)
  );

  // Zone Chapters & Location Slides
  for (const group of zoneGroups) {
    doc.addPage([pageW, pageH], 'landscape');
    drawBrandedBg();

    doc.setTextColor(139, 180, 232);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('LOCATION CHAPTER  •  ZONE INVENTORY', inToMm(0.92), inToMm(1.95));

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(36);
    doc.text(group.zone.toUpperCase(), inToMm(0.92), inToMm(2.78));

    const siteWord = group.entries.length === 1 ? 'Billboard Site' : 'Billboard Sites';
    doc.setTextColor(184, 210, 242);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    doc.text(
      `${group.state}  |  ${group.entries.length} ${siteWord} Proposed`,
      inToMm(0.92),
      inToMm(4.08)
    );

    for (const entry of group.entries) {
      const { item, site, globalIndex } = entry;
      doc.addPage([pageW, pageH], 'landscape');
      doc.setFillColor(0, 75, 158);
      doc.rect(0, 0, pageW, pageH, 'F');

      const headerPrefix = `LOCATION #${globalIndex}  —  ${item.siteCode}`;
      const statusLabel = (site?.status || 'Available').toUpperCase();
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13.5);
      doc.setTextColor(255, 255, 255);
      doc.text(headerPrefix, inToMm(0.48), inToMm(0.55));
      const prefixW = doc.getTextWidth(headerPrefix);
      if (statusLabel === 'AVAILABLE') doc.setTextColor(0, 200, 150);
      else if (statusLabel === 'BOOKED') doc.setTextColor(251, 191, 36);
      else doc.setTextColor(248, 113, 113);
      doc.text(`   •   ${statusLabel}`, inToMm(0.48) + prefixW, inToMm(0.55));

      const primarySrc = resolveSiteImage(site?.photos?.[item.primaryPhotoKey]);
      const secondarySrc = resolveSiteImage(site?.photos?.[item.secondaryPhotoKey]);
      const [primaryDataUrl, secondaryDataUrl] = await Promise.all([
        loadCroppedImageDataUrl(primarySrc, 1374, 777),
        loadCroppedImageDataUrl(secondarySrc, 668, 504),
      ]);

      if (primaryDataUrl) {
        doc.addImage(
          primaryDataUrl,
          'JPEG',
          inToMm(0.42),
          inToMm(0.84),
          inToMm(9.16),
          inToMm(5.18)
        );
      }
      if (secondaryDataUrl) {
        doc.addImage(
          secondaryDataUrl,
          'JPEG',
          inToMm(6.24),
          inToMm(4.56),
          inToMm(3.34),
          inToMm(2.52)
        );
      }

      const specRows: [string, string][] = [
        ['Media Code: ', item.siteCode],
        ['Size: ', formatSiteSizeForProposal(site, item.dimensions)],
        ['Location: ', item.location],
        ['Facing: ', site?.facingDirection || 'Main Road'],
        ['Visibility: ', 'High'],
      ];
      let curY = inToMm(6.27);
      doc.setFontSize(10.5);
      for (const [label, value] of specRows) {
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(139, 180, 232);
        doc.text(label, inToMm(0.48), curY);
        const lw = doc.getTextWidth(label);
        doc.setTextColor(255, 255, 255);
        doc.text(value, inToMm(0.48) + lw, curY);
        curY += 6.2;
      }
    }
  }

  // FINAL SLIDE: Thank You
  doc.addPage([pageW, pageH], 'landscape');
  drawBrandedBg();
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(36);
  doc.text('THANK YOU', pageW / 2, inToMm(2.48), { align: 'center' });

  doc.setTextColor(184, 210, 242);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.text(
    "We look forward to partnering on your brand's outdoor visibility campaign.",
    pageW / 2,
    inToMm(3.6),
    { align: 'center' }
  );

  const safeClient = (proposal.clientName || 'Proposal')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  doc.save(`Proposal_${safeClient || 'BNAS'}.pdf`);
}

export function exportPPTProposalExcel(proposal: PPTProposalRecord, inventory: InventorySite[]) {
  const rows = proposal.items.map((it, idx) => {
    const site = inventory.find((s) => s.id === it.siteId);
    return {
      SL: idx + 1,
      'Site Code': it.siteCode,
      Location: it.location,
      State: site?.state || '',
      Zone: site?.zone || '',
      Dimensions: it.dimensions,
      'Total Sq Ft': it.totalSqFt,
      'Primary Photo': it.primaryPhotoKey,
      'Secondary Photo': it.secondaryPhotoKey,
      'Default Monthly Rate / Sq Ft': site?.defaultRatePerSqFt || 0,
    };
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'PPT Proposal');
  XLSX.writeFile(wb, `${proposal.title.replace(/\s+/g, '_')}.xlsx`);
}

export function exportLandlordPaymentReceiptPdf(
  payment: LandlordPaymentRecord,
  agreement?: LandlordAgreementRecord,
  landlord?: LandlordRecord
) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 210mm
  const pageH = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 12;
  const innerW = pageW - margin * 2; // 186mm

  // 1. A4 Outer & Inner Certificate Border Frame (BNAS Logo Color Palette)
  doc.setFillColor(239, 246, 255);
  doc.rect(0, 0, pageW, pageH, 'F');

  doc.setFillColor(255, 255, 255);
  doc.rect(margin, margin, innerW, pageH - margin * 2, 'F');

  doc.setDrawColor(29, 78, 216); // BNAS Logo Royal Blue
  doc.setLineWidth(0.9);
  doc.rect(margin, margin, innerW, pageH - margin * 2);

  doc.setDrawColor(191, 219, 254);
  doc.setLineWidth(0.35);
  doc.rect(margin + 2, margin + 2, innerW - 4, pageH - margin * 2 - 4);

  // 2. Executive Letterhead Band (BNAS Royal Blue + Yellow Swoosh Accent)
  const headerX = margin + 2;
  const headerY = margin + 2;
  const headerW = innerW - 4;

  doc.setFillColor(29, 78, 216);
  doc.rect(headerX, headerY, headerW, 34, 'F');

  doc.setFillColor(250, 204, 21);
  doc.rect(headerX, headerY, 3.5, 34, 'F');
  doc.rect(headerX, headerY + 34, headerW, 1.6, 'F');

  const logoW = addBnasLogoToPdf(doc, headerX + 6.5, headerY + 6.5, 19);
  const textX = logoW > 0 ? headerX + 6.5 + logoW + 4.5 : headerX + 9;

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(logoW > 0 ? 13.5 : 16);
  doc.text(FIRM_INFO.name, textX, headerY + 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(219, 234, 254);
  doc.text(FIRM_INFO.address, textX, headerY + 18);
  doc.text(
    `GSTIN: ${FIRM_INFO.gstin}  |  Accts: ${FIRM_INFO.accountsPhone}`,
    textX,
    headerY + 23.5
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(254, 240, 138);
  doc.text('TOTAL OUTDOOR SOLUTIONS  |  OOH MEDIA  |  HOARDINGS', textX, headerY + 29);

  // Right-side "LANDLORD MONEY RECEIPT" Badge inside Header
  doc.setFillColor(30, 58, 138);
  doc.setDrawColor(250, 204, 21);
  doc.setLineWidth(0.4);
  doc.roundedRect(headerX + headerW - 55, headerY + 7, 51, 19, 2, 2, 'FD');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('LANDLORD RECEIPT', headerX + headerW - 29.5, headerY + 14.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(254, 240, 138);
  doc.text('HOARDING SITE VOUCHER', headerX + headerW - 29.5, headerY + 20.5, { align: 'center' });

  // 3. Receipt No & Date Ribbon
  const ribbonY = headerY + 39;
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.setLineWidth(0.35);
  doc.roundedRect(headerX + 4, ribbonY, headerW - 8, 13, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 64, 175);
  doc.text('LANDLORD RECEIPT NO :', headerX + 8, ribbonY + 8);
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(payment.receiptNo, headerX + 49, ribbonY + 8);

  const formattedDate = formatLedgerDdMmYyyy(payment.paymentDate);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 64, 175);
  doc.text('PAYMENT DATE :', headerX + headerW - 56, ribbonY + 8);
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(formattedDate, headerX + headerW - 10, ribbonY + 8, { align: 'right' });

  // 4. Appreciation Banner
  const punchY = ribbonY + 17;
  doc.setFillColor(254, 252, 232);
  doc.setDrawColor(234, 179, 8);
  doc.setLineWidth(0.45);
  doc.roundedRect(headerX + 4, punchY, headerW - 8, 16, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 58, 138);
  doc.text(
    'Landlord Hoarding Site Payment Acknowledgement',
    pageW / 2,
    punchY + 6.5,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.3);
  doc.setTextColor(29, 78, 216);
  doc.text(
    'Thank you for your valued property partnership with BNAS Private Limited.',
    pageW / 2,
    punchY + 12.2,
    { align: 'center' }
  );

  // 5. Details Table
  const landlordLines = [payment.landlordName];
  if (landlord) {
    const meta: string[] = [];
    if (landlord.contactNo) meta.push(`Ph: ${landlord.contactNo}`);
    if (landlord.email) meta.push(landlord.email);
    if (meta.length) landlordLines.push(meta.join('  |  '));
    if (landlord.address) landlordLines.push(landlord.address);
  }

  const fileAndZone = [
    payment.fileNo || agreement?.fileNo ? `File: ${payment.fileNo || agreement?.fileNo}` : '',
    payment.zone || agreement?.zone ? `Zone: ${payment.zone || agreement?.zone}` : '',
  ]
    .filter(Boolean)
    .join('   |   ') || '—';

  const bankSummary =
    payment.bankDetails ||
    (agreement
      ? [
          agreement.bankName ? `Bank: ${agreement.bankName}` : '',
          agreement.accountNumber ? `A/C: ${agreement.accountNumber}` : '',
          agreement.ifscCode ? `IFSC: ${agreement.ifscCode}` : '',
          agreement.upiId ? `UPI: ${agreement.upiId}` : '',
        ]
          .filter(Boolean)
          .join('  |  ')
      : '');

  const paymentDetailsText = payment.referenceNo
    ? `Ref / UTR / Cheque: ${payment.referenceNo}`
    : '—';

  const amountText = `Rs ${payment.amountPaid.toLocaleString('en-IN')}.00\n(${numberToIndianWords(payment.amountPaid)})`;

  autoTable(doc, {
    startY: punchY + 20,
    margin: { left: headerX + 4, right: margin + 6 },
    theme: 'grid',
    head: [['LANDLORD RECEIPT PARTICULARS', 'AGREEMENT & PAYMENT DETAILS']],
    body: [
      ['PAID WITH THANKS TO LANDLORD', landlordLines.join('\n')],
      ['AMOUNT PAID (INR)', amountText],
      ['AGREEMENT FILE NO & ZONE', fileAndZone],
      ['LINKED SITE CODE(S)', payment.siteCode || agreement?.siteCodes?.join(', ') || '—'],
      ['HOARDING SITE PERIOD COVERED', payment.periodCovered || '—'],
      ['MODE OF PAYMENT', payment.paymentMode.toUpperCase()],
      ['PAYMENT DETAILS', paymentDetailsText],
      ['LANDLORD BANK DETAILS', bankSummary || '—'],
      [
        'RECEIPT NO & REMARKS',
        `${payment.receiptNo}${payment.remarks ? `\nRemarks: ${payment.remarks}` : ''}`,
      ],
    ],
    styles: {
      fontSize: 9,
      cellPadding: 3.5,
      lineColor: [191, 219, 254],
      lineWidth: 0.3,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [29, 78, 216],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
    },
    columnStyles: {
      0: {
        cellWidth: 68,
        fontStyle: 'bold',
        fillColor: [239, 246, 255],
        textColor: [30, 58, 138],
        fontSize: 8.2,
      },
      1: {
        cellWidth: headerW - 8 - 68,
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        fontSize: 9.2,
      },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === 1 && data.column.index === 1) {
        data.cell.styles.textColor = [30, 58, 138];
        data.cell.styles.fillColor = [239, 246, 255];
        data.cell.styles.fontSize = 10;
      }
    },
  });

  const tableEndY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 195;

  // 6. Summary Cards
  const cardY = tableEndY + 7;
  const cardGap = 4;
  const cardW = (headerW - 8 - cardGap) / 2;

  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(147, 197, 253);
  doc.roundedRect(headerX + 4, cardY, cardW, 19, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(29, 78, 216);
  doc.text('HOARDING SITE PERIOD', headerX + 8, cardY + 6.5);
  doc.setFontSize(11);
  doc.setTextColor(30, 58, 138);
  doc.text(payment.periodCovered || '—', headerX + 8, cardY + 14);

  const card2X = headerX + 4 + cardW + cardGap;
  doc.setFillColor(29, 78, 216);
  doc.setDrawColor(30, 58, 138);
  doc.roundedRect(card2X, cardY, cardW, 19, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(254, 240, 138);
  doc.text('TOTAL HOARDING SITE PAID', card2X + 4, cardY + 6.5);
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text(`Rs ${payment.amountPaid.toLocaleString('en-IN')}/-`, card2X + 4, cardY + 14);

  // 7. Computer-Generated Electronic Notice Footer
  const footerY = pageH - 42;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(headerX + 4, footerY, headerW - 8, 20, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(29, 78, 216);
  doc.text(
    'THIS IS A COMPUTER-GENERATED RECEIPT AND DOES NOT REQUIRE ANY SIGNATURE.',
    pageW / 2,
    footerY + 8,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Issued electronically by ${FIRM_INFO.name}  |  Accounts & Finance Department  |  GSTIN: ${FIRM_INFO.gstin}`,
    pageW / 2,
    footerY + 14.5,
    { align: 'center' }
  );

  doc.save(`${payment.receiptNo}.pdf`);
}

export function exportMoneyReceiptPdf(
  receipt: MoneyReceiptRecord,
  clientInfo?: ClientRecord
) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 210mm
  const pageH = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 12;
  const innerW = pageW - margin * 2; // 186mm

  // 1. Elegant A4 Outer & Inner Certificate Border Frame (BNAS Logo Color Palette)
  doc.setFillColor(239, 246, 255);
  doc.rect(0, 0, pageW, pageH, 'F');

  doc.setFillColor(255, 255, 255);
  doc.rect(margin, margin, innerW, pageH - margin * 2, 'F');

  doc.setDrawColor(29, 78, 216); // BNAS Logo Royal Blue
  doc.setLineWidth(0.9);
  doc.rect(margin, margin, innerW, pageH - margin * 2);

  doc.setDrawColor(191, 219, 254); // Soft Ice Blue inner rule
  doc.setLineWidth(0.35);
  doc.rect(margin + 2, margin + 2, innerW - 4, pageH - margin * 2 - 4);

  // 2. Executive Letterhead Band (BNAS Royal Blue + Yellow Swoosh Accent)
  const headerX = margin + 2;
  const headerY = margin + 2;
  const headerW = innerW - 4;

  doc.setFillColor(29, 78, 216);
  doc.rect(headerX, headerY, headerW, 34, 'F');

  // Logo Yellow Vertical Accent Strip on left edge of header
  doc.setFillColor(250, 204, 21);
  doc.rect(headerX, headerY, 3.5, 34, 'F');

  // Logo Yellow bottom swoosh rule under header
  doc.setFillColor(250, 204, 21);
  doc.rect(headerX, headerY + 34, headerW, 1.6, 'F');

  const mrLogoW = addBnasLogoToPdf(doc, headerX + 6.5, headerY + 6.5, 19);
  const mrTextX = mrLogoW > 0 ? headerX + 6.5 + mrLogoW + 4.5 : headerX + 9;

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(mrLogoW > 0 ? 13.5 : 16);
  doc.text(FIRM_INFO.name, mrTextX, headerY + 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(219, 234, 254);
  doc.text(FIRM_INFO.address, mrTextX, headerY + 18);
  doc.text(
    `GSTIN: ${FIRM_INFO.gstin}  |  Accts: ${FIRM_INFO.accountsPhone}`,
    mrTextX,
    headerY + 23.5
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(254, 240, 138);
  doc.text('TOTAL OUTDOOR SOLUTIONS  |  OOH MEDIA  |  HOARDINGS', mrTextX, headerY + 29);

  // Right-side "MONEY RECEIPT" Badge inside Header
  doc.setFillColor(30, 58, 138);
  doc.setDrawColor(250, 204, 21);
  doc.setLineWidth(0.4);
  doc.roundedRect(headerX + headerW - 49, headerY + 7, 45, 19, 2, 2, 'FD');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('MONEY RECEIPT', headerX + headerW - 26.5, headerY + 14.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(254, 240, 138);
  doc.text('ORIGINAL / CLIENT COPY', headerX + headerW - 26.5, headerY + 20.5, { align: 'center' });

  // 3. Receipt No & Date Ribbon
  const ribbonY = headerY + 39;
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.setLineWidth(0.35);
  doc.roundedRect(headerX + 4, ribbonY, headerW - 8, 13, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 64, 175);
  doc.text('MONEY RECEIPT NO :', headerX + 8, ribbonY + 8);
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(receipt.receiptNo, headerX + 44, ribbonY + 8);

  const formattedDate = formatLedgerDdMmYyyy(receipt.receiptDate);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 64, 175);
  doc.text('RECEIPT DATE :', headerX + headerW - 56, ribbonY + 8);
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(formattedDate, headerX + headerW - 10, ribbonY + 8, { align: 'right' });

  // 4. Cool Appreciation Punchline Hero Banner (Logo Blue + Yellow Trim)
  const punchY = ribbonY + 17;
  doc.setFillColor(254, 252, 232);
  doc.setDrawColor(234, 179, 8);
  doc.setLineWidth(0.45);
  doc.roundedRect(headerX + 4, punchY, headerW - 8, 16, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 58, 138);
  doc.text(
    'Thank you so much for your payment!',
    pageW / 2,
    punchY + 6.5,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.3);
  doc.setTextColor(29, 78, 216);
  doc.text(
    'We truly appreciate your prompt settlement, valued partnership, and continued trust in BNAS Private Limited.',
    pageW / 2,
    punchY + 12.2,
    { align: 'center' }
  );

  // 5. Structured Money Receipt Details Table
  const purpose = receipt.paymentPurpose || (receipt.billNo ? 'Against Bill' : 'On Account');
  const againstText =
    purpose === 'Against Bill'
      ? receipt.billAllocations && receipt.billAllocations.length > 1
        ? `Against ${receipt.billAllocations.length} Bills:\n${receipt.billAllocations
            .map((a) => {
              const parts = [`Rs ${Number(a.amountReceived || 0).toLocaleString('en-IN')}`];
              if (Number(a.tdsAndDeduction || 0) > 0) {
                parts.push(`TDS Rs ${Number(a.tdsAndDeduction || 0).toLocaleString('en-IN')}`);
              }
              return `${a.billNo} (${parts.join(' + ')})`;
            })
            .join(', ')}`
        : `Against Bill No : ${receipt.billNo || 'N/A'}`
      : `${purpose.toUpperCase()}${receipt.billNo ? ` (Ref: ${receipt.billNo})` : ' Payment'}`;

  const isCash = receipt.paymentMode.toLowerCase() === 'cash';
  const bankDetailsParts: string[] = [];
  if (isCash) {
    bankDetailsParts.push('N/A — Cash Receipt');
  } else {
    if (receipt.bankName) bankDetailsParts.push(`Bank: ${receipt.bankName}`);
    if (receipt.referenceNo) bankDetailsParts.push(`Cheque / UTR / Ref No: ${receipt.referenceNo}`);
    if (receipt.instrumentDate) {
      bankDetailsParts.push(`Date: ${formatLedgerDdMmYyyy(receipt.instrumentDate)}`);
    } else if (receipt.receiptDate) {
      bankDetailsParts.push(`Txn Date: ${formattedDate}`);
    }
  }
  const bankDetailsText =
    bankDetailsParts.length > 0 ? bankDetailsParts.join('   |   ') : receipt.referenceNo || '—';

  const clientDetailsLines = [receipt.clientName];
  if (clientInfo) {
    const meta: string[] = [];
    if (clientInfo.gstNo) meta.push(`GSTIN: ${clientInfo.gstNo}`);
    if (clientInfo.contactNo) meta.push(`Ph: ${clientInfo.contactNo}`);
    if (meta.length) clientDetailsLines.push(meta.join('  |  '));
    if (clientInfo.address) clientDetailsLines.push(clientInfo.address);
  }

  const totalSettled = receipt.amountReceived + receipt.tdsAndDeduction;
  const amountText = `Rs ${receipt.amountReceived.toLocaleString('en-IN')}.00\n(${numberToIndianWords(receipt.amountReceived)})`;
  const tdsText =
    receipt.tdsAndDeduction > 0
      ? `Rs ${receipt.tdsAndDeduction.toLocaleString('en-IN')}.00  (Total Account Credit Settled: Rs ${totalSettled.toLocaleString('en-IN')}.00)`
      : `Nil (Rs 0.00)`;

  autoTable(doc, {
    startY: punchY + 20,
    margin: { left: headerX + 4, right: margin + 6 },
    theme: 'grid',
    head: [['RECEIPT PARTICULARS', 'PAYMENT & CLIENT DETAILS']],
    body: [
      ['RECEIVED WITH THANKS FROM', clientDetailsLines.join('\n')],
      ['AMOUNT RECEIVED', amountText],
      ['AGAINST BILL NO / ON ACCOUNT / ADVANCE', againstText],
      ['MODE OF PAYMENT', receipt.paymentMode.toUpperCase()],
      ['PAYMENT DETAILS', bankDetailsText],
      ['TDS AND OTHER DEDUCTION IF ANY', tdsText],
      [
        'MONEY RECEIPT NO',
        `${receipt.receiptNo}${receipt.remarks ? `\nRemarks: ${receipt.remarks}` : ''}`,
      ],
    ],
    styles: {
      fontSize: 9,
      cellPadding: 4.2,
      lineColor: [191, 219, 254],
      lineWidth: 0.3,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [29, 78, 216],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
    },
    columnStyles: {
      0: {
        cellWidth: 70,
        fontStyle: 'bold',
        fillColor: [239, 246, 255],
        textColor: [30, 58, 138],
        fontSize: 8.2,
      },
      1: {
        cellWidth: headerW - 8 - 70,
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        fontSize: 9.2,
      },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === 1 && data.column.index === 1) {
        data.cell.styles.textColor = [30, 58, 138];
        data.cell.styles.fillColor = [239, 246, 255];
        data.cell.styles.fontSize = 10;
      }
    },
  });

  const tableEndY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 185;

  // 6. Highlighted Settlement Summary Boxes (BNAS Logo Color Palette)
  const cardY = tableEndY + 8;
  const cardGap = 4;
  const cardW = (headerW - 8 - cardGap * 2) / 3;

  // Card 1: Net Amount Received
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(147, 197, 253);
  doc.roundedRect(headerX + 4, cardY, cardW, 20, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(29, 78, 216);
  doc.text('AMOUNT RECEIVED', headerX + 8, cardY + 6.5);
  doc.setFontSize(12);
  doc.setTextColor(30, 58, 138);
  doc.text(`Rs ${receipt.amountReceived.toLocaleString('en-IN')}/-`, headerX + 8, cardY + 14.5);

  // Card 2: TDS & Other Deduction
  const card2X = headerX + 4 + cardW + cardGap;
  doc.setFillColor(254, 252, 232);
  doc.setDrawColor(250, 204, 21);
  doc.roundedRect(card2X, cardY, cardW, 20, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(133, 77, 14);
  doc.text('TDS & OTHER DEDUCTION', card2X + 4, cardY + 6.5);
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(`Rs ${receipt.tdsAndDeduction.toLocaleString('en-IN')}/-`, card2X + 4, cardY + 14.5);

  // Card 3: Total Credited to Client Ledger
  const card3X = card2X + cardW + cardGap;
  doc.setFillColor(29, 78, 216);
  doc.setDrawColor(30, 58, 138);
  doc.roundedRect(card3X, cardY, cardW, 20, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(254, 240, 138);
  doc.text('TOTAL LEDGER CREDIT', card3X + 4, cardY + 6.5);
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text(`Rs ${totalSettled.toLocaleString('en-IN')}/-`, card3X + 4, cardY + 14.5);

  // 7. Closing Partner Punchline + Computer-Generated Notice (No Signature Required)
  const noteY = Math.max(cardY + 28, pageH - 64);
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(147, 197, 253);
  doc.roundedRect(headerX + 4, noteY, headerW - 8, 13, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 58, 138);
  doc.text(
    'Thank you for choosing BNAS Private Limited — Total Outdoor Solutions!',
    pageW / 2,
    noteY + 8,
    { align: 'center' }
  );

  // 8. Computer-Generated Document Footer (No Physical Signature Required)
  const footerY = pageH - 42;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(headerX + 4, footerY, headerW - 8, 20, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(29, 78, 216);
  doc.text(
    'THIS IS A COMPUTER-GENERATED RECEIPT AND DOES NOT REQUIRE ANY SIGNATURE.',
    pageW / 2,
    footerY + 8,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Issued electronically by ${FIRM_INFO.name}  |  Accounts & Finance Department  |  GSTIN: ${FIRM_INFO.gstin}`,
    pageW / 2,
    footerY + 14.5,
    { align: 'center' }
  );

  doc.save(`${receipt.receiptNo}.pdf`);
}

export function exportClientAdjustmentPdf(
  adjustment: ClientAdjustmentRecord,
  clientInfo?: ClientRecord
) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 210mm
  const pageH = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 12;
  const innerW = pageW - margin * 2; // 186mm

  // 1. A4 Outer & Inner Frame
  doc.setFillColor(255, 251, 235);
  doc.rect(0, 0, pageW, pageH, 'F');

  doc.setFillColor(255, 255, 255);
  doc.rect(margin, margin, innerW, pageH - margin * 2, 'F');

  doc.setDrawColor(180, 83, 9); // Deep Amber/Slate Executive Border
  doc.setLineWidth(0.9);
  doc.rect(margin, margin, innerW, pageH - margin * 2);

  doc.setDrawColor(253, 230, 138);
  doc.setLineWidth(0.35);
  doc.rect(margin + 2, margin + 2, innerW - 4, pageH - margin * 2 - 4);

  // 2. Executive Letterhead Band
  const headerX = margin + 2;
  const headerY = margin + 2;
  const headerW = innerW - 4;

  doc.setFillColor(15, 23, 42);
  doc.rect(headerX, headerY, headerW, 34, 'F');

  doc.setFillColor(245, 158, 11);
  doc.rect(headerX, headerY, 3.5, 34, 'F');
  doc.rect(headerX, headerY + 34, headerW, 1.6, 'F');

  const logoW = addBnasLogoToPdf(doc, headerX + 6.5, headerY + 6.5, 19);
  const textX = logoW > 0 ? headerX + 6.5 + logoW + 4.5 : headerX + 9;

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(logoW > 0 ? 13.5 : 16);
  doc.text(FIRM_INFO.name, textX, headerY + 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(226, 232, 240);
  doc.text(FIRM_INFO.address, textX, headerY + 18);
  doc.text(
    `GSTIN: ${FIRM_INFO.gstin}  |  Accts: ${FIRM_INFO.accountsPhone}`,
    textX,
    headerY + 23.5
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(253, 230, 138);
  doc.text('TOTAL OUTDOOR SOLUTIONS  |  ACCOUNTS & CLIENT LEDGER ADJUSTMENT', textX, headerY + 29);

  // Right Badge
  doc.setFillColor(120, 53, 15);
  doc.setDrawColor(245, 158, 11);
  doc.setLineWidth(0.4);
  doc.roundedRect(headerX + headerW - 55, headerY + 7, 51, 19, 2, 2, 'FD');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('CREDIT ADJUSTMENT', headerX + headerW - 29.5, headerY + 14.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  doc.setTextColor(254, 243, 199);
  doc.text('TDS / OTHER CREDIT NOTE', headerX + headerW - 29.5, headerY + 20.5, { align: 'center' });

  // 3. Voucher No & Date Ribbon
  const ribbonY = headerY + 39;
  doc.setFillColor(255, 251, 235);
  doc.setDrawColor(253, 230, 138);
  doc.setLineWidth(0.35);
  doc.roundedRect(headerX + 4, ribbonY, headerW - 8, 13, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(146, 64, 14);
  doc.text('ADJUSTMENT VOUCHER NO :', headerX + 8, ribbonY + 8);
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(adjustment.adjustmentNo, headerX + 55, ribbonY + 8);

  const formattedDate = formatLedgerDdMmYyyy(adjustment.adjustmentDate);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(146, 64, 14);
  doc.text('DATE :', headerX + headerW - 44, ribbonY + 8);
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(formattedDate, headerX + headerW - 10, ribbonY + 8, { align: 'right' });

  // 4. Banner
  const punchY = ribbonY + 17;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.roundedRect(headerX + 4, punchY, headerW - 8, 15, 2, 2, 'FD');

  const isVendorBillAdj = adjustment.adjustmentType === 'Vendor Bill Adjustment';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(
    isVendorBillAdj
      ? 'LESS: VENDOR BILL ADJUSTMENT CREDIT VOUCHER'
      : 'TDS & OTHER ADJUSTMENT CREDIT VOUCHER',
    pageW / 2,
    punchY + 6.2,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    isVendorBillAdj
      ? 'Vendor Bill amount adjusted & deducted directly from Client Account Ledger & Outstanding Statement.'
      : 'Credited directly to Client Account Ledger & Outstanding Statement as per Accounts confirmation.',
    pageW / 2,
    punchY + 11.8,
    { align: 'center' }
  );

  // 5. Details Table
  const clientDetailsLines = [adjustment.clientName];
  if (clientInfo) {
    const meta: string[] = [];
    if (clientInfo.gstNo) meta.push(`GSTIN: ${clientInfo.gstNo}`);
    if (clientInfo.contactNo) meta.push(`Ph: ${clientInfo.contactNo}`);
    if (meta.length) clientDetailsLines.push(meta.join('  |  '));
    if (clientInfo.address) clientDetailsLines.push(clientInfo.address);
  }

  const againstText =
    adjustment.purpose === 'Against Bill'
      ? `Against Bill No : ${adjustment.billNo || 'N/A'}${
          adjustment.markBillAsPaid ? '  (Marked as Paid in Outstanding Report)' : ''
        }`
      : 'ON ACCOUNT ADJUSTMENT';

  const amountText = `Rs ${adjustment.amount.toLocaleString('en-IN')}.00\n(${numberToIndianWords(adjustment.amount)})`;

  const vendorDetailsParts = [
    adjustment.vendorName ? `Vendor: ${adjustment.vendorName}` : '',
    adjustment.vendorBillNo ? `Vendor Bill No: ${adjustment.vendorBillNo}` : '',
    adjustment.vendorBillDate
      ? `Vendor Bill Date: ${formatLedgerDdMmYyyy(adjustment.vendorBillDate)}`
      : '',
  ].filter(Boolean);

  const detailRows: [string, string][] = [
    ['CLIENT ACCOUNT CREDITED', clientDetailsLines.join('\n')],
    ['ADJUSTMENT CATEGORY', adjustment.adjustmentType.toUpperCase()],
    ['CREDIT AMOUNT ADJUSTED', amountText],
    ['AGAINST BILL NO / ON ACCOUNT', againstText],
    ...(isVendorBillAdj && vendorDetailsParts.length > 0
      ? [['VENDOR BILL PARTICULARS', vendorDetailsParts.join('  |  ')] as [string, string]]
      : []),
    ['TDS SECTION / CREDIT NOTE / REF NO', adjustment.tdsSectionOrRef || '—'],
    ['REMARKS / NARRATION', adjustment.remarks || '—'],
    ['ADJUSTMENT VOUCHER NO', `${adjustment.adjustmentNo}  (Posted by: ${adjustment.createdBy || 'Finance'})`],
  ];

  autoTable(doc, {
    startY: punchY + 19,
    margin: { left: headerX + 4, right: margin + 6 },
    theme: 'grid',
    head: [['ADJUSTMENT PARTICULARS', 'CLIENT & CREDIT DETAILS']],
    body: detailRows,
    styles: {
      fontSize: 9,
      cellPadding: 4.2,
      lineColor: [253, 230, 138],
      lineWidth: 0.3,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
    },
    columnStyles: {
      0: {
        cellWidth: 70,
        fontStyle: 'bold',
        fillColor: [255, 251, 235],
        textColor: [146, 64, 14],
        fontSize: 8.2,
      },
      1: {
        cellWidth: headerW - 8 - 70,
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        fontSize: 9.2,
      },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === 2 && data.column.index === 1) {
        data.cell.styles.textColor = [146, 64, 14];
        data.cell.styles.fillColor = [255, 251, 235];
        data.cell.styles.fontSize = 10;
      }
    },
  });

  const tableEndY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 185;

  // 6. Highlighted Ledger Credit Summary Box
  const cardY = tableEndY + 8;
  const cardGap = 4;
  const cardW = (headerW - 8 - cardGap) / 2;

  doc.setFillColor(255, 251, 235);
  doc.setDrawColor(245, 158, 11);
  doc.roundedRect(headerX + 4, cardY, cardW, 20, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(146, 64, 14);
  doc.text('ADJUSTMENT TYPE', headerX + 8, cardY + 6.5);
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(adjustment.adjustmentType, headerX + 8, cardY + 14.5);

  const card2X = headerX + 4 + cardW + cardGap;
  doc.setFillColor(15, 23, 42);
  doc.setDrawColor(15, 23, 42);
  doc.roundedRect(card2X, cardY, cardW, 20, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(253, 230, 138);
  doc.text('TOTAL CREDITED TO CLIENT OUTSTANDING', card2X + 4, cardY + 6.5);
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text(`Rs ${adjustment.amount.toLocaleString('en-IN')}/-`, card2X + 4, cardY + 14.5);

  // 7. Computer-Generated Footer
  const footerY = pageH - 42;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(headerX + 4, footerY, headerW - 8, 20, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(146, 64, 14);
  doc.text(
    'THIS IS A COMPUTER-GENERATED CREDIT ADJUSTMENT VOUCHER AND DOES NOT REQUIRE ANY SIGNATURE.',
    pageW / 2,
    footerY + 8,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Issued electronically by ${FIRM_INFO.name}  |  Accounts & Finance Department  |  GSTIN: ${FIRM_INFO.gstin}`,
    pageW / 2,
    footerY + 14.5,
    { align: 'center' }
  );

  doc.save(`${adjustment.adjustmentNo}.pdf`);
}

export function exportDailyBlankHoardingReport(
  sites: InventorySite[],
  reportDate: string,
  format: 'pdf' | 'excel',
  zoneFilter = 'ALL'
) {
  const normalizedZone = zoneFilter && zoneFilter !== 'ALL' ? zoneFilter : 'ALL';
  const blankSites = sites.filter(
    (s) =>
      s.status === 'Available' &&
      (normalizedZone === 'ALL' || (s.zone || 'Unassigned') === normalizedZone)
  );

  // Group blank sites by State + Zone
  const zoneGroups = new Map<
    string,
    { state: string; zone: string; sites: InventorySite[] }
  >();
  for (const s of blankSites) {
    const state = s.state || 'Unassigned';
    const zone = s.zone || 'Unassigned';
    const key = `${state}::${zone}`;
    if (!zoneGroups.has(key)) {
      zoneGroups.set(key, { state, zone, sites: [] });
    }
    zoneGroups.get(key)!.sites.push(s);
  }

  const orderedGroups = Array.from(zoneGroups.values()).sort((a, b) =>
    a.state === b.state
      ? a.zone.localeCompare(b.zone)
      : a.state.localeCompare(b.state)
  );
  const totalSqFt = blankSites.reduce((a, b) => a + b.totalSqFt, 0);
  const safeZoneSlug =
    normalizedZone === 'ALL'
      ? 'Zonewise'
      : normalizedZone.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Zone';

  if (format === 'excel') {
    const wb = XLSX.utils.book_new();
    const usedNames = new Set<string>(['zone summary', 'all blank (zonewise)']);

    const mapSiteRow = (s: InventorySite, idx: number) => ({
      'SL No': idx + 1,
      Zone: s.zone || 'Unassigned',
      State: s.state || 'Unassigned',
      Code: s.code,
      Location: s.location,
      'Facing Direction / Visibility': s.facingDirection || '',
      'Media Type': s.mediaType,
      Type: s.type,
      Ownership: s.ownership,
      'Size (W×H)': `${s.widthFt}x${s.heightFt}`,
      'Total Sq. Ft.': s.totalSqFt,
      'Rate / Sq. Ft.': s.defaultRatePerSqFt,
    });

    if (normalizedZone === 'ALL') {
      const summaryRows: Record<string, string | number>[] = orderedGroups.map(
        (g, idx) => {
          const zSqFt = g.sites.reduce((sum, s) => sum + s.totalSqFt, 0);
          const bnasSqFt = g.sites
            .filter((s) => s.ownership === 'BNAS')
            .reduce((sum, s) => sum + s.totalSqFt, 0);
          const bestSqFt = g.sites
            .filter((s) => s.ownership === 'BEST')
            .reduce((sum, s) => sum + s.totalSqFt, 0);
          const hiredSqFt = g.sites
            .filter((s) => s.ownership === 'HIRED')
            .reduce((sum, s) => sum + s.totalSqFt, 0);
          return {
            'SL No': idx + 1,
            State: g.state,
            Zone: g.zone,
            'Blank Sites': g.sites.length,
            'BNAS Sq. Ft.': bnasSqFt,
            'BEST Sq. Ft.': bestSqFt,
            'HIRED Sq. Ft.': hiredSqFt,
            'Total Blank Sq. Ft.': zSqFt,
          };
        }
      );
      summaryRows.push({
        'SL No': '',
        State: 'GRAND TOTAL',
        Zone: `${orderedGroups.length} Zone(s)`,
        'Blank Sites': blankSites.length,
        'BNAS Sq. Ft.': blankSites
          .filter((s) => s.ownership === 'BNAS')
          .reduce((sum, s) => sum + s.totalSqFt, 0),
        'BEST Sq. Ft.': blankSites
          .filter((s) => s.ownership === 'BEST')
          .reduce((sum, s) => sum + s.totalSqFt, 0),
        'HIRED Sq. Ft.': blankSites
          .filter((s) => s.ownership === 'HIRED')
          .reduce((sum, s) => sum + s.totalSqFt, 0),
        'Total Blank Sq. Ft.': totalSqFt,
      });

      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(summaryRows),
        'Zone Summary'
      );

      const allSorted = orderedGroups.flatMap((g) => g.sites);
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(allSorted.map(mapSiteRow)),
        'All Blank (Zonewise)'
      );

      for (const g of orderedGroups) {
        const sheetName = toSafeSheetName(g.zone, usedNames);
        XLSX.utils.book_append_sheet(
          wb,
          XLSX.utils.json_to_sheet(g.sites.map(mapSiteRow)),
          sheetName
        );
      }

      XLSX.writeFile(
        wb,
        `BNAS_Zonewise_Blank_Hoarding_Report_${reportDate}.xlsx`
      );
      return;
    }

    const singleRows = blankSites.map(mapSiteRow);
    const sheetName = toSafeSheetName(normalizedZone, new Set<string>());
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(singleRows),
      sheetName
    );
    XLSX.writeFile(
      wb,
      `BNAS_Blank_Hoarding_${safeZoneSlug}_${reportDate}.xlsx`
    );
    return;
  }

  const doc = new jsPDF();
  const title =
    normalizedZone === 'ALL'
      ? `ZONEWISE DAILY BLANK HOARDING REPORT (${reportDate})`
      : `BLANK HOARDING REPORT — ${normalizedZone.toUpperCase()} (${reportDate})`;
  addPdfLetterhead(
    doc,
    title,
    `Zones: ${orderedGroups.length}  |  Total Available Sites: ${blankSites.length}  |  Total Available Sq. Ft.: ${totalSqFt.toLocaleString('en-IN')}`
  );

  let nextY = 52;

  // Compact Zonewise Summary block when exporting all zones
  if (normalizedZone === 'ALL' && orderedGroups.length > 0) {
    autoTable(doc, {
      startY: nextY,
      head: [['SL', 'State', 'Zone', 'Blank Sites', 'Available Sq. Ft.']],
      body: [
        ...orderedGroups.map((g, idx) => [
          idx + 1,
          g.state,
          g.zone,
          g.sites.length,
          g.sites.reduce((sum, s) => sum + s.totalSqFt, 0).toLocaleString('en-IN'),
        ]),
        [
          '',
          'GRAND TOTAL',
          `${orderedGroups.length} Zone(s)`,
          blankSites.length,
          totalSqFt.toLocaleString('en-IN'),
        ],
      ],
      styles: { fontSize: 8 },
      headStyles: { fillColor: [30, 58, 138] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 12 },
        3: { halign: 'right', cellWidth: 26 },
        4: { halign: 'right', cellWidth: 36 },
      },
      didParseCell: (hookData) => {
        if (
          hookData.section === 'body' &&
          hookData.row.index === orderedGroups.length
        ) {
          hookData.cell.styles.fontStyle = 'bold';
          hookData.cell.styles.fillColor = [241, 245, 249];
        }
      },
    });
    nextY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY || 52) + 8;
  }

  // Zonewise Detailed Table with Zone Section Headers & Zone Subtotals
  const detailBody: any[] = [];
  for (const g of orderedGroups) {
    const zSqFt = g.sites.reduce((sum, s) => sum + s.totalSqFt, 0);
    detailBody.push([
      {
        content: `ZONE: ${g.zone.toUpperCase()} (${g.state})  —  ${g.sites.length} Blank Site(s) · ${zSqFt.toLocaleString('en-IN')} Sq. Ft.`,
        colSpan: 8,
        styles: {
          fillColor: [226, 232, 240],
          textColor: [15, 23, 42],
          fontStyle: 'bold',
          fontSize: 8,
        },
      },
    ]);
    g.sites.forEach((s, idx) => {
      detailBody.push([
        idx + 1,
        s.code,
        s.location,
        s.mediaType,
        s.ownership,
        `${s.widthFt}x${s.heightFt}`,
        s.totalSqFt.toLocaleString('en-IN'),
        `Rs ${s.defaultRatePerSqFt}`,
      ]);
    });
    detailBody.push([
      {
        content: `Subtotal — ${g.zone} (${g.sites.length} site${g.sites.length === 1 ? '' : 's'})`,
        colSpan: 6,
        styles: {
          halign: 'right',
          fontStyle: 'bold',
          fillColor: [248, 250, 252],
          textColor: [30, 41, 59],
        },
      },
      {
        content: zSqFt.toLocaleString('en-IN'),
        styles: {
          halign: 'right',
          fontStyle: 'bold',
          fillColor: [248, 250, 252],
          textColor: [15, 23, 42],
        },
      },
      {
        content: '',
        styles: { fillColor: [248, 250, 252] },
      },
    ]);
  }

  if (orderedGroups.length > 1) {
    detailBody.push([
      {
        content: `GRAND TOTAL (${orderedGroups.length} Zones · ${blankSites.length} Blank Sites)`,
        colSpan: 6,
        styles: {
          halign: 'right',
          fontStyle: 'bold',
          fillColor: [15, 23, 42],
          textColor: [255, 255, 255],
        },
      },
      {
        content: totalSqFt.toLocaleString('en-IN'),
        styles: {
          halign: 'right',
          fontStyle: 'bold',
          fillColor: [15, 23, 42],
          textColor: [255, 255, 255],
        },
      },
      {
        content: '',
        styles: { fillColor: [15, 23, 42] },
      },
    ]);
  }

  autoTable(doc, {
    startY: nextY,
    head: [['SL', 'Code', 'Location', 'Media', 'Owner', 'Size (W×H)', 'Sq Ft', 'Rate/SqFt']],
    body: detailBody,
    styles: { fontSize: 7.5 },
    headStyles: { fillColor: [15, 23, 42] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      6: { halign: 'right', cellWidth: 18 },
      7: { halign: 'right', cellWidth: 20 },
    },
  });

  doc.save(
    normalizedZone === 'ALL'
      ? `BNAS_Zonewise_Blank_Hoarding_Report_${reportDate}.pdf`
      : `BNAS_Blank_Hoarding_${safeZoneSlug}_${reportDate}.pdf`
  );
}

export function exportDailyMountingReport(
  jobs: MountingExecutionJob[],
  reportDate: string,
  mode: 'mounting' | 'flex',
  format: 'pdf' | 'excel'
) {
  const title =
    mode === 'mounting'
      ? `DAILY MOUNTING LIST (${reportDate})`
      : `DAILY FLEX RECEIVED LIST (${reportDate})`;

  if (format === 'excel') {
    const rows = jobs.map((j) => ({
      'Booking No': j.bookingNo,
      'Site Code': j.siteCode,
      Location: j.siteLocation,
      Client: j.clientName,
      Campaign: j.campaignName,
      'Sq Ft': j.totalSqFt,
      Worker: j.workerName || 'Unassigned',
      'Mounting Status': j.status,
      'Flex Status': j.flexReceivedStatus,
      'Scheduled Date': j.scheduledDate,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Daily List');
    XLSX.writeFile(wb, `BNAS_${mode}_List_${reportDate}.xlsx`);
    return;
  }

  const doc = new jsPDF();
  addPdfLetterhead(doc, title, `Generated on ${reportDate}  |  Total Entries: ${jobs.length}`);
  autoTable(doc, {
    startY: 52,
    head: [['Site Code', 'Location', 'Client / Campaign', 'Sq Ft', 'Worker', 'Status', 'Flex Status']],
    body: jobs.map((j) => [
      j.siteCode,
      j.siteLocation,
      `${j.clientName} (${j.campaignName})`,
      j.totalSqFt,
      j.workerName || 'Unassigned',
      j.status,
      j.flexReceivedStatus,
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [29, 78, 216] },
  });
  doc.save(`BNAS_${mode}_List_${reportDate}.pdf`);
}

export interface MountingRegisterExportClientRow {
  bookingNo: string;
  siteCode: string;
  siteLocation: string;
  zone: string;
  state: string;
  totalSqFt: number;
  clientName: string;
  campaignName: string;
  periodLabel: string;
  firstMountingDate: string;
  status: string;
  remarks: string;
}

export interface MountingRegisterExportBranchRow {
  branchLabel: string;
  bookingNo: string;
  siteCode: string;
  siteLocation: string;
  zone: string;
  state: string;
  totalSqFt: number;
  clientName: string;
  campaignName: string;
  workerName: string;
  executionMode: string;
  flexStatus: string;
  mountingStatus: string;
  scheduledDate: string;
  firstMountingDate: string;
  poNumber: string;
  jobAmount: number;
}

export function exportMountingJobRegister(
  clientRows: MountingRegisterExportClientRow[],
  branchRows: MountingRegisterExportBranchRow[],
  format: 'pdf' | 'excel',
  scopeLabel = 'All Parts'
) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const clientSqFt = clientRows.reduce((s, r) => s + r.totalSqFt, 0);
  const branchSqFt = branchRows.reduce((s, r) => s + r.totalSqFt, 0);
  const totalBranchAmount = branchRows.reduce((s, r) => s + (r.jobAmount || 0), 0);

  const branchOrder = [
    'Silchar Branch',
    'Meghalaya Branch',
    'Tripura Branch',
    'Guwahati HO',
  ];
  const branchGroups = new Map<string, MountingRegisterExportBranchRow[]>();
  branchOrder.forEach((b) => branchGroups.set(b, []));
  branchRows.forEach((r) => {
    const key = r.branchLabel || 'Guwahati HO';
    if (!branchGroups.has(key)) branchGroups.set(key, []);
    branchGroups.get(key)!.push(r);
  });
  const nonEmptyBranches = Array.from(branchGroups.entries()).filter(
    ([, rows]) => rows.length > 0
  );

  if (format === 'excel') {
    const wb = XLSX.utils.book_new();
    const usedNames = new Set<string>([
      'register summary',
      'part 1 - client direct',
      'part 2 - by branch',
    ]);

    const summaryRows: Record<string, string | number>[] = [
      {
        Part: 'Part 1',
        Category: 'Mounting Done by Client Directly',
        'Total Jobs': clientRows.length,
        Mounted: clientRows.filter((r) => r.status === 'Mounted').length,
        'Total Sq. Ft.': clientSqFt,
        'Job Amount (Rs)': 0,
      },
      ...Array.from(branchGroups.entries()).map(([bLabel, rows]) => ({
        Part: 'Part 2',
        Category: `Branch — ${bLabel}`,
        'Total Jobs': rows.length,
        Mounted: rows.filter((r) => r.mountingStatus === 'Mounted').length,
        'Total Sq. Ft.': rows.reduce((s, r) => s + r.totalSqFt, 0),
        'Job Amount (Rs)': rows.reduce((s, r) => s + (r.jobAmount || 0), 0),
      })),
      {
        Part: 'TOTAL',
        Category: 'Grand Total (Part 1 + Part 2)',
        'Total Jobs': clientRows.length + branchRows.length,
        Mounted:
          clientRows.filter((r) => r.status === 'Mounted').length +
          branchRows.filter((r) => r.mountingStatus === 'Mounted').length,
        'Total Sq. Ft.': clientSqFt + branchSqFt,
        'Job Amount (Rs)': totalBranchAmount,
      },
    ];
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(summaryRows),
      'Register Summary'
    );

    const p1SheetRows =
      clientRows.length > 0
        ? clientRows.map((r, idx) => ({
            'SL No': idx + 1,
            'Booking No': r.bookingNo,
            'Site Code': r.siteCode,
            Location: r.siteLocation,
            Zone: r.zone,
            State: r.state,
            'Sq. Ft.': r.totalSqFt,
            Client: r.clientName,
            Campaign: r.campaignName,
            'Display Period': r.periodLabel,
            'First Mounting Date': r.firstMountingDate || '',
            Status: r.status,
            Remarks: r.remarks || '',
          }))
        : [{ Info: 'No Part 1 (Mounting Done by Client Directly) entries found.' }];
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(p1SheetRows),
      'Part 1 - Client Direct'
    );

    const mapBranchRow = (r: MountingRegisterExportBranchRow, idx: number) => ({
      'SL No': idx + 1,
      Branch: r.branchLabel,
      'Booking No': r.bookingNo,
      'Site Code': r.siteCode,
      Location: r.siteLocation,
      Zone: r.zone,
      State: r.state,
      'Sq. Ft.': r.totalSqFt,
      Client: r.clientName,
      Campaign: r.campaignName,
      Worker: r.workerName || 'Branch / Unassigned',
      'Execution Mode': r.executionMode,
      'Flex Status': r.flexStatus,
      'Mounting Status': r.mountingStatus,
      'Scheduled Date': r.scheduledDate || '',
      'First Mounting Date': r.firstMountingDate || '',
      'WO / PO No': r.poNumber || '',
      'Job Amount (Rs)': r.jobAmount || 0,
    });

    const p2AllRows =
      branchRows.length > 0
        ? nonEmptyBranches.flatMap(([, rows]) => rows).map(mapBranchRow)
        : [{ Info: 'No Part 2 (Mounting Done by Branch) entries found.' }];
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(p2AllRows),
      'Part 2 - By Branch'
    );

    for (const [bLabel, rows] of nonEmptyBranches) {
      const sheetName = toSafeSheetName(bLabel, usedNames);
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(rows.map(mapBranchRow)),
        sheetName
      );
    }

    XLSX.writeFile(wb, `BNAS_Mounting_Job_Register_${todayIso}.xlsx`);
    return;
  }

  const doc = new jsPDF({ orientation: 'landscape' });
  addPdfLetterhead(
    doc,
    `MOUNTING JOB REGISTER (${scopeLabel.toUpperCase()})`,
    `Generated: ${todayIso}  |  Part 1 (Client Direct): ${clientRows.length}  |  Part 2 (By Branch): ${branchRows.length}  |  Total Sq. Ft.: ${(clientSqFt + branchSqFt).toLocaleString('en-IN')}`
  );

  let nextY = 50;

  // Compact Overview Table
  autoTable(doc, {
    startY: nextY,
    head: [['Part', 'Execution Category', 'Total Jobs', 'Mounted', 'Total Sq. Ft.', 'Job Amount (Rs)']],
    body: [
      [
        'Part 1',
        'Mounting Done by Client Directly',
        clientRows.length,
        clientRows.filter((r) => r.status === 'Mounted').length,
        clientSqFt.toLocaleString('en-IN'),
        '0',
      ],
      ...Array.from(branchGroups.entries()).map(([bLabel, rows]) => [
        'Part 2',
        `By Branch — ${bLabel}`,
        rows.length,
        rows.filter((r) => r.mountingStatus === 'Mounted').length,
        rows.reduce((s, r) => s + r.totalSqFt, 0).toLocaleString('en-IN'),
        rows.reduce((s, r) => s + (r.jobAmount || 0), 0).toLocaleString('en-IN'),
      ]),
      [
        'TOTAL',
        'Grand Total (Part 1 + Part 2)',
        clientRows.length + branchRows.length,
        clientRows.filter((r) => r.status === 'Mounted').length +
          branchRows.filter((r) => r.mountingStatus === 'Mounted').length,
        (clientSqFt + branchSqFt).toLocaleString('en-IN'),
        totalBranchAmount.toLocaleString('en-IN'),
      ],
    ],
    styles: { fontSize: 8 },
    headStyles: { fillColor: [15, 23, 42] },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'body' && hookData.row.index === 1 + branchGroups.size) {
        hookData.cell.styles.fontStyle = 'bold';
        hookData.cell.styles.fillColor = [241, 245, 249];
      }
    },
  });

  nextY =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY || 50) + 8;

  // PART 1: Mounting Done by Client Directly
  if (clientRows.length > 0) {
    autoTable(doc, {
      startY: nextY,
      head: [
        [
          {
            content: `PART 1 — MOUNTING DONE BY CLIENT DIRECTLY (${clientRows.length} Site(s) · ${clientSqFt.toLocaleString('en-IN')} Sq. Ft.)`,
            colSpan: 9,
            styles: { fillColor: [30, 58, 138], textColor: [255, 255, 255], fontStyle: 'bold' },
          },
        ],
        ['SL', 'Booking No', 'Site Code', 'Location & Zone', 'Sq Ft', 'Client & Campaign', 'Display Period', '1st Mounting', 'Status'],
      ],
      body: clientRows.map((r, idx) => [
        idx + 1,
        r.bookingNo,
        r.siteCode,
        `${r.siteLocation} (${r.zone})`,
        r.totalSqFt.toLocaleString('en-IN'),
        `${r.clientName} — ${r.campaignName}`,
        r.periodLabel,
        r.firstMountingDate || '—',
        r.status,
      ]),
      styles: { fontSize: 7.5 },
      headStyles: { fillColor: [15, 23, 42] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        4: { halign: 'right', cellWidth: 18 },
      },
    });
    nextY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY || nextY) + 8;
  }

  // PART 2: Mounting Done by Branch
  if (nonEmptyBranches.length > 0) {
    const p2Body: any[] = [];
    for (const [bLabel, rows] of nonEmptyBranches) {
      const bSqFt = rows.reduce((s, r) => s + r.totalSqFt, 0);
      const bAmt = rows.reduce((s, r) => s + (r.jobAmount || 0), 0);
      p2Body.push([
        {
          content: `BRANCH: ${bLabel.toUpperCase()}  —  ${rows.length} Job(s) · ${bSqFt.toLocaleString('en-IN')} Sq. Ft. · Rs ${bAmt.toLocaleString('en-IN')}`,
          colSpan: 10,
          styles: {
            fillColor: [226, 232, 240],
            textColor: [15, 23, 42],
            fontStyle: 'bold',
            fontSize: 8,
          },
        },
      ]);
      rows.forEach((r, idx) => {
        p2Body.push([
          idx + 1,
          r.bookingNo,
          r.siteCode,
          `${r.siteLocation} (${r.zone})`,
          r.totalSqFt.toLocaleString('en-IN'),
          `${r.clientName} — ${r.campaignName}`,
          r.workerName || bLabel,
          `${r.flexStatus} / ${r.mountingStatus}`,
          r.firstMountingDate || r.scheduledDate || '—',
          r.jobAmount ? `Rs ${r.jobAmount.toLocaleString('en-IN')}` : '—',
        ]);
      });
    }

    autoTable(doc, {
      startY: nextY,
      head: [
        [
          {
            content: `PART 2 — MOUNTING DONE BY BRANCH (${branchRows.length} Job(s) · ${branchSqFt.toLocaleString('en-IN')} Sq. Ft.)`,
            colSpan: 10,
            styles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
          },
        ],
        ['SL', 'Booking No', 'Site Code', 'Location & Zone', 'Sq Ft', 'Client & Campaign', 'Worker / Branch', 'Flex / Status', 'Date', 'Amount'],
      ],
      body: p2Body,
      styles: { fontSize: 7.5 },
      headStyles: { fillColor: [30, 41, 59] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        4: { halign: 'right', cellWidth: 18 },
        9: { halign: 'right', cellWidth: 24 },
      },
    });
  }

  doc.save(`BNAS_Mounting_Job_Register_${todayIso}.pdf`);
}

export function formatLedgerDdMmYyyy(isoDate: string): string {
  if (!isoDate) return '';
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return isoDate;
}

export interface ClientLedgerBreakupRow {
  id: string;
  date: string;
  dateFormatted: string;
  type: 'Opening' | 'Actual Bill' | 'Money Receipt' | 'TDS / Adjustment' | 'Vendor Bill Adj';
  refNo: string;
  particulars: string;
  debit: number;
  credit: number;
  tds: number;
  vendorBillAdj: number;
  runningBalance: number;
}

export interface ClientLedgerBreakup {
  asOnDate: string;
  asOnFormatted: string;
  opening: number;
  openingDate: string;
  openingDateFormatted: string;
  totalBilling: number;
  totalReceipt: number;
  totalTds: number;
  totalVendorBillAdj: number;
  closingBalance: number;
  rows: ClientLedgerBreakupRow[];
}

export function buildClientLedgerBreakup(
  client: ClientRecord,
  billings: ActualBillingRecord[],
  receipts: MoneyReceiptRecord[],
  asOnDate: string,
  adjustments: ClientAdjustmentRecord[] = []
): ClientLedgerBreakup {
  const cutoff = asOnDate.trim();
  const openingDate =
    (client.openingBalanceDate && client.openingBalanceDate.trim()) || '2026-04-01';
  const openingDateFormatted = formatLedgerDdMmYyyy(openingDate);
  const matchesClient = (clientId?: string, clientName?: string) =>
    clientId === client.id ||
    (!clientId && clientName === client.name) ||
    clientName === client.name;

  const clientBills = billings
    .filter(
      (b) =>
        matchesClient(b.clientId, b.clientName) &&
        b.billDate >= openingDate &&
        (!cutoff || b.billDate <= cutoff)
    )
    .map((b) => ({
      kind: 'bill' as const,
      id: `bill-${b.id}`,
      date: b.billDate,
      sortOrder: 1,
      refNo: b.billNo,
      particulars: [
        b.siteCode || 'Consolidated',
        b.revenueHead ? b.revenueHead : '',
        b.bookingNo ? `Booking ${b.bookingNo}` : '',
        `Period ${formatLedgerDdMmYyyy(b.periodFrom)} to ${formatLedgerDdMmYyyy(b.periodTo)}`,
        `Base Rs ${b.baseAmount.toLocaleString('en-IN')} + GST Rs ${b.gstAmount.toLocaleString('en-IN')}`,
      ]
        .filter(Boolean)
        .join(' · '),
      debit: b.totalBillAmount,
      credit: 0,
      tds: 0,
      vendorBillAdj: 0,
    }));

  const clientReceipts = receipts
    .filter(
      (r) =>
        matchesClient(r.clientId, r.clientName) &&
        r.receiptDate >= openingDate &&
        (!cutoff || r.receiptDate <= cutoff)
    )
    .map((r) => ({
      kind: 'receipt' as const,
      id: `mr-${r.id}`,
      date: r.receiptDate,
      sortOrder: 2,
      refNo: r.receiptNo,
      particulars: [
        `Receipt (${r.paymentMode})`,
        r.referenceNo ? `Ref ${r.referenceNo}` : '',
        r.billNo ? `Agst Bill ${r.billNo}` : '',
        r.remarks || '',
      ]
        .filter(Boolean)
        .join(' · '),
      debit: 0,
      credit: r.amountReceived,
      tds: r.tdsAndDeduction,
      vendorBillAdj: 0,
    }));

  const clientAdjustments = (adjustments || [])
    .filter(
      (a) =>
        matchesClient(a.clientId, a.clientName) &&
        a.adjustmentDate >= openingDate &&
        (!cutoff || a.adjustmentDate <= cutoff)
    )
    .map((a) => {
      const isVendorBillAdj = a.adjustmentType === 'Vendor Bill Adjustment';
      const amt = Number(a.amount || 0);
      return {
        kind: isVendorBillAdj ? ('vendor-bill-adj' as const) : ('adjustment' as const),
        id: `adj-${a.id}`,
        date: a.adjustmentDate,
        sortOrder: isVendorBillAdj ? 4 : 3,
        refNo: a.adjustmentNo,
        particulars: isVendorBillAdj
          ? [
              'Less: Vendor Bill Adjustment',
              a.vendorName ? `Vendor: ${a.vendorName}` : '',
              a.vendorBillNo ? `V.Bill ${a.vendorBillNo}` : '',
              a.vendorBillDate ? `Dt ${formatLedgerDdMmYyyy(a.vendorBillDate)}` : '',
              a.purpose === 'Against Bill' && a.billNo ? `Agst Bill ${a.billNo}` : 'On Account',
              a.remarks || '',
            ]
              .filter(Boolean)
              .join(' · ')
          : [
              a.adjustmentType,
              a.tdsSectionOrRef ? `Ref ${a.tdsSectionOrRef}` : '',
              a.purpose === 'Against Bill' && a.billNo ? `Agst Bill ${a.billNo}` : 'On Account',
              a.remarks || '',
            ]
              .filter(Boolean)
              .join(' · '),
        debit: 0,
        credit: 0,
        tds: isVendorBillAdj ? 0 : amt,
        vendorBillAdj: isVendorBillAdj ? amt : 0,
      };
    });

  const chronological = [...clientBills, ...clientReceipts, ...clientAdjustments].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.refNo.localeCompare(b.refNo);
  });

  const openingAmt = Number(client.openingBalanceAsOn010426 || 0);
  let running = openingAmt;
  const obCompact = openingDateFormatted.replace(/-/g, '');
  const obRef = `OB-${obCompact.slice(0, 4)}${obCompact.slice(-2)}`;
  const rows: ClientLedgerBreakupRow[] = [
    {
      id: `ob-${client.id}`,
      date: openingDate,
      dateFormatted: openingDateFormatted,
      type: 'Opening',
      refNo: obRef,
      particulars: `Opening Balance as on ${openingDateFormatted}`,
      debit: openingAmt > 0 ? openingAmt : 0,
      credit: openingAmt < 0 ? Math.abs(openingAmt) : 0,
      tds: 0,
      vendorBillAdj: 0,
      runningBalance: running,
    },
  ];

  let totalBilling = 0;
  let totalReceipt = 0;
  let totalTds = 0;
  let totalVendorBillAdj = 0;

  for (const item of chronological) {
    if (item.kind === 'bill') {
      running += item.debit;
      totalBilling += item.debit;
    } else {
      running -= item.credit + item.tds + item.vendorBillAdj;
      totalReceipt += item.credit;
      totalTds += item.tds;
      totalVendorBillAdj += item.vendorBillAdj;
    }
    rows.push({
      id: item.id,
      date: item.date,
      dateFormatted: formatLedgerDdMmYyyy(item.date),
      type:
        item.kind === 'bill'
          ? 'Actual Bill'
          : item.kind === 'vendor-bill-adj'
          ? 'Vendor Bill Adj'
          : item.kind === 'adjustment'
          ? 'TDS / Adjustment'
          : 'Money Receipt',
      refNo: item.refNo,
      particulars: item.particulars,
      debit: item.debit,
      credit: item.credit,
      tds: item.tds,
      vendorBillAdj: item.vendorBillAdj,
      runningBalance: running,
    });
  }

  return {
    asOnDate: cutoff,
    asOnFormatted: formatLedgerDdMmYyyy(cutoff),
    opening: openingAmt,
    openingDate,
    openingDateFormatted,
    totalBilling,
    totalReceipt,
    totalTds,
    totalVendorBillAdj,
    closingBalance: running,
    rows,
  };
}

export function exportClientDetailsLedgerPdf(
  client: ClientRecord,
  billings: ActualBillingRecord[],
  receipts: MoneyReceiptRecord[],
  asOnDate: string,
  adjustments: ClientAdjustmentRecord[] = []
) {
  if (!asOnDate || !asOnDate.trim()) {
    throw new Error('As On Date is required to download Details Ledger PDF.');
  }
  const ledger = buildClientLedgerBreakup(client, billings, receipts, asOnDate, adjustments);
  const doc = new jsPDF({ orientation: 'landscape' });

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 297, 26, 'F');
  const ledgerLogoW = addBnasLogoToPdf(doc, 14, 4, 17);
  const ledgerTextX = ledgerLogoW > 0 ? 14 + ledgerLogoW + 5 : 14;
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(FIRM_INFO.name, ledgerTextX, 11);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(FIRM_INFO.address, ledgerTextX, 17);
  doc.text(
    `GSTIN: ${FIRM_INFO.gstin}  |  Sales: ${FIRM_INFO.salesPhone}  |  Accounts & Admin: ${FIRM_INFO.accountsPhone}`,
    ledgerTextX,
    22
  );

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('CLIENT DETAILS LEDGER — DATE-WISE BREAK-UP', 14, 35);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Client: ${client.name} (${client.category})  |  GSTIN: ${client.gstNo || 'N/A'}  |  Contact: ${client.contactNo || '—'}${client.address ? `  |  ${client.address}` : ''}`,
    14,
    41
  );
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 64, 175);
  doc.text(
    `Statement Period: ${ledger.openingDateFormatted} to ${ledger.asOnFormatted} (As On Date: ${ledger.asOnFormatted})`,
    14,
    47
  );

  autoTable(doc, {
    startY: 51,
    head: [
      [
        `Bal as on ${ledger.openingDateFormatted}`,
        'Actual Billing (+)',
        'Money Receipt (-)',
        'TDS & Ded (-)',
        'Less: Vendor Bill Adj (-)',
        `Closing Receivable As On ${ledger.asOnFormatted}`,
      ],
    ],
    body: [
      [
        `Rs ${ledger.opening.toLocaleString('en-IN')}`,
        `Rs ${ledger.totalBilling.toLocaleString('en-IN')}`,
        `Rs ${ledger.totalReceipt.toLocaleString('en-IN')}`,
        `Rs ${ledger.totalTds.toLocaleString('en-IN')}`,
        `Rs ${ledger.totalVendorBillAdj.toLocaleString('en-IN')}`,
        `Rs ${ledger.closingBalance.toLocaleString('en-IN')}`,
      ],
    ],
    styles: { fontSize: 8.2, halign: 'right' },
    headStyles: { fillColor: [30, 41, 59], halign: 'right' },
    columnStyles: {
      4: { textColor: [159, 18, 57], fontStyle: 'bold' },
      5: { fontStyle: 'bold', textColor: [30, 64, 175] },
    },
  });

  const summaryFinalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 68;

  autoTable(doc, {
    startY: summaryFinalY + 5,
    head: [
      [
        'Date',
        'Type',
        'Bill / Receipt No',
        'Particulars & Break-up',
        'Billing / Dr (Rs)',
        'Receipt / Cr (Rs)',
        'TDS & Ded (Rs)',
        'Less: Vendor Bill Adj (Rs)',
        'Running Bal (Rs)',
      ],
    ],
    body: [
      ...ledger.rows.map((r) => [
        r.dateFormatted,
        r.type,
        r.refNo,
        r.particulars,
        r.debit > 0 ? `Rs ${r.debit.toLocaleString('en-IN')}` : '—',
        r.credit > 0 ? `Rs ${r.credit.toLocaleString('en-IN')}` : '—',
        r.tds > 0 ? `Rs ${r.tds.toLocaleString('en-IN')}` : '—',
        r.vendorBillAdj > 0 ? `Rs ${r.vendorBillAdj.toLocaleString('en-IN')}` : '—',
        `Rs ${r.runningBalance.toLocaleString('en-IN')}`,
      ]),
      [
        ledger.asOnFormatted,
        'Closing',
        'TOTAL',
        `Closing Receivable Balance As On ${ledger.asOnFormatted}`,
        `Rs ${((ledger.opening > 0 ? ledger.opening : 0) + ledger.totalBilling).toLocaleString('en-IN')}`,
        `Rs ${((ledger.opening < 0 ? Math.abs(ledger.opening) : 0) + ledger.totalReceipt).toLocaleString('en-IN')}`,
        `Rs ${ledger.totalTds.toLocaleString('en-IN')}`,
        `Rs ${ledger.totalVendorBillAdj.toLocaleString('en-IN')}`,
        `Rs ${ledger.closingBalance.toLocaleString('en-IN')}`,
      ],
    ],
    styles: { fontSize: 7.2, cellPadding: 2 },
    headStyles: { fillColor: [15, 23, 42] },
    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 23 },
      2: { cellWidth: 30 },
      3: { cellWidth: 85 },
      4: { halign: 'right', cellWidth: 22 },
      5: { halign: 'right', cellWidth: 22 },
      6: { halign: 'right', cellWidth: 20 },
      7: { halign: 'right', cellWidth: 24, textColor: [159, 18, 57] },
      8: { halign: 'right', fontStyle: 'bold', cellWidth: 24 },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === ledger.rows.length) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
      }
    },
  });

  const safeClient = client.name.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  doc.save(`BNAS_Details_Ledger_${safeClient}_AsOn_${ledger.asOnDate}.pdf`);
}

export type BillPaymentStatus = 'Paid' | 'Part Paid' | 'Unpaid';

export interface ClientBillOutstandingItem {
  key: string;
  billId: string;
  billIds: string[];
  billNo: string;
  billDate: string;
  billDateFormatted: string;
  clientId: string;
  clientName: string;
  bookingNo: string;
  siteCodes: string[];
  periodLabel: string;
  baseAmount: number;
  gstAmount: number;
  totalBillAmount: number;
  receivedAgainstBill: number;
  tdsAgainstBill: number;
  settledTotal: number;
  pendingAmount: number;
  status: BillPaymentStatus;
  markedPaidManually: boolean;
  linkedReceipts: {
    id: string;
    receiptNo: string;
    receiptDate: string;
    receiptDateFormatted: string;
    amountReceived: number;
    tdsAndDeduction: number;
    paymentMode: string;
    markBillAsPaid?: boolean;
    entryKind?: 'receipt' | 'adjustment';
  }[];
}

export interface ClientBillWiseSummary {
  client: ClientRecord;
  opening: number;
  openingDate: string;
  openingDateFormatted: string;
  bills: ClientBillOutstandingItem[];
  totalBillsCount: number;
  paidBillsCount: number;
  partPaidBillsCount: number;
  unpaidBillsCount: number;
  totalBilled: number;
  totalBillReceived: number;
  totalBillTds: number;
  totalBillPending: number;
  unallocatedReceiptsTotal: number;
  unallocatedTdsTotal: number;
  unallocatedReceipts: MoneyReceiptRecord[];
  netReceivable: number;
}

export function buildClientBillWiseOutstanding(
  client: ClientRecord,
  billings: ActualBillingRecord[],
  receipts: MoneyReceiptRecord[],
  asOnDate?: string,
  adjustments: ClientAdjustmentRecord[] = []
): ClientBillWiseSummary {
  const cutoff = (asOnDate || '').trim();
  const openingDate =
    (client.openingBalanceDate && client.openingBalanceDate.trim()) || '2026-04-01';
  const openingDateFormatted = formatLedgerDdMmYyyy(openingDate);
  const opening = Number(client.openingBalanceAsOn010426 || 0);

  const matchesClient = (clientId?: string, clientName?: string) =>
    clientId === client.id ||
    (!clientId && clientName === client.name) ||
    clientName === client.name;

  const clientBills = billings.filter(
    (b) =>
      matchesClient(b.clientId, b.clientName) &&
      (!cutoff || (b.billDate >= openingDate && b.billDate <= cutoff))
  );

  // Group bill line items by normalized Bill No
  const billGroupMap = new Map<
    string,
    {
      key: string;
      billId: string;
      billIds: string[];
      billNo: string;
      billDate: string;
      bookingNos: Set<string>;
      siteCodes: Set<string>;
      periodFrom: string;
      periodTo: string;
      baseAmount: number;
      gstAmount: number;
      totalBillAmount: number;
    }
  >();

  for (const b of clientBills) {
    const normNo = b.billNo.trim().toUpperCase();
    const existing = billGroupMap.get(normNo);
    if (!existing) {
      billGroupMap.set(normNo, {
        key: `${client.id}::${normNo}`,
        billId: b.id,
        billIds: [b.id],
        billNo: b.billNo.trim(),
        billDate: b.billDate,
        bookingNos: new Set(b.bookingNo ? [b.bookingNo] : []),
        siteCodes: new Set(b.siteCode ? [b.siteCode] : []),
        periodFrom: b.periodFrom,
        periodTo: b.periodTo,
        baseAmount: b.baseAmount,
        gstAmount: b.gstAmount,
        totalBillAmount: b.totalBillAmount,
      });
    } else {
      existing.billIds.push(b.id);
      if (b.billDate < existing.billDate) existing.billDate = b.billDate;
      if (b.bookingNo) existing.bookingNos.add(b.bookingNo);
      if (b.siteCode) existing.siteCodes.add(b.siteCode);
      if (b.periodFrom && (!existing.periodFrom || b.periodFrom < existing.periodFrom)) {
        existing.periodFrom = b.periodFrom;
      }
      if (b.periodTo && (!existing.periodTo || b.periodTo > existing.periodTo)) {
        existing.periodTo = b.periodTo;
      }
      existing.baseAmount += b.baseAmount;
      existing.gstAmount += b.gstAmount;
      existing.totalBillAmount += b.totalBillAmount;
    }
  }

  const clientReceipts = receipts.filter(
    (r) =>
      matchesClient(r.clientId, r.clientName) &&
      (!cutoff || (r.receiptDate >= openingDate && r.receiptDate <= cutoff))
  );

  interface AllocatedBillReceiptLink {
    id: string;
    receiptNo: string;
    receiptDate: string;
    amountReceived: number;
    tdsAndDeduction: number;
    paymentMode: string;
    markBillAsPaid?: boolean;
  }

  const receiptsByBillNorm = new Map<string, AllocatedBillReceiptLink[]>();
  const unallocatedReceipts: MoneyReceiptRecord[] = [];
  let extraUnallocatedRecd = 0;
  let extraUnallocatedTds = 0;

  const findBillNormMatch = (billId?: string, billNo?: string): string | null => {
    if (billId) {
      for (const [normNo, grp] of billGroupMap.entries()) {
        if (grp.billIds.includes(billId)) {
          return normNo;
        }
      }
    }
    if (billNo && billNo.trim()) {
      const norm = billNo.trim().toUpperCase();
      if (billGroupMap.has(norm)) {
        return norm;
      }
    }
    return null;
  };

  for (const r of clientReceipts) {
    const purpose = r.paymentPurpose;
    const isExplicitNonBill = purpose === 'On Account' || purpose === 'Advance';

    if (!isExplicitNonBill && Array.isArray(r.billAllocations) && r.billAllocations.length > 0) {
      let matchedRecdSum = 0;
      let matchedTdsSum = 0;
      let anyMatched = false;

      for (const alloc of r.billAllocations) {
        const matchedNorm = findBillNormMatch(alloc.billId, alloc.billNo);
        const allocRecd = Number(alloc.amountReceived || 0);
        const allocTds = Number(alloc.tdsAndDeduction || 0);
        if (matchedNorm) {
          anyMatched = true;
          matchedRecdSum += allocRecd;
          matchedTdsSum += allocTds;
          const list = receiptsByBillNorm.get(matchedNorm) || [];
          list.push({
            id: `${r.id}::${matchedNorm}`,
            receiptNo: r.receiptNo,
            receiptDate: r.receiptDate,
            amountReceived: allocRecd,
            tdsAndDeduction: allocTds,
            paymentMode: r.paymentMode,
            markBillAsPaid: alloc.markBillAsPaid,
          });
          receiptsByBillNorm.set(matchedNorm, list);
        }
      }

      if (!anyMatched) {
        unallocatedReceipts.push(r);
      } else {
        const remRecd = Math.round((Number(r.amountReceived || 0) - matchedRecdSum) * 100) / 100;
        const remTds = Math.round((Number(r.tdsAndDeduction || 0) - matchedTdsSum) * 100) / 100;
        if (Math.abs(remRecd) > 0.005) extraUnallocatedRecd += remRecd;
        if (Math.abs(remTds) > 0.005) extraUnallocatedTds += remTds;
      }
      continue;
    }

    let matchedNorm: string | null = null;
    if (!isExplicitNonBill) {
      matchedNorm = findBillNormMatch(r.billId, r.billNo);
    }

    if (matchedNorm) {
      const list = receiptsByBillNorm.get(matchedNorm) || [];
      list.push({
        id: r.id,
        receiptNo: r.receiptNo,
        receiptDate: r.receiptDate,
        amountReceived: Number(r.amountReceived || 0),
        tdsAndDeduction: Number(r.tdsAndDeduction || 0),
        paymentMode: r.paymentMode,
        markBillAsPaid: r.markBillAsPaid,
      });
      receiptsByBillNorm.set(matchedNorm, list);
    } else {
      unallocatedReceipts.push(r);
    }
  }

  const clientAdjustments = (adjustments || []).filter(
    (a) =>
      matchesClient(a.clientId, a.clientName) &&
      (!cutoff || (a.adjustmentDate >= openingDate && a.adjustmentDate <= cutoff))
  );

  const adjustmentsByBillNorm = new Map<string, ClientAdjustmentRecord[]>();
  const unallocatedAdjustments: ClientAdjustmentRecord[] = [];

  for (const a of clientAdjustments) {
    const isExplicitOnAccount = a.purpose === 'On Account';
    let matchedNorm: string | null = null;
    if (!isExplicitOnAccount) {
      if (a.billId) {
        for (const [normNo, grp] of billGroupMap.entries()) {
          if (grp.billIds.includes(a.billId)) {
            matchedNorm = normNo;
            break;
          }
        }
      }
      if (!matchedNorm && a.billNo && a.billNo.trim()) {
        const normAdjBill = a.billNo.trim().toUpperCase();
        if (billGroupMap.has(normAdjBill)) {
          matchedNorm = normAdjBill;
        }
      }
    }
    if (matchedNorm) {
      const list = adjustmentsByBillNorm.get(matchedNorm) || [];
      list.push(a);
      adjustmentsByBillNorm.set(matchedNorm, list);
    } else {
      unallocatedAdjustments.push(a);
    }
  }

  const bills: ClientBillOutstandingItem[] = Array.from(billGroupMap.entries())
    .map(([normNo, grp]) => {
      const linked = (receiptsByBillNorm.get(normNo) || []).sort((a, b) =>
        a.receiptDate.localeCompare(b.receiptDate)
      );
      const linkedAdj = (adjustmentsByBillNorm.get(normNo) || []).sort((a, b) =>
        a.adjustmentDate.localeCompare(b.adjustmentDate)
      );
      const receivedAgainstBill = linked.reduce((s, r) => s + Number(r.amountReceived || 0), 0);
      const tdsFromReceipts = linked.reduce((s, r) => s + Number(r.tdsAndDeduction || 0), 0);
      const tdsFromAdjustments = linkedAdj.reduce((s, a) => s + Number(a.amount || 0), 0);
      const tdsAgainstBill = tdsFromReceipts + tdsFromAdjustments;
      const settledTotal = receivedAgainstBill + tdsAgainstBill;
      const markedPaidManually =
        linked.some((r) => Boolean(r.markBillAsPaid)) ||
        linkedAdj.some((a) => Boolean(a.markBillAsPaid));
      const rawPending = Math.max(0, Math.round((grp.totalBillAmount - settledTotal) * 100) / 100);
      const isPaid = settledTotal >= grp.totalBillAmount - 0.5 || markedPaidManually;
      const status: BillPaymentStatus = isPaid
        ? 'Paid'
        : settledTotal > 0
        ? 'Part Paid'
        : 'Unpaid';
      const pendingAmount = isPaid ? 0 : rawPending;

      const periodLabel =
        grp.periodFrom && grp.periodTo
          ? `${formatLedgerDdMmYyyy(grp.periodFrom)} to ${formatLedgerDdMmYyyy(grp.periodTo)}`
          : '—';

      const combinedLinks = [
        ...linked.map((r) => ({
          id: r.id,
          receiptNo: r.receiptNo,
          receiptDate: r.receiptDate,
          receiptDateFormatted: formatLedgerDdMmYyyy(r.receiptDate),
          amountReceived: Number(r.amountReceived || 0),
          tdsAndDeduction: Number(r.tdsAndDeduction || 0),
          paymentMode: r.paymentMode,
          markBillAsPaid: r.markBillAsPaid,
          entryKind: 'receipt' as const,
        })),
        ...linkedAdj.map((a) => ({
          id: a.id,
          receiptNo: a.adjustmentNo,
          receiptDate: a.adjustmentDate,
          receiptDateFormatted: formatLedgerDdMmYyyy(a.adjustmentDate),
          amountReceived: 0,
          tdsAndDeduction: Number(a.amount || 0),
          paymentMode: a.adjustmentType,
          markBillAsPaid: a.markBillAsPaid,
          entryKind: 'adjustment' as const,
        })),
      ].sort((a, b) => a.receiptDate.localeCompare(b.receiptDate));

      return {
        key: grp.key,
        billId: grp.billId,
        billIds: grp.billIds,
        billNo: grp.billNo,
        billDate: grp.billDate,
        billDateFormatted: formatLedgerDdMmYyyy(grp.billDate),
        clientId: client.id,
        clientName: client.name,
        bookingNo: Array.from(grp.bookingNos).join(', ') || '—',
        siteCodes: Array.from(grp.siteCodes),
        periodLabel,
        baseAmount: grp.baseAmount,
        gstAmount: grp.gstAmount,
        totalBillAmount: grp.totalBillAmount,
        receivedAgainstBill,
        tdsAgainstBill,
        settledTotal,
        pendingAmount,
        status,
        markedPaidManually,
        linkedReceipts: combinedLinks,
      };
    })
    .sort((a, b) => {
      if (a.billDate !== b.billDate) return b.billDate.localeCompare(a.billDate);
      return b.billNo.localeCompare(a.billNo);
    });

  const totalBilled = bills.reduce((s, b) => s + b.totalBillAmount, 0);
  const totalBillReceived = bills.reduce((s, b) => s + b.receivedAgainstBill, 0);
  const totalBillTds = bills.reduce((s, b) => s + b.tdsAgainstBill, 0);
  const totalBillPending = bills.reduce((s, b) => s + b.pendingAmount, 0);
  const unallocatedReceiptsTotal =
    unallocatedReceipts.reduce((s, r) => s + Number(r.amountReceived || 0), 0) +
    extraUnallocatedRecd;
  const unallocatedTdsTotal =
    unallocatedReceipts.reduce((s, r) => s + Number(r.tdsAndDeduction || 0), 0) +
    unallocatedAdjustments.reduce((s, a) => s + Number(a.amount || 0), 0) +
    extraUnallocatedTds;
  const totalReceivedAll = totalBillReceived + unallocatedReceiptsTotal;
  const totalTdsAll = totalBillTds + unallocatedTdsTotal;
  const netReceivable = opening + totalBilled - totalReceivedAll - totalTdsAll;

  return {
    client,
    opening,
    openingDate,
    openingDateFormatted,
    bills,
    totalBillsCount: bills.length,
    paidBillsCount: bills.filter((b) => b.status === 'Paid').length,
    partPaidBillsCount: bills.filter((b) => b.status === 'Part Paid').length,
    unpaidBillsCount: bills.filter((b) => b.status === 'Unpaid').length,
    totalBilled,
    totalBillReceived,
    totalBillTds,
    totalBillPending,
    unallocatedReceiptsTotal,
    unallocatedTdsTotal,
    unallocatedReceipts,
    netReceivable,
  };
}

export function exportBillWiseOutstandingReport(
  clients: ClientRecord[],
  billings: ActualBillingRecord[],
  receipts: MoneyReceiptRecord[],
  format: 'pdf' | 'excel',
  asOnDate?: string,
  clientIdFilter?: string,
  statusFilter?: 'ALL' | 'PENDING' | 'PAID',
  adjustments: ClientAdjustmentRecord[] = []
) {
  const cutoff = asOnDate?.trim() || new Date().toISOString().slice(0, 10);
  const asOnFormatted = formatLedgerDdMmYyyy(cutoff);
  const targetClients =
    clientIdFilter && clientIdFilter !== 'ALL'
      ? clients.filter((c) => c.id === clientIdFilter)
      : clients;

  const allBills = targetClients
    .flatMap((c) =>
      buildClientBillWiseOutstanding(c, billings, receipts, cutoff, adjustments).bills
    )
    .filter((b) => {
      if (statusFilter === 'PAID') return b.status === 'Paid';
      if (statusFilter === 'PENDING') return b.status !== 'Paid';
      return true;
    });

  const rows = allBills.map((b) => ({
    'Client Name': b.clientName,
    'Bill No': b.billNo,
    'Bill Date': b.billDateFormatted,
    'Booking No': b.bookingNo,
    'Site Code(s)': b.siteCodes.join(', ') || '—',
    'Bill Amount (Rs)': b.totalBillAmount,
    'Received Against Bill (Rs)': b.receivedAgainstBill,
    'TDS & Ded (Rs)': b.tdsAgainstBill,
    'Pending Outstanding (Rs)': b.pendingAmount,
    Status: b.status,
    'Money Receipt Ref': b.linkedReceipts.map((r) => `${r.receiptNo} (${r.receiptDateFormatted})`).join('; ') || '—',
  }));

  if (format === 'excel') {
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Bill-Wise Outstanding');
    XLSX.writeFile(wb, `BNAS_BillWise_Outstanding_AsOn_${cutoff}.xlsx`);
    return;
  }

  const doc = new jsPDF({ orientation: 'landscape' });
  addPdfLetterhead(
    doc,
    `BILL-WISE CLIENT OUTSTANDING REPORT (AS ON ${asOnFormatted})`,
    `As On Date: ${asOnFormatted} | Showing ${rows.length} bill(s) with Money Receipt settlement status`
  );
  autoTable(doc, {
    startY: 52,
    head: [
      [
        'Client Name',
        'Bill No',
        'Bill Date',
        'Site(s)',
        'Bill Amt',
        'Received',
        'TDS/Ded',
        'Pending',
        'Status',
        'Receipt Ref',
      ],
    ],
    body: rows.map((r) => [
      r['Client Name'],
      r['Bill No'],
      r['Bill Date'],
      r['Site Code(s)'],
      `Rs ${r['Bill Amount (Rs)'].toLocaleString('en-IN')}`,
      `Rs ${r['Received Against Bill (Rs)'].toLocaleString('en-IN')}`,
      `Rs ${r['TDS & Ded (Rs)'].toLocaleString('en-IN')}`,
      `Rs ${r['Pending Outstanding (Rs)'].toLocaleString('en-IN')}`,
      r.Status,
      r['Money Receipt Ref'],
    ]),
    styles: { fontSize: 7.5 },
    headStyles: { fillColor: [15, 23, 42] },
  });
  doc.save(`BNAS_BillWise_Outstanding_AsOn_${cutoff}.pdf`);
}

export function exportOutstandingReport(
  clients: ClientRecord[],
  billings: ActualBillingRecord[],
  receipts: MoneyReceiptRecord[],
  format: 'pdf' | 'excel',
  asOnDate?: string,
  adjustments: ClientAdjustmentRecord[] = []
) {
  const cutoff = asOnDate?.trim() || new Date().toISOString().slice(0, 10);
  const asOnFormatted = formatLedgerDdMmYyyy(cutoff);
  const rows = clients.map((c) => {
    const ledger = buildClientLedgerBreakup(c, billings, receipts, cutoff, adjustments);
    const billWise = buildClientBillWiseOutstanding(c, billings, receipts, cutoff, adjustments);
    return {
      Client: c.name,
      Category: c.category,
      'As On Date': asOnFormatted,
      'Opening Bal Date': ledger.openingDateFormatted,
      'Opening Balance': ledger.opening,
      'Actual Billing (+)': ledger.totalBilling,
      'Money Receipt (-)': ledger.totalReceipt,
      'TDS & Other Adj (-)': ledger.totalTds,
      'Less: Vendor Bill Adj (-)': ledger.totalVendorBillAdj,
      'Total Receivable': ledger.closingBalance,
      'Total Bills': billWise.totalBillsCount,
      'Paid Bills': billWise.paidBillsCount,
      'Pending Bills': billWise.unpaidBillsCount + billWise.partPaidBillsCount,
    };
  });

  if (format === 'excel') {
    const ws = XLSX.utils.json_to_sheet(rows);
    const billRows = clients
      .flatMap((c) =>
        buildClientBillWiseOutstanding(c, billings, receipts, cutoff, adjustments).bills
      )
      .map((b) => ({
        'Client Name': b.clientName,
        'Bill No': b.billNo,
        'Bill Date': b.billDateFormatted,
        'Booking No': b.bookingNo,
        'Site Code(s)': b.siteCodes.join(', ') || '—',
        'Bill Amount (Rs)': b.totalBillAmount,
        'Received Against Bill (Rs)': b.receivedAgainstBill,
        'TDS & Ded (Rs)': b.tdsAgainstBill,
        'Pending Outstanding (Rs)': b.pendingAmount,
        Status: b.status,
        'Money Receipt Ref':
          b.linkedReceipts.map((r) => `${r.receiptNo} (${r.receiptDateFormatted})`).join('; ') ||
          '—',
      }));
    const wsBills = XLSX.utils.json_to_sheet(billRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Client Summary');
    XLSX.utils.book_append_sheet(wb, wsBills, 'Bill-Wise Outstanding');
    XLSX.writeFile(wb, `BNAS_Client_Outstanding_AsOn_${cutoff}.xlsx`);
    return;
  }

  const doc = new jsPDF({ orientation: 'landscape' });
  addPdfLetterhead(
    doc,
    `CLIENT OUTSTANDING REPORT (AS ON ${asOnFormatted})`,
    `As On Date: ${asOnFormatted} | Opening Balance + Actual Billing - Money Receipt - TDS & Ded - Less: Vendor Bill Adjustment`
  );
  autoTable(doc, {
    startY: 52,
    head: [['Client', 'Opening Balance', 'Actual Billing', 'Receipt', 'TDS & Adj', 'Less: Vendor Bill Adj', 'Receivable']],
    body: rows.map((r) => [
      r.Client,
      `Rs ${r['Opening Balance'].toLocaleString('en-IN')}\n(As on ${r['Opening Bal Date']})`,
      `Rs ${r['Actual Billing (+)'].toLocaleString('en-IN')}`,
      `Rs ${r['Money Receipt (-)'].toLocaleString('en-IN')}`,
      `Rs ${r['TDS & Other Adj (-)'].toLocaleString('en-IN')}`,
      `Rs ${r['Less: Vendor Bill Adj (-)'].toLocaleString('en-IN')}`,
      `Rs ${r['Total Receivable'].toLocaleString('en-IN')}`,
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [15, 23, 42] },
    columnStyles: {
      5: { halign: 'right', textColor: [159, 18, 57] },
      6: { halign: 'right', fontStyle: 'bold' },
    },
  });
  doc.save(`BNAS_Client_Outstanding_AsOn_${cutoff}.pdf`);
}

export function exportBillingAdviceExcel(bookings: BookingRecord[]) {
  const rows = bookings.map((b) => ({
    'Booking ID': b.bookingNo,
    'Name of Client': b.clientName,
    Campaign: b.campaignName,
    'Booking Amount (INR)': b.totalAmount,
    'Billing Mode': b.billingMode,
    'Attached Details': b.attachedDetailsName || 'None',
    'Billing Status': b.billingStatus,
    'Notes / Remarks': b.billingAdviceNotes || b.remarks,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Billing Advice');
  XLSX.writeFile(wb, 'BNAS_Billing_Advice_Export.xlsx');
}

export function exportBillingDespatchedRegisterExcel(
  records: BillingDespatchRecord[],
  filename = 'BNAS_Billing_Despatched_Register.xlsx'
) {
  const rows = records.map((r, idx) => {
    const isCourier =
      r.modeOfDespatch === 'COURIER' || r.modeOfDespatch === 'BOTH SCAN & COURIER';
    return {
      'SL No': idx + 1,
      'Bill No': r.billNo,
      'Bill Date': r.billDate || '-',
      'AMOUNT (INR)': r.amount,
      'NAME OF THE CLIENT / BUYER': r.clientName,
      'MODE OF DESPATCH': r.modeOfDespatch,
      'DELIVERY DATE': r.deliveryDate || '-',
      'DATE RECEIVED BY CLIENT': r.dateReceivedByClient || '-',
      'ACKNOWLEDGEMENT NO': isCourier ? r.acknowledgementNo || '-' : 'N/A',
      DATE: isCourier ? r.acknowledgementDate || '-' : 'N/A',
      REMARKS: r.remarks || '',
      'LOCK STATUS': r.isFrozen ? `Frozen (${r.frozenBy || 'Team'})` : 'Open',
    };
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Billing Despatched Register');
  XLSX.writeFile(wb, filename);
}

export async function exportBillingDespatchedRegisterPdf(
  records: BillingDespatchRecord[],
  filename = 'BNAS_Billing_Despatched_Register.pdf'
) {
  await ensureBnasLogo();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 297, 26, 'F');
  const logoW = addBnasLogoToPdf(doc, 12, 4.5, 16);
  const textX = logoW > 0 ? 12 + logoW + 5 : 14;
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(FIRM_INFO.name, textX, 10.5);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(FIRM_INFO.address, textX, 16);
  doc.text(
    `GSTIN: ${FIRM_INFO.gstin}  |  Sales: ${FIRM_INFO.salesPhone}  |  Accounts & Admin: ${FIRM_INFO.accountsPhone}`,
    textX,
    21
  );

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('BILLING DESPATCHED REGISTER', 14, 34);
  const totalAmount = records.reduce((s, r) => s + Number(r.amount || 0), 0);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Entries: ${records.length}  |  Total Dispatched Value: Rs ${totalAmount.toLocaleString('en-IN')}  |  Generated: ${new Date().toISOString().slice(0, 10)}`,
    14,
    39.5
  );

  autoTable(doc, {
    startY: 43,
    head: [
      [
        'SL',
        'Bill No',
        'Amount (Rs)',
        'Name of the Client / Buyer',
        'Mode of Despatch',
        'Delivery Date',
        'Date Received by Client',
        'Acknowledgement No',
        'Date',
        'Remarks',
        'Status',
      ],
    ],
    body: records.map((r, idx) => {
      const isCourier =
        r.modeOfDespatch === 'COURIER' || r.modeOfDespatch === 'BOTH SCAN & COURIER';
      return [
        String(idx + 1),
        r.billNo,
        `Rs ${Number(r.amount || 0).toLocaleString('en-IN')}`,
        r.clientName,
        r.modeOfDespatch,
        r.deliveryDate || '-',
        r.dateReceivedByClient || '-',
        isCourier ? r.acknowledgementNo || '-' : 'N/A',
        isCourier ? r.acknowledgementDate || '-' : 'N/A',
        r.remarks || '-',
        r.isFrozen ? 'Frozen' : 'Open',
      ];
    }),
    styles: { fontSize: 7.5, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      2: { halign: 'right', fontStyle: 'bold' },
    },
  });

  doc.save(filename);
}

export function exportFlexReceiptRegisterExcel(
  receipts: FlexReceiptRecord[],
  filename = 'BNAS_Flex_Receipt_Register.xlsx'
) {
  const rows = receipts.map((r, idx) => ({
    'SL No': idx + 1,
    'Receipt No': r.receiptNo,
    'Received Date': r.receivedDate,
    'Received Time': r.receivedTime || (r.createdAt ? r.createdAt.slice(11, 16) : '-'),
    'Booking Ref': r.bookingNo || 'Direct / Manual',
    'Site Code': r.siteCode,
    Location: r.siteLocation,
    Client: r.clientName,
    Campaign: r.campaignName,
    'Total Sq Ft': r.totalSqFt,
    'Qty / Rolls': r.rollsOrQty,
    'Printer / Received From': r.printerOrSource,
    Condition: r.condition,
    'Moved to Mounting Job':
      r.movedToMountingJob || r.mountingJobId ? 'Yes' : 'No',
    'Moved to Mounting Date & Time': r.movedToMountingJobAt
      ? new Date(r.movedToMountingJobAt).toLocaleString('en-IN')
      : '-',
    'Despatch Status': r.despatchStatus,
    'Despatch Date': r.despatchDate || '-',
    'Despatch Time': r.despatchTime || '-',
    'Worker Name': r.workerName || '-',
    'Despatch Remarks': r.despatchRemarks || '',
    'Receipt Remarks': r.receiptRemarks || '',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Flex Receipt Register');
  XLSX.writeFile(wb, filename);
}

export function exportFlexDespatchedRegisterExcel(
  receipts: FlexReceiptRecord[],
  filename = 'BNAS_Flex_Despatched_Register.xlsx'
) {
  const rows = receipts.map((r, idx) => ({
    'SL No': idx + 1,
    'Despatch No': r.despatchNo || r.receiptNo,
    'Receipt No': r.receiptNo,
    'Despatch Date': r.despatchDate || '-',
    'Despatch Time': r.despatchTime || '-',
    'Booking Ref': r.bookingNo || 'Direct / Manual',
    'Site Code': r.siteCode,
    Location: r.siteLocation,
    Client: r.clientName,
    Campaign: r.campaignName,
    'Total Sq Ft': r.totalSqFt,
    'Qty / Rolls': r.rollsOrQty,
    'Printer / Source': r.printerOrSource,
    'Target Branch': r.despatchBranch || '-',
    'Despatch Mode': r.despatchMode || (r.workerName ? 'Handover to Worker' : '-'),
    'Challan / LR / Vehicle No': r.challanOrLrNo || '-',
    'Worker / Handover To': r.workerName || '-',
    'Dispatched By': r.dispatchedBy || '-',
    'Despatch Remarks': r.despatchRemarks || '',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Flex Despatched Register');
  XLSX.writeFile(wb, filename);
}

export function numberToIndianWords(num: number): string {
  const n = Math.round(Math.max(0, num));
  if (n === 0) return 'Zero Rupees Only';
  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (x: number): string => {
    if (x < 20) return ones[x];
    return `${tens[Math.floor(x / 10)]}${x % 10 ? ` ${ones[x % 10]}` : ''}`;
  };
  const threeDigits = (x: number): string => {
    const h = Math.floor(x / 100);
    const r = x % 100;
    return `${h ? `${ones[h]} Hundred${r ? ' ' : ''}` : ''}${r ? twoDigits(r) : ''}`;
  };

  let rem = n;
  const crore = Math.floor(rem / 10000000);
  rem %= 10000000;
  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  const thousand = Math.floor(rem / 1000);
  rem %= 1000;
  const parts: string[] = [];
  if (crore) parts.push(`${threeDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rem) parts.push(threeDigits(rem));
  return `${parts.join(' ')} Rupees Only`;
}

export function exportEmployeeVoucherPdf(
  voucher: EmployeeVoucherRecord,
  preparedUserIdOverride?: string
) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 210mm
  const boxX = 12;
  const boxY = 12;
  const boxW = pageW - 24; // 186mm
  const padX = 18;
  const rightEdge = pageW - 18;

  // Header left: Firm details + BNAS Logo (matching #bnas-print-sheet)
  const voucherLogoW = addBnasLogoToPdf(doc, padX, 17.5, 15);
  const voucherTextX = voucherLogoW > 0 ? padX + voucherLogoW + 4 : padX;

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(FIRM_INFO.name, voucherTextX, 23);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text(FIRM_INFO.address, voucherTextX, 28);
  doc.text(
    `GSTIN: ${FIRM_INFO.gstin} · Accounts: ${FIRM_INFO.accountsPhone}`,
    voucherTextX,
    32.5
  );

  // Header exact right corner: Voucher Type, Voucher No, Date
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(29, 78, 216); // blue-700
  doc.text(voucher.voucherType.toUpperCase(), rightEdge, 22, { align: 'right' });

  doc.setFont('courier', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(voucher.voucherNo, rightEdge, 27.5, { align: 'right' });

  doc.setFont('courier', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Date: ${voucher.voucherDate}`, rightEdge, 32.5, { align: 'right' });

  // Header divider line
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(padX, 37, rightEdge, 37);

  // Metadata 2-column grid matching preview
  let metaY = 44;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  // Row 1 Left: Expenses Head
  doc.setTextColor(100, 116, 139);
  const ehLabel = 'Expenses Head: ';
  doc.text(ehLabel, padX, metaY);
  const ehLabelW = doc.getTextWidth(ehLabel);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(voucher.expenseHead || '—', padX + ehLabelW, metaY);

  // Row 1 Right: Paid To
  const col2X = 112;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  const paidLabel = 'Paid To: ';
  doc.text(paidLabel, col2X, metaY);
  const paidLabelW = doc.getTextWidth(paidLabel);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(voucher.payeeName || '—', col2X + paidLabelW, metaY);

  // Row 2 Left: Payment Mode (+ Ref No & Date if Bank)
  metaY += 6.5;
  const modeText =
    voucher.paymentMode === 'Bank' && voucher.bankMode
      ? `Bank (${voucher.bankMode})`
      : voucher.paymentMode;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  const pmLabel = 'Payment Mode: ';
  doc.text(pmLabel, padX, metaY);
  const pmLabelW = doc.getTextWidth(pmLabel);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(modeText, padX + pmLabelW, metaY);

  if (voucher.paymentMode === 'Bank' && (voucher.bankRefNo || voucher.bankRefDate)) {
    metaY += 4.8;
    doc.setFont('courier', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const refLine = [
      voucher.bankRefNo ? `Ref No: ${voucher.bankRefNo}` : '',
      voucher.bankRefDate ? `Date: ${voucher.bankRefDate}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    doc.text(refLine, padX, metaY);
  }

  // Table matching preview: Particulars | Bill / Ref | Amount (Rs)
  const tableStartY = metaY + 7;
  autoTable(doc, {
    startY: tableStartY,
    margin: { left: padX, right: 18 },
    head: [['Particulars', 'Bill / Ref', 'Amount (Rs)']],
    body: [
      ...voucher.lineItems.map((li, idx) => [
        idx === 0 && voucher.narration ? voucher.narration : li.particulars,
        li.billRefNo || '—',
        `Rs ${li.amount.toLocaleString('en-IN')}`,
      ]),
      [
        {
          content: 'Total Amount',
          colSpan: 2,
          styles: { halign: 'right', fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [30, 41, 59] },
        },
        {
          content: `Rs ${voucher.totalAmount.toLocaleString('en-IN')}`,
          styles: { halign: 'right', fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [15, 23, 42] },
        },
      ],
    ],
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.25,
      cellPadding: 3,
    },
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: [71, 85, 105],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { cellWidth: 44, textColor: [100, 116, 139] },
      2: { cellWidth: 34, halign: 'right', fontStyle: 'bold' },
    },
  });

  const finalY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 110) + 7;

  // Amount in Words
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const wordsLabel = 'Amount in Words: ';
  doc.text(wordsLabel, padX, finalY);
  const wordsLabelW = doc.getTextWidth(wordsLabel);
  doc.setFont('helvetica', 'normal');
  const wordsLines = doc.splitTextToSize(
    numberToIndianWords(voucher.totalAmount),
    rightEdge - (padX + wordsLabelW)
  );
  doc.text(wordsLines, padX + wordsLabelW, finalY);

  // 3-Column Signature Footer matching preview
  const sigLineY = finalY + 18 + (wordsLines.length - 1) * 4;
  const colW = (rightEdge - padX - 12) / 3;
  const sigCenters = [
    padX + colW / 2,
    padX + colW + 6 + colW / 2,
    padX + (colW + 6) * 2 + colW / 2,
  ];
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  for (let i = 0; i < 3; i++) {
    const startLine = padX + i * (colW + 6);
    doc.line(startLine, sigLineY, startLine + colW, sigLineY);
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Prepared By', sigCenters[0], sigLineY + 4.5, { align: 'center' });
  const preparedUserId =
    preparedUserIdOverride || voucher.createdByUserId || voucher.empCode || voucher.createdBy;
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(30, 41, 59);
  doc.text(`User ID: ${preparedUserId}`, sigCenters[0], sigLineY + 8.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Checked and Paid (Accounts)', sigCenters[1], sigLineY + 4.5, { align: 'center' });
  doc.text('Receiver Signature', sigCenters[2], sigLineY + 4.5, { align: 'center' });

  // Outer card border around entire voucher sheet matching preview border
  const boxBottomY = sigLineY + 15;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.roundedRect(boxX, boxY, boxW, boxBottomY - boxY, 2.5, 2.5);

  doc.save(`${voucher.voucherNo.replace(/\//g, '-')}.pdf`);
}

export function exportTourReportPdf(report: TourReportRecord) {
  const doc = new jsPDF();
  addPdfLetterhead(
    doc,
    `TOUR REPORT: ${report.reportNo}`,
    `Employee: ${report.employeeName} (${report.empCode})  |  ${report.department}  |  Status: ${report.status}`
  );

  autoTable(doc, {
    startY: 52,
    head: [['Tour Field', 'Details']],
    body: [
      ['Tour Title / Purpose', report.tourTitle],
      ['Destination / Route', report.destination],
      [
        'Tour Duration',
        `${report.fromDate}${report.fromTime ? ` ${report.fromTime}` : ''} to ${report.toDate}${report.toTime ? ` ${report.toTime}` : ''}`,
      ],
      ['Travel Mode', report.travelMode],
      ['Sites Visited', report.sitesVisited.length ? report.sitesVisited.join(', ') : '—'],
      ['Clients / Contacts Met', report.clientsMet || '—'],
      ['Visit Findings & Summary', report.findingsSummary],
      ['Pending Action Items', report.actionItems || '—'],
    ],
    styles: { fontSize: 8.5 },
    headStyles: { fillColor: [29, 78, 216] },
    columnStyles: { 0: { cellWidth: 46, fontStyle: 'bold' } },
  });

  const nextY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 140) + 8;
  autoTable(doc, {
    startY: nextY,
    head: [['Travel Fare', 'Lodging', 'Food / DA', 'Local Conv.', 'Other', 'Total Expense', 'Advance', 'Net Balance']],
    body: [
      [
        `Rs ${report.travelFare.toLocaleString('en-IN')}`,
        `Rs ${report.lodgingExpense.toLocaleString('en-IN')}`,
        `Rs ${report.foodDailyAllowance.toLocaleString('en-IN')}`,
        `Rs ${report.localConveyance.toLocaleString('en-IN')}`,
        `Rs ${report.otherExpense.toLocaleString('en-IN')}`,
        `Rs ${report.totalExpense.toLocaleString('en-IN')}`,
        `Rs ${report.advanceTaken.toLocaleString('en-IN')}`,
        `Rs ${report.netBalance.toLocaleString('en-IN')}`,
      ],
    ],
    styles: { fontSize: 8 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  doc.save(`${report.reportNo}.pdf`);
}

export function exportEmployeeBudget(budget: EmployeeBudgetRecord, format: 'pdf' | 'excel') {
  const prepDate = (budget.preparationDate || budget.createdAt || '').slice(0, 10);
  const prepDateDisplay = prepDate ? prepDate.split('-').reverse().join('-') : '-';
  if (format === 'excel') {
    const rows = budget.lineItems.map((li, idx) => {
      const isDirect = li.amountMode === 'direct' || li.unitRate === 0;
      return {
        'SL No': idx + 1,
        'Budget No': budget.budgetNo,
        'Prep Date': prepDateDisplay,
        Title: budget.title,
        Period: budget.fiscalPeriod,
        Department: budget.department,
        Head: li.head,
        Particulars: li.particulars,
        Qty: isDirect ? '-' : li.qty,
        'Unit Rate (INR)': isDirect ? 'Direct Amount' : li.unitRate,
        'Estimated Budget (INR)': li.estimatedAmount,
        'Actual Spent (INR)': li.actualAmount,
        'Variance (INR)': li.estimatedAmount - li.actualAmount,
        Remarks: li.remarks || '',
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Budget Sheet');
    XLSX.writeFile(wb, `${budget.budgetNo}.xlsx`);
    return;
  }

  const doc = new jsPDF();
  addPdfLetterhead(
    doc,
    `BUDGET SHEET: ${budget.budgetNo}`,
    `${budget.title}  |  Prep Date: ${prepDateDisplay}  |  Period: ${budget.fiscalPeriod}  |  By: ${budget.employeeName} (${budget.department})`
  );
  autoTable(doc, {
    startY: 52,
    head: [['SL', 'Expense Head', 'Particulars', 'Qty', 'Unit Rate', 'Estimated (INR)', 'Actual (INR)', 'Variance']],
    body: [
      ...budget.lineItems.map((li, idx) => {
        const isDirect = li.amountMode === 'direct' || li.unitRate === 0;
        return [
          idx + 1,
          li.head,
          li.particulars,
          isDirect ? '-' : li.qty,
          isDirect ? 'Direct' : `Rs ${li.unitRate.toLocaleString('en-IN')}`,
          `Rs ${li.estimatedAmount.toLocaleString('en-IN')}`,
          `Rs ${li.actualAmount.toLocaleString('en-IN')}`,
          `Rs ${(li.estimatedAmount - li.actualAmount).toLocaleString('en-IN')}`,
        ];
      }),
      [
        '',
        'TOTAL',
        '',
        '',
        '',
        `Rs ${budget.totalEstimated.toLocaleString('en-IN')}`,
        `Rs ${budget.totalActual.toLocaleString('en-IN')}`,
        `Rs ${(budget.totalEstimated - budget.totalActual).toLocaleString('en-IN')}`,
      ],
    ],
    styles: { fontSize: 8 },
    headStyles: { fillColor: [15, 23, 42] },
  });
  doc.save(`${budget.budgetNo}.pdf`);
}

export function exportLeaveApplicationPdf(leave: HRLeaveRequest) {
  const doc = new jsPDF();
  const appliedDate = (leave.createdAt || new Date().toISOString()).slice(0, 10);

  addPdfLetterhead(
    doc,
    'LEAVE APPLICATION LETTER',
    `Ref: ${leave.id.toUpperCase()}  |  Employee: ${leave.employeeName} (${leave.empCode})  |  Department: ${leave.department}`
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Date: ${appliedDate}`, 196, 38, { align: 'right' });

  let y = 55;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('To,', 14, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.text('Director / The HR Manager / Reporting Authority', 14, y);
  y += 5;
  doc.text(FIRM_INFO.name, 14, y);
  y += 5;
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(FIRM_INFO.address, 14, y);

  y += 9;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('From:', 14, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`${leave.employeeName} (Emp Code: ${leave.empCode}), ${leave.department} Department`, 28, y);

  y += 8;
  doc.setFont('helvetica', 'bold');
  const subjectText = `Subject: Application for ${leave.leaveType} from ${leave.fromDate} to ${leave.toDate} (${leave.days} day${leave.days > 1 ? 's' : ''})`;
  const subjectLines = doc.splitTextToSize(subjectText, 182);
  doc.text(subjectLines, 14, y);
  y += subjectLines.length * 5 + 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Respected Sir / Madam,', 14, y);
  y += 7;

  const bodyPara1 = `I would like to formally request ${leave.leaveType} for ${leave.days} day${leave.days > 1 ? 's' : ''}, starting from ${leave.fromDate} to ${leave.toDate}.`;
  const bodyLines1 = doc.splitTextToSize(bodyPara1, 182);
  doc.text(bodyLines1, 14, y);
  y += bodyLines1.length * 5 + 4;

  const bodyPara2 = `Reason & Handover Details: ${leave.reason}`;
  const bodyLines2 = doc.splitTextToSize(bodyPara2, 182);
  doc.text(bodyLines2, 14, y);
  y += bodyLines2.length * 5 + 4;

  const bodyPara3 =
    'I shall ensure all pending responsibilities and work handovers are properly coordinated prior to my absence. Kindly consider and approve my leave application.';
  const bodyLines3 = doc.splitTextToSize(bodyPara3, 182);
  doc.text(bodyLines3, 14, y);
  y += bodyLines3.length * 5 + 6;

  autoTable(doc, {
    startY: y,
    head: [['Leave Summary', 'Details']],
    body: [
      ['Employee Name / Code', `${leave.employeeName} (${leave.empCode})`],
      ['Department', leave.department],
      ['Leave Type', leave.leaveType],
      ['Duration', `${leave.fromDate} to ${leave.toDate} (${leave.days} day${leave.days > 1 ? 's' : ''})`],
      ['Approval Status', leave.status],
      ['Reviewed By', leave.reviewedBy ? `${leave.reviewedBy} (${leave.reviewedDate || ''})` : 'Pending Review'],
    ],
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: [29, 78, 216] },
    columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' } },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || y + 55) + 12;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Thanking you,', 14, finalY);
  doc.text('Yours sincerely,', 14, finalY + 6);

  const sigY = finalY + 26;
  doc.setDrawColor(148, 163, 184);
  doc.line(14, sigY, 66, sigY);
  doc.line(78, sigY, 132, sigY);
  doc.line(144, sigY, 196, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(leave.employeeName, 14, sigY + 4.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Applicant (${leave.empCode})`, 14, sigY + 9);
  doc.text('Reporting Authority', 78, sigY + 4.5);
  doc.text('HR Department Approval', 144, sigY + 4.5);

  doc.save(`Leave_Letter_${leave.empCode}_${leave.fromDate}.pdf`);
}

export function exportDailyConveyance(
  entries: DailyConveyanceRecord[],
  format: 'pdf' | 'excel',
  label = 'All'
) {
  if (format === 'excel') {
    const rows = entries.map((e, idx) => ({
      'SL No': idx + 1,
      'Entry No': e.entryNo,
      Date: e.date,
      'Emp Code': e.empCode,
      Employee: e.employeeName,
      Department: e.department,
      'Travel Mode': e.travelMode,
      From: e.fromLocation,
      To: e.toLocation,
      'Site / Client': e.siteOrClientVisited || '-',
      Purpose: e.purpose,
      'Distance (Km)': e.distanceKm,
      'Rate / Km': e.ratePerKm,
      'Claim Amount (INR)': e.amount,
      'Bill / Ref': e.billRefNo || '-',
      Status: e.status,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Daily Conveyance');
    XLSX.writeFile(wb, `BNAS_Daily_Conveyance_${label}.xlsx`);
    return;
  }

  const totalAmt = entries.reduce((s, e) => s + e.amount, 0);
  const totalKm = entries.reduce((s, e) => s + e.distanceKm, 0);
  const doc = new jsPDF();
  addPdfLetterhead(
    doc,
    `DAILY CONVEYANCE CLAIM REGISTER (${label})`,
    `Entries: ${entries.length}  |  Total Distance: ${totalKm} Km  |  Total Claim: Rs ${totalAmt.toLocaleString('en-IN')}`
  );
  autoTable(doc, {
    startY: 52,
    head: [['Entry No', 'Date', 'Employee', 'Route (From -> To)', 'Mode', 'Km', 'Amount (INR)', 'Status']],
    body: entries.map((e) => [
      e.entryNo,
      e.date,
      e.employeeName,
      `${e.fromLocation} -> ${e.toLocation}`,
      e.travelMode,
      e.distanceKm,
      `Rs ${e.amount.toLocaleString('en-IN')}`,
      e.status,
    ]),
    styles: { fontSize: 7.5 },
    headStyles: { fillColor: [15, 23, 42] },
  });
  doc.save(`BNAS_Daily_Conveyance_${label}.pdf`);
}

function isCashPaymentMode(mode: EmployeeVoucherRecord['paymentMode']): boolean {
  return mode === 'Cash';
}

function formatVoucherModeText(v: EmployeeVoucherRecord): string {
  if (isCashPaymentMode(v.paymentMode)) return 'Cash';
  const sub = v.paymentMode === 'Bank' && v.bankMode ? v.bankMode : v.paymentMode;
  return v.bankRefNo ? `Bank (${sub}) - ${v.bankRefNo}` : `Bank (${sub})`;
}

function formatMonthDisplay(monthIso: string): string {
  const [yr, mo] = monthIso.split('-').map(Number);
  if (!yr || !mo) return monthIso;
  return new Date(yr, mo - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function exportMonthlyVoucherSummary(
  vouchers: EmployeeVoucherRecord[],
  monthIso: string,
  format: 'pdf' | 'excel'
) {
  const monthLabel = formatMonthDisplay(monthIso);
  const approved = [...vouchers]
    .filter(
      (v) =>
        (v.status === 'Approved' || v.status === 'Paid') &&
        v.voucherDate.startsWith(monthIso)
    )
    .sort(
      (a, b) =>
        a.voucherDate.localeCompare(b.voucherDate) ||
        a.voucherNo.localeCompare(b.voucherNo)
    );

  const cashList = approved.filter((v) => isCashPaymentMode(v.paymentMode));
  const bankList = approved.filter((v) => !isCashPaymentMode(v.paymentMode));
  const cashTotal = cashList.reduce((s, v) => s + v.totalAmount, 0);
  const bankTotal = bankList.reduce((s, v) => s + v.totalAmount, 0);
  const grandTotal = cashTotal + bankTotal;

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

  for (const v of approved) {
    const head = v.expenseHead || 'General Expenses';
    const cur = headMap.get(head) || {
      head,
      cashCount: 0,
      cashAmount: 0,
      bankCount: 0,
      bankAmount: 0,
    };
    if (isCashPaymentMode(v.paymentMode)) {
      cur.cashCount += 1;
      cur.cashAmount += v.totalAmount;
    } else {
      cur.bankCount += 1;
      cur.bankAmount += v.totalAmount;
    }
    headMap.set(head, cur);
  }

  const headRows = Array.from(headMap.values()).sort(
    (a, b) => b.cashAmount + b.bankAmount - (a.cashAmount + a.bankAmount)
  );

  if (format === 'excel') {
    const summarySheetRows = [
      {
        Category: 'Cash Vouchers (Approved / Paid)',
        'Voucher Count': cashList.length,
        'Amount (INR)': cashTotal,
      },
      {
        Category: 'Bank Vouchers (Approved / Paid)',
        'Voucher Count': bankList.length,
        'Amount (INR)': bankTotal,
      },
      {
        Category: `Consolidated Total (${monthLabel})`,
        'Voucher Count': approved.length,
        'Amount (INR)': grandTotal,
      },
    ];

    const headSheetRows = headRows.map((r, idx) => ({
      'SL No': idx + 1,
      'Expense Head': r.head,
      'Cash Count': r.cashCount,
      'Cash Total (INR)': r.cashAmount,
      'Bank Count': r.bankCount,
      'Bank Total (INR)': r.bankAmount,
      'Total Count': r.cashCount + r.bankCount,
      'Consolidated Total (INR)': r.cashAmount + r.bankAmount,
    }));

    const detailRows = approved.map((v, idx) => ({
      'SL No': idx + 1,
      'Voucher No': v.voucherNo,
      'Voucher Date': v.voucherDate,
      'Voucher Type': v.voucherType,
      'Mode Category': isCashPaymentMode(v.paymentMode) ? 'Cash' : 'Bank',
      'Payment Mode':
        v.paymentMode === 'Bank' && v.bankMode
          ? `Bank (${v.bankMode})`
          : v.paymentMode,
      'Bank Ref / Cheque / UTR No': v.bankRefNo || '-',
      'Bank Ref Date': v.bankRefDate || '-',
      'Expense Head': v.expenseHead || 'General Expenses',
      'Paid To': v.payeeName,
      'Prepared By': v.employeeName,
      Narration: v.narration || v.lineItems[0]?.particulars || '-',
      Status: v.status,
      'Cash Amount (INR)': isCashPaymentMode(v.paymentMode) ? v.totalAmount : 0,
      'Bank Amount (INR)': !isCashPaymentMode(v.paymentMode) ? v.totalAmount : 0,
      'Total Amount (INR)': v.totalAmount,
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(summarySheetRows),
      'Monthly Summary'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        headSheetRows.length
          ? headSheetRows
          : [{ 'Expense Head': 'No approved vouchers', 'Consolidated Total (INR)': 0 }]
      ),
      'Expense Head Wise'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        detailRows.length
          ? detailRows
          : [{ 'Voucher No': 'No approved vouchers for selected month' }]
      ),
      'Approved Vouchers'
    );
    XLSX.writeFile(wb, `BNAS_Monthly_Voucher_Summary_${monthIso}.xlsx`);
    return;
  }

  const doc = new jsPDF({ orientation: 'landscape' });
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 297, 26, 'F');
  const mvsLogoW = addBnasLogoToPdf(doc, 14, 4, 17);
  const mvsTextX = mvsLogoW > 0 ? 14 + mvsLogoW + 5 : 14;
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(FIRM_INFO.name, mvsTextX, 11);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(FIRM_INFO.address, mvsTextX, 17);
  doc.text(
    `GSTIN: ${FIRM_INFO.gstin}  |  Accounts: ${FIRM_INFO.accountsPhone}`,
    mvsTextX,
    22
  );

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12.5);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `MONTHLY CONSOLIDATED APPROVED VOUCHER SUMMARY — ${monthLabel.toUpperCase()}`,
    14,
    35
  );
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Period: ${monthIso}  |  Includes Approved & Paid Vouchers (Cash + Bank)  |  Generated: ${new Date().toISOString().slice(0, 10)}`,
    14,
    41
  );

  autoTable(doc, {
    startY: 45,
    head: [['Mode Breakdown', 'Approved Vouchers', 'Share %', 'Total Amount (INR)']],
    body: [
      [
        'Cash Vouchers',
        String(cashList.length),
        grandTotal > 0 ? `${((cashTotal / grandTotal) * 100).toFixed(1)}%` : '0.0%',
        `Rs ${cashTotal.toLocaleString('en-IN')}`,
      ],
      [
        'Bank Vouchers (UPI / NEFT / RTGS / IMPS / Cheque)',
        String(bankList.length),
        grandTotal > 0 ? `${((bankTotal / grandTotal) * 100).toFixed(1)}%` : '0.0%',
        `Rs ${bankTotal.toLocaleString('en-IN')}`,
      ],
      [
        'CONSOLIDATED APPROVED TOTAL',
        String(approved.length),
        '100.0%',
        `Rs ${grandTotal.toLocaleString('en-IN')}`,
      ],
    ],
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    headStyles: { fillColor: [29, 78, 216] },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === 2) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
      }
    },
  });

  let nextY =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY || 72) + 5;

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`Consolidated Total in Words: ${numberToIndianWords(grandTotal)}`, 14, nextY);
  nextY += 6;

  if (headRows.length > 0) {
    autoTable(doc, {
      startY: nextY,
      head: [
        [
          'Expense Head',
          'Cash Count',
          'Cash Amount (INR)',
          'Bank Count',
          'Bank Amount (INR)',
          'Consolidated Total (INR)',
        ],
      ],
      body: [
        ...headRows.map((r) => [
          r.head,
          String(r.cashCount),
          `Rs ${r.cashAmount.toLocaleString('en-IN')}`,
          String(r.bankCount),
          `Rs ${r.bankAmount.toLocaleString('en-IN')}`,
          `Rs ${(r.cashAmount + r.bankAmount).toLocaleString('en-IN')}`,
        ]),
        [
          'TOTAL',
          String(cashList.length),
          `Rs ${cashTotal.toLocaleString('en-IN')}`,
          String(bankList.length),
          `Rs ${bankTotal.toLocaleString('en-IN')}`,
          `Rs ${grandTotal.toLocaleString('en-IN')}`,
        ],
      ],
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [15, 23, 42] },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right', fontStyle: 'bold' },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index === headRows.length) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [241, 245, 249];
        }
      },
    });
    nextY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY || nextY + 25) + 6;
  }

  autoTable(doc, {
    startY: nextY,
    head: [
      [
        'SL',
        'Voucher No',
        'Date',
        'Mode & Ref',
        'Expense Head',
        'Paid To',
        'Particulars / Narration',
        'Status',
        'Amount (INR)',
      ],
    ],
    body:
      approved.length > 0
        ? [
            ...approved.map((v, idx) => [
              idx + 1,
              v.voucherNo,
              v.voucherDate,
              formatVoucherModeText(v),
              v.expenseHead || 'General Expenses',
              v.payeeName,
              v.narration || v.lineItems[0]?.particulars || '-',
              v.status,
              `Rs ${v.totalAmount.toLocaleString('en-IN')}`,
            ]),
            [
              '',
              '',
              '',
              '',
              '',
              '',
              '',
              'GRAND TOTAL',
              `Rs ${grandTotal.toLocaleString('en-IN')}`,
            ],
          ]
        : [
            [
              '-',
              'No approved Cash or Bank vouchers recorded for this month.',
              '',
              '',
              '',
              '',
              '',
              '',
              'Rs 0',
            ],
          ],
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [15, 23, 42] },
    columnStyles: {
      0: { cellWidth: 10 },
      8: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (approved.length > 0 && data.section === 'body' && data.row.index === approved.length) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
      }
    },
  });

  const sigY =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY || nextY + 35) + 16;
  if (sigY < 192) {
    doc.setDrawColor(148, 163, 184);
    doc.line(14, sigY, 80, sigY);
    doc.line(115, sigY, 182, sigY);
    doc.line(215, sigY, 283, sigY);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Prepared By (Accounts)', 14, sigY + 4.5);
    doc.text('Verified By (Finance Head)', 115, sigY + 4.5);
    doc.text('Approved By (Director)', 215, sigY + 4.5);
  }

  doc.save(`BNAS_Monthly_Voucher_Summary_${monthIso}.pdf`);
}

function getExpenseMonthlyRowsForExport(expense: ExpenseRecord) {
  if (Array.isArray(expense.monthlyBreakup) && expense.monthlyBreakup.length > 0) {
    return expense.monthlyBreakup;
  }
  const MONTH_NAMES = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  if (expense.periodFrom && expense.periodTo) {
    const sMatch = expense.periodFrom.match(/^(\d{4})-(\d{2})-\d{2}$/);
    const eMatch = expense.periodTo.match(/^(\d{4})-(\d{2})-\d{2}$/);
    if (sMatch && eMatch && expense.periodTo >= expense.periodFrom) {
      const startY = Number(sMatch[1]);
      const startM = Number(sMatch[2]);
      const endY = Number(eMatch[1]);
      const endM = Number(eMatch[2]);
      const totalMonths = (endY - startY) * 12 + (endM - startM) + 1;
      if (totalMonths >= 1 && totalMonths <= 120) {
        const baseMonthly = Math.floor((expense.amount / totalMonths) * 100) / 100;
        const rows: { monthKey: string; monthLabel: string; amount: number }[] = [];
        let running = 0;
        for (let i = 0; i < totalMonths; i++) {
          const mIdx = (startM - 1 + i) % 12;
          const y = startY + Math.floor((startM - 1 + i) / 12);
          const monthKey = `${y}-${String(mIdx + 1).padStart(2, '0')}`;
          const monthLabel = `${MONTH_NAMES[mIdx]} ${y}`;
          const amt =
            i === totalMonths - 1
              ? Math.round((expense.amount - running) * 100) / 100
              : baseMonthly;
          running = Math.round((running + amt) * 100) / 100;
          rows.push({ monthKey, monthLabel, amount: amt });
        }
        return rows;
      }
    }
  }
  const mk = (expense.expenseDate || new Date().toISOString().slice(0, 10)).slice(0, 7);
  const [yS, mS] = mk.split('-');
  const mLabel =
    yS && mS && Number(mS) >= 1 && Number(mS) <= 12
      ? `${MONTH_NAMES[Number(mS) - 1]} ${yS}`
      : mk;
  return [{ monthKey: mk, monthLabel: mLabel, amount: expense.amount }];
}

export function exportTaxExpenseJournalPdf(expense: ExpenseRecord) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 210mm
  const pageH = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 12;
  const innerW = pageW - margin * 2; // 186mm

  const journalNo = expense.journalNo || `BNAS-JV-${expense.expenseDate.slice(0, 4)}-001`;
  const monthlyRows = getExpenseMonthlyRowsForExport(expense);
  const periodMonths = expense.periodMonths || monthlyRows.length || 1;
  const monthlyAmt =
    expense.monthlyAmount ??
    Math.round((expense.amount / Math.max(1, periodMonths)) * 100) / 100;
  const periodRangeText =
    expense.periodFrom && expense.periodTo
      ? `${formatLedgerDdMmYyyy(expense.periodFrom)} to ${formatLedgerDdMmYyyy(expense.periodTo)} (${periodMonths} Month${periodMonths > 1 ? 's' : ''})`
      : `Single Entry (${formatLedgerDdMmYyyy(expense.expenseDate)})`;

  // 1. A4 Outer & Inner Frame
  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, pageW, pageH, 'F');

  doc.setFillColor(255, 255, 255);
  doc.rect(margin, margin, innerW, pageH - margin * 2, 'F');

  doc.setDrawColor(30, 64, 175); // Executive Blue Border
  doc.setLineWidth(0.9);
  doc.rect(margin, margin, innerW, pageH - margin * 2);

  doc.setDrawColor(191, 219, 254);
  doc.setLineWidth(0.35);
  doc.rect(margin + 2, margin + 2, innerW - 4, pageH - margin * 2 - 4);

  // 2. Executive Letterhead Band
  const headerX = margin + 2;
  const headerY = margin + 2;
  const headerW = innerW - 4;

  doc.setFillColor(15, 23, 42);
  doc.rect(headerX, headerY, headerW, 34, 'F');

  doc.setFillColor(37, 99, 235);
  doc.rect(headerX, headerY, 3.5, 34, 'F');
  doc.rect(headerX, headerY + 34, headerW, 1.6, 'F');

  const logoW = addBnasLogoToPdf(doc, headerX + 6.5, headerY + 6.5, 19);
  const textX = logoW > 0 ? headerX + 6.5 + logoW + 4.5 : headerX + 9;

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(logoW > 0 ? 13.5 : 16);
  doc.text(FIRM_INFO.name, textX, headerY + 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(226, 232, 240);
  doc.text(FIRM_INFO.address, textX, headerY + 18);
  doc.text(
    `GSTIN: ${FIRM_INFO.gstin}  |  Accts: ${FIRM_INFO.accountsPhone}`,
    textX,
    headerY + 23.5
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(147, 197, 253);
  doc.text('TOTAL OUTDOOR SOLUTIONS  |  GMC & MUNICIPAL TAX EXPENSE JOURNAL', textX, headerY + 29);

  // Right Badge
  doc.setFillColor(30, 58, 138);
  doc.setDrawColor(96, 165, 250);
  doc.setLineWidth(0.4);
  doc.roundedRect(headerX + headerW - 55, headerY + 7, 51, 19, 2, 2, 'FD');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('JOURNAL VOUCHER', headerX + headerW - 29.5, headerY + 14.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  doc.setTextColor(219, 234, 254);
  doc.text('SITE TAX ALLOCATION', headerX + headerW - 29.5, headerY + 20.5, { align: 'center' });

  // 3. Journal Number & Date Ribbon
  const ribbonY = headerY + 39;
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.setLineWidth(0.35);
  doc.roundedRect(headerX + 4, ribbonY, headerW - 8, 13, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 64, 175);
  doc.text('JOURNAL VOUCHER NO :', headerX + 8, ribbonY + 8);
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(journalNo, headerX + 52, ribbonY + 8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 64, 175);
  doc.text('ENTRY DATE :', headerX + headerW - 52, ribbonY + 8);
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(formatLedgerDdMmYyyy(expense.expenseDate), headerX + headerW - 10, ribbonY + 8, {
    align: 'right',
  });

  // 4. Particulars Table
  const siteLine = expense.siteLocation
    ? `${expense.siteCode || 'General'} — ${expense.siteLocation}`
    : expense.siteCode || 'General Site';
  const totalWords = numberToIndianWords(Math.round(expense.amount));

  autoTable(doc, {
    startY: ribbonY + 17,
    margin: { left: headerX + 4, right: margin + 6 },
    theme: 'grid',
    head: [['JOURNAL PARTICULARS', 'TAX EXPENSE & SITE DETAILS']],
    body: [
      ['JOURNAL NUMBER', journalNo],
      ['TAX CATEGORY / HEAD', expense.expenseHead.toUpperCase()],
      ['HOARDING SITE INVENTORY', siteLine],
      ['EXPENSE COVERAGE PERIOD', periodRangeText],
      [
        'PER MONTH SITE EXPENSE',
        `Rs ${monthlyAmt.toLocaleString('en-IN', { maximumFractionDigits: 2 })} / month (${periodMonths} Month${periodMonths > 1 ? 's' : ''})`,
      ],
      [
        'TOTAL TAX AMOUNT PAID',
        `Rs ${expense.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}\n(${totalWords})`,
      ],
      ['CHALLAN / ASSESSMENT REMARKS', expense.remarks || '—'],
      ['DEPARTMENT / POSTED BY', `${expense.department}  |  ${expense.createdBy || 'Finance'}`],
    ],
    styles: {
      fontSize: 8.5,
      cellPadding: 3.4,
      lineColor: [191, 219, 254],
      lineWidth: 0.28,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.2,
    },
    columnStyles: {
      0: {
        cellWidth: 64,
        fontStyle: 'bold',
        fillColor: [239, 246, 255],
        textColor: [30, 64, 175],
        fontSize: 7.9,
      },
      1: {
        cellWidth: headerW - 8 - 64,
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        fontSize: 8.8,
      },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === 4 && data.column.index === 1) {
        data.cell.styles.textColor = [4, 120, 87];
        data.cell.styles.fillColor = [236, 253, 245];
      }
      if (data.section === 'body' && data.row.index === 5 && data.column.index === 1) {
        data.cell.styles.textColor = [30, 64, 175];
        data.cell.styles.fillColor = [239, 246, 255];
      }
    },
  });

  const afterDetailsY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 145;

  // 5. Accounting Journal Entry (Dr / Cr)
  autoTable(doc, {
    startY: afterDetailsY + 5,
    margin: { left: headerX + 4, right: margin + 6 },
    theme: 'grid',
    head: [['ACCOUNTING LEDGER HEAD', 'DEBIT (INR)', 'CREDIT (INR)']],
    body: [
      [
        `Dr. ${expense.expenseHead} — Site ${expense.siteCode || 'General'} (${periodMonths}M Allocation)`,
        `Rs ${expense.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
        '—',
      ],
      [
        '    To Bank / Cash / Municipal Tax Payment A/c',
        '—',
        `Rs ${expense.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
      ],
    ],
    styles: { fontSize: 8.2, cellPadding: 3, lineColor: [203, 213, 225], lineWidth: 0.25 },
    headStyles: { fillColor: [30, 64, 175], textColor: [255, 255, 255], fontSize: 8 },
    columnStyles: {
      1: { cellWidth: 34, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 34, halign: 'right', fontStyle: 'bold' },
    },
  });

  const afterAcctY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 185;

  // 6. Month-by-Month Site Expense Allocation Schedule
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `MONTH-BY-MONTH SITE EXPENSE SCHEDULE (${monthlyRows.length} MONTH${monthlyRows.length > 1 ? 'S' : ''})`,
    headerX + 4,
    afterAcctY + 6.5
  );

  // Pair months into 2-column grid for compact A4 presentation if > 4 months
  const scheduleBody: string[][] = [];
  if (monthlyRows.length > 4) {
    const half = Math.ceil(monthlyRows.length / 2);
    for (let i = 0; i < half; i++) {
      const left = monthlyRows[i];
      const right = monthlyRows[i + half];
      scheduleBody.push([
        String(i + 1),
        left.monthLabel,
        `Rs ${left.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
        right ? String(i + half + 1) : '',
        right ? right.monthLabel : '',
        right ? `Rs ${right.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '',
      ]);
    }
    autoTable(doc, {
      startY: afterAcctY + 9,
      margin: { left: headerX + 4, right: margin + 6, bottom: 26 },
      theme: 'grid',
      head: [['#', 'Month', 'Site Expense', '#', 'Month', 'Site Expense']],
      body: scheduleBody,
      foot: [
        [
          '',
          `Total (${monthlyRows.length} Months)`,
          '',
          '',
          'Grand Total',
          `Rs ${expense.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
        ],
      ],
      styles: { fontSize: 7.8, cellPadding: 2.3, lineColor: [203, 213, 225], lineWidth: 0.25 },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 7.6 },
      footStyles: { fillColor: [239, 246, 255], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        2: { halign: 'right', fontStyle: 'bold', textColor: [4, 120, 87] },
        3: { cellWidth: 10, halign: 'center' },
        5: { halign: 'right', fontStyle: 'bold', textColor: [4, 120, 87] },
      },
    });
  } else {
    autoTable(doc, {
      startY: afterAcctY + 9,
      margin: { left: headerX + 4, right: margin + 6, bottom: 26 },
      theme: 'grid',
      head: [['#', 'Allocation Month', 'Site Code', 'Monthly Site Expense (INR)']],
      body: monthlyRows.map((m, idx) => [
        String(idx + 1),
        m.monthLabel,
        expense.siteCode || 'General',
        `Rs ${m.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
      ]),
      foot: [
        [
          '',
          `Total Allocated (${monthlyRows.length} Month${monthlyRows.length > 1 ? 's' : ''})`,
          expense.siteCode || 'General',
          `Rs ${expense.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
        ],
      ],
      styles: { fontSize: 8.2, cellPadding: 2.8, lineColor: [203, 213, 225], lineWidth: 0.25 },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8 },
      footStyles: { fillColor: [239, 246, 255], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8.4 },
      columnStyles: {
        0: { cellWidth: 12, halign: 'center' },
        3: { halign: 'right', fontStyle: 'bold', textColor: [4, 120, 87] },
      },
    });
  }

  // 7. Footer on last page
  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 245;
  const footerY = Math.max(finalY + 8, pageH - 36);
  if (footerY + 18 <= pageH - 12) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(headerX + 4, footerY, headerW - 8, 17, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(30, 64, 175);
    doc.text(
      'COMPUTER-GENERATED TAX EXPENSE JOURNAL VOUCHER — BNAS ACCOUNTS & SITE COSTING',
      pageW / 2,
      footerY + 6.8,
      { align: 'center' }
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `${FIRM_INFO.name}  |  GSTIN: ${FIRM_INFO.gstin}  |  Journal Ref: ${journalNo}`,
      pageW / 2,
      footerY + 12.6,
      { align: 'center' }
    );
  }

  const safeFilename = journalNo.replace(/[^A-Za-z0-9_-]/g, '_');
  doc.save(`${safeFilename}.pdf`);
}

export interface TaxMonthlyExportRow {
  journalNo: string;
  monthKey: string;
  monthLabel: string;
  siteCode: string;
  siteLocation: string;
  expenseHead: string;
  periodLabel: string;
  monthlyAmount: number;
  totalPaid: number;
  remarks: string;
}

export function exportTaxExpenseRegister(
  params: {
    viewMode: 'entries' | 'monthly';
    format: 'pdf' | 'excel';
    expenses: ExpenseRecord[];
    monthlyRows: TaxMonthlyExportRow[];
    filterSummary?: string;
  }
) {
  const { viewMode, format, expenses, monthlyRows, filterSummary } = params;
  const todayStr = new Date().toISOString().slice(0, 10);

  if (format === 'excel') {
    const wb = XLSX.utils.book_new();
    if (viewMode === 'entries') {
      const sheetRows = expenses.map((ex, idx) => {
        const breakup = getExpenseMonthlyRowsForExport(ex);
        const mos = ex.periodMonths || breakup.length || 1;
        const perMo =
          ex.monthlyAmount ?? Math.round((ex.amount / Math.max(1, mos)) * 100) / 100;
        return {
          'Sl No': idx + 1,
          'Journal No': ex.journalNo || '—',
          'Payment Date': formatLedgerDdMmYyyy(ex.expenseDate),
          'Site Code': ex.siteCode || 'General',
          'Site Location': ex.siteLocation || '',
          'Tax Category': ex.expenseHead,
          'Period From': ex.periodFrom ? formatLedgerDdMmYyyy(ex.periodFrom) : '—',
          'Period To': ex.periodTo ? formatLedgerDdMmYyyy(ex.periodTo) : '—',
          'Months': mos,
          'Per Month Expense (INR)': perMo,
          'Total Paid (INR)': ex.amount,
          'Remarks': ex.remarks || '',
          'Posted By': ex.createdBy || 'Finance',
        };
      });
      const ws = XLSX.utils.json_to_sheet(sheetRows);
      XLSX.utils.book_append_sheet(wb, ws, 'Tax Entries Register');
      XLSX.writeFile(wb, `BNAS_GMC_Tax_Entries_Register_${todayStr}.xlsx`);
    } else {
      const sheetRows = monthlyRows.map((r, idx) => ({
        'Sl No': idx + 1,
        'Month': r.monthLabel,
        'Journal No': r.journalNo || '—',
        'Site Code': r.siteCode,
        'Site Location': r.siteLocation,
        'Tax Category': r.expenseHead,
        'Coverage Period': r.periodLabel,
        'Monthly Site Expense (INR)': r.monthlyAmount,
        'Total Challan Paid (INR)': r.totalPaid,
        'Remarks': r.remarks || '',
      }));
      const ws = XLSX.utils.json_to_sheet(sheetRows);
      XLSX.utils.book_append_sheet(wb, ws, 'Site Monthly Schedule');
      XLSX.writeFile(wb, `BNAS_Site_Monthly_Tax_Schedule_${todayStr}.xlsx`);
    }
    return;
  }

  // PDF Landscape Register Export
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(FIRM_INFO.name, 14, 10);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    viewMode === 'entries'
      ? `GMC & MUNICIPAL TAX REGISTER (JOURNAL ENTRIES) — Generated ${formatLedgerDdMmYyyy(todayStr)}`
      : `SITE-WISE MONTHLY GMC & MUNICIPAL TAX SCHEDULE${filterSummary ? ` (${filterSummary})` : ''} — Generated ${formatLedgerDdMmYyyy(todayStr)}`,
    14,
    17
  );

  if (viewMode === 'entries') {
    const totalPaid = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    autoTable(doc, {
      startY: 29,
      margin: { left: 12, right: 12 },
      theme: 'grid',
      head: [
        [
          '#',
          'Journal No',
          'Date',
          'Site Code',
          'Tax Head',
          'Coverage Period',
          'Mos',
          'Per Month (INR)',
          'Total Paid (INR)',
          'Remarks',
        ],
      ],
      body: expenses.map((ex, idx) => {
        const breakup = getExpenseMonthlyRowsForExport(ex);
        const mos = ex.periodMonths || breakup.length || 1;
        const perMo =
          ex.monthlyAmount ?? Math.round((ex.amount / Math.max(1, mos)) * 100) / 100;
        const periodTxt =
          ex.periodFrom && ex.periodTo
            ? `${formatLedgerDdMmYyyy(ex.periodFrom)} to ${formatLedgerDdMmYyyy(ex.periodTo)}`
            : 'Single Entry';
        return [
          String(idx + 1),
          ex.journalNo || '—',
          formatLedgerDdMmYyyy(ex.expenseDate),
          ex.siteCode || 'General',
          ex.expenseHead,
          periodTxt,
          String(mos),
          `Rs ${perMo.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
          `Rs ${ex.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
          ex.remarks || '—',
        ];
      }),
      foot: [
        [
          '',
          `Total (${expenses.length} Entries)`,
          '',
          '',
          '',
          '',
          '',
          '',
          `Rs ${totalPaid.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
          '',
        ],
      ],
      styles: { fontSize: 7.5, cellPadding: 2.2 },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      footStyles: { fillColor: [239, 246, 255], textColor: [15, 23, 42], fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        6: { cellWidth: 10, halign: 'center' },
        7: { halign: 'right', fontStyle: 'bold' },
        8: { halign: 'right', fontStyle: 'bold' },
      },
    });
    doc.save(`BNAS_GMC_Tax_Entries_Register_${todayStr}.pdf`);
  } else {
    const totalMonthly = monthlyRows.reduce((s, r) => s + Number(r.monthlyAmount || 0), 0);
    autoTable(doc, {
      startY: 29,
      margin: { left: 12, right: 12 },
      theme: 'grid',
      head: [
        [
          '#',
          'Month',
          'Journal No',
          'Site Code',
          'Location',
          'Tax Head',
          'Period Ref',
          'Total Paid (INR)',
          'Monthly Share (INR)',
        ],
      ],
      body: monthlyRows.map((r, idx) => [
        String(idx + 1),
        r.monthLabel,
        r.journalNo || '—',
        r.siteCode,
        r.siteLocation || '—',
        r.expenseHead,
        r.periodLabel,
        `Rs ${r.totalPaid.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
        `Rs ${r.monthlyAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
      ]),
      foot: [
        [
          '',
          `Total (${monthlyRows.length} Site-Months)`,
          '',
          '',
          '',
          '',
          '',
          '',
          `Rs ${totalMonthly.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
        ],
      ],
      styles: { fontSize: 7.5, cellPadding: 2.2 },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      footStyles: { fillColor: [239, 246, 255], textColor: [15, 23, 42], fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        7: { halign: 'right' },
        8: { halign: 'right', fontStyle: 'bold', textColor: [4, 120, 87] },
      },
    });
    doc.save(`BNAS_Site_Monthly_Tax_Schedule_${todayStr}.pdf`);
  }
}

export interface SiteExpenseVoucherSiteRow {
  siteCode: string;
  siteLocation?: string;
  sqFt?: number;
  sharePct?: number;
  amount: number;
  expenseNo?: string;
  journalNo?: string;
}

export interface SiteExpenseVoucherPreviewData {
  isDraft?: boolean;
  expenseNo: string;
  journalNo?: string;
  department: 'Operations' | 'Finance';
  expenseDate: string;
  expenseHead: string;
  modeOfTransport?: string;
  totalAmount: number;
  remarks: string;
  createdBy: string;
  sites: SiteExpenseVoucherSiteRow[];
}

export function exportSiteExpenseVoucherPdf(voucher: SiteExpenseVoucherPreviewData) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 210mm
  const pageH = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 12;
  const innerW = pageW - margin * 2; // 186mm

  const refLabel = voucher.expenseNo || voucher.journalNo || 'BNAS-EXP';
  const formattedDate = formatLedgerDdMmYyyy(voucher.expenseDate);
  const totalWords = numberToIndianWords(Math.round(voucher.totalAmount));
  const isMultiSite = voucher.sites.length > 1;

  // 1. A4 Outer & Inner Frame
  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, pageW, pageH, 'F');

  doc.setFillColor(255, 255, 255);
  doc.rect(margin, margin, innerW, pageH - margin * 2, 'F');

  doc.setDrawColor(30, 64, 175);
  doc.setLineWidth(0.9);
  doc.rect(margin, margin, innerW, pageH - margin * 2);

  doc.setDrawColor(191, 219, 254);
  doc.setLineWidth(0.35);
  doc.rect(margin + 2, margin + 2, innerW - 4, pageH - margin * 2 - 4);

  // 2. Executive Letterhead Band
  const headerX = margin + 2;
  const headerY = margin + 2;
  const headerW = innerW - 4;

  doc.setFillColor(15, 23, 42);
  doc.rect(headerX, headerY, headerW, 34, 'F');

  doc.setFillColor(37, 99, 235);
  doc.rect(headerX, headerY, 3.5, 34, 'F');
  doc.rect(headerX, headerY + 34, headerW, 1.6, 'F');

  const logoW = addBnasLogoToPdf(doc, headerX + 6.5, headerY + 6.5, 19);
  const textX = logoW > 0 ? headerX + 6.5 + logoW + 4.5 : headerX + 9;

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(logoW > 0 ? 13.5 : 16);
  doc.text(FIRM_INFO.name, textX, headerY + 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(226, 232, 240);
  doc.text(FIRM_INFO.address, textX, headerY + 18);
  doc.text(
    `GSTIN: ${FIRM_INFO.gstin}  |  Accts: ${FIRM_INFO.accountsPhone}`,
    textX,
    headerY + 23.5
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(147, 197, 253);
  doc.text('TOTAL OUTDOOR SOLUTIONS  |  OPERATIONS SITE EXPENSE VOUCHER', textX, headerY + 29);

  // Right Badge
  doc.setFillColor(30, 58, 138);
  doc.setDrawColor(96, 165, 250);
  doc.setLineWidth(0.4);
  doc.roundedRect(headerX + headerW - 55, headerY + 7, 51, 19, 2, 2, 'FD');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('SITE EXPENSE', headerX + headerW - 29.5, headerY + 14.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  doc.setTextColor(219, 234, 254);
  doc.text(voucher.isDraft ? 'DRAFT PREVIEW' : 'EXPENSE VOUCHER', headerX + headerW - 29.5, headerY + 20.5, {
    align: 'center',
  });

  // 3. Ref & Date Ribbon
  const ribbonY = headerY + 39;
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.setLineWidth(0.35);
  doc.roundedRect(headerX + 4, ribbonY, headerW - 8, 13, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 64, 175);
  doc.text('EXPENSE NO :', headerX + 8, ribbonY + 8);
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(refLabel, headerX + 35, ribbonY + 8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 64, 175);
  doc.text('EXPENSE DATE :', headerX + headerW - 54, ribbonY + 8);
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(formattedDate, headerX + headerW - 10, ribbonY + 8, { align: 'right' });

  // 4. Expense Details Table
  const detailRows: string[][] = [
    ['EXPENSE NUMBER', refLabel],
    ['EXPENSE HEAD (MASTER)', voucher.expenseHead.toUpperCase()],
  ];
  if (voucher.modeOfTransport) {
    detailRows.push(['MODE OF TRANSPORT', voucher.modeOfTransport]);
  }
  detailRows.push(
    [
      'ASSIGNED HOARDING SITE(S)',
      isMultiSite
        ? `${voucher.sites.length} Hoarding Sites (Divided Proportionally by Sq Ft)`
        : voucher.sites[0]
        ? `${voucher.sites[0].siteCode}${voucher.sites[0].siteLocation ? ` — ${voucher.sites[0].siteLocation}` : ''}`
        : 'General Site',
    ],
    [
      'TOTAL EXPENSE AMOUNT',
      `Rs ${voucher.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\n(${totalWords})`,
    ],
    ['REMARKS / SLIP REFERENCE', voucher.remarks || '—'],
    ['DEPARTMENT / LOGGED BY', `${voucher.department}  |  ${voucher.createdBy || 'Operations'}`]
  );

  const amountRowIndex = detailRows.findIndex((r) => r[0] === 'TOTAL EXPENSE AMOUNT');
  const transportRowIndex = detailRows.findIndex((r) => r[0] === 'MODE OF TRANSPORT');

  autoTable(doc, {
    startY: ribbonY + 17,
    margin: { left: headerX + 4, right: margin + 6 },
    theme: 'grid',
    head: [['EXPENSE PARTICULARS', 'OPERATIONS SITE EXPENSE DETAILS']],
    body: detailRows,
    styles: {
      fontSize: 8.8,
      cellPadding: 3.6,
      lineColor: [191, 219, 254],
      lineWidth: 0.28,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.3,
    },
    columnStyles: {
      0: {
        cellWidth: 64,
        fontStyle: 'bold',
        fillColor: [239, 246, 255],
        textColor: [30, 64, 175],
        fontSize: 8,
      },
      1: {
        cellWidth: headerW - 8 - 64,
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        fontSize: 9,
      },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 1) {
        if (data.row.index === amountRowIndex) {
          data.cell.styles.textColor = [30, 64, 175];
          data.cell.styles.fillColor = [239, 246, 255];
        } else if (transportRowIndex >= 0 && data.row.index === transportRowIndex) {
          data.cell.styles.textColor = [146, 64, 14];
          data.cell.styles.fillColor = [255, 251, 235];
        }
      }
    },
  });

  const afterDetailsY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 145;

  // 5. Site-Wise Allocation Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(15, 23, 42);
  doc.text(
    isMultiSite
      ? `SITE-WISE SQ FT PROPORTIONAL EXPENSE ALLOCATION (${voucher.sites.length} SITES)`
      : 'HOARDING SITE EXPENSE ALLOCATION',
    headerX + 4,
    afterDetailsY + 7
  );

  const hasSqFtInfo = voucher.sites.some((s) => typeof s.sqFt === 'number' && s.sqFt > 0);
  autoTable(doc, {
    startY: afterDetailsY + 10,
    margin: { left: headerX + 4, right: margin + 6, bottom: 32 },
    theme: 'grid',
    head: [
      hasSqFtInfo
        ? ['#', 'Site Code', 'Location', 'Sq Ft (Share %)', 'Allocated Amount (INR)']
        : ['#', 'Journal / Ref', 'Site Code', 'Location', 'Amount (INR)'],
    ],
    body: voucher.sites.map((s, idx) =>
      hasSqFtInfo
        ? [
            String(idx + 1),
            s.siteCode,
            s.siteLocation || '—',
            s.sqFt ? `${s.sqFt.toLocaleString('en-IN')} sf (${(s.sharePct ?? 100).toFixed(1)}%)` : '—',
            `Rs ${s.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          ]
        : [
            String(idx + 1),
            s.journalNo || refLabel,
            s.siteCode,
            s.siteLocation || '—',
            `Rs ${s.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          ]
    ),
    foot: [
      [
        '',
        `Total (${voucher.sites.length} Site${voucher.sites.length > 1 ? 's' : ''})`,
        '',
        '',
        `Rs ${voucher.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      ],
    ],
    styles: { fontSize: 8.2, cellPadding: 2.8, lineColor: [203, 213, 225], lineWidth: 0.25 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8 },
    footStyles: { fillColor: [239, 246, 255], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8.5 },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      4: { halign: 'right', fontStyle: 'bold', textColor: [4, 120, 87] },
    },
  });

  // 6. Signature & Footer
  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 225;
  const sigY = Math.min(Math.max(finalY + 22, pageH - 52), pageH - 42);
  if (sigY + 22 <= pageH - 12) {
    doc.setDrawColor(148, 163, 184);
    doc.line(headerX + 8, sigY, headerX + 56, sigY);
    doc.line(headerX + 68, sigY, headerX + 116, sigY);
    doc.line(headerX + 128, sigY, headerX + 174, sigY);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text('Prepared By (Operations)', headerX + 32, sigY + 4.5, { align: 'center' });
    doc.text('Checked By (Accounts)', headerX + 92, sigY + 4.5, { align: 'center' });
    doc.text('Approved By (Management)', headerX + 151, sigY + 4.5, { align: 'center' });

    const footerY = sigY + 10;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(headerX + 4, footerY, headerW - 8, 14, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(30, 64, 175);
    doc.text(
      `BNAS OPERATIONS SITE EXPENSE VOUCHER  |  ${FIRM_INFO.name}  |  GSTIN: ${FIRM_INFO.gstin}`,
      pageW / 2,
      footerY + 8.5,
      { align: 'center' }
    );
  }

  const safeName = refLabel.replace(/[^A-Za-z0-9_-]/g, '_');
  doc.save(`BNAS_Site_Expense_${safeName}.pdf`);
}

export function exportSiteExpenseLedger(
  expenses: ExpenseRecord[],
  format: 'pdf' | 'excel'
) {
  const todayStr = new Date().toISOString().slice(0, 10);

  if (format === 'excel') {
    const wb = XLSX.utils.book_new();
    const rows = expenses.map((ex, idx) => ({
      'Sl No': idx + 1,
      'Expense No': ex.expenseNo || ex.journalNo || '—',
      'Date': formatLedgerDdMmYyyy(ex.expenseDate),
      'Department': ex.department,
      'Site Code': ex.siteCode || 'General',
      'Site Location': ex.siteLocation || '',
      'Expense Head': ex.expenseHead,
      'Mode of Transport': ex.modeOfTransport || '',
      'Remarks': ex.remarks || '',
      'Amount (INR)': ex.amount,
      'Logged By': ex.createdBy || '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Site Expense Ledger');
    XLSX.writeFile(wb, `BNAS_Site_Expense_Ledger_${todayStr}.xlsx`);
    return;
  }

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(FIRM_INFO.name, 14, 10);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `OPERATIONS SITE EXPENSE LEDGER — Generated ${formatLedgerDdMmYyyy(todayStr)}`,
    14,
    17
  );

  const totalAmount = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);

  autoTable(doc, {
    startY: 29,
    margin: { left: 12, right: 12 },
    theme: 'grid',
    head: [
      [
        '#',
        'Expense No',
        'Date',
        'Site Code',
        'Expense Head',
        'Mode of Transport',
        'Remarks',
        'Amount (INR)',
      ],
    ],
    body: expenses.map((ex, idx) => [
      String(idx + 1),
      ex.expenseNo || ex.journalNo || '—',
      formatLedgerDdMmYyyy(ex.expenseDate),
      ex.siteCode || 'General',
      ex.expenseHead,
      ex.modeOfTransport || '—',
      ex.remarks || '—',
      `Rs ${ex.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    ]),
    foot: [
      [
        '',
        `Total (${expenses.length} Entries)`,
        '',
        '',
        '',
        '',
        '',
        `Rs ${totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      ],
    ],
    styles: { fontSize: 7.8, cellPadding: 2.3 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    footStyles: { fillColor: [239, 246, 255], textColor: [15, 23, 42], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      7: { halign: 'right', fontStyle: 'bold' },
    },
  });

  doc.save(`BNAS_Site_Expense_Ledger_${todayStr}.pdf`);
}

export function exportTotalLiabilityList(
  sheet: TotalLiabilitySheetRecord,
  format: 'pdf' | 'excel' | 'csv'
) {
  const categoryOrder: LiabilityCategory[] = [
    'Other Creditors',
    'Payable Against Materials',
    'Payable Against Rent',
    'Worker (Jobs)',
    'VENDORS',
    'Operational & Other Payables',
  ];

  const dotDate = formatLedgerDdMmYyyy(sheet.asOnDate).replace(/-/g, '.');
  const fmtAmt = (val: number | null | undefined, blankOnZero = false) => {
    if (val === null || val === undefined || Number.isNaN(val)) return '';
    if (val === 0) return blankOnZero ? '' : '-';
    return val.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  const grandPayable = sheet.items.reduce(
    (s, it) => s + (Number(it.amountPayable) || 0),
    0
  );
  const grandApproved = sheet.items.reduce(
    (s, it) =>
      s +
      (it.amountApproved !== null && it.amountApproved !== undefined
        ? Number(it.amountApproved) || 0
        : 0),
    0
  );
  const grandPending = grandPayable - grandApproved;

  if (format === 'csv') {
    const csvEscape = (v: string | number) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines: string[] = [
      ['Category', 'Name of the Party', 'Amount Payable (INR)', 'Amount Approved (INR)', 'Status', 'Remarks']
        .map(csvEscape)
        .join(','),
    ];
    for (const cat of categoryOrder) {
      const catItems = sheet.items.filter((it) => it.category === cat);
      for (const it of catItems) {
        lines.push(
          [
            cat,
            it.partyName,
            Number((it.amountPayable || 0).toFixed(2)),
            it.amountApproved !== null && it.amountApproved !== undefined
              ? Number(it.amountApproved.toFixed(2))
              : '',
            it.paymentStatus || 'Pending',
            it.remarks || '',
          ]
            .map(csvEscape)
            .join(',')
        );
      }
    }
    lines.push(
      [
        'GRAND TOTAL',
        `Updated As On ${dotDate}`,
        Number(grandPayable.toFixed(2)),
        Number(grandApproved.toFixed(2)),
        sheet.status,
        sheet.managementNotes || '',
      ]
        .map(csvEscape)
        .join(',')
    );
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BNAS_Total_Liabilities_List_${sheet.asOnDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  if (format === 'excel') {
    const aoa: (string | number)[][] = [
      ['B N A S Private Limited'],
      ['52, Guha Complex, Ulubari, Kamrup Metro, Guwahati 781007'],
      ['UDYAM : UDYAM-AS-16-0017194 (Micro/Services)  |  CIN: U74300AS1997PTC005257  |  E-Mail: accounts@bnasindia.com'],
      [`${sheet.title || 'TOTAL LIABILITIES LIST'} — UPDATED AS ON ${dotDate} (${sheet.sheetNo})`],
      [],
      ['CATEGORY', 'NAME OF THE PARTY', 'AMOUNT PAYABLE (INR)', 'AMOUNT APPROVED (INR)', 'STATUS', 'REMARKS'],
    ];

    for (const cat of categoryOrder) {
      const catItems = sheet.items.filter((it) => it.category === cat);
      if (catItems.length === 0) continue;
      aoa.push([cat, '', '', '', '', '']);
      for (const it of catItems) {
        aoa.push([
          cat,
          it.partyName,
          Number((it.amountPayable || 0).toFixed(2)),
          it.amountApproved !== null && it.amountApproved !== undefined
            ? Number(it.amountApproved.toFixed(2))
            : '',
          it.paymentStatus || 'Pending',
          it.remarks || '',
        ]);
      }
      const catPayable = catItems.reduce((s, it) => s + (Number(it.amountPayable) || 0), 0);
      const catApproved = catItems.reduce(
        (s, it) =>
          s +
          (it.amountApproved !== null && it.amountApproved !== undefined
            ? Number(it.amountApproved) || 0
            : 0),
        0
      );
      aoa.push([
        '',
        `Subtotal — ${cat}`,
        Number(catPayable.toFixed(2)),
        Number(catApproved.toFixed(2)),
        '',
        '',
      ]);
    }

    aoa.push([
      'GRAND TOTAL',
      `Grand Total (As On ${dotDate})`,
      Number(grandPayable.toFixed(2)),
      Number(grandApproved.toFixed(2)),
      sheet.status,
      sheet.managementNotes || '',
    ]);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [
      { wch: 26 },
      { wch: 40 },
      { wch: 22 },
      { wch: 22 },
      { wch: 16 },
      { wch: 28 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Total Liabilities');
    XLSX.writeFile(wb, `BNAS_Total_Liabilities_List_${sheet.asOnDate}.xlsx`);
    return;
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 12;
  const contentW = pageW - marginX * 2;

  // Executive Dark Header Band
  doc.setFillColor(15, 23, 42);
  doc.rect(marginX, 10, contentW, 30, 'F');
  doc.setFillColor(37, 99, 235);
  doc.rect(marginX, 40, contentW, 1.3, 'F');

  const logoW = addBnasLogoToPdf(doc, marginX + 5, 15.5, 18);
  const textX = logoW > 0 ? marginX + 5 + logoW + 4 : marginX + 6;

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('B N A S Private Limited', textX, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(203, 213, 225);
  doc.text('52, Guha Complex, Ulubari, Kamrup Metro, Guwahati 781007', textX, 22);
  doc.text('UDYAM : UDYAM-AS-16-0017194 (Micro/Services)', textX, 26.5);
  doc.text('CIN : U74300AS1997PTC005257  |  E-Mail : accounts@bnasindia.com', textX, 31);

  // Right ref block inside header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(255, 255, 255);
  doc.text(sheet.sheetNo, marginX + contentW - 5, 18, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(203, 213, 225);
  doc.text(sheet.status, marginX + contentW - 5, 23.5, { align: 'right' });

  // Centered Document Title Strip
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text((sheet.title || 'TOTAL LIABILITIES LIST').toUpperCase(), pageW / 2, 47.5, {
    align: 'center',
  });
  doc.setFontSize(8.5);
  doc.setTextColor(29, 78, 216);
  doc.text(`UPDATED AS ON ${dotDate}`, pageW / 2, 52.5, { align: 'center' });

  // Compact Summary Ribbon
  const ribbonY = 56;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.rect(marginX, ribbonY, contentW, 13, 'FD');

  const colW = contentW / 3;
  doc.line(marginX + colW, ribbonY, marginX + colW, ribbonY + 13);
  doc.line(marginX + colW * 2, ribbonY, marginX + colW * 2, ribbonY + 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('GRAND TOTAL PAYABLE', marginX + 4, ribbonY + 4.5);
  doc.text('MANAGEMENT APPROVED', marginX + colW + 4, ribbonY + 4.5);
  doc.text('BALANCE PENDING', marginX + colW * 2 + 4, ribbonY + 4.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Rs ${fmtAmt(grandPayable, false)}`, marginX + 4, ribbonY + 10);
  doc.setTextColor(21, 128, 61);
  doc.text(
    grandApproved !== 0 ? `Rs ${fmtAmt(grandApproved, false)}` : 'Rs 0.00',
    marginX + colW + 4,
    ribbonY + 10
  );
  doc.setTextColor(30, 64, 175);
  doc.text(`Rs ${fmtAmt(grandPending, false)}`, marginX + colW * 2 + 4, ribbonY + 10);

  const tableBody: (
    | string
    | { content: string; colSpan?: number; styles?: Record<string, unknown> }
  )[][] = [];

  for (const cat of categoryOrder) {
    const catItems = sheet.items.filter((it) => it.category === cat);
    if (catItems.length === 0) continue;
    const catPayable = catItems.reduce((s, it) => s + (Number(it.amountPayable) || 0), 0);
    const catApproved = catItems.reduce(
      (s, it) =>
        s +
        (it.amountApproved !== null && it.amountApproved !== undefined
          ? Number(it.amountApproved) || 0
          : 0),
      0
    );

    tableBody.push([
      {
        content: `${cat} (${catItems.length})`,
        styles: {
          fontStyle: 'bold',
          fillColor: [241, 245, 249],
          textColor: [15, 23, 42],
        },
      },
      {
        content: fmtAmt(catPayable, false),
        styles: {
          fontStyle: 'bold',
          halign: 'right',
          fillColor: [241, 245, 249],
          textColor: [15, 23, 42],
        },
      },
      {
        content: catApproved !== 0 ? fmtAmt(catApproved, false) : '',
        styles: {
          fontStyle: 'bold',
          halign: 'right',
          fillColor: [241, 245, 249],
          textColor: [21, 128, 61],
        },
      },
      {
        content: '',
        styles: { fillColor: [241, 245, 249] },
      },
    ]);

    for (const it of catItems) {
      tableBody.push([
        it.partyName,
        fmtAmt(it.amountPayable, true),
        it.amountApproved !== null && it.amountApproved !== undefined
          ? fmtAmt(it.amountApproved, true)
          : '',
        it.remarks || '',
      ]);
    }
  }

  tableBody.push([
    {
      content: `Grand Total (Updated As On ${dotDate})`,
      styles: {
        fontStyle: 'bold',
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
      },
    },
    {
      content: fmtAmt(grandPayable, false),
      styles: {
        fontStyle: 'bold',
        halign: 'right',
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
      },
    },
    {
      content: grandApproved !== 0 ? fmtAmt(grandApproved, false) : '-',
      styles: {
        fontStyle: 'bold',
        halign: 'right',
        fillColor: [15, 23, 42],
        textColor: [134, 239, 172],
      },
    },
    {
      content: sheet.managementNotes || '',
      styles: {
        fillColor: [15, 23, 42],
        textColor: [226, 232, 240],
      },
    },
  ]);

  autoTable(doc, {
    startY: 72,
    margin: { left: marginX, right: marginX, bottom: 24 },
    theme: 'grid',
    head: [['NAME OF THE PARTY', 'AMOUNT PAYABLE (INR)', 'AMOUNT APPROVED (INR)', 'REMARKS']],
    body: tableBody as never,
    styles: {
      fontSize: 7.8,
      cellPadding: 2,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 76 },
      1: { cellWidth: 36, halign: 'right' },
      2: { cellWidth: 36, halign: 'right' },
      3: { cellWidth: 38 },
    },
  });

  // Signature block on last page
  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 240;
  let sigY = finalY + 14;
  if (sigY > pageH - 22) {
    doc.addPage();
    sigY = 28;
  }
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(marginX, sigY, marginX + 55, sigY);
  doc.line(pageW - marginX - 55, sigY, pageW - marginX, sigY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Prepared By: ${sheet.createdBy || 'Accounts Desk'}`, marginX, sigY + 4.5);
  doc.text(
    `Approved By (Management): ${sheet.managementReviewedBy || '____________________'}`,
    pageW - marginX,
    sigY + 4.5,
    { align: 'right' }
  );

  // Page numbering footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `B N A S Private Limited  |  Total Liabilities List (${dotDate})  |  Page ${p} of ${totalPages}`,
      pageW / 2,
      pageH - 7,
      { align: 'center' }
    );
  }

  doc.save(`BNAS_Total_Liabilities_List_${sheet.asOnDate}.pdf`);
}

export interface ComputedBankAccountTotals {
  odLimitAmount: number;
  bankBalanceAmount: number;
  balanceAfterOd: number;
  chequesIssuedTotal: number;
  chequesDepositedTotal: number;
  availableBankBalance: number;
}

export function computeBankAccountSummary(
  acc: BankAccountBalanceSheet
): ComputedBankAccountTotals {
  const odLimit = acc.accountType === 'OD' ? Number(acc.odLimitAmount) || 0 : 0;
  const bankBal = Number(acc.bankBalanceAmount) || 0;
  const chequesIssuedTotal = Number(
    (acc.chequesIssued || [])
      .reduce((s, r) => s + (Number(r.amount) || 0), 0)
      .toFixed(2)
  );
  const chequesDepositedTotal = Number(
    (acc.chequesDeposited || [])
      .reduce((s, r) => s + (Number(r.amount) || 0), 0)
      .toFixed(2)
  );

  if (acc.accountType === 'OD') {
    const balanceAfterOd = Number((bankBal - odLimit).toFixed(2));
    const availableBankBalance = Number(
      (balanceAfterOd + chequesIssuedTotal - chequesDepositedTotal).toFixed(2)
    );
    return {
      odLimitAmount: odLimit,
      bankBalanceAmount: bankBal,
      balanceAfterOd,
      chequesIssuedTotal,
      chequesDepositedTotal,
      availableBankBalance,
    };
  }

  const balanceAfterOd = bankBal;
  const availableBankBalance = Number(
    (bankBal - chequesIssuedTotal + chequesDepositedTotal).toFixed(2)
  );
  return {
    odLimitAmount: 0,
    bankBalanceAmount: bankBal,
    balanceAfterOd,
    chequesIssuedTotal,
    chequesDepositedTotal,
    availableBankBalance,
  };
}

export function formatBankBalanceAmount(
  val: number,
  dashOnZero = false
): string {
  const num = Number(val) || 0;
  if (dashOnZero && Math.abs(num) < 0.005) return '-';
  const sign = num < 0 ? '-' : '';
  const absFormatted = Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${absFormatted}`;
}

export function exportBankBalanceReport(
  report: BankBalanceReportRecord,
  format: 'pdf' | 'excel',
  singleAccountId?: string
) {
  const targetAccounts = singleAccountId
    ? report.accounts.filter((a) => a.id === singleAccountId)
    : report.accounts;
  if (targetAccounts.length === 0) return;

  const ddMmYyyyDash = formatLedgerDdMmYyyy(report.asOnDate); // DD-MM-YYYY
  const ddMmYyyyDot = ddMmYyyyDash.replace(/-/g, '.'); // DD.MM.YYYY
  const ddMmYyyyCompact = ddMmYyyyDash.replace(/-/g, ''); // DDMMYYYY
  const singleAcc = singleAccountId ? targetAccounts[0] : null;
  const fileSuffix = singleAcc
    ? `${singleAcc.bankTitle.replace(/[^A-Za-z0-9]+/g, '_')}_AS_ON_${ddMmYyyyCompact}`
    : `AS_ON_${ddMmYyyyCompact}`;

  if (format === 'excel') {
    const wb = XLSX.utils.book_new();

    // Summary Sheet
    const summaryRows: (string | number)[][] = [
      ['B N A S PRIVATE LIMITED — CONSOLIDATED BANK BALANCE REPORT'],
      [`AS ON DATE: ${ddMmYyyyDot}  |  REPORT NO: ${report.reportNo}  |  STATUS: ${report.status}`],
      [],
      [
        'SL',
        'BANK NAME',
        'A/C NO',
        'TYPE',
        'OD LIMIT / BALANCE (INR)',
        'BALANCE AS PER BANK (INR)',
        'BALANCE AFTER OD (INR)',
        'CHEQUES ISSUED NOT CLEARED (INR)',
        'CHEQUES DEPOSIT NOT CLEARED (INR)',
        'AVAILABLE BANK BALANCE (INR)',
      ],
    ];
    targetAccounts.forEach((acc, idx) => {
      const t = computeBankAccountSummary(acc);
      summaryRows.push([
        idx + 1,
        acc.bankTitle,
        acc.accountNo,
        acc.accountType,
        acc.accountType === 'OD' ? t.odLimitAmount : '',
        t.bankBalanceAmount,
        t.balanceAfterOd,
        t.chequesIssuedTotal,
        t.chequesDepositedTotal,
        t.availableBankBalance,
      ]);
    });
    const summaryWs = XLSX.utils.aoa_to_sheet(summaryRows);
    summaryWs['!cols'] = [
      { wch: 5 },
      { wch: 22 },
      { wch: 18 },
      { wch: 10 },
      { wch: 22 },
      { wch: 22 },
      { wch: 22 },
      { wch: 24 },
      { wch: 24 },
      { wch: 24 },
    ];
    XLSX.utils.book_append_sheet(wb, summaryWs, 'Consolidated Summary');

    // Individual Bank Sheets matching PDF structure
    targetAccounts.forEach((acc, idx) => {
      const t = computeBankAccountSummary(acc);
      const aoa: (string | number)[][] = [
        [`${acc.bankTitle.toUpperCase()} BALANCE AS ON ${ddMmYyyyDot}`],
        [`A/C NO: ${acc.accountNo}`],
        [],
        ['DATE', 'PARTICULARS', 'CHEQUE NO', 'AMOUNT', 'REMARKS'],
      ];
      if (acc.accountType === 'OD') {
        aoa.push([
          acc.odDateLabel || ddMmYyyyDot,
          acc.odParticulars || 'OD BALANCE',
          '',
          t.odLimitAmount,
          acc.odRemarks || '',
        ]);
        aoa.push([
          acc.odDateLabel ? ddMmYyyyDot : '',
          acc.bankParticulars || 'BALANCE AS PER BANK = UTILIZE',
          '',
          t.bankBalanceAmount,
          acc.bankRemarks || '',
        ]);
        aoa.push(['', 'BALANCE AFTER OD', '', t.balanceAfterOd, '']);
      } else {
        aoa.push([
          ddMmYyyyDot,
          acc.bankParticulars || 'BALANCE',
          '',
          t.bankBalanceAmount,
          acc.bankRemarks || '',
        ]);
        aoa.push(['', '', '', t.balanceAfterOd, '']);
      }
      aoa.push([]);
      aoa.push(['CHEQUE ISSUED NOT YET CLEARED', '', '', t.chequesIssuedTotal || '-', '']);
      for (const ci of acc.chequesIssued || []) {
        aoa.push([ci.date, ci.particulars, ci.chequeNo, ci.amount, ci.remarks || '']);
      }
      aoa.push([]);
      aoa.push(['CHEQUE DEPOSIT NOT YET CLEARED', '', '', t.chequesDepositedTotal || '-', '']);
      for (const cd of acc.chequesDeposited || []) {
        aoa.push([cd.date, cd.particulars, cd.chequeNo, cd.amount, cd.remarks || '']);
      }
      aoa.push([]);
      aoa.push(['AVAILABLE BANK BALANCE', '', ddMmYyyyDot, t.availableBankBalance, '']);

      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = [{ wch: 16 }, { wch: 38 }, { wch: 16 }, { wch: 18 }, { wch: 24 }];
      const safeName = `${idx + 1}_${acc.bankTitle}`
        .replace(/[\\/*?:[\]]/g, '')
        .slice(0, 31);
      XLSX.utils.book_append_sheet(wb, ws, safeName);
    });

    XLSX.writeFile(wb, `BNAS_Bank_Balance_${fileSuffix}.xlsx`);
    return;
  }

  // ==================== EXACT PDF MATCHING ATTACHED STATEMENT FORMAT ====================
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 16;

  targetAccounts.forEach((acc, pageIdx) => {
    if (pageIdx > 0) doc.addPage();
    const totals = computeBankAccountSummary(acc);

    // Subtle company metadata strip at top right
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `B N A S Private Limited  |  ${report.reportNo}  |  ${report.status}`,
      pageW - marginX,
      12,
      { align: 'right' }
    );

    // Underlined Heading 1: <BANK TITLE> BALANCE AS ON  <DD.MM.YYYY>
    const headingY = 24;
    const bankHeading = `${acc.bankTitle.toUpperCase()} BALANCE  AS ON`;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(15, 23, 42);
    doc.text(bankHeading, marginX, headingY);
    const bankHeadingW = doc.getTextWidth(bankHeading);
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.5);
    doc.line(marginX, headingY + 1.2, marginX + bankHeadingW, headingY + 1.2);

    const dateX = marginX + bankHeadingW + 8;
    doc.text(ddMmYyyyDot, dateX, headingY);
    const dateW = doc.getTextWidth(ddMmYyyyDot);
    doc.line(dateX, headingY + 1.2, dateX + dateW, headingY + 1.2);

    // Underlined Heading 2: A/C NO: <ACCOUNT NO>
    const accY = 32;
    const acText = `A/C NO: ${acc.accountNo}`;
    doc.text(acText, marginX, accY);
    const acW = doc.getTextWidth(acText);
    doc.line(marginX, accY + 1.2, marginX + acW, accY + 1.2);

    // Build table rows matching the exact 5-column ledger format
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const bodyRows: any[][] = [];

    if (acc.accountType === 'OD') {
      bodyRows.push([
        acc.odDateLabel || ddMmYyyyDot,
        acc.odParticulars || 'OD BALANCE',
        '',
        formatBankBalanceAmount(totals.odLimitAmount),
        acc.odRemarks || '',
      ]);
      bodyRows.push([
        acc.odDateLabel ? ddMmYyyyDot : '',
        acc.bankParticulars || 'BALANCE AS PER BANK = UTILIZE',
        '',
        formatBankBalanceAmount(totals.bankBalanceAmount),
        acc.bankRemarks || '',
      ]);
      bodyRows.push(['', '', '', '', '']);
      bodyRows.push([
        {
          content: 'BALANCE AFTER OD',
          colSpan: 2,
          styles: { fontStyle: 'bold', textColor: [15, 23, 42] },
        },
        '',
        {
          content: formatBankBalanceAmount(totals.balanceAfterOd),
          styles: { fontStyle: 'bold', halign: 'right', textColor: [15, 23, 42] },
        },
        '',
      ]);
    } else {
      bodyRows.push([
        ddMmYyyyDot,
        acc.bankParticulars || 'BALANCE',
        '',
        {
          content: formatBankBalanceAmount(totals.bankBalanceAmount),
          styles: { fontStyle: 'bold', halign: 'right' },
        },
        acc.bankRemarks || '',
      ]);
      bodyRows.push(['', '', '', '', '']);
      bodyRows.push([
        '',
        '',
        '',
        {
          content: formatBankBalanceAmount(totals.balanceAfterOd),
          styles: { fontStyle: 'bold', halign: 'right' },
        },
        '',
      ]);
    }

    // Blank spacer row
    bodyRows.push(['', '', '', '', '']);

    // CHEQUE ISSUED NOT YET CLEARED Header Row
    bodyRows.push([
      {
        content: 'CHEQUE ISSUED NOT YET CLEARED',
        colSpan: 2,
        styles: { fontStyle: 'bold', textColor: [15, 23, 42] },
      },
      '',
      {
        content: formatBankBalanceAmount(totals.chequesIssuedTotal, true),
        styles: { fontStyle: 'bold', halign: 'right', textColor: [15, 23, 42] },
      },
      '',
    ]);

    // Cheque Issued Line Items (ensure at least 4 clean rows like the PDF template)
    const issuedList = acc.chequesIssued || [];
    for (const item of issuedList) {
      const txtColor: [number, number, number] = item.highlightBlue
        ? [29, 78, 216]
        : [15, 23, 42];
      bodyRows.push([
        { content: item.date || '', styles: { textColor: txtColor } },
        { content: item.particulars || '', styles: { textColor: txtColor } },
        { content: item.chequeNo || '', styles: { textColor: txtColor } },
        {
          content: formatBankBalanceAmount(item.amount),
          styles: { halign: 'right', textColor: txtColor },
        },
        { content: item.remarks || '', styles: { textColor: txtColor } },
      ]);
    }
    const minIssuedPads = Math.max(0, 3 - issuedList.length);
    for (let i = 0; i < minIssuedPads; i++) {
      bodyRows.push(['', '', '', '', '']);
    }

    // Spacer row
    bodyRows.push(['', '', '', '', '']);

    // CHEQUE DEPOSIT NOT YET CLEARED Header Row
    bodyRows.push([
      {
        content: 'CHEQUE DEPOSIT NOT YET CLEARED',
        colSpan: 2,
        styles: { fontStyle: 'bold', textColor: [15, 23, 42] },
      },
      '',
      {
        content: formatBankBalanceAmount(totals.chequesDepositedTotal, true),
        styles: { fontStyle: 'bold', halign: 'right', textColor: [15, 23, 42] },
      },
      '',
    ]);

    const depositedList = acc.chequesDeposited || [];
    for (const item of depositedList) {
      const txtColor: [number, number, number] = item.highlightBlue
        ? [29, 78, 216]
        : [15, 23, 42];
      bodyRows.push([
        { content: item.date || '', styles: { textColor: txtColor } },
        { content: item.particulars || '', styles: { textColor: txtColor } },
        { content: item.chequeNo || '', styles: { textColor: txtColor } },
        {
          content: formatBankBalanceAmount(item.amount),
          styles: { halign: 'right', textColor: txtColor },
        },
        { content: item.remarks || '', styles: { textColor: txtColor } },
      ]);
    }
    const minDepositPads = Math.max(0, 2 - depositedList.length);
    for (let i = 0; i < minDepositPads; i++) {
      bodyRows.push(['', '', '', '', '']);
    }

    // Green Highlighted AVAILABLE BANK BALANCE Row (exact match to attached PDF)
    bodyRows.push([
      {
        content: 'AVAILABLE BANK BALANCE',
        colSpan: 2,
        styles: {
          fillColor: [146, 208, 80],
          textColor: [15, 23, 42],
          fontStyle: 'bold',
        },
      },
      {
        content: ddMmYyyyDot,
        styles: {
          fillColor: [146, 208, 80],
          textColor: [15, 23, 42],
          fontStyle: 'bold',
          halign: 'center',
        },
      },
      {
        content: formatBankBalanceAmount(totals.availableBankBalance),
        styles: {
          fillColor: [146, 208, 80],
          textColor: [15, 23, 42],
          fontStyle: 'bold',
          halign: 'right',
        },
      },
      {
        content: '',
        styles: { fillColor: [255, 255, 255] },
      },
    ]);

    autoTable(doc, {
      startY: 38,
      margin: { left: marginX, right: marginX },
      head: [['DATE', 'PARTICULARS', 'CHEQUE NO', 'AMOUNT', 'REMARKS']],
      body: bodyRows,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 9,
        cellPadding: { top: 2.4, bottom: 2.4, left: 2.5, right: 2.5 },
        lineColor: [30, 41, 59],
        lineWidth: 0.35,
        textColor: [15, 23, 42],
        minCellHeight: 6.8,
      },
      headStyles: {
        fillColor: [255, 255, 255],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        lineColor: [30, 41, 59],
        lineWidth: 0.45,
      },
      columnStyles: {
        0: { cellWidth: 25 },
        1: { cellWidth: 74 },
        2: { cellWidth: 25, halign: 'center' },
        3: { cellWidth: 32, halign: 'right' },
        4: { cellWidth: 22 },
      },
    });

    // Notes & Sign-off block below table
    const tableEndY =
      (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY || 190;
    let footerY = tableEndY + 12;

    if (report.financeNotes || report.managementNotes) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      if (report.financeNotes && footerY < pageH - 30) {
        doc.text(`Finance Remarks: ${report.financeNotes}`, marginX, footerY);
        footerY += 5;
      }
      if (report.managementNotes && footerY < pageH - 25) {
        doc.text(
          `Management Remarks: ${report.managementNotes}`,
          marginX,
          footerY
        );
        footerY += 5;
      }
    }

    const sigY = Math.min(Math.max(footerY + 12, 225), pageH - 22);
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.3);
    doc.line(marginX, sigY, marginX + 52, sigY);
    doc.line(pageW - marginX - 52, sigY, pageW - marginX, sigY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Prepared By (Finance): ${report.updatedBy || report.createdBy || 'Accounts Desk'}`,
      marginX,
      sigY + 4.5
    );
    doc.text(
      `Reviewed By (Management): ${report.managementReviewedBy || '____________________'}`,
      pageW - marginX,
      sigY + 4.5,
      { align: 'right' }
    );
  });

  // Page footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `B N A S Private Limited  |  Bank Balance Report AS ON ${ddMmYyyyDot}  |  Page ${p} of ${totalPages}`,
      pageW / 2,
      pageH - 7,
      { align: 'center' }
    );
  }

  doc.save(`BNAS_Bank_Balance_${fileSuffix}.pdf`);
}

export function exportDirectorTodoPdf(tasks: TaskItem[], scopeLabel = 'All Directives') {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const todayIso = new Date().toISOString().slice(0, 10);
  const ddMmYyyy = formatLedgerDdMmYyyy(todayIso).replace(/-/g, '.');

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageW, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text("DIRECTOR'S EXECUTIVE TO-DO & ACTION AGENDA", 14, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${FIRM_INFO.name}  |  Scope: ${scopeLabel}  |  As On ${ddMmYyyy}  |  Total Items: ${tasks.length}`,
    14,
    18
  );

  const openCount = tasks.filter((t) => t.status !== 'Done').length;
  const focusCount = tasks.filter((t) => t.directorFocus && t.status !== 'Done').length;
  const doneCount = tasks.filter((t) => t.status === 'Done').length;

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(
    `Open Directives: ${openCount}    |    Director Focus: ${focusCount}    |    Completed: ${doneCount}`,
    14,
    31
  );

  autoTable(doc, {
    startY: 35,
    head: [[
      '#',
      'Focus',
      'Directive / Task',
      'Category',
      'Department & Assignee',
      'Priority',
      'Due Date',
      'Status',
      'Subtasks / Latest Update',
    ]],
    body: tasks.map((t, idx) => {
      const subs = t.subtasks || [];
      const subSummary =
        subs.length > 0
          ? `[${subs.filter((s) => s.done).length}/${subs.length} subtasks] `
          : '';
      return [
        String(idx + 1),
        t.directorFocus ? 'FOCUS' : '-',
        `${t.title}${t.linkedSiteCode ? ` (${t.linkedSiteCode})` : ''}`,
        t.category || t.department,
        `${t.department}\n${t.assigneeName}`,
        t.priority,
        `${formatLedgerDdMmYyyy(t.dueDate).replace(/-/g, '.')}${
          t.reminderTime ? `\n${t.reminderTime}` : ''
        }`,
        t.status,
        `${subSummary}${t.latestUpdate || 'Awaiting update'}`,
      ];
    }),
    styles: { fontSize: 8, cellPadding: 2.5, valign: 'top' },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 68 },
      3: { cellWidth: 22 },
      4: { cellWidth: 34 },
      5: { cellWidth: 18, halign: 'center' },
      6: { cellWidth: 24, halign: 'center' },
      7: { cellWidth: 22, halign: 'center' },
      8: { cellWidth: 59 },
    },
  });

  doc.save(`BNAS_Director_ToDo_Agenda_${ddMmYyyy.replace(/\./g, '')}.pdf`);
}

export interface HoardingElectricityExportRow {
  siteCode: string;
  siteLocation: string;
  siteZone: string;
  siteState: string;
  illuminationType: string;
  ownership: string;
  landlordName: string;
  consumerNo?: string;
  entryNo?: string;
  mode: string;
  lumpsumAmount?: number;
  openingMeterReading?: number;
  closingMeterReading?: number;
  unitsConsumed?: number;
  ratePerUnit?: number;
  billNo?: string;
  billDate?: string;
  amount: number;
  paymentStatus: string;
  paidAsOn?: string;
  paymentMode?: string;
  paymentRef?: string;
  remarks?: string;
}

export function formatBillingMonthLabel(ym: string): string {
  const m = String(ym || '').match(/^(\d{4})-(\d{2})$/);
  if (!m) return ym || 'All Months';
  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  const idx = Number(m[2]) - 1;
  return `${monthNames[idx] || m[2]} ${m[1]}`;
}

export async function exportHoardingElectricityRegisterPdf(
  rows: HoardingElectricityExportRow[],
  billingMonth: string,
  filename?: string
) {
  await ensureBnasLogo();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const monthLabel = formatBillingMonthLabel(billingMonth);

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 297, 25, 'F');
  doc.setFillColor(245, 158, 11);
  doc.rect(0, 25, 297, 1.2, 'F');

  const logoW = addBnasLogoToPdf(doc, 12, 4.5, 15);
  const textX = logoW > 0 ? 12 + logoW + 5 : 14;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(FIRM_INFO.name, textX, 10.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  doc.text(FIRM_INFO.address, textX, 15.8);
  doc.text(
    `GSTIN: ${FIRM_INFO.gstin}  |  Operations & Electricity Maintenance Register`,
    textX,
    20.8
  );

  doc.setTextColor(253, 224, 71);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('HOARDING ELECTRICITY EXPENSES', 283, 10.5, { align: 'right' });
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.text(`MONTH: ${monthLabel.toUpperCase()}`, 283, 16.2, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Generated: ${formatLedgerDdMmYyyy(new Date().toISOString().slice(0, 10))}`, 283, 21, {
    align: 'right',
  });

  // Summary KPIs
  const totalAmt = rows.reduce((s, r) => s + Number(r.amount || 0), 0);
  const paidAmt = rows
    .filter((r) => r.paymentStatus === 'Paid')
    .reduce((s, r) => s + Number(r.amount || 0), 0);
  const pendingAmt = Math.max(0, totalAmt - paidAmt);
  const lumpsumTotal = rows
    .filter((r) => r.mode === 'LUMPSUM PAYMENT')
    .reduce((s, r) => s + Number(r.amount || 0), 0);
  const meterTotal = rows
    .filter((r) => r.mode === 'AS PER METER READING')
    .reduce((s, r) => s + Number(r.amount || 0), 0);
  const ownBillTotal = rows
    .filter((r) => r.mode === 'OWN BILL PAYMENT')
    .reduce((s, r) => s + Number(r.amount || 0), 0);
  const emergencyTotal = rows
    .filter((r) => r.mode === 'EMERGENCY PAYMENT')
    .reduce((s, r) => s + Number(r.amount || 0), 0);

  const boxes = [
    { label: 'LIT HOARDINGS LISTED', val: `${rows.length} Entries`, bg: [248, 250, 252] as [number, number, number], fg: [15, 23, 42] as [number, number, number] },
    { label: 'TOTAL ELECTRICITY EXP', val: `Rs ${totalAmt.toLocaleString('en-IN')}`, bg: [239, 246, 255] as [number, number, number], fg: [30, 64, 175] as [number, number, number] },
    { label: 'PAID AMOUNT', val: `Rs ${paidAmt.toLocaleString('en-IN')}`, bg: [236, 253, 245] as [number, number, number], fg: [6, 95, 70] as [number, number, number] },
    { label: 'PENDING PAYABLE', val: `Rs ${pendingAmt.toLocaleString('en-IN')}`, bg: [255, 251, 235] as [number, number, number], fg: [146, 64, 14] as [number, number, number] },
    { label: 'LUMPSUM / METER', val: `Rs ${lumpsumTotal.toLocaleString('en-IN')} / Rs ${meterTotal.toLocaleString('en-IN')}`, bg: [248, 250, 252] as [number, number, number], fg: [51, 65, 85] as [number, number, number] },
    { label: 'OWN BILL / EMERGENCY', val: `Rs ${ownBillTotal.toLocaleString('en-IN')} / Rs ${emergencyTotal.toLocaleString('en-IN')}`, bg: [254, 242, 242] as [number, number, number], fg: [153, 27, 27] as [number, number, number] },
  ];

  const boxW = (297 - 28 - 15) / 6;
  boxes.forEach((b, idx) => {
    const x = 14 + idx * (boxW + 3);
    doc.setFillColor(b.bg[0], b.bg[1], b.bg[2]);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, 29, boxW, 13, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(100, 116, 139);
    doc.text(b.label, x + 2.5, 33.5);
    doc.setFontSize(8.2);
    doc.setTextColor(b.fg[0], b.fg[1], b.fg[2]);
    doc.text(b.val, x + 2.5, 39.2);
  });

  const bodyRows = rows.map((r, idx) => {
    let readingOrBill = 'Not Entered';
    if (r.mode === 'LUMPSUM PAYMENT') {
      readingOrBill = `Fixed Monthly Lumpsum${r.consumerNo ? ` · Cons: ${r.consumerNo}` : ''}`;
    } else if (r.mode === 'AS PER METER READING') {
      const openVal = r.openingMeterReading ?? 0;
      const closeVal = r.closingMeterReading ?? 0;
      const units = r.unitsConsumed ?? Math.max(0, closeVal - openVal);
      readingOrBill = `Open: ${openVal} -> Close: ${closeVal} (${units} Units)`;
    } else if (r.mode === 'OWN BILL PAYMENT') {
      readingOrBill = `As Per Bill${r.billNo ? ` · Bill: ${r.billNo}` : ''}${
        r.consumerNo ? ` · Cons: ${r.consumerNo}` : ''
      }`;
    } else if (r.mode === 'EMERGENCY PAYMENT') {
      readingOrBill = `Emergency Payment${r.remarks ? ` · ${r.remarks}` : ''}`;
    }
    const rateLabel =
      r.mode === 'AS PER METER READING' && r.ratePerUnit !== undefined
        ? `Rs ${Number(r.ratePerUnit).toLocaleString('en-IN')}`
        : '—';
    const paidDateStr = r.paidAsOn
      ? formatLedgerDdMmYyyy(r.paidAsOn).replace(/-/g, '.')
      : '—';

    return [
      String(idx + 1),
      `${r.siteCode}\n${r.siteLocation} (${r.siteZone})`,
      `${r.illuminationType}\n${r.ownership}`,
      r.mode,
      readingOrBill,
      rateLabel,
      r.amount > 0 ? `Rs ${Number(r.amount).toLocaleString('en-IN')}` : '—',
      `${r.paymentStatus}\n${paidDateStr}`,
      [r.paymentMode, r.paymentRef, r.remarks].filter(Boolean).join(' · ') || '—',
    ];
  });

  autoTable(doc, {
    startY: 45,
    head: [
      [
        'SL',
        'Hoarding Code & Location',
        'Lit / Own',
        'Mode',
        'Opening / Closing Reading or Bill Break-Up',
        'Rate',
        'Amount (Rs)',
        'Paid As On',
        'Payment Ref & Remarks',
      ],
    ],
    body: bodyRows,
    foot: [
      [
        '',
        `TOTAL (${rows.length} Hoarding Entries)`,
        '',
        '',
        `Paid: Rs ${paidAmt.toLocaleString('en-IN')}  |  Pending: Rs ${pendingAmt.toLocaleString('en-IN')}`,
        '',
        `Rs ${totalAmt.toLocaleString('en-IN')}`,
        '',
        '',
      ],
    ],
    styles: { fontSize: 7.4, cellPadding: 2.2, valign: 'middle' },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    footStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 52 },
      2: { cellWidth: 19, halign: 'center' },
      3: { cellWidth: 34, fontStyle: 'bold' },
      4: { cellWidth: 54 },
      5: { cellWidth: 16, halign: 'right' },
      6: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
      7: { cellWidth: 24, halign: 'center' },
      8: { cellWidth: 37 },
    },
  });

  const safeMonth = (billingMonth || 'monthly').replace(/[^0-9A-Za-z_-]/g, '');
  doc.save(filename || `BNAS_Hoarding_Electricity_Expenses_${safeMonth}.pdf`);
}

export function exportHoardingElectricityRegisterExcel(
  rows: HoardingElectricityExportRow[],
  billingMonth: string,
  filename?: string
) {
  const monthLabel = formatBillingMonthLabel(billingMonth);
  const sheetRows = rows.map((r, idx) => ({
    SL: idx + 1,
    'Billing Month': monthLabel,
    'Hoarding Code': r.siteCode,
    Location: r.siteLocation,
    Zone: r.siteZone,
    State: r.siteState,
    'Lit Type': r.illuminationType,
    Ownership: r.ownership,
    Landlord: r.landlordName,
    'Consumer No': r.consumerNo || '',
    Mode: r.mode,
    'Amount Per Month (Lumpsum)':
      r.mode === 'LUMPSUM PAYMENT' ? Number(r.lumpsumAmount ?? r.amount ?? 0) : '',
    'Opening Meter Reading':
      r.mode === 'AS PER METER READING' ? Number(r.openingMeterReading ?? 0) : '',
    'Closing Meter Reading':
      r.mode === 'AS PER METER READING' ? Number(r.closingMeterReading ?? 0) : '',
    'Units Consumed':
      r.mode === 'AS PER METER READING' ? Number(r.unitsConsumed ?? 0) : '',
    'Rate (Rs/Unit)':
      r.mode === 'AS PER METER READING' ? Number(r.ratePerUnit ?? 0) : '',
    'Bill No (As Per Bill)': r.billNo || '',
    'Amount (Rs)': Number(r.amount || 0),
    'Paid As On': r.paidAsOn ? formatLedgerDdMmYyyy(r.paidAsOn).replace(/-/g, '.') : '',
    'Payment Status': r.paymentStatus,
    'Payment Mode': r.paymentMode || '',
    'Payment Ref / UTR': r.paymentRef || '',
    Remarks: r.remarks || '',
  }));

  const totalAmount = rows.reduce((s, r) => s + Number(r.amount || 0), 0);
  sheetRows.push({
    SL: '' as unknown as number,
    'Billing Month': 'TOTAL',
    'Hoarding Code': `${rows.length} Entries`,
    Location: '',
    Zone: '',
    State: '',
    'Lit Type': '',
    Ownership: '',
    Landlord: '',
    'Consumer No': '',
    Mode: '',
    'Amount Per Month (Lumpsum)': '',
    'Opening Meter Reading': '',
    'Closing Meter Reading': '',
    'Units Consumed': '',
    'Rate (Rs/Unit)': '',
    'Bill No (As Per Bill)': '',
    'Amount (Rs)': totalAmount,
    'Paid As On': '',
    'Payment Status': '',
    'Payment Mode': '',
    'Payment Ref / UTR': '',
    Remarks: '',
  });

  const ws = XLSX.utils.json_to_sheet(sheetRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Hoarding Electricity Exp');
  const safeMonth = (billingMonth || 'monthly').replace(/[^0-9A-Za-z_-]/g, '');
  XLSX.writeFile(
    wb,
    filename || `BNAS_Hoarding_Electricity_Expenses_${safeMonth}.xlsx`
  );
}

export async function exportHoardingElectricityVoucherPdf(
  record: HoardingElectricityExpenseRecord
) {
  await ensureBnasLogo();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const monthLabel = formatBillingMonthLabel(record.billingMonth);

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setFillColor(245, 158, 11);
  doc.rect(0, 30, 210, 1.5, 'F');

  const logoW = addBnasLogoToPdf(doc, 14, 5.5, 17);
  const textX = logoW > 0 ? 14 + logoW + 5 : 16;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(FIRM_INFO.name, textX, 12.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(203, 213, 225);
  doc.text(FIRM_INFO.address, textX, 18.2);
  doc.text(`GSTIN: ${FIRM_INFO.gstin}  |  Operations Electricity Maintenance`, textX, 23.5);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('HOARDING ELECTRICITY EXPENSE VOUCHER', 105, 42, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Voucher No: ${record.entryNo}   |   Billing Month: ${monthLabel}   |   Status: ${record.paymentStatus.toUpperCase()}`,
    105,
    48.5,
    { align: 'center' }
  );

  const detailRows: [string, string][] = [
    ['HOARDING CODE', `${record.siteCode} (${record.illuminationType} · ${record.ownership})`],
    ['SITE LOCATION', `${record.siteLocation}, ${record.siteZone}, ${record.siteState}`],
    ['LANDLORD / PARTY', record.landlordName || 'N/A'],
    ['CONSUMER / METER NO', record.consumerNo || '—'],
    ['BILLING MONTH', monthLabel],
    ['PAYMENT MODE CATEGORY', record.mode],
  ];

  if (record.mode === 'LUMPSUM PAYMENT') {
    detailRows.push([
      'MONTHLY LUMPSUM AMOUNT',
      `Rs ${Number(record.lumpsumAmount ?? record.amount).toLocaleString('en-IN')}`,
    ]);
  } else if (record.mode === 'AS PER METER READING') {
    detailRows.push([
      'OPENING METER READING',
      String(record.openingMeterReading ?? 0),
    ]);
    detailRows.push([
      'CLOSING METER READING',
      String(record.closingMeterReading ?? 0),
    ]);
    detailRows.push([
      'UNITS CONSUMED x RATE',
      `${record.unitsConsumed ?? 0} Units  x  Rs ${Number(record.ratePerUnit ?? 0).toLocaleString('en-IN')}/Unit`,
    ]);
  } else if (record.mode === 'OWN BILL PAYMENT') {
    detailRows.push([
      'ELECTRICITY BILL NO & DATE',
      `${record.billNo || 'As Per Bill'}${
        record.billDate ? `  (Dt: ${formatLedgerDdMmYyyy(record.billDate)})` : ''
      }`,
    ]);
  }

  detailRows.push([
    'TOTAL ELECTRICITY AMOUNT',
    `Rs ${Number(record.amount || 0).toLocaleString('en-IN')}  (${numberToIndianWords(
      Math.round(Number(record.amount || 0))
    )})`,
  ]);
  detailRows.push([
    'PAID AS ON DATE',
    record.paidAsOn
      ? formatLedgerDdMmYyyy(record.paidAsOn).replace(/-/g, '.')
      : 'Pending Payment',
  ]);
  detailRows.push([
    'SETTLEMENT MODE & REF',
    [record.paymentMode, record.paymentRef].filter(Boolean).join(' · ') || '—',
  ]);
  detailRows.push(['REMARKS / NARRATION', record.remarks || '—']);
  detailRows.push(['RECORDED BY', `${record.createdBy} (${record.updatedAt.slice(0, 10)})`]);

  autoTable(doc, {
    startY: 55,
    head: [['PARTICULARS', 'DETAILS']],
    body: detailRows,
    styles: { fontSize: 9, cellPadding: 3.5 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 62, fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [30, 41, 59] },
      1: { cellWidth: 120 },
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 180;
  const sigY = Math.min(265, finalY + 28);
  doc.setDrawColor(148, 163, 184);
  doc.line(20, sigY, 72, sigY);
  doc.line(82, sigY, 134, sigY);
  doc.line(144, sigY, 192, sigY);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(51, 65, 85);
  doc.text('Prepared By (Operations)', 46, sigY + 5, { align: 'center' });
  doc.text('Checked By (Accounts)', 108, sigY + 5, { align: 'center' });
  doc.text('Approved By (Management)', 168, sigY + 5, { align: 'center' });

  doc.save(`${record.entryNo}_${record.siteCode}.pdf`);
}

export interface DirectorCalcSummary {
  addBase: number;
  addGst: number;
  addTotal: number;
  lessBase: number;
  lessGst: number;
  lessTotal: number;
  netBase: number;
  netGst: number;
  netBeforeTds: number;
  tdsAmount: number;
  netAfterTds: number;
  marginPercent: number | null;
}

export function computeDirectorCalcSummary(
  rows: DirectorCalcRow[],
  tdsPercent = 0
): DirectorCalcSummary {
  let addBase = 0;
  let addGst = 0;
  let addTotal = 0;
  let lessBase = 0;
  let lessGst = 0;
  let lessTotal = 0;

  for (const r of rows) {
    const qty = Number.isFinite(Number(r.quantity)) ? Number(r.quantity) : 0;
    const rate = Number.isFinite(Number(r.rate)) ? Number(r.rate) : 0;
    const gstPct = Number.isFinite(Number(r.gstPercent)) ? Number(r.gstPercent) : 0;
    const base = Math.round(qty * rate * 100) / 100;
    const gst = Math.round(((base * gstPct) / 100) * 100) / 100;
    const tot = Math.round((base + gst) * 100) / 100;

    if (r.operation === 'ADD') {
      addBase += base;
      addGst += gst;
      addTotal += tot;
    } else if (r.operation === 'LESS') {
      lessBase += base;
      lessGst += gst;
      lessTotal += tot;
    }
  }

  addBase = Math.round(addBase * 100) / 100;
  addGst = Math.round(addGst * 100) / 100;
  addTotal = Math.round(addTotal * 100) / 100;
  lessBase = Math.round(lessBase * 100) / 100;
  lessGst = Math.round(lessGst * 100) / 100;
  lessTotal = Math.round(lessTotal * 100) / 100;

  const netBase = Math.round((addBase - lessBase) * 100) / 100;
  const netGst = Math.round((addGst - lessGst) * 100) / 100;
  const netBeforeTds = Math.round((addTotal - lessTotal) * 100) / 100;
  const safeTds = Number.isFinite(Number(tdsPercent)) ? Math.max(0, Number(tdsPercent)) : 0;
  const tdsAmount =
    addBase > 0 && safeTds > 0 ? Math.round(((addBase * safeTds) / 100) * 100) / 100 : 0;
  const netAfterTds = Math.round((netBeforeTds - tdsAmount) * 100) / 100;
  const marginPercent =
    addBase > 0 ? Math.round((netBase / addBase) * 10000) / 100 : null;

  return {
    addBase,
    addGst,
    addTotal,
    lessBase,
    lessGst,
    lessTotal,
    netBase,
    netGst,
    netBeforeTds,
    tdsAmount,
    netAfterTds,
    marginPercent,
  };
}

export async function exportDirectorCalcSheetPdf(
  sheet: DirectorCalculationSheetRecord
) {
  await ensureBnasLogo();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const summary = computeDirectorCalcSummary(sheet.rows, sheet.tdsPercent || 0);
  const dateLabel = formatLedgerDdMmYyyy(sheet.sheetDate).replace(/-/g, '.');

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 297, 26, 'F');
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 26, 297, 1.2, 'F');

  const logoW = addBnasLogoToPdf(doc, 12, 4.5, 16);
  const textX = logoW > 0 ? 12 + logoW + 5 : 14;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(FIRM_INFO.name, textX, 10.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(203, 213, 225);
  doc.text(FIRM_INFO.address, textX, 16);
  doc.text(
    `Director Working Calculation Sheet  |  Template: ${sheet.templateType}  |  Status: ${sheet.status}`,
    textX,
    21
  );

  doc.setTextColor(147, 197, 253);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(sheet.sheetNo, 283, 10.5, { align: 'right' });
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.text(`DATE: ${dateLabel}`, 283, 16.2, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Prepared By: ${sheet.updatedBy || sheet.createdBy}`, 283, 21, {
    align: 'right',
  });

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(sheet.title, 14, 34);
  if (sheet.clientOrProject) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Client / Project: ${sheet.clientOrProject}`, 14, 39);
  }

  const startYBoxes = sheet.clientOrProject ? 42 : 37;
  const kpiBoxes = [
    {
      label: 'TOTAL ADDITIONS (+)',
      val: `Rs ${summary.addTotal.toLocaleString('en-IN')}`,
      sub: `Base Rs ${summary.addBase.toLocaleString('en-IN')}`,
      bg: [236, 253, 245] as [number, number, number],
      fg: [6, 95, 70] as [number, number, number],
    },
    {
      label: 'TOTAL DEDUCTIONS (-)',
      val: `Rs ${summary.lessTotal.toLocaleString('en-IN')}`,
      sub: `Base Rs ${summary.lessBase.toLocaleString('en-IN')}`,
      bg: [254, 242, 242] as [number, number, number],
      fg: [153, 27, 27] as [number, number, number],
    },
    {
      label: 'NET GST / TDS IMPACT',
      val: `GST Rs ${summary.netGst.toLocaleString('en-IN')}`,
      sub: `TDS (${sheet.tdsPercent || 0}%): Rs ${summary.tdsAmount.toLocaleString('en-IN')}`,
      bg: [248, 250, 252] as [number, number, number],
      fg: [51, 65, 85] as [number, number, number],
    },
    {
      label: 'NET WORKING RESULT',
      val: `${summary.netAfterTds < 0 ? '-' : ''}Rs ${Math.abs(summary.netAfterTds).toLocaleString('en-IN')}`,
      sub:
        summary.marginPercent !== null
          ? `Base Margin: ${summary.marginPercent}%`
          : `Net Base: Rs ${summary.netBase.toLocaleString('en-IN')}`,
      bg: [15, 23, 42] as [number, number, number],
      fg: [191, 219, 254] as [number, number, number],
    },
  ];
  const boxW = (297 - 28 - 9) / 4;
  kpiBoxes.forEach((b, idx) => {
    const x = 14 + idx * (boxW + 3);
    doc.setFillColor(b.bg[0], b.bg[1], b.bg[2]);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, startYBoxes, boxW, 15, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(idx === 3 ? 148 : 100, idx === 3 ? 163 : 116, idx === 3 ? 184 : 139);
    doc.text(b.label, x + 3, startYBoxes + 4.3);
    doc.setFontSize(9.5);
    doc.setTextColor(b.fg[0], b.fg[1], b.fg[2]);
    doc.text(b.val, x + 3, startYBoxes + 9.6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(idx === 3 ? 203 : 100, idx === 3 ? 213 : 116, idx === 3 ? 225 : 139);
    doc.text(b.sub, x + 3, startYBoxes + 13.4);
  });

  const body = sheet.rows.map((r, idx) => {
    const qty = Number(r.quantity || 0);
    const rate = Number(r.rate || 0);
    const gstPct = Number(r.gstPercent || 0);
    const base = Math.round(qty * rate * 100) / 100;
    const gst = Math.round(((base * gstPct) / 100) * 100) / 100;
    const tot = Math.round((base + gst) * 100) / 100;
    const signPrefix = r.operation === 'LESS' ? '- ' : r.operation === 'ADD' ? '+ ' : '';
    return [
      String(idx + 1),
      r.section || 'General',
      r.particulars || '—',
      r.operation === 'ADD' ? 'ADD (+)' : r.operation === 'LESS' ? 'LESS (-)' : 'MEMO',
      `${qty}${r.unitLabel ? ` ${r.unitLabel}` : ''}`,
      `Rs ${rate.toLocaleString('en-IN')}`,
      `Rs ${base.toLocaleString('en-IN')}`,
      gstPct > 0 ? `${gstPct}% (Rs ${gst.toLocaleString('en-IN')})` : '—',
      `${signPrefix}Rs ${tot.toLocaleString('en-IN')}`,
      r.remarks || '—',
    ];
  });

  autoTable(doc, {
    startY: startYBoxes + 18,
    head: [
      [
        'SL',
        'Section',
        'Particulars / Calculation Line',
        'Effect',
        'Qty',
        'Rate',
        'Base Amt',
        'GST',
        'Total (Rs)',
        'Remarks',
      ],
    ],
    body,
    foot: [
      [
        '',
        'NET RESULT',
        `Inflow (+): Rs ${summary.addTotal.toLocaleString('en-IN')}  |  Outflow (-): Rs ${summary.lessTotal.toLocaleString('en-IN')}${
          summary.tdsAmount > 0
            ? `  |  Less TDS (${sheet.tdsPercent}%): Rs ${summary.tdsAmount.toLocaleString('en-IN')}`
            : ''
        }`,
        '',
        '',
        '',
        `Rs ${summary.netBase.toLocaleString('en-IN')}`,
        `Rs ${summary.netGst.toLocaleString('en-IN')}`,
        `${summary.netAfterTds < 0 ? '-' : ''}Rs ${Math.abs(summary.netAfterTds).toLocaleString('en-IN')}`,
        summary.marginPercent !== null ? `Margin ${summary.marginPercent}%` : '',
      ],
    ],
    styles: { fontSize: 7.4, cellPadding: 2.2, valign: 'middle' },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    footStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 28 },
      2: { cellWidth: 62 },
      3: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 18, halign: 'right' },
      5: { cellWidth: 22, halign: 'right' },
      6: { cellWidth: 24, halign: 'right' },
      7: { cellWidth: 26, halign: 'right' },
      8: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
      9: { cellWidth: 37 },
    },
  });

  if (sheet.directorNotes?.trim()) {
    const finalY =
      (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 160;
    const noteY = Math.min(188, finalY + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text('DIRECTOR WORKING NOTES:', 14, noteY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    const wrapped = doc.splitTextToSize(sheet.directorNotes.trim(), 268);
    doc.text(wrapped, 14, noteY + 4.5);
  }

  doc.save(`${sheet.sheetNo}_${dateLabel.replace(/\./g, '')}.pdf`);
}

export function exportDirectorCalcSheetExcel(
  sheet: DirectorCalculationSheetRecord
) {
  const summary = computeDirectorCalcSummary(sheet.rows, sheet.tdsPercent || 0);
  const rows = sheet.rows.map((r, idx) => {
    const qty = Number(r.quantity || 0);
    const rate = Number(r.rate || 0);
    const gstPct = Number(r.gstPercent || 0);
    const base = Math.round(qty * rate * 100) / 100;
    const gst = Math.round(((base * gstPct) / 100) * 100) / 100;
    const tot = Math.round((base + gst) * 100) / 100;
    const signed =
      r.operation === 'LESS' ? -tot : r.operation === 'ADD' ? tot : 0;
    return {
      SL: idx + 1,
      Section: r.section || 'General',
      Particulars: r.particulars,
      Effect: r.operation === 'ADD' ? 'ADD (+)' : r.operation === 'LESS' ? 'LESS (-)' : 'MEMO',
      Quantity: qty,
      Unit: r.unitLabel || '',
      'Rate (Rs)': rate,
      'Base Amount (Rs)': base,
      'GST %': gstPct,
      'GST Amount (Rs)': gst,
      'Total Amount (Rs)': tot,
      'Signed Impact (Rs)': signed,
      Remarks: r.remarks || '',
    };
  });

  rows.push({
    SL: '' as unknown as number,
    Section: 'SUMMARY',
    Particulars: `TOTAL ADDITIONS (+)`,
    Effect: 'ADD (+)',
    Quantity: '' as unknown as number,
    Unit: '',
    'Rate (Rs)': '' as unknown as number,
    'Base Amount (Rs)': summary.addBase,
    'GST %': '' as unknown as number,
    'GST Amount (Rs)': summary.addGst,
    'Total Amount (Rs)': summary.addTotal,
    'Signed Impact (Rs)': summary.addTotal,
    Remarks: '',
  });
  rows.push({
    SL: '' as unknown as number,
    Section: 'SUMMARY',
    Particulars: `TOTAL DEDUCTIONS (-)`,
    Effect: 'LESS (-)',
    Quantity: '' as unknown as number,
    Unit: '',
    'Rate (Rs)': '' as unknown as number,
    'Base Amount (Rs)': summary.lessBase,
    'GST %': '' as unknown as number,
    'GST Amount (Rs)': summary.lessGst,
    'Total Amount (Rs)': summary.lessTotal,
    'Signed Impact (Rs)': -summary.lessTotal,
    Remarks: '',
  });
  if (summary.tdsAmount > 0) {
    rows.push({
      SL: '' as unknown as number,
      Section: 'SUMMARY',
      Particulars: `LESS: TDS (${sheet.tdsPercent || 0}% on Inflow Base)`,
      Effect: 'LESS (-)',
      Quantity: '' as unknown as number,
      Unit: '',
      'Rate (Rs)': '' as unknown as number,
      'Base Amount (Rs)': 0,
      'GST %': '' as unknown as number,
      'GST Amount (Rs)': 0,
      'Total Amount (Rs)': summary.tdsAmount,
      'Signed Impact (Rs)': -summary.tdsAmount,
      Remarks: '',
    });
  }
  rows.push({
    SL: '' as unknown as number,
    Section: 'NET RESULT',
    Particulars: sheet.title,
    Effect: 'NET',
    Quantity: '' as unknown as number,
    Unit: '',
    'Rate (Rs)': '' as unknown as number,
    'Base Amount (Rs)': summary.netBase,
    'GST %': '' as unknown as number,
    'GST Amount (Rs)': summary.netGst,
    'Total Amount (Rs)': summary.netAfterTds,
    'Signed Impact (Rs)': summary.netAfterTds,
    Remarks:
      summary.marginPercent !== null
        ? `Base Margin: ${summary.marginPercent}%`
        : sheet.directorNotes || '',
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Director Working');
  XLSX.writeFile(wb, `${sheet.sheetNo}.xlsx`);
}






