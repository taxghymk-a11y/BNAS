export type Department = 'Management' | 'Marketing' | 'Operations' | 'Finance' | 'HR';

export type OwnershipType = 'BNAS' | 'BEST' | 'HIRED';

export type SitePosition = 'Rooftop' | 'Ground';

export type SiteStatus = 'Available' | 'Booked' | 'Maintenance' | 'Blocked';

export type InventoryActiveStatus = 'Active' | 'Inactive';

export type MediaType = 'Hoarding' | 'Unipole' | 'Wallwrap' | 'Kiosk';

export type RevenueHead =
  | '1. Display'
  | '2. Flex Printing'
  | '3. Flex Mounting'
  | '4. Other Job';

export type BillingMode =
  | 'PO by Client'
  | 'Mail Confirmation'
  | 'Verbal'
  | 'Other Mode';

export type RateBasis = 'Monthly (30 Days)' | 'Yearly' | 'Per Day' | 'Per Sq Ft';

export type MountingOption =
  | 'Mounting Execution'
  | 'Mounting by Client'
  | 'Mounting Not Applicable'
  | 'Flex Printing';

export interface SitePhotos {
  gpsShortView: string;
  gpsLongView: string;
  normalShortView: string;
  normalLongView: string;
  paperDatedPhoto: string;
}

export interface InventorySite {
  id: string;
  code: string;
  location: string;
  facingDirection: string;
  state: string;
  zone: string;
  mediaType: MediaType | string;
  type: string; // Frontlit, Backlit, Non-Lit, LED
  status: SiteStatus;
  inventoryStatus?: InventoryActiveStatus; // 'Active' | 'Inactive'
  inactiveReason?: string; // From Inactive Reason Master when inventoryStatus === 'Inactive'
  dateOfErection?: string; // YYYY-MM-DD
  widthFt: number;
  heightFt: number;
  totalSqFt: number;
  position: SitePosition;
  ownership: OwnershipType | string;
  lat: number;
  lng: number;
  landlordId: string | null;
  landlordName: string; // 'N/A' when HIRED
  hiredAgencyName?: string; // Required when ownership === 'HIRED'
  photos: SitePhotos;
  photoDates?: Partial<Record<keyof SitePhotos, string>>;
  photoDateFrozen?: Partial<Record<keyof SitePhotos, boolean>>;
  defaultRatePerSqFt: number;
  createdAt: string;
  updatedAt: string;
}

export type ClientCategory =
  | 'Direct Client'
  | 'Local Agency'
  | 'Agency'
  | 'Govt / PSU'
  | 'Others';

export interface ClientRecord {
  id: string;
  category: ClientCategory;
  name: string;
  address: string;
  contactNo: string;
  gstNo: string;
  openingBalanceAsOn010426: number;
  openingBalanceDate?: string;
  openingBalanceLocked?: boolean;
  openingBalanceLockedBy?: string;
  openingBalanceLockedAt?: string;
  openingBalanceUpdatedBy?: string;
  openingBalanceUpdatedAt?: string;
}

export interface CampaignRecord {
  id: string;
  name: string;
  clientId: string;
  clientName: string;
  startDate: string;
  endDate: string;
  notes: string;
}

export interface LandlordRecord {
  id: string;
  name: string;
  officeFileNo?: string;
  contactNo: string;
  email?: string;
  address?: string;
}

export interface HiredAgencyRecord {
  id: string;
  name: string;
  contactNo?: string;
  gstNo?: string;
  address?: string;
}

export interface WorkerRecord {
  id: string;
  name: string;
  mobileNo: string;
  address: string;
  panNo: string;
  gstNo: string;
}

export interface UserAccount {
  id: string;
  userId: string;
  name: string;
  email: string;
  department: Department;
  role: 'Super Admin' | 'Department Lead' | 'Executive';
  emailVerified: boolean;
  twoFactorEnabled?: boolean;
  confirmationCode?: string;
  createdAt: string;
}

export interface MastersData {
  clients: ClientRecord[];
  campaigns: CampaignRecord[];
  revenueHeads: string[];
  ownerships: string[];
  hiredAgencies?: string[];
  hiredAgencyRecords?: HiredAgencyRecord[];
  inactiveReasons?: string[];
  landlords: LandlordRecord[];
  states: string[];
  zonesByState: Record<string, string[]>;
  mediaTypes: string[];
  expenseHeads: string[];
  voucherExpenseHeads?: string[];
  poPurposes?: string[];
  workers: WorkerRecord[];
  users: UserAccount[];
}

export type ConfirmLaterReason =
  | 'Landlord Issue'
  | 'Payment to Landlord Issue'
  | 'Other Issue';

export interface BookingLineItem {
  id: string;
  siteId: string;
  siteCode: string;
  siteLocation: string;
  revenueHead: RevenueHead | string;
  periodFrom: string; // YYYY-MM-DD (applicable for Display)
  periodTo: string;   // YYYY-MM-DD (applicable for Display)
  totalSqFt: number;
  rate: number;
  rateBasis: RateBasis;
  monthlyRate30Days: number;
  daysOfBooking: number;
  isManualAmount: boolean;
  amount: number;
  mountingOption?: MountingOption;
  hiredPoRate?: number;
  flexPrintPoRate?: number;
  mountingReassignRemarks?: string;
  mountingStatus?:
    | 'Pending'
    | 'Confirm Later'
    | 'Confirmed for Execution'
    | 'Assigned to Worker'
    | 'Completed';
  executionConfirmedBy?: string;
  executionConfirmedDate?: string;
  executionConfirmedAt?: string;
  confirmLaterReason?: ConfirmLaterReason;
  confirmLaterRemarks?: string;
  confirmLaterBy?: string;
  confirmLaterDate?: string;
  issueSolvedBy?: string;
  issueSolvedDate?: string;
}

export interface BookingExtensionLineChange {
  siteCode: string;
  changeType: 'Extended' | 'Added' | 'Removed' | 'Unchanged';
  previousPeriod?: string;
  extendedPeriod?: string;
  previousAmount: number;
  newAmount: number;
  diffAmount: number;
}

export interface BookingExtensionSnapshot {
  extensionNo: number;
  extendedDate: string;
  extendedBy: string;
  previousPeriodFrom?: string;
  previousPeriodTo?: string;
  extendedPeriodTo: string;
  previousSiteCodes: string[];
  newSiteCodes: string[];
  addedSiteCodes: string[];
  removedSiteCodes: string[];
  previousSubtotal: number;
  previousGstAmount: number;
  previousTotalAmount: number;
  newSubtotal: number;
  newGstAmount: number;
  newTotalAmount: number;
  netDifferenceAmount: number;
  extensionRemarks?: string;
  lineChanges?: BookingExtensionLineChange[];
}

export interface BookingRecord {
  id: string;
  bookingNo: string;
  sourceType: 'Booking' | 'Proposal';
  clientId: string;
  clientName: string;
  campaignId: string;
  campaignName: string;
  lineItems: BookingLineItem[];
  applyGst18: boolean;
  subtotal: number;
  gstAmount: number;
  totalAmount: number;
  status: 'Draft' | 'Confirmed' | 'Sent to Execution' | 'Cancelled';
  billingMode: BillingMode;
  attachedDetailsName?: string;
  attachedDetailsDataUrl?: string;
  billingAdviceNotes: string;
  billingStatus: 'Pending Billing' | 'Billed' | 'Settled';
  remarks: string;
  extendedDate?: string;
  extendedTo?: string;
  extensionRemarks?: string;
  extensionCount?: number;
  previousConfirmedSubtotal?: number;
  previousConfirmedGstAmount?: number;
  previousConfirmedAmount?: number;
  extensionHistory?: BookingExtensionSnapshot[];
  cancelledDate?: string;
  cancelledBy?: string;
  cancellationReason?: string;
  modifiedDate?: string;
  modifiedBy?: string;
  createdAt: string;
  createdBy: string;
}

export interface PPTProposalRecord {
  id: string;
  title: string;
  clientName: string;
  items: {
    siteId: string;
    siteCode: string;
    location: string;
    dimensions: string;
    totalSqFt: number;
    primaryPhotoKey: keyof SitePhotos;
    secondaryPhotoKey: keyof SitePhotos;
  }[];
  createdAt: string;
  createdBy: string;
}

export type MountingExecutionMode = 'Direct from HO' | 'Despatched to Worker';

export interface PurchaseOrderLineItem {
  mountingJobId?: string;
  bookingNo?: string;
  siteId: string;
  siteCode: string;
  siteLocation: string;
  size?: string;
  widthFt?: number;
  heightFt?: number;
  lightingType?: string;
  clientName?: string;
  campaignName?: string;
  executionMode?: MountingExecutionMode;
  jobStatus?: string;
  totalSqFt: number;
  rate: number;
  amount: number;
  isFixedRate?: boolean;
}

export interface PurchaseOrderBudgetLineItem {
  id: string;
  head: string;
  particulars: string;
  amountMode: 'calculated' | 'direct';
  qty: number;
  unitRate: number;
  amount: number;
}

export type WorkOrderStatus = 'Pending' | 'In-Progress' | 'Completed';

export interface PurchaseOrderRecord {
  id: string;
  poNumber: string;
  documentType?: 'PO' | 'Work Order';
  workOrderStatus?: WorkOrderStatus;
  department: 'Marketing' | 'Operations';
  poCategory:
    | 'Hired Inventory'
    | 'Flex Printing'
    | 'Flex Other'
    | 'Mounting Execution'
    | 'New Hoarding Installation'
    | 'Repair & Maintenance'
    | 'Flex Remove'
    | 'Flex Remounting'
    | 'Flex Refitting'
    | 'Others Job'
    | 'Office Material Purchase / Others'
    | string;
  vendorOrWorkerName: string;
  workerId?: string;
  workerMobile?: string;
  siteId?: string;
  siteCode?: string;
  size?: string;
  lightingType?: string;
  items?: PurchaseOrderLineItem[];
  budgetLineItems?: PurchaseOrderBudgetLineItem[];
  mountingJobId?: string;
  mountingJobIds?: string[];
  linkedBookingNos?: string[];
  linkedLineItemIds?: string[];
  jobBookRefNo?: string;
  removeBookRefNo?: string;
  clientName?: string;
  campaignName?: string;
  executionMode?: MountingExecutionMode;
  printClientAndCampaign?: boolean;
  printClientName?: boolean;
  printCampaignName?: boolean;
  periodFrom?: string;
  periodTo?: string;
  totalSqFt?: number;
  rate?: number;
  amount: number;
  description: string;
  createdAt: string;
  createdBy: string;
  updatedAt?: string;
  modifiedBy?: string;
}

export type MountingBranchPart =
  | 'Sent to Silchar Branch FOR MOUNTING'
  | 'Sent to Meghalaya Branch FOR MOUNTING'
  | 'Sent to Tripura Branch FOR MOUNTING'
  | 'Sent to Guwahati HO FOR MOUNTING';

export interface MountingExecutionJob {
  id: string;
  bookingId: string;
  bookingNo: string;
  lineItemId: string;
  siteId: string;
  siteCode: string;
  siteLocation: string;
  clientName: string;
  campaignName: string;
  totalSqFt: number;
  mountingOption?: MountingOption;
  mountingBranch?: MountingBranchPart;
  executionMode?: MountingExecutionMode;
  branchAssignedBy?: string;
  branchAssignedAt?: string;
  branchAssignmentRemarks?: string;
  marketingRemarks: string;
  workerId?: string;
  workerName?: string;
  workerFrozen?: boolean;
  workerFrozenBy?: string;
  workerFrozenAt?: string;
  isFixedRate?: boolean;
  ratePerSqFt?: number;
  jobAmount?: number;
  poNumber?: string;
  status: 'Queued for Execution' | 'Worker Assigned' | 'Mounted' | 'Remounting Required';
  scheduledDate: string;
  flexReceivedDate?: string;
  flexReceivedTime?: string;
  flexReceivedStatus: 'Pending Print' | 'Flex Received' | 'Dispatched to Site';
  flexReceiptId?: string;
  flexReceiptNo?: string;
  flexMovedToJobAt?: string;
  flexDespatchDate?: string;
  flexDespatchTime?: string;
  firstMountingDate?: string;
  firstMountingPhotoId?: string;
  confirmedBy?: string;
  updatedAt: string;
}

export type FlexDespatchMode =
  | 'Handover to Worker'
  | 'Branch Courier / Bus'
  | 'Company Vehicle'
  | 'Self Pickup by Client'
  | 'Other';

export interface FlexReceiptRecord {
  id: string;
  receiptNo: string;
  despatchNo?: string;
  receivedDate: string; // YYYY-MM-DD (daily receipt date)
  receivedTime?: string; // HH:mm
  bookingId?: string;
  bookingNo?: string;
  lineItemId?: string;
  mountingJobId?: string;
  movedToMountingJob?: boolean;
  movedToMountingJobAt?: string;
  movedToMountingJobBy?: string;
  siteId: string;
  siteCode: string;
  siteLocation: string;
  clientName: string;
  campaignName: string;
  totalSqFt: number;
  printerOrSource: string;
  rollsOrQty: number;
  condition: 'Good / Ready' | 'Damaged / Reprint Needed';
  receiptRemarks: string;
  receivedBy: string;
  despatchStatus: 'Received (In Store)' | 'Dispatched to Worker';
  despatchDate?: string; // YYYY-MM-DD
  despatchTime?: string; // HH:mm
  despatchBranch?: MountingBranchPart;
  despatchMode?: FlexDespatchMode;
  challanOrLrNo?: string;
  workerId?: string;
  workerName?: string;
  despatchRemarks?: string;
  dispatchedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseMonthlyBreakdown {
  monthKey: string; // YYYY-MM
  monthLabel: string; // e.g. Apr 2026
  amount: number;
}

export interface ExpenseRecord {
  id: string;
  expenseNo?: string;
  journalNo?: string;
  department: 'Operations' | 'Finance';
  siteId?: string;
  siteCode?: string;
  siteLocation?: string;
  expenseHead: string;
  modeOfTransport?: string;
  amount: number;
  expenseDate: string;
  periodFrom?: string; // YYYY-MM-DD
  periodTo?: string;   // YYYY-MM-DD
  periodMonths?: number;
  monthlyAmount?: number;
  monthlyBreakup?: ExpenseMonthlyBreakdown[];
  remarks: string;
  createdAt: string;
  createdBy: string;
}

export interface ActualBillingRecord {
  id: string;
  billNo: string;
  billDate: string;
  bookingId: string;
  bookingNo: string;
  clientId: string;
  clientName: string;
  siteId: string;
  siteCode: string;
  lineItemId?: string;
  revenueHead?: string;
  periodFrom: string;
  periodTo: string;
  baseAmount: number;
  gstAmount: number;
  totalBillAmount: number;
  createdAt: string;
}

export type BillingDespatchMode =
  | 'SCAN'
  | 'COURIER'
  | 'BOTH SCAN & COURIER'
  | 'HARD COPY';

export interface BillingDespatchRecord {
  id: string;
  despatchRefNo: string;
  billId?: string;
  billNo: string;
  billDate?: string;
  bookingId?: string;
  bookingNo?: string;
  clientId: string;
  clientName: string;
  amount: number;
  modeOfDespatch: BillingDespatchMode;
  deliveryDate: string;
  dateReceivedByClient?: string;
  acknowledgementNo?: string;
  acknowledgementDate?: string;
  remarks: string;
  isFrozen?: boolean;
  frozenBy?: string;
  frozenAt?: string;
  modifiedBy?: string;
  modifiedAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface LandlordPaymentRecord {
  id: string;
  receiptNo: string;
  agreementId: string;
  landlordName: string;
  siteCode: string;
  zone?: string;
  fileNo?: string;
  paymentDate: string;
  periodFrom?: string;
  periodTo?: string;
  periodCovered: string;
  amountPaid: number;
  paymentMode: string;
  referenceNo: string;
  bankDetails?: string;
  remarks: string;
}

export interface LandlordAgreementRecord {
  id: string;
  landlordId: string;
  landlordName: string;
  siteIds: string[];
  siteCodes: string[];
  zone?: string;
  fileNo: string;
  periodFrom: string;
  periodTo: string;
  agreementAmount: number;
  monthlyAmount: number;
  paidUptoDate?: string;
  importantNotes?: string;
  bankAccountName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  upiId: string;
  proofFileName?: string;
  proofDataUrl?: string;
  isLocked: boolean;
  status?: 'Active' | 'Expired';
  expiredAt?: string;
  renewedFromId?: string;
  createdAt: string;
}

export type CampaignPhotoFieldKey =
  | 'gpsShortView'
  | 'gpsLongView'
  | 'paperDatedShortView'
  | 'paperDatedLongView'
  | 'viewAppsPhoto'
  | 'highResShortView'
  | 'highResLongView';

export type CampaignPhotoStage =
  | 'First Mounting'
  | 'Middle Monitoring'
  | 'End Date Monitoring'
  | 'Remounting';

export interface CampaignPhotoSet {
  id: string;
  bookingId: string;
  bookingNo: string;
  siteId: string;
  siteCode: string;
  campaignName: string;
  stage: CampaignPhotoStage;
  remountReason?: 'For Damage' | 'For Creative Change' | 'Others';
  gpsShortView: string;
  gpsLongView: string;
  paperDatedShortView: string;
  paperDatedLongView: string;
  viewAppsPhoto: string;
  highResShortView: string;
  highResLongView: string;
  photoDates?: Partial<Record<CampaignPhotoFieldKey, string>>;
  mountingDate?: string;
  uploadedAt: string;
  uploadedBy: string;
}

export interface CompanyDocumentRecord {
  id: string;
  companyName: string;
  documentName: string;
  validityDate: string;
  isLifetimeValidity?: boolean;
  fileName: string;
  fileDataUrl: string;
  confirmed: boolean;
  uploadedAt: string;
}

export interface MoneyReceiptBillAllocation {
  billId: string;
  billNo: string;
  amountReceived: number;
  tdsAndDeduction: number;
  markBillAsPaid?: boolean;
}

export interface MoneyReceiptRecord {
  id: string;
  receiptNo: string;
  receiptDate: string;
  clientId: string;
  clientName: string;
  paymentPurpose?: 'Against Bill' | 'On Account' | 'Advance';
  billId: string;
  billNo: string;
  billAllocations?: MoneyReceiptBillAllocation[];
  markBillAsPaid?: boolean;
  amountReceived: number;
  tdsAndDeduction: number;
  paymentMode: string;
  bankName?: string;
  referenceNo: string;
  instrumentDate?: string;
  remarks: string;
  createdAt: string;
}

export type ClientAdjustmentType =
  | 'TDS Deduction'
  | 'Vendor Bill Adjustment'
  | 'Credit Note / Rate Difference'
  | 'Discount / Rebate'
  | 'GST Adjustment'
  | 'Short Payment / Write-Off'
  | 'Other Adjustment';

export interface ClientAdjustmentRecord {
  id: string;
  adjustmentNo: string;
  adjustmentDate: string;
  clientId: string;
  clientName: string;
  adjustmentType: ClientAdjustmentType;
  purpose: 'Against Bill' | 'On Account';
  billId: string;
  billNo: string;
  markBillAsPaid?: boolean;
  amount: number;
  tdsSectionOrRef?: string;
  vendorName?: string;
  vendorBillNo?: string;
  vendorBillDate?: string;
  remarks: string;
  createdBy?: string;
  createdAt: string;
}

export interface TaskUpdateEntry {
  id: string;
  status: 'To Do' | 'In Progress' | 'Review' | 'Done';
  note: string;
  updatedBy: string;
  department: Department;
  createdAt: string;
}

export type DirectorTaskCategory =
  | 'Strategic'
  | 'Approval'
  | 'Finance'
  | 'Client'
  | 'Operations'
  | 'HR'
  | 'Personal';

export interface TaskSubtask {
  id: string;
  text: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  department: Department;
  assigneeName: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'To Do' | 'In Progress' | 'Review' | 'Done';
  dueDate: string;
  linkedSiteCode?: string;
  linkedBookingNo?: string;
  assignedBy?: string;
  latestUpdate?: string;
  updatedBy?: string;
  updates?: TaskUpdateEntry[];
  updatedAt: string;
  directorFocus?: boolean;
  category?: DirectorTaskCategory;
  reminderTime?: string;
  subtasks?: TaskSubtask[];
}

export interface CollabComment {
  id: string;
  authorName: string;
  authorDepartment: Department;
  message: string;
  tag?: string;
  createdAt: string;
}

export interface OnlineMember {
  clientId: string;
  name: string;
  department: Department;
  role: string;
  activeModule: string;
  lastSeen: string;
}

export interface HREmployeeRecord {
  id: string;
  empCode: string;
  name: string;
  designation: string;
  department: Department;
  phone: string;
  email: string;
  joiningDate: string;
  employmentType: 'Full-Time' | 'Field Contract' | 'Probation';
  workLocation: string;
  monthlySalary: number;
  status: 'Active' | 'On Leave' | 'Inactive';
  bankAccountNo?: string;
  panNo?: string;
  aadharNo?: string;
  passportPhotoUrl?: string;
  passportPhotoName?: string;
  aadharDocName?: string;
  aadharDocUrl?: string;
  panDocName?: string;
  panDocUrl?: string;
  emergencyContact?: string;
}

export type HRAttendanceStatus =
  | 'Present'
  | 'Half Day'
  | 'On Field Duty'
  | 'Leave'
  | 'Absent';

export interface HRAttendanceRecord {
  id: string;
  employeeId: string;
  empCode: string;
  employeeName: string;
  department: Department;
  date: string;
  status: HRAttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  remarks?: string;
  markedBy: string;
  updatedAt: string;
}

export type HRLeaveType =
  | 'Casual Leave'
  | 'Sick Leave'
  | 'Earned Leave'
  | 'Field Duty Off';

export interface HRLeaveRequest {
  id: string;
  employeeId: string;
  empCode: string;
  employeeName: string;
  department: Department;
  leaveType: HRLeaveType;
  fromDate: string;
  toDate: string;
  days: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewedBy?: string;
  reviewedDate?: string;
  createdAt: string;
}

export interface HRPayrollRecord {
  id: string;
  payrollNo: string;
  month: string;
  employeeId: string;
  empCode: string;
  employeeName: string;
  department: Department;
  designation: string;
  workingDays: number;
  presentDays: number;
  grossSalary: number;
  allowances: number;
  deductions: number;
  netPayable: number;
  paymentStatus: 'Pending' | 'Paid';
  paidDate?: string;
  paymentMode?: string;
  referenceNo?: string;
  generatedBy: string;
  createdAt: string;
}

export type EmployeeVoucherType =
  | 'Petty Cash Voucher'
  | 'Payment Voucher'
  | 'Journal Voucher (Advance / Imprest)';

export interface EmployeeVoucherLineItem {
  id: string;
  particulars: string;
  billRefNo?: string;
  amount: number;
}

export interface EmployeeVoucherRecord {
  id: string;
  voucherNo: string;
  voucherDate: string;
  voucherType: EmployeeVoucherType;
  expenseHead?: string;
  employeeId: string;
  empCode: string;
  employeeName: string;
  department: Department;
  designation: string;
  payeeName: string;
  paymentMode:
    | 'Cash'
    | 'Bank'
    | 'UPI'
    | 'NEFT'
    | 'RTGS'
    | 'IMPS'
    | 'Bank Transfer / NEFT'
    | 'Cheque';
  bankMode?: 'UPI' | 'NEFT' | 'RTGS' | 'IMPS' | 'Cheque';
  bankRefNo?: string;
  bankRefDate?: string;
  costCenterOrSite?: string;
  lineItems: EmployeeVoucherLineItem[];
  totalAmount: number;
  narration?: string;
  status: 'Draft' | 'Submitted' | 'Approved' | 'Paid';
  approvedBy?: string;
  approvedDate?: string;
  createdBy: string;
  createdByUserId?: string;
  createdAt: string;
}

export interface TourReportRecord {
  id: string;
  reportNo: string;
  employeeId: string;
  empCode: string;
  employeeName: string;
  department: Department;
  designation: string;
  tourTitle: string;
  destination: string;
  fromDate: string;
  fromTime?: string;
  toDate: string;
  toTime?: string;
  travelMode: 'Company Vehicle' | 'Train' | 'Flight' | 'Bus / Cab' | 'Two-Wheeler';
  sitesVisited: string[];
  clientsMet?: string;
  findingsSummary: string;
  actionItems?: string;
  travelFare: number;
  lodgingExpense: number;
  foodDailyAllowance: number;
  localConveyance: number;
  otherExpense: number;
  totalExpense: number;
  advanceTaken: number;
  netBalance: number; // totalExpense - advanceTaken
  status: 'Submitted' | 'Reviewed' | 'Approved' | 'Settled';
  reviewedBy?: string;
  reviewedDate?: string;
  createdBy: string;
  createdAt: string;
}

export interface EmployeeBudgetLineItem {
  id: string;
  head: string;
  particulars: string;
  amountMode?: 'calculated' | 'direct';
  qty: number;
  unitRate: number;
  estimatedAmount: number;
  actualAmount: number;
  remarks?: string;
}

export interface EmployeeBudgetRecord {
  id: string;
  budgetNo: string;
  title: string;
  category:
    | 'Campaign Execution'
    | 'Operations & Maintenance'
    | 'Tour & Travel'
    | 'Marketing & Client Hosting'
    | 'Office Admin'
    | 'Capital / New Structure';
  fiscalPeriod: string;
  preparationDate?: string;
  employeeId: string;
  empCode: string;
  employeeName: string;
  department: Department;
  lineItems: EmployeeBudgetLineItem[];
  totalEstimated: number;
  totalActual: number;
  notes?: string;
  status: 'Draft' | 'Submitted' | 'Approved' | 'Revision Requested';
  approvedBy?: string;
  approvedDate?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface DailyConveyanceRecord {
  id: string;
  entryNo: string;
  date: string;
  employeeId: string;
  empCode: string;
  employeeName: string;
  department: Department;
  travelMode:
    | 'Two-Wheeler'
    | 'Four-Wheeler'
    | 'Auto / E-Rickshaw'
    | 'Cab / Taxi'
    | 'City Bus / Ferry'
    | 'Train';
  fromLocation: string;
  toLocation: string;
  siteOrClientVisited?: string;
  purpose: string;
  distanceKm: number;
  ratePerKm: number;
  amount: number;
  billRefNo?: string;
  status: 'Pending' | 'Approved' | 'Reimbursed';
  approvedBy?: string;
  approvedDate?: string;
  createdBy: string;
  createdAt: string;
}

export type DutyVehicleMode =
  | 'Two-Wheeler'
  | 'Four-Wheeler'
  | 'Company Vehicle'
  | 'Cab / Auto';

export type DutyAuditStatus =
  | 'Pending Audit'
  | 'Verified & Approved'
  | 'Variance Flagged'
  | 'Disputed / Hold';

export interface DutyGpsWaypoint {
  id: string;
  lat: number;
  lng: number;
  timestamp: string;
  accuracyM?: number;
  speedKmh?: number;
  label?: string;
  source: 'Browser GPS' | 'Manual Check-in' | 'Site Geotag';
}

export interface HRDutyTripRecord {
  id: string;
  tripNo: string;
  date: string; // YYYY-MM-DD
  employeeId: string;
  empCode: string;
  employeeName: string;
  department: Department;
  dutyPurpose: string;
  destinationSummary: string;
  vehicleMode: DutyVehicleMode;
  fuelRatePerKm: number;
  status: 'On Duty (Live)' | 'Completed';
  consentGrantedAt: string;
  startedAt: string;
  endedAt?: string;
  lastPingAt: string;
  waypoints: DutyGpsWaypoint[];
  gpsDistanceKm: number;
  claimedDistanceKm: number;
  claimedAmount: number;
  gpsEligibleAmount: number;
  linkedConveyanceId?: string;
  billRefNo?: string;
  auditStatus: DutyAuditStatus;
  approvedAmount?: number;
  auditRemarks?: string;
  auditedBy?: string;
  auditedAt?: string;
  createdBy: string;
  updatedAt: string;
}

export type LiabilityCategory =
  | 'Other Creditors'
  | 'Payable Against Materials'
  | 'Payable Against Rent'
  | 'Worker (Jobs)'
  | 'VENDORS'
  | 'Operational & Other Payables';

export type LiabilityPaymentStatus =
  | 'Pending'
  | 'Approved'
  | 'Part Approved'
  | 'Hold'
  | 'Paid';

export interface LiabilityPartyItem {
  id: string;
  category: LiabilityCategory;
  partyName: string;
  amountPayable: number;
  amountApproved: number | null;
  remarks: string;
  paymentStatus?: LiabilityPaymentStatus;
  approvedBy?: string;
  approvedAt?: string;
}

export interface TotalLiabilitySheetRecord {
  id: string;
  sheetNo: string;
  asOnDate: string; // YYYY-MM-DD
  title: string;
  status: 'Draft' | 'Submitted to Management' | 'Management Approved';
  items: LiabilityPartyItem[];
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
  submittedToManagementAt?: string;
  submittedToManagementBy?: string;
  managementReviewedBy?: string;
  managementReviewedAt?: string;
  managementNotes?: string;
}

export type BankAccountCategory = 'OD' | 'CURRENT';

export interface BankReconciliationLineItem {
  id: string;
  date: string;
  particulars: string;
  chequeNo: string;
  amount: number;
  remarks: string;
  highlightBlue?: boolean;
}

export interface BankAccountBalanceSheet {
  id: string;
  bankTitle: string;
  accountNo: string;
  accountType: BankAccountCategory;
  odDateLabel?: string;
  odParticulars?: string;
  odLimitAmount: number;
  odRemarks?: string;
  bankParticulars: string;
  bankBalanceAmount: number;
  bankRemarks?: string;
  chequesIssued: BankReconciliationLineItem[];
  chequesDeposited: BankReconciliationLineItem[];
}

export interface BankBalanceReportRecord {
  id: string;
  reportNo: string;
  asOnDate: string; // YYYY-MM-DD (rendered as DD.MM.YYYY)
  status: 'Draft' | 'Submitted to Management' | 'Management Reviewed';
  accounts: BankAccountBalanceSheet[];
  financeNotes?: string;
  managementNotes?: string;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
  submittedToManagementBy?: string;
  submittedToManagementAt?: string;
  managementReviewedBy?: string;
  managementReviewedAt?: string;
}

export type HoardingElectricityMode =
  | 'LUMPSUM PAYMENT'
  | 'AS PER METER READING'
  | 'OWN BILL PAYMENT'
  | 'EMERGENCY PAYMENT';

export type HoardingElectricityPaymentStatus =
  | 'Paid'
  | 'Pending'
  | 'Partially Paid';

export interface HoardingElectricityExpenseRecord {
  id: string;
  entryNo: string;
  billingMonth: string; // YYYY-MM
  siteId: string;
  siteCode: string;
  siteLocation: string;
  siteState: string;
  siteZone: string;
  illuminationType: string;
  ownership: string;
  landlordName: string;
  consumerNo?: string;
  mode: HoardingElectricityMode;
  lumpsumAmount?: number;
  openingMeterReading?: number;
  closingMeterReading?: number;
  unitsConsumed?: number;
  ratePerUnit?: number;
  billNo?: string;
  billDate?: string;
  amount: number;
  paymentStatus: HoardingElectricityPaymentStatus;
  paidAsOn?: string; // YYYY-MM-DD
  paymentMode?: string;
  paymentRef?: string;
  remarks?: string;
  createdBy: string;
  createdAt: string;
  updatedBy?: string;
  updatedAt: string;
}

export type DirectorCalcTemplateType =
  | 'General Working'
  | 'Campaign P&L'
  | 'Cash Flow Working'
  | 'New Site Capex ROI';

export type DirectorCalcOperation = 'ADD' | 'LESS' | 'INFO';

export interface DirectorCalcRow {
  id: string;
  section: string;
  particulars: string;
  operation: DirectorCalcOperation;
  quantity: number;
  unitLabel?: string;
  rate: number;
  gstPercent: number;
  baseAmount: number;
  gstAmount: number;
  totalAmount: number;
  remarks?: string;
}

export interface DirectorCalculationSheetRecord {
  id: string;
  sheetNo: string;
  title: string;
  sheetDate: string; // YYYY-MM-DD
  templateType: DirectorCalcTemplateType;
  status: 'Working' | 'Finalized';
  clientOrProject?: string;
  rows: DirectorCalcRow[];
  tdsPercent?: number;
  directorNotes?: string;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
}

export interface AppDatabaseState {
  inventory: InventorySite[];
  masters: MastersData;
  bookings: BookingRecord[];
  pptProposals: PPTProposalRecord[];
  purchaseOrders: PurchaseOrderRecord[];
  mountingJobs: MountingExecutionJob[];
  flexReceipts: FlexReceiptRecord[];
  expenses: ExpenseRecord[];
  actualBillings: ActualBillingRecord[];
  billingDespatches: BillingDespatchRecord[];
  landlordAgreements: LandlordAgreementRecord[];
  landlordPayments: LandlordPaymentRecord[];
  campaignPhotos: CampaignPhotoSet[];
  companyDocuments: CompanyDocumentRecord[];
  moneyReceipts: MoneyReceiptRecord[];
  clientAdjustments: ClientAdjustmentRecord[];
  liabilitySheets: TotalLiabilitySheetRecord[];
  bankBalanceReports: BankBalanceReportRecord[];
  hoardingElectricityExpenses: HoardingElectricityExpenseRecord[];
  directorCalculationSheets: DirectorCalculationSheetRecord[];
  tasks: TaskItem[];
  comments: CollabComment[];
  hrEmployees: HREmployeeRecord[];
  hrAttendance: HRAttendanceRecord[];
  hrLeaves: HRLeaveRequest[];
  hrPayrolls: HRPayrollRecord[];
  employeeVouchers: EmployeeVoucherRecord[];
  tourReports: TourReportRecord[];
  employeeBudgets: EmployeeBudgetRecord[];
  dailyConveyances: DailyConveyanceRecord[];
  hrDutyTrips: HRDutyTripRecord[];
}
