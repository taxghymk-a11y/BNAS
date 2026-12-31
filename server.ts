import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';
import QRCode from 'qrcode';
import { createInitialDatabase } from './src/utils/seedData.ts';
import type {
  AppDatabaseState,
  BookingRecord,
  InventorySite,
  LiabilityCategory,
  LiabilityPartyItem,
  LiabilityPaymentStatus,
  OnlineMember,
  Department,
  TotalLiabilitySheetRecord,
  MountingOption,
  BookingLineItem,
  BookingExtensionLineChange,
  BookingExtensionSnapshot,
  FlexReceiptRecord,
  FlexDespatchMode,
  MountingBranchPart,
  MountingExecutionJob,
  ConfirmLaterReason,
  HREmployeeRecord,
  HRAttendanceRecord,
  HRAttendanceStatus,
  HRLeaveRequest,
  HRLeaveType,
  HRPayrollRecord,
  EmployeeVoucherRecord,
  EmployeeVoucherType,
  EmployeeVoucherLineItem,
  TourReportRecord,
  EmployeeBudgetRecord,
  EmployeeBudgetLineItem,
  DailyConveyanceRecord,
  BillingDespatchMode,
  BillingDespatchRecord,
  DutyVehicleMode,
  DutyAuditStatus,
  DutyGpsWaypoint,
  HRDutyTripRecord,
  ClientAdjustmentRecord,
  ClientAdjustmentType,
  MoneyReceiptBillAllocation,
  BankAccountCategory,
  BankReconciliationLineItem,
  BankAccountBalanceSheet,
  BankBalanceReportRecord,
  HoardingElectricityMode,
  HoardingElectricityPaymentStatus,
  HoardingElectricityExpenseRecord,
  DirectorCalcTemplateType,
  DirectorCalcOperation,
  DirectorCalcRow,
  DirectorCalculationSheetRecord,
} from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : IS_VERCEL
  ? '/tmp/bnas-data'
  : path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'bnas-db.json');
const AUTH_FILE = path.join(DATA_DIR, 'bnas-auth.json');
const BUNDLED_SEED_DB_FILE = path.join(__dirname, 'data', 'bnas-db.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const SUPER_ADMIN_CREDENTIALS = {
  userId: process.env.SUPER_ADMIN_ID || 'admin@bnas.in',
  password: process.env.SUPER_ADMIN_PASSWORD || 'Bnas147258*',
};

const MOUNTING_BRANCH_PARTS: MountingBranchPart[] = [
  'Sent to Silchar Branch FOR MOUNTING',
  'Sent to Meghalaya Branch FOR MOUNTING',
  'Sent to Tripura Branch FOR MOUNTING',
  'Sent to Guwahati HO FOR MOUNTING',
];

const GUWAHATI_HO_BRANCH: MountingBranchPart = 'Sent to Guwahati HO FOR MOUNTING';

const isJobBranchConfirmedFrozen = (job?: MountingExecutionJob): boolean =>
  Boolean(
    job &&
      job.mountingBranch &&
      MOUNTING_BRANCH_PARTS.includes(job.mountingBranch) &&
      job.branchAssignedBy &&
      job.branchAssignedAt
  );

function inferMountingBranchFromSite(
  siteId?: string,
  siteCode?: string,
  siteLocation?: string,
  inventory: InventorySite[] = []
): MountingBranchPart {
  const site =
    inventory.find((s) => (siteId && s.id === siteId) || (siteCode && s.code === siteCode)) || null;
  const hay = [
    site?.state || '',
    site?.zone || '',
    site?.location || '',
    siteCode || '',
    siteLocation || '',
  ]
    .join(' ')
    .toLowerCase();

  if (
    hay.includes('silchar') ||
    hay.includes('barak') ||
    hay.includes('brk') ||
    hay.includes('karimganj') ||
    hay.includes('hailakandi')
  ) {
    return 'Sent to Silchar Branch FOR MOUNTING';
  }
  if (
    hay.includes('meghalaya') ||
    hay.includes('shillong') ||
    hay.includes('shl') ||
    hay.includes('tura')
  ) {
    return 'Sent to Meghalaya Branch FOR MOUNTING';
  }
  if (
    hay.includes('tripura') ||
    hay.includes('agartala') ||
    hay.includes('agt') ||
    hay.includes('udaipur')
  ) {
    return 'Sent to Tripura Branch FOR MOUNTING';
  }
  return 'Sent to Guwahati HO FOR MOUNTING';
}

function loadDatabase(): AppDatabaseState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (
      !fs.existsSync(DB_FILE) &&
      BUNDLED_SEED_DB_FILE !== DB_FILE &&
      fs.existsSync(BUNDLED_SEED_DB_FILE)
    ) {
      fs.copyFileSync(BUNDLED_SEED_DB_FILE, DB_FILE);
    }
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as AppDatabaseState;
      if (parsed && Array.isArray(parsed.inventory) && parsed.masters) {
        if (!Array.isArray(parsed.masters.hiredAgencies)) {
          parsed.masters.hiredAgencies = [];
        }
        if (!Array.isArray(parsed.masters.hiredAgencyRecords)) {
          parsed.masters.hiredAgencyRecords = [];
        }
        if (!Array.isArray(parsed.masters.inactiveReasons)) {
          parsed.masters.inactiveReasons = [
            'Municipal / GMC Removal Notice',
            'Structural Damage / Unsafe',
            'Landlord Agreement Expired',
            'Road Widening / Govt Project',
            'Electricity / Illumination Fault',
            'Temporarily Dismantled',
          ];
        }
        if (!Array.isArray(parsed.masters.voucherExpenseHeads)) {
          parsed.masters.voucherExpenseHeads =
            createInitialDatabase().masters.voucherExpenseHeads || [];
        }
        if (!Array.isArray(parsed.masters.poPurposes)) {
          parsed.masters.poPurposes =
            createInitialDatabase().masters.poPurposes || [];
        }
        for (const site of parsed.inventory) {
          if (site.ownership === 'HIRED' && !site.hiredAgencyName) {
            if (site.id === 'site-12') {
              site.hiredAgencyName = 'Northeast Station Media Partners';
            } else if (site.id === 'site-13') {
              site.hiredAgencyName = 'Khasi Hills Outdoor Media';
            }
          }
          if (!site.inventoryStatus) {
            site.inventoryStatus = site.status === 'Blocked' ? 'Inactive' : 'Active';
          }
        }
        const seedLandlordFiles: Record<string, string> = {
          'lnd-1': 'LND-FILE-0014',
          'lnd-2': 'LND-FILE-0018',
          'lnd-3': 'LND-FILE-0021',
          'lnd-4': 'LND-FILE-0025',
        };
        for (const landlord of parsed.masters.landlords || []) {
          if (!landlord.officeFileNo) {
            const matchedAgr = (parsed.landlordAgreements || []).find(
              (a) => a.landlordId === landlord.id && a.fileNo
            );
            landlord.officeFileNo =
              matchedAgr?.fileNo || seedLandlordFiles[landlord.id] || '';
          }
        }
        for (const agr of parsed.landlordAgreements || []) {
          if (!agr.paidUptoDate) {
            if (agr.id === 'agr-1') agr.paidUptoDate = '2026-10-31';
            if (agr.id === 'agr-2') agr.paidUptoDate = '2026-08-31';
          }
          if (!agr.importantNotes) {
            if (agr.id === 'agr-1') {
              agr.importantNotes =
                'TDS 10% u/s 194I applicable; cheque/NEFT by 5th of every month.';
            } else if (agr.id === 'agr-2') {
              agr.importantNotes =
                'Expired on 30-09-2026; society requested 5% escalation on renewal.';
            }
          }
        }
        for (const bkg of parsed.bookings || []) {
          for (const li of bkg.lineItems || []) {
            if (!li.mountingOption) {
              li.mountingOption = 'Mounting Execution';
            }
          }
        }
        for (const job of parsed.mountingJobs || []) {
          if (!job.mountingOption) {
            const matchedBkg = (parsed.bookings || []).find((b) => b.id === job.bookingId);
            const matchedLi = matchedBkg?.lineItems?.find((li) => li.id === job.lineItemId);
            job.mountingOption = matchedLi?.mountingOption || 'Mounting Execution';
          }
          const legacyAlreadyStarted =
            job.status === 'Worker Assigned' ||
            job.status === 'Mounted' ||
            Boolean(job.workerId || job.poNumber);
          if (legacyAlreadyStarted) {
            if (!job.mountingBranch || !MOUNTING_BRANCH_PARTS.includes(job.mountingBranch)) {
              job.mountingBranch = inferMountingBranchFromSite(
                job.siteId,
                job.siteCode,
                job.siteLocation,
                parsed.inventory || []
              );
            }
            if (!job.branchAssignedBy) {
              job.branchAssignedBy = job.confirmedBy || 'Operations';
            }
            if (!job.branchAssignedAt) {
              job.branchAssignedAt = job.updatedAt || new Date().toISOString();
            }
          } else if (job.branchAssignedBy && job.branchAssignedAt) {
            if (!job.mountingBranch || !MOUNTING_BRANCH_PARTS.includes(job.mountingBranch)) {
              job.mountingBranch = inferMountingBranchFromSite(
                job.siteId,
                job.siteCode,
                job.siteLocation,
                parsed.inventory || []
              );
            }
          }
        }
        for (const po of parsed.purchaseOrders || []) {
          if (Array.isArray(po.items)) {
            for (const it of po.items) {
              if (!it.size || !it.lightingType) {
                const matchedSite = (parsed.inventory || []).find(
                  (s) =>
                    (it.siteId && s.id === it.siteId) ||
                    (it.siteCode && s.code === it.siteCode)
                );
                if (matchedSite) {
                  if (!it.size && matchedSite.widthFt && matchedSite.heightFt) {
                    it.size = `${matchedSite.widthFt} x ${matchedSite.heightFt} ft`;
                  }
                  if (!it.widthFt && matchedSite.widthFt) it.widthFt = matchedSite.widthFt;
                  if (!it.heightFt && matchedSite.heightFt) it.heightFt = matchedSite.heightFt;
                  if (!it.lightingType && matchedSite.type) it.lightingType = matchedSite.type;
                }
              }
            }
          }
          if ((!po.size || !po.lightingType) && (po.siteId || po.siteCode)) {
            const matchedSite = (parsed.inventory || []).find(
              (s) =>
                (po.siteId && s.id === po.siteId) ||
                (po.siteCode && s.code === po.siteCode)
            );
            if (matchedSite) {
              if (!po.size && matchedSite.widthFt && matchedSite.heightFt) {
                po.size = `${matchedSite.widthFt} x ${matchedSite.heightFt} ft`;
              }
              if (!po.lightingType && matchedSite.type) {
                po.lightingType = matchedSite.type;
              }
            }
          }
        }
        if (!Array.isArray(parsed.flexReceipts)) {
          parsed.flexReceipts = [];
        }
        for (const r of parsed.flexReceipts || []) {
          if (!r.receivedTime && r.createdAt) {
            const d = new Date(r.createdAt);
            if (!Number.isNaN(d.getTime())) {
              r.receivedTime = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
            }
          }
          if (r.mountingJobId && !r.movedToMountingJob) {
            r.movedToMountingJob = true;
          }
          const linkedJob = (parsed.mountingJobs || []).find(
            (j) =>
              (r.mountingJobId && j.id === r.mountingJobId) ||
              (r.bookingId &&
                r.lineItemId &&
                j.bookingId === r.bookingId &&
                j.lineItemId === r.lineItemId)
          );
          if (linkedJob) {
            r.mountingJobId = linkedJob.id;
            r.movedToMountingJob = true;
            if (!r.movedToMountingJobAt) {
              r.movedToMountingJobAt = r.createdAt || linkedJob.updatedAt;
            }
            if (!linkedJob.flexReceiptId) linkedJob.flexReceiptId = r.id;
            if (!linkedJob.flexReceiptNo) linkedJob.flexReceiptNo = r.receiptNo;
            if (r.receivedTime && !linkedJob.flexReceivedTime) {
              linkedJob.flexReceivedTime = r.receivedTime;
            }
            if (r.movedToMountingJobAt && !linkedJob.flexMovedToJobAt) {
              linkedJob.flexMovedToJobAt = r.movedToMountingJobAt;
            }
            if (r.despatchDate && !linkedJob.flexDespatchDate) {
              linkedJob.flexDespatchDate = r.despatchDate;
            }
            if (r.despatchTime && !linkedJob.flexDespatchTime) {
              linkedJob.flexDespatchTime = r.despatchTime;
            }
          }
          if (r.despatchStatus === 'Dispatched to Worker' && !r.despatchNo) {
            let maxDsp = 0;
            for (const other of parsed.flexReceipts || []) {
              const dm = /(\d+)$/.exec(other.despatchNo || '');
              if (dm) maxDsp = Math.max(maxDsp, Number(dm[1]));
            }
            r.despatchNo = `BNAS-DSP-2026-${String(maxDsp + 1).padStart(3, '0')}`;
          }
        }
        // Normalize legacy campaign photo stage labels
        for (const p of parsed.campaignPhotos || []) {
          const rawStage = String(p.stage || '');
          if (rawStage === 'Middle Mounting') p.stage = 'Middle Monitoring';
          else if (rawStage === 'End Date') p.stage = 'End Date Monitoring';
          else if (rawStage === 'Remounting Photo') p.stage = 'Remounting';
        }
        // Backfill First Mounting Photo link & mountingDate onto MountingExecutionJobs
        for (const job of parsed.mountingJobs || []) {
          const matchedFirstPhoto = (parsed.campaignPhotos || []).find(
            (p) =>
              p.stage === 'First Mounting' &&
              ((p.bookingId &&
                p.bookingId === job.bookingId &&
                (p.siteId === job.siteId || p.siteCode === job.siteCode)) ||
                (p.bookingNo &&
                  p.bookingNo === job.bookingNo &&
                  p.siteCode === job.siteCode))
          );
          if (matchedFirstPhoto) {
            if (!matchedFirstPhoto.mountingDate && matchedFirstPhoto.uploadedAt) {
              matchedFirstPhoto.mountingDate = matchedFirstPhoto.uploadedAt.slice(0, 10);
            }
            if (!job.firstMountingPhotoId) {
              job.firstMountingPhotoId = matchedFirstPhoto.id;
            }
            if (!job.firstMountingDate) {
              job.firstMountingDate =
                matchedFirstPhoto.mountingDate ||
                (matchedFirstPhoto.uploadedAt ? matchedFirstPhoto.uploadedAt.slice(0, 10) : undefined);
            }
          }
        }
        if (!Array.isArray(parsed.hrEmployees)) parsed.hrEmployees = [];
        if (!Array.isArray(parsed.hrAttendance)) parsed.hrAttendance = [];
        if (!Array.isArray(parsed.hrLeaves)) parsed.hrLeaves = [];
        if (!Array.isArray(parsed.hrPayrolls)) parsed.hrPayrolls = [];
        if (!Array.isArray(parsed.employeeVouchers)) parsed.employeeVouchers = [];
        if (!Array.isArray(parsed.tourReports)) parsed.tourReports = [];
        if (!Array.isArray(parsed.employeeBudgets)) parsed.employeeBudgets = [];
        if (!Array.isArray(parsed.dailyConveyances)) parsed.dailyConveyances = [];
        if (!Array.isArray(parsed.hrDutyTrips)) parsed.hrDutyTrips = [];
        if (!Array.isArray(parsed.billingDespatches)) {
          parsed.billingDespatches = [];
        }
        if (!Array.isArray(parsed.clientAdjustments)) {
          parsed.clientAdjustments = [];
        }
        if (!Array.isArray(parsed.liabilitySheets)) {
          parsed.liabilitySheets = [];
        }
        if (!Array.isArray(parsed.bankBalanceReports)) {
          parsed.bankBalanceReports = [];
        }
        if (!Array.isArray(parsed.hoardingElectricityExpenses)) {
          parsed.hoardingElectricityExpenses = [];
        }
        if (!Array.isArray(parsed.directorCalculationSheets)) {
          parsed.directorCalculationSheets = [];
        }
        if (!Array.isArray(parsed.tasks)) {
          parsed.tasks = [];
        }
        const allowedVoucherTypes: EmployeeVoucherType[] = [
          'Petty Cash Voucher',
          'Payment Voucher',
          'Journal Voucher (Advance / Imprest)',
        ];
        for (const v of parsed.employeeVouchers || []) {
          if (!allowedVoucherTypes.includes(v.voucherType)) {
            const legacy = String(v.voucherType || '');
            v.voucherType =
              legacy.includes('Advance') || legacy.includes('Imprest') || legacy.includes('Tour')
                ? 'Journal Voucher (Advance / Imprest)'
                : legacy.includes('Petty')
                ? 'Petty Cash Voucher'
                : 'Payment Voucher';
          }
          if (v.paymentMode !== 'Cash' && v.paymentMode !== 'Bank') {
            const legacyMode = String(v.paymentMode || '');
            if (legacyMode === 'Cheque') {
              v.paymentMode = 'Bank';
              v.bankMode = v.bankMode || 'Cheque';
            } else if (
              legacyMode.includes('Bank') ||
              legacyMode.includes('NEFT') ||
              legacyMode.includes('UPI') ||
              legacyMode.includes('RTGS') ||
              legacyMode.includes('IMPS')
            ) {
              v.paymentMode = 'Bank';
              v.bankMode = v.bankMode || 'NEFT';
              if (!v.bankRefNo) v.bankRefNo = 'NEFT-882410';
              if (!v.bankRefDate) v.bankRefDate = v.voucherDate;
            } else {
              v.paymentMode = 'Cash';
            }
          }
        }
        const vouchersList = parsed.employeeVouchers || [];
        // Ensure every voucher uses BNAS/CASH/YYYY/SL or BNAS/BANK/YYYY/SL
        const needsMigration = vouchersList.some(
          (v) => !/^BNAS\/(CASH|BANK)\/\d{4}\/\d+$/.test(String(v.voucherNo || ''))
        );
        if (needsMigration) {
          const counters: Record<string, number> = {};
          // Seed counters from already-migrated numbers first
          for (const v of vouchersList) {
            const m = String(v.voucherNo || '').match(/^(BNAS\/(?:CASH|BANK)\/\d{4}\/)(\d+)$/);
            if (m) {
              counters[m[1]] = Math.max(counters[m[1]] || 0, parseInt(m[2], 10) || 0);
            }
          }
          for (const v of [...vouchersList].reverse()) {
            if (!/^BNAS\/(CASH|BANK)\/\d{4}\/\d+$/.test(String(v.voucherNo || ''))) {
              const yr = String(v.voucherDate || new Date().toISOString().slice(0, 10)).slice(0, 4) || '2026';
              const modeSeg = v.paymentMode === 'Bank' ? 'BANK' : 'CASH';
              const prefix = `BNAS/${modeSeg}/${yr}/`;
              const nextSl = (counters[prefix] || 0) + 1;
              counters[prefix] = nextSl;
              v.voucherNo = `${prefix}${String(nextSl).padStart(3, '0')}`;
            }
          }
        }
        // Ensure every tax expense record has a sequential BNAS-JV-YYYY-NNN journal number
        const expensesList = parsed.expenses || [];
        const taxExpensesNeedingJv = expensesList.some(
          (ex) =>
            String(ex.expenseHead || '').toLowerCase().includes('tax') &&
            !/^BNAS-JV-\d{4}-\d+$/.test(String(ex.journalNo || ''))
        );
        if (taxExpensesNeedingJv) {
          const jvCounters: Record<string, number> = {};
          for (const ex of expensesList) {
            const m = String(ex.journalNo || '').match(/^(BNAS-JV-\d{4}-)(\d+)$/);
            if (m) {
              jvCounters[m[1]] = Math.max(jvCounters[m[1]] || 0, parseInt(m[2], 10) || 0);
            }
          }
          for (const ex of [...expensesList].reverse()) {
            if (
              String(ex.expenseHead || '').toLowerCase().includes('tax') &&
              !/^BNAS-JV-\d{4}-\d+$/.test(String(ex.journalNo || ''))
            ) {
              const yr =
                String(ex.expenseDate || new Date().toISOString().slice(0, 10)).slice(0, 4) ||
                '2026';
              const prefix = `BNAS-JV-${yr}-`;
              const nextSeq = (jvCounters[prefix] || 0) + 1;
              jvCounters[prefix] = nextSeq;
              ex.journalNo = `${prefix}${String(nextSeq).padStart(3, '0')}`;
            }
          }
        }
        // Ensure every expense record has a sequential BNAS-EXP-YYYY-NNN expense number
        const expensesNeedingExpNo = expensesList.some(
          (ex) => !/^BNAS-EXP-\d{4}-\d+$/.test(String(ex.expenseNo || ''))
        );
        if (expensesNeedingExpNo) {
          const expCounters: Record<string, number> = {};
          for (const ex of expensesList) {
            const m = String(ex.expenseNo || '').match(/^(BNAS-EXP-\d{4}-)(\d+)$/);
            if (m) {
              expCounters[m[1]] = Math.max(expCounters[m[1]] || 0, parseInt(m[2], 10) || 0);
            }
          }
          for (const ex of [...expensesList].reverse()) {
            if (!/^BNAS-EXP-\d{4}-\d+$/.test(String(ex.expenseNo || ''))) {
              const yr =
                String(ex.expenseDate || new Date().toISOString().slice(0, 10)).slice(0, 4) ||
                '2026';
              const prefix = `BNAS-EXP-${yr}-`;
              const nextSeq = (expCounters[prefix] || 0) + 1;
              expCounters[prefix] = nextSeq;
              ex.expenseNo = `${prefix}${String(nextSeq).padStart(3, '0')}`;
            }
          }
        }
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to read existing database, initializing seed data:', err);
  }
  const initial = createInitialDatabase();
  saveDatabase(initial);
  return initial;
}

interface PersistResult {
  ok: boolean;
  error?: string;
}

let storageWritable = true;
let lastPersistError: string | null = null;

function writeFileAtomically(filePath: string, content: string): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${filePath}.tmp.${process.pid}.${Date.now()}.${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  try {
    fs.writeFileSync(tmpFile, content, 'utf-8');
    fs.renameSync(tmpFile, filePath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpFile)) {
        fs.unlinkSync(tmpFile);
      }
    } catch {
      // ignore temp cleanup errors
    }
    throw err;
  }
}

function checkStorageWritable(): boolean {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.accessSync(DATA_DIR, fs.constants.W_OK);
    storageWritable = !lastPersistError;
    return storageWritable;
  } catch {
    storageWritable = false;
    return false;
  }
}

function createPersistError(message: string): Error & { statusCode: number } {
  const err = new Error(message) as Error & { statusCode: number };
  err.statusCode = 500;
  return err;
}

function saveDatabase(state: AppDatabaseState): PersistResult {
  try {
    writeFileAtomically(DB_FILE, JSON.stringify(state, null, 2));
    lastPersistError = null;
    storageWritable = true;
    return { ok: true };
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown write error';
    lastPersistError = detail;
    storageWritable = false;
    console.error('Failed to persist database:', err);
    return { ok: false, error: detail };
  }
}

interface UserTwoFactorConfig {
  enabled: boolean;
  secretBase32: string;
  recoveryCodeHashes: string[];
  enabledAt: string;
}

interface AuthStore {
  passwordHashes: Record<string, string>;
  twoFactorByUser: Record<string, UserTwoFactorConfig>;
}

function loadAuthStore(): AuthStore {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(AUTH_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8')) as Partial<AuthStore>;
      return {
        passwordHashes:
          parsed && parsed.passwordHashes && typeof parsed.passwordHashes === 'object'
            ? parsed.passwordHashes
            : {},
        twoFactorByUser:
          parsed && parsed.twoFactorByUser && typeof parsed.twoFactorByUser === 'object'
            ? parsed.twoFactorByUser
            : {},
      };
    }
  } catch (err) {
    console.error('Failed to read auth store:', err);
  }
  return { passwordHashes: {}, twoFactorByUser: {} };
}

function saveAuthStore(store: AuthStore): PersistResult {
  try {
    writeFileAtomically(AUTH_FILE, JSON.stringify(store, null, 2));
    lastPersistError = null;
    storageWritable = true;
    return { ok: true };
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown write error';
    lastPersistError = detail;
    storageWritable = false;
    console.error('Failed to persist auth store:', err);
    return { ok: false, error: detail };
  }
}

function assertAuthStoreSaved(store: AuthStore): void {
  const saved = saveAuthStore(store);
  if (!saved.ok) {
    throw createPersistError(
      'Unable to save authentication changes to server storage. Check storage write permissions.'
    );
  }
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function generateBase32Secret(byteLength = 20): string {
  const bytes = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = '';
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(input: string): Buffer {
  const cleaned = String(input || '')
    .toUpperCase()
    .replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function computeTotpAtCounter(secretBase32: string, counter: number): string {
  const key = decodeBase32(secretBase32);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

const usedTotpSteps = new Map<string, number>();

function verifyTotpCode(
  secretBase32: string,
  rawCode: string,
  replayKey?: string
): boolean {
  const cleaned = String(rawCode || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleaned)) return false;
  const currentStep = Math.floor(Date.now() / 1000 / 30);
  for (const offset of [-1, 0, 1]) {
    const step = currentStep + offset;
    if (step < 0) continue;
    const expected = computeTotpAtCounter(secretBase32, step);
    const a = Buffer.from(cleaned);
    const b = Buffer.from(expected);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      if (replayKey) {
        const lastUsed = usedTotpSteps.get(replayKey);
        if (lastUsed !== undefined && step <= lastUsed) {
          return false;
        }
        usedTotpSteps.set(replayKey, step);
      }
      return true;
    }
  }
  return false;
}

function generateRecoveryCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(4).toString('hex').toUpperCase();
    codes.push(`BNAS-${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
  }
  return codes;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = String(stored || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

interface SessionTokenPayload {
  id: string;
  userId: string;
  role: string;
  isSuperAdmin: boolean;
  purpose?: 'session' | '2fa-pending' | '2fa-setup';
  pendingSecret?: string;
  exp: number;
}

function signSessionToken(payload: SessionTokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

function verifyTokenRaw(token: string): SessionTokenPayload | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const body = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!body || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as SessionTokenPayload;
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function verifySessionToken(authHeader?: string | string[]): SessionTokenPayload | null {
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!raw || !raw.startsWith('Bearer ')) return null;
  const decoded = verifyTokenRaw(raw.slice(7).trim());
  if (!decoded) return null;
  if (decoded.purpose && decoded.purpose !== 'session') return null;
  return decoded;
}

function getTwoFactorEntry(authStore: AuthStore, userIdOrEmail: string): {
  key: string;
  config?: UserTwoFactorConfig;
} {
  const key = String(userIdOrEmail || '').trim().toLowerCase();
  return { key, config: authStore.twoFactorByUser[key] };
}

function safeSecretEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function isSafeObjectKey(key: string): boolean {
  return (
    Boolean(key) &&
    key !== '__proto__' &&
    key !== 'constructor' &&
    key !== 'prototype'
  );
}

function sanitizeDbForClient(state: AppDatabaseState, includeAdminFields: boolean): AppDatabaseState {
  if (includeAdminFields) return state;
  return {
    ...state,
    masters: {
      ...state.masters,
      users: (state.masters.users || []).map((u) => {
        const { confirmationCode: _code, ...rest } = u;
        return rest;
      }),
    },
  };
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const authRateLimits = new Map<string, RateLimitBucket>();

function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(bucketKey: string, maxAttempts = 15, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const entry = authRateLimits.get(bucketKey);
  if (!entry || entry.resetAt <= now) {
    return true;
  }
  return entry.count < maxAttempts;
}

function recordAuthFailure(bucketKey: string, windowMs = 15 * 60 * 1000): void {
  const now = Date.now();
  const entry = authRateLimits.get(bucketKey);
  if (!entry || entry.resetAt <= now) {
    authRateLimits.set(bucketKey, { count: 1, resetAt: now + windowMs });
  } else {
    entry.count += 1;
  }
}

function clearAuthFailures(bucketKey: string): void {
  authRateLimits.delete(bucketKey);
}

function verifySuperAdmin(headers: http.IncomingHttpHeaders, body?: Record<string, unknown>): boolean {
  const session = verifySessionToken(headers.authorization);
  if (session?.isSuperAdmin) {
    return true;
  }
  const headerId = String(headers['x-super-admin-id'] || (body?.superAdminId ?? '')).trim().toLowerCase();
  const headerPass = String(headers['x-super-admin-password'] || (body?.superAdminPassword ?? '')).trim();
  if (!headerId || !headerPass) return false;
  return (
    safeSecretEqual(headerId, SUPER_ADMIN_CREDENTIALS.userId.toLowerCase()) &&
    safeSecretEqual(headerPass, SUPER_ADMIN_CREDENTIALS.password)
  );
}

export async function createServerApp(options?: { enableSockets?: boolean }) {
  const enableSockets = options?.enableSockets ?? !IS_VERCEL;
  let db: AppDatabaseState = loadDatabase();
  const initialAuthStore = loadAuthStore();
  for (const u of db.masters.users || []) {
    const k1 = u.userId.trim().toLowerCase();
    const k2 = u.email.trim().toLowerCase();
    u.twoFactorEnabled = Boolean(
      initialAuthStore.twoFactorByUser[k1]?.enabled ||
        initialAuthStore.twoFactorByUser[k2]?.enabled
    );
  }

  let stateRev = 0;
  const app = express();
  app.use(express.json({ limit: '25mb' }));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) {
      const origJson = res.json.bind(res);
      res.json = ((body: unknown) => {
        if (!res.headersSent) {
          res.setHeader('x-bnas-state-rev', String(stateRev));
          res.setHeader(
            'x-bnas-storage-mode',
            IS_VERCEL ? 'ephemeral-tmp' : 'local-file'
          );
        }
        return origJson(body);
      }) as typeof res.json;
    }
    next();
  });

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const server = enableSockets ? http.createServer(app) : null;
  const wss = server ? new WebSocketServer({ server, path: '/ws' }) : null;

  interface AuthedSocketMeta {
    member: OnlineMember;
    isSuperAdmin: boolean;
  }
  const onlineClients = new Map<WebSocket, AuthedSocketMeta>();

  function broadcastPresence() {
    if (!wss) return;
    const members = Array.from(onlineClients.values()).map((c) => c.member);
    const payload = JSON.stringify({ type: 'presence:update', members });
    for (const client of onlineClients.keys()) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  function broadcastState(eventLabel?: string, actor?: string) {
    const saved = saveDatabase(db);
    if (!saved.ok) {
      throw createPersistError(
        'Unable to save data to server storage. Check storage write permissions and try again.'
      );
    }
    stateRev += 1;
    if (!wss) return;
    const adminPayload = JSON.stringify({
      type: 'state:updated',
      state: db,
      eventLabel,
      actor,
      stateRev,
      timestamp: new Date().toISOString(),
    });
    let userPayload: string | null = null;
    for (const [client, meta] of onlineClients.entries()) {
      if (client.readyState === WebSocket.OPEN) {
        if (meta.isSuperAdmin) {
          client.send(adminPayload);
        } else {
          if (!userPayload) {
            userPayload = JSON.stringify({
              type: 'state:updated',
              state: sanitizeDbForClient(db, false),
              eventLabel,
              actor,
              stateRev,
              timestamp: new Date().toISOString(),
            });
          }
          client.send(userPayload);
        }
      }
    }
  }

  if (wss) {
    wss.on('connection', (ws) => {
      const clientId = `ws-${Math.random().toString(36).slice(2, 9)}`;
      let authenticated = false;
      const authTimeout = setTimeout(() => {
        if (!authenticated) {
          ws.close(4001, 'Authentication required');
        }
      }, 10000);

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString());
          if (msg.type === 'auth') {
            const tokenStr = typeof msg.token === 'string' ? msg.token.trim() : '';
            const session = tokenStr ? verifySessionToken(`Bearer ${tokenStr}`) : null;
            if (!session) {
              ws.close(4003, 'Invalid session token');
              return;
            }
            authenticated = true;
            clearTimeout(authTimeout);
            const matchedUser = (db.masters.users || []).find(
              (u) =>
                u.id === session.id ||
                u.userId.trim().toLowerCase() === session.userId.trim().toLowerCase()
            );
            onlineClients.set(ws, {
              isSuperAdmin: Boolean(session.isSuperAdmin),
              member: {
                clientId,
                name: matchedUser?.name || (session.isSuperAdmin ? 'BNAS Super Admin' : session.userId),
                department: matchedUser?.department || 'Management',
                role: matchedUser?.role || session.role || 'Executive',
                activeModule: 'inventory',
                lastSeen: new Date().toISOString(),
              },
            });
            ws.send(
              JSON.stringify({
                type: 'state:init',
                state: sanitizeDbForClient(db, Boolean(session.isSuperAdmin)),
                stateRev,
                clientId,
              })
            );
            broadcastPresence();
            return;
          }
          if (!authenticated) {
            return;
          }
          if (msg.type === 'presence:announce') {
            const existing = onlineClients.get(ws);
            if (existing) {
              existing.member = {
                ...existing.member,
                activeModule: String(msg.activeModule || existing.member.activeModule).slice(0, 40),
                lastSeen: new Date().toISOString(),
              };
              broadcastPresence();
            }
          }
        } catch {
          // Ignore malformed socket frames
        }
      });

      ws.on('close', () => {
        clearTimeout(authTimeout);
        if (onlineClients.delete(ws)) {
          broadcastPresence();
        }
      });
    });
  }

  // Health check for Cloud Run, Docker, and standalone load balancers
  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      storageWritable: checkStorageWritable(),
      storageMode: IS_VERCEL ? 'ephemeral-tmp' : 'local-file',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // Public runtime config (exposes client-safe Maps key if injected in process.env)
  app.get('/api/public-config', (_req, res) => {
    res.json({
      mapsApiKey:
        process.env.VITE_GOOGLE_MAPS_API_KEY ||
        process.env.GOOGLE_MAPS_API_KEY ||
        '',
    });
  });

  // Same-origin satellite map thumbnail proxy for Finance GPS Photo Tool (avoids Canvas CORS tainting)
  app.get('/api/gps-map-thumbnail', async (req, res) => {
    const zParam = Number(req.query.z);
    const xParam = Number(req.query.x);
    const yParam = Number(req.query.y);

    // Direct slippy satellite tile fetch (used for pixel-centered 2x2 stitching)
    if (
      Number.isInteger(zParam) &&
      Number.isInteger(xParam) &&
      Number.isInteger(yParam) &&
      zParam >= 1 &&
      zParam <= 19
    ) {
      const maxTile = Math.pow(2, zParam);
      if (xParam < 0 || xParam >= maxTile || yParam < 0 || yParam >= maxTile) {
        return res.status(400).end();
      }
      try {
        const tileUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zParam}/${yParam}/${xParam}`;
        const upstream = await fetch(tileUrl, { signal: AbortSignal.timeout(8000) });
        if (!upstream.ok) return res.status(204).end();
        const contentType = upstream.headers.get('content-type') || 'image/jpeg';
        if (!contentType.startsWith('image/')) return res.status(204).end();
        const buf = Buffer.from(await upstream.arrayBuffer());
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(buf);
      } catch {
        return res.status(204).end();
      }
    }

    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return res.status(204).end();
    }

    const apiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      '';

    // 1. Prefer Google Static Maps Hybrid if API key is configured
    if (apiKey) {
      try {
        const staticUrl = `https://maps.googleapis.com/maps/api/staticmap?center=${lat.toFixed(
          6
        )},${lng.toFixed(6)}&zoom=17&size=260x260&maptype=hybrid&key=${encodeURIComponent(
          apiKey
        )}`;
        const upstream = await fetch(staticUrl, { signal: AbortSignal.timeout(8000) });
        if (upstream.ok) {
          const contentType = upstream.headers.get('content-type') || 'image/png';
          if (contentType.startsWith('image/')) {
            const buf = Buffer.from(await upstream.arrayBuffer());
            res.setHeader('Content-Type', contentType);
            res.setHeader('Cache-Control', 'public, max-age=3600');
            return res.send(buf);
          }
        }
      } catch {
        // Fall through to Esri World Imagery
      }
    }

    // 2. Fallback to real Esri World Imagery satellite tile for exact lat/lng
    try {
      const z = 17;
      const n = Math.pow(2, z);
      const xTile = Math.max(0, Math.min(n - 1, Math.floor(((lng + 180) / 360) * n)));
      const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
      const latRad = (clampedLat * Math.PI) / 180;
      const yTile = Math.max(
        0,
        Math.min(
          n - 1,
          Math.floor(
            ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
          )
        )
      );
      const tileUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${yTile}/${xTile}`;
      const upstream = await fetch(tileUrl, { signal: AbortSignal.timeout(8000) });
      if (!upstream.ok) return res.status(204).end();
      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) return res.status(204).end();
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(buf);
    } catch {
      return res.status(204).end();
    }
  });

  // Centralized authentication gate for all protected /api/* routes
  const PUBLIC_API_PATHS = new Set([
    '/api/health',
    '/api/public-config',
    '/api/gps-map-thumbnail',
    '/api/auth/login',
    '/api/auth/verify-2fa',
    '/api/auth/verify-super-admin',
    '/api/auth/logout',
  ]);
  app.use('/api', (req, res, next) => {
    const fullPath = `/api${req.path}`;
    if (PUBLIC_API_PATHS.has(fullPath)) {
      return next();
    }
    const session = verifySessionToken(req.headers.authorization);
    if (session || verifySuperAdmin(req.headers, req.body as Record<string, unknown>)) {
      return next();
    }
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  });

  app.get('/api/state', (req, res) => {
    const isAdmin = verifySuperAdmin(req.headers);
    res.json(sanitizeDbForClient(db, isAdmin));
  });

  app.post('/api/auth/login', (req, res) => {
    const rawUserId = String(req.body?.userId || '').trim();
    const rawPassword = String(req.body?.password || '').trim();
    if (!rawUserId || !rawPassword) {
      return res.status(400).json({
        authenticated: false,
        error: 'User ID and Password are required.',
      });
    }

    const normalizedId = rawUserId.toLowerCase();
    const loginRateKey = `login:${getClientIp(req)}`;
    if (!checkRateLimit(loginRateKey, 20)) {
      return res.status(429).json({
        authenticated: false,
        error: 'Too many failed sign-in attempts. Please wait 15 minutes and try again.',
      });
    }
    const matchedUser = (db.masters.users || []).find(
      (u) =>
        u.userId.trim().toLowerCase() === normalizedId ||
        u.email.trim().toLowerCase() === normalizedId
    );
    const authStore = loadAuthStore();

    let resolvedUser = matchedUser;
    let isSuperAdmin = false;

    // 1. Check Super Admin credentials (env/default)
    if (
      safeSecretEqual(normalizedId, SUPER_ADMIN_CREDENTIALS.userId.toLowerCase()) &&
      safeSecretEqual(rawPassword, SUPER_ADMIN_CREDENTIALS.password)
    ) {
      clearAuthFailures(loginRateKey);
      isSuperAdmin = true;
      resolvedUser = matchedUser || {
        id: 'usr-1',
        userId: SUPER_ADMIN_CREDENTIALS.userId,
        name: 'BNAS Super Admin',
        email: SUPER_ADMIN_CREDENTIALS.userId,
        department: 'Management' as Department,
        role: 'Super Admin' as const,
        emailVerified: true,
        twoFactorEnabled: false,
        createdAt: new Date().toISOString(),
      };
    } else {
      // 2. Check per-user hashed password store
      if (!matchedUser) {
        recordAuthFailure(loginRateKey);
        return res.status(401).json({
          authenticated: false,
          error: 'Invalid User ID or Password.',
        });
      }

      const storedHash =
        authStore.passwordHashes[matchedUser.userId.trim().toLowerCase()] ||
        authStore.passwordHashes[matchedUser.email.trim().toLowerCase()];

      if (!storedHash) {
        recordAuthFailure(loginRateKey);
        return res.status(401).json({
          authenticated: false,
          error:
            'Password is not set for this User ID yet. Ask your Super Admin to set a password in Master Registry.',
        });
      }

      if (!verifyPasswordHash(rawPassword, storedHash)) {
        recordAuthFailure(loginRateKey);
        return res.status(401).json({
          authenticated: false,
          error: 'Invalid User ID or Password.',
        });
      }

      clearAuthFailures(loginRateKey);
      isSuperAdmin = matchedUser.role === 'Super Admin';
      resolvedUser = matchedUser;
    }

    const twoFactorKey = resolvedUser.userId.trim().toLowerCase();
    const twoFactorEmailKey = resolvedUser.email.trim().toLowerCase();
    const twoFactorCfg =
      authStore.twoFactorByUser[twoFactorKey] || authStore.twoFactorByUser[twoFactorEmailKey];

    if (twoFactorCfg?.enabled && twoFactorCfg.secretBase32) {
      const challengeToken = signSessionToken({
        id: resolvedUser.id,
        userId: resolvedUser.userId,
        role: resolvedUser.role,
        isSuperAdmin,
        purpose: '2fa-pending',
        exp: Date.now() + 5 * 60 * 1000,
      });
      return res.json({
        authenticated: false,
        requires2FA: true,
        challengeToken,
        userPreview: {
          name: resolvedUser.name,
          userId: resolvedUser.userId,
          department: resolvedUser.department,
          role: resolvedUser.role,
        },
      });
    }

    resolvedUser.twoFactorEnabled = false;
    const token = signSessionToken({
      id: resolvedUser.id,
      userId: resolvedUser.userId,
      role: resolvedUser.role,
      isSuperAdmin,
      purpose: 'session',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });
    return res.json({
      authenticated: true,
      requires2FA: false,
      token,
      user: resolvedUser,
      isSuperAdmin,
    });
  });

  app.post('/api/auth/verify-2fa', (req, res) => {
    const challengeToken = String(req.body?.challengeToken || '').trim();
    const rawCode = String(req.body?.code || '').trim();
    if (!challengeToken || !rawCode) {
      return res.status(400).json({
        authenticated: false,
        error: 'Verification code is required.',
      });
    }
    const payload = verifyTokenRaw(challengeToken);
    if (!payload || payload.purpose !== '2fa-pending') {
      return res.status(401).json({
        authenticated: false,
        error: '2FA challenge expired. Please sign in again with your User ID and Password.',
      });
    }

    const authStore = loadAuthStore();
    const key = payload.userId.trim().toLowerCase();
    const cfg = authStore.twoFactorByUser[key];
    if (!cfg || !cfg.enabled || !cfg.secretBase32) {
      return res.status(400).json({
        authenticated: false,
        error: 'Two-factor authentication is not enabled for this account.',
      });
    }

    const twoFaRateKey = `2fa:${getClientIp(req)}:${key}`;
    if (!checkRateLimit(twoFaRateKey, 15)) {
      return res.status(429).json({
        authenticated: false,
        error: 'Too many invalid 2FA attempts. Please wait 15 minutes and sign in again.',
      });
    }

    let verified = verifyTotpCode(cfg.secretBase32, rawCode, `login:${key}`);
    let usedRecoveryCode = false;

    if (!verified) {
      const normalizedRecovery = rawCode.toUpperCase().replace(/\s+/g, '');
      const hashes = Array.isArray(cfg.recoveryCodeHashes) ? cfg.recoveryCodeHashes : [];
      const matchIdx = hashes.findIndex((h) => verifyPasswordHash(normalizedRecovery, h));
      if (matchIdx !== -1) {
        verified = true;
        usedRecoveryCode = true;
        hashes.splice(matchIdx, 1);
        cfg.recoveryCodeHashes = hashes;
        assertAuthStoreSaved(authStore);
      }
    }

    if (!verified) {
      recordAuthFailure(twoFaRateKey);
      return res.status(401).json({
        authenticated: false,
        error: 'Invalid 6-digit Authenticator code or recovery code.',
      });
    }
    clearAuthFailures(twoFaRateKey);

    const matchedUser = (db.masters.users || []).find(
      (u) =>
        u.id === payload.id ||
        u.userId.trim().toLowerCase() === key ||
        u.email.trim().toLowerCase() === key
    );
    const resolvedUser = matchedUser || {
      id: payload.id,
      userId: payload.userId,
      name: 'BNAS Super Admin',
      email: payload.userId,
      department: 'Management' as Department,
      role: 'Super Admin' as const,
      emailVerified: true,
      twoFactorEnabled: true,
      createdAt: new Date().toISOString(),
    };
    resolvedUser.twoFactorEnabled = true;

    const token = signSessionToken({
      id: resolvedUser.id,
      userId: resolvedUser.userId,
      role: resolvedUser.role,
      isSuperAdmin: payload.isSuperAdmin,
      purpose: 'session',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });

    return res.json({
      authenticated: true,
      token,
      user: resolvedUser,
      isSuperAdmin: payload.isSuperAdmin,
      usedRecoveryCode,
    });
  });

  app.post('/api/auth/2fa/setup', async (req, res) => {
    const session = verifySessionToken(req.headers.authorization);
    if (!session) {
      return res.status(401).json({ error: 'Please sign in first to configure 2FA.' });
    }
    const secretBase32 = generateBase32Secret(20);
    const issuer = 'BNAS Private Limited';
    const label = encodeURIComponent(`${issuer}:${session.userId}`);
    const otpauthUri = `otpauth://totp/${label}?secret=${secretBase32}&issuer=${encodeURIComponent(
      issuer
    )}&algorithm=SHA1&digits=6&period=30`;

    let qrDataUrl = '';
    try {
      qrDataUrl = await QRCode.toDataURL(otpauthUri, {
        width: 220,
        margin: 1,
        color: { dark: '#0F172A', light: '#FFFFFF' },
      });
    } catch {
      qrDataUrl = '';
    }

    const setupToken = signSessionToken({
      id: session.id,
      userId: session.userId,
      role: session.role,
      isSuperAdmin: session.isSuperAdmin,
      purpose: '2fa-setup',
      pendingSecret: secretBase32,
      exp: Date.now() + 10 * 60 * 1000,
    });

    return res.json({
      setupToken,
      secretBase32,
      otpauthUri,
      qrDataUrl,
    });
  });

  app.post('/api/auth/2fa/enable', (req, res) => {
    const session = verifySessionToken(req.headers.authorization);
    if (!session) {
      return res.status(401).json({ error: 'Please sign in first.' });
    }
    const setupToken = String(req.body?.setupToken || '').trim();
    const code = String(req.body?.code || '').trim();
    const setupPayload = verifyTokenRaw(setupToken);
    if (
      !setupPayload ||
      setupPayload.purpose !== '2fa-setup' ||
      !setupPayload.pendingSecret ||
      setupPayload.userId.trim().toLowerCase() !== session.userId.trim().toLowerCase()
    ) {
      return res
        .status(400)
        .json({ error: '2FA setup session expired. Click Generate QR Code again.' });
    }

    const key = session.userId.trim().toLowerCase();
    if (!verifyTotpCode(setupPayload.pendingSecret, code, `setup:${key}`)) {
      return res
        .status(400)
        .json({ error: 'Invalid 6-digit verification code. Check your phone clock and try again.' });
    }

    const recoveryCodes = generateRecoveryCodes(8);
    const recoveryCodeHashes = recoveryCodes.map((c) => hashPassword(c));
    const authStore = loadAuthStore();
    authStore.twoFactorByUser[key] = {
      enabled: true,
      secretBase32: setupPayload.pendingSecret,
      recoveryCodeHashes,
      enabledAt: new Date().toISOString(),
    };
    assertAuthStoreSaved(authStore);

    const matchedUser = (db.masters.users || []).find(
      (u) =>
        u.id === session.id ||
        u.userId.trim().toLowerCase() === key ||
        u.email.trim().toLowerCase() === key
    );
    if (matchedUser) {
      matchedUser.twoFactorEnabled = true;
      broadcastState(`2FA enabled for ${matchedUser.name}`, matchedUser.name);
    }

    return res.json({
      enabled: true,
      recoveryCodes,
    });
  });

  app.post('/api/auth/2fa/disable', (req, res) => {
    const session = verifySessionToken(req.headers.authorization);
    if (!session) {
      return res.status(401).json({ error: 'Please sign in first.' });
    }
    const rawPassword = String(req.body?.password || '').trim();
    const rawCode = String(req.body?.code || '').trim();
    if (!rawPassword || !rawCode) {
      return res.status(400).json({
        error: 'Current password and 6-digit Authenticator code are required to disable 2FA.',
      });
    }

    const key = session.userId.trim().toLowerCase();
    const authStore = loadAuthStore();
    const matchedUser = (db.masters.users || []).find(
      (u) =>
        u.id === session.id ||
        u.userId.trim().toLowerCase() === key ||
        u.email.trim().toLowerCase() === key
    );

    let passwordValid = false;
    if (
      safeSecretEqual(key, SUPER_ADMIN_CREDENTIALS.userId.toLowerCase()) &&
      safeSecretEqual(rawPassword, SUPER_ADMIN_CREDENTIALS.password)
    ) {
      passwordValid = true;
    } else if (matchedUser) {
      const storedHash =
        authStore.passwordHashes[matchedUser.userId.trim().toLowerCase()] ||
        authStore.passwordHashes[matchedUser.email.trim().toLowerCase()];
      if (storedHash && verifyPasswordHash(rawPassword, storedHash)) {
        passwordValid = true;
      }
    }

    if (!passwordValid) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const cfg = authStore.twoFactorByUser[key];
    if (!cfg?.enabled) {
      return res.status(400).json({ error: '2FA is already disabled for your account.' });
    }

    const normalizedRecovery = rawCode.toUpperCase().replace(/\s+/g, '');
    const codeValid =
      verifyTotpCode(cfg.secretBase32, rawCode, `disable:${key}`) ||
      (cfg.recoveryCodeHashes || []).some((h) => verifyPasswordHash(normalizedRecovery, h));

    if (!codeValid) {
      return res.status(401).json({ error: 'Invalid Authenticator or recovery code.' });
    }

    delete authStore.twoFactorByUser[key];
    assertAuthStoreSaved(authStore);
    if (matchedUser) {
      matchedUser.twoFactorEnabled = false;
      broadcastState(`2FA disabled for ${matchedUser.name}`, matchedUser.name);
    }

    return res.json({ enabled: false });
  });

  app.post('/api/auth/2fa/admin-reset', (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: 'Super Admin authorisation required to reset user 2FA.',
      });
    }
    const targetKey = String(req.body?.targetUserId || req.body?.userId || '').trim();
    if (!targetKey) {
      return res.status(400).json({ error: 'Target User ID is required.' });
    }
    const user = (db.masters.users || []).find(
      (u) =>
        u.id === targetKey ||
        u.userId.trim().toLowerCase() === targetKey.toLowerCase() ||
        u.email.trim().toLowerCase() === targetKey.toLowerCase()
    );
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    const authStore = loadAuthStore();
    delete authStore.twoFactorByUser[user.userId.trim().toLowerCase()];
    if (user.email) {
      delete authStore.twoFactorByUser[user.email.trim().toLowerCase()];
    }
    assertAuthStoreSaved(authStore);
    user.twoFactorEnabled = false;
    broadcastState(`Super Admin reset 2FA for ${user.name}`, 'Super Admin');
    return res.json({ ok: true, userId: user.userId });
  });

  app.get('/api/auth/me', (req, res) => {
    const session = verifySessionToken(req.headers.authorization);
    if (!session) {
      return res.status(401).json({ authenticated: false, error: 'Session expired or invalid.' });
    }
    const matchedUser = (db.masters.users || []).find(
      (u) =>
        u.id === session.id ||
        u.userId.trim().toLowerCase() === session.userId.trim().toLowerCase()
    );
    if (!matchedUser && !session.isSuperAdmin) {
      return res.status(401).json({ authenticated: false, error: 'Account no longer exists.' });
    }
    const authStore = loadAuthStore();
    const { config } = getTwoFactorEntry(authStore, session.userId);
    const twoFactorEnabled = Boolean(config?.enabled);
    if (matchedUser) {
      matchedUser.twoFactorEnabled = twoFactorEnabled;
    }
    return res.json({
      authenticated: true,
      user: matchedUser || {
        id: session.id,
        userId: session.userId,
        name: 'BNAS Super Admin',
        email: session.userId,
        department: 'Management',
        role: 'Super Admin',
        emailVerified: true,
        twoFactorEnabled,
        createdAt: new Date().toISOString(),
      },
      isSuperAdmin: session.isSuperAdmin,
    });
  });

  app.post('/api/auth/logout', (_req, res) => {
    return res.json({ ok: true });
  });

  app.post('/api/auth/set-user-password', (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: 'Super Admin authorisation required to set or reset user passwords.',
      });
    }
    const targetKey = String(req.body?.targetUserId || req.body?.userId || '').trim();
    const newPassword = String(req.body?.newPassword || '').trim();
    if (!targetKey) {
      return res.status(400).json({ error: 'Target User ID is required.' });
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      return res
        .status(400)
        .json({ error: 'Password must be between 6 and 128 characters.' });
    }

    const user = (db.masters.users || []).find(
      (u) =>
        u.id === targetKey ||
        u.userId.trim().toLowerCase() === targetKey.toLowerCase() ||
        u.email.trim().toLowerCase() === targetKey.toLowerCase()
    );
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    const authStore = loadAuthStore();
    const hashed = hashPassword(newPassword);
    authStore.passwordHashes[user.userId.trim().toLowerCase()] = hashed;
    if (user.email) {
      authStore.passwordHashes[user.email.trim().toLowerCase()] = hashed;
    }
    assertAuthStoreSaved(authStore);
    return res.json({ ok: true, userId: user.userId });
  });

  app.post('/api/auth/verify-super-admin', (req, res) => {
    const rateKey = `superadmin:${getClientIp(req)}`;
    if (!checkRateLimit(rateKey, 15)) {
      return res.status(429).json({
        authorized: false,
        error: 'Too many failed verification attempts. Please wait 15 minutes and try again.',
      });
    }
    const { userId, password } = req.body || {};
    const normId = String(userId || '').trim().toLowerCase();
    const normPass = String(password || '').trim();
    if (
      normId &&
      normPass &&
      safeSecretEqual(normId, SUPER_ADMIN_CREDENTIALS.userId.toLowerCase()) &&
      safeSecretEqual(normPass, SUPER_ADMIN_CREDENTIALS.password)
    ) {
      clearAuthFailures(rateKey);
      return res.json({ authorized: true, userId: SUPER_ADMIN_CREDENTIALS.userId });
    }
    recordAuthFailure(rateKey);
    return res.status(401).json({
      authorized: false,
      error: 'Invalid Super Admin User ID or Password.',
    });
  });

  app.post('/api/auth/verify-user-email', (req, res) => {
    const { userId, code } = req.body || {};
    const user = db.masters.users.find((u) => u.id === userId || u.userId === userId);
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }
    const isAdmin = verifySuperAdmin(req.headers, req.body);
    if (!isAdmin) {
      const provided = String(code || '').trim();
      if (
        !user.confirmationCode ||
        !provided ||
        !safeSecretEqual(provided, user.confirmationCode)
      ) {
        return res.status(400).json({ error: 'Invalid email confirmation code.' });
      }
    } else if (user.confirmationCode && code && !safeSecretEqual(String(code).trim(), user.confirmationCode)) {
      return res.status(400).json({ error: 'Invalid email confirmation code.' });
    }
    user.emailVerified = true;
    user.confirmationCode = undefined;
    broadcastState(`Email verified for ${user.name}`, user.name);
    return res.json({ verified: true, user });
  });

  // Inventory CRUD (Add & Delete protected by Super Admin ID & Password)
  app.post('/api/inventory', (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({ error: 'Super Admin User ID & Password required to add hoarding inventory.' });
    }
    const siteData = req.body.site as Partial<InventorySite>;
    if (!siteData?.code || !siteData?.location) {
      return res.status(400).json({ error: 'Site Code and Location are required.' });
    }
    const widthFt = Number(siteData.widthFt || 0);
    const heightFt = Number(siteData.heightFt || 0);
    const totalSqFt = Number(siteData.totalSqFt || widthFt * heightFt);
    const now = new Date().toISOString();
    const isHired = String(siteData.ownership || '').toUpperCase() === 'HIRED';
    const hiredAgencyName = isHired ? String(siteData.hiredAgencyName || '').trim() : '';
    if (isHired && hiredAgencyName) {
      if (!db.masters.hiredAgencies) db.masters.hiredAgencies = [];
      if (!db.masters.hiredAgencies.includes(hiredAgencyName)) {
        db.masters.hiredAgencies.push(hiredAgencyName);
      }
      if (!db.masters.hiredAgencyRecords) db.masters.hiredAgencyRecords = [];
      if (
        !db.masters.hiredAgencyRecords.some(
          (a) => a.name.toLowerCase() === hiredAgencyName.toLowerCase()
        )
      ) {
        db.masters.hiredAgencyRecords.push({
          id: `hag-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: hiredAgencyName,
        });
      }
    }
    const inventoryStatus =
      String(siteData.inventoryStatus || 'Active') === 'Inactive'
        ? 'Inactive'
        : 'Active';
    const inactiveReason =
      inventoryStatus === 'Inactive'
        ? String(siteData.inactiveReason || '').trim()
        : '';
    if (inventoryStatus === 'Inactive' && inactiveReason) {
      if (!db.masters.inactiveReasons) db.masters.inactiveReasons = [];
      if (!db.masters.inactiveReasons.includes(inactiveReason)) {
        db.masters.inactiveReasons.push(inactiveReason);
      }
    }
    const photoKeys: (keyof InventorySite['photos'])[] = [
      'gpsShortView',
      'gpsLongView',
      'normalShortView',
      'normalLongView',
      'paperDatedPhoto',
    ];
    const cleanPhotos: InventorySite['photos'] = {
      gpsShortView: '',
      gpsLongView: '',
      normalShortView: '',
      normalLongView: '',
      paperDatedPhoto: '',
    };
    const cleanPhotoDates: Partial<Record<keyof InventorySite['photos'], string>> = {};
    const cleanPhotoDateFrozen: Partial<Record<keyof InventorySite['photos'], boolean>> = {};
    for (const key of photoKeys) {
      const rawUrl = String(siteData.photos?.[key] || '').trim();
      cleanPhotos[key] = rawUrl.startsWith('/src/assets/images/') ? '' : rawUrl;
      const rawDate = String(siteData.photoDates?.[key] || '').trim();
      if (/^(19|20)\d{2}-\d{2}-\d{2}$/.test(rawDate)) {
        cleanPhotoDates[key] = rawDate;
      }
      if (siteData.photoDateFrozen?.[key] && (cleanPhotoDates[key] || cleanPhotos[key])) {
        cleanPhotoDateFrozen[key] = true;
      }
    }
    const newSite: InventorySite = {
      id: `site-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code: String(siteData.code).trim(),
      location: String(siteData.location).trim(),
      facingDirection: String(siteData.facingDirection || 'Main Road Facing'),
      state: String(siteData.state || 'Assam'),
      zone: String(siteData.zone || 'Guwahati'),
      mediaType: String(siteData.mediaType || 'Hoarding'),
      type: String(siteData.type || 'Frontlit'),
      status:
        inventoryStatus === 'Inactive'
          ? 'Blocked'
          : (siteData.status as InventorySite['status']) || 'Available',
      inventoryStatus,
      inactiveReason: inventoryStatus === 'Inactive' ? inactiveReason : undefined,
      dateOfErection: siteData.dateOfErection
        ? String(siteData.dateOfErection).trim()
        : undefined,
      widthFt,
      heightFt,
      totalSqFt,
      position: (siteData.position as InventorySite['position']) || 'Rooftop',
      ownership: String(siteData.ownership || 'BNAS'),
      lat: Number(siteData.lat || 26.1445),
      lng: Number(siteData.lng || 91.7362),
      landlordId: isHired ? null : siteData.landlordId || null,
      landlordName: isHired ? 'N/A' : String(siteData.landlordName || 'Unassigned'),
      hiredAgencyName: isHired ? hiredAgencyName : undefined,
      photos: cleanPhotos,
      photoDates: cleanPhotoDates,
      photoDateFrozen: cleanPhotoDateFrozen,
      defaultRatePerSqFt: Number(siteData.defaultRatePerSqFt || 85),
      createdAt: now,
      updatedAt: now,
    };
    db.inventory.unshift(newSite);
    broadcastState(`Added site ${newSite.code}`, 'Super Admin');
    return res.json(newSite);
  });

  app.post('/api/inventory/bulk-import', (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({ error: 'Super Admin User ID & Password required to import inventory.' });
    }
    const sites = Array.isArray(req.body.sites) ? req.body.sites : [];
    const now = new Date().toISOString();
    let added = 0;
    for (const raw of sites) {
      if (!raw.code || !raw.location) continue;
      const exists = db.inventory.some(
        (s) => s.code.toLowerCase() === String(raw.code).trim().toLowerCase()
      );
      if (exists) continue;
      const widthFt = Number(raw.widthFt || 30);
      const heightFt = Number(raw.heightFt || 20);
      const ownership = String(raw.ownership || 'BNAS').toUpperCase();
      const isHired = ownership === 'HIRED';
      const hiredAgencyName = isHired ? String(raw.hiredAgencyName || '').trim() : '';
      if (isHired && hiredAgencyName) {
        if (!db.masters.hiredAgencies) db.masters.hiredAgencies = [];
        if (!db.masters.hiredAgencies.includes(hiredAgencyName)) {
          db.masters.hiredAgencies.push(hiredAgencyName);
        }
        if (!db.masters.hiredAgencyRecords) db.masters.hiredAgencyRecords = [];
        if (
          !db.masters.hiredAgencyRecords.some(
            (a) => a.name.toLowerCase() === hiredAgencyName.toLowerCase()
          )
        ) {
          db.masters.hiredAgencyRecords.push({
            id: `hag-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            name: hiredAgencyName,
          });
        }
      }
      const bulkInvStatus =
        String(raw.inventoryStatus || 'Active') === 'Inactive' ? 'Inactive' : 'Active';
      const bulkInactiveReason =
        bulkInvStatus === 'Inactive' ? String(raw.inactiveReason || '').trim() : '';
      if (bulkInvStatus === 'Inactive' && bulkInactiveReason) {
        if (!db.masters.inactiveReasons) db.masters.inactiveReasons = [];
        if (!db.masters.inactiveReasons.includes(bulkInactiveReason)) {
          db.masters.inactiveReasons.push(bulkInactiveReason);
        }
      }
      db.inventory.unshift({
        id: `site-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code: String(raw.code).trim(),
        location: String(raw.location).trim(),
        facingDirection: String(raw.facingDirection || 'Main Traffic'),
        state: String(raw.state || 'Assam'),
        zone: String(raw.zone || 'Guwahati'),
        mediaType: String(raw.mediaType || 'Hoarding'),
        type: String(raw.type || 'Frontlit'),
        status: bulkInvStatus === 'Inactive' ? 'Blocked' : raw.status || 'Available',
        inventoryStatus: bulkInvStatus,
        inactiveReason: bulkInvStatus === 'Inactive' ? bulkInactiveReason : undefined,
        dateOfErection: raw.dateOfErection ? String(raw.dateOfErection).trim() : undefined,
        widthFt,
        heightFt,
        totalSqFt: Number(raw.totalSqFt || widthFt * heightFt),
        position: raw.position === 'Ground' ? 'Ground' : 'Rooftop',
        ownership,
        lat: Number(raw.lat || 26.15),
        lng: Number(raw.lng || 91.75),
        landlordId: isHired ? null : raw.landlordId || null,
        landlordName: isHired ? 'N/A' : String(raw.landlordName || 'Unassigned'),
        hiredAgencyName: isHired ? hiredAgencyName : undefined,
        photos: {
          gpsShortView: '',
          gpsLongView: '',
          normalShortView: '',
          normalLongView: '',
          paperDatedPhoto: '',
        },
        photoDates: {},
        photoDateFrozen: {},
        defaultRatePerSqFt: Number(raw.defaultRatePerSqFt || 85),
        createdAt: now,
        updatedAt: now,
      });
      added += 1;
    }
    broadcastState(`Imported ${added} sites from Excel`, 'Super Admin');
    return res.json({ imported: added });
  });

  app.put('/api/inventory/:id', (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({ error: 'Super Admin User ID & Password required to modify hoarding inventory.' });
    }
    const existing = db.inventory.find((s) => s.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Hoarding site not found.' });
    }
    const siteData = req.body.site as Partial<InventorySite>;
    if (!siteData?.code || !siteData?.location) {
      return res.status(400).json({ error: 'Site Code and Location are required.' });
    }
    const trimmedCode = String(siteData.code).trim();
    const duplicate = db.inventory.some(
      (s) => s.id !== existing.id && s.code.toLowerCase() === trimmedCode.toLowerCase()
    );
    if (duplicate) {
      return res.status(400).json({ error: `Another hoarding site already uses code "${trimmedCode}".` });
    }
    const widthFt = Number(siteData.widthFt ?? existing.widthFt);
    const heightFt = Number(siteData.heightFt ?? existing.heightFt);
    const totalSqFt = Number(siteData.totalSqFt || widthFt * heightFt);
    const ownership = String(siteData.ownership || existing.ownership);
    const isHired = ownership.toUpperCase() === 'HIRED';
    const hiredAgencyName = isHired ? String(siteData.hiredAgencyName || '').trim() : '';

    if (isHired && hiredAgencyName) {
      if (!db.masters.hiredAgencies) db.masters.hiredAgencies = [];
      if (!db.masters.hiredAgencies.includes(hiredAgencyName)) {
        db.masters.hiredAgencies.push(hiredAgencyName);
      }
      if (!db.masters.hiredAgencyRecords) db.masters.hiredAgencyRecords = [];
      if (
        !db.masters.hiredAgencyRecords.some(
          (a) => a.name.toLowerCase() === hiredAgencyName.toLowerCase()
        )
      ) {
        db.masters.hiredAgencyRecords.push({
          id: `hag-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: hiredAgencyName,
        });
      }
    }

    const inventoryStatus =
      String(siteData.inventoryStatus ?? existing.inventoryStatus ?? 'Active') === 'Inactive'
        ? 'Inactive'
        : 'Active';
    const inactiveReason =
      inventoryStatus === 'Inactive'
        ? String(siteData.inactiveReason ?? existing.inactiveReason ?? '').trim()
        : '';

    if (inventoryStatus === 'Inactive' && inactiveReason) {
      if (!db.masters.inactiveReasons) db.masters.inactiveReasons = [];
      if (!db.masters.inactiveReasons.includes(inactiveReason)) {
        db.masters.inactiveReasons.push(inactiveReason);
      }
    }

    const updated: InventorySite = {
      ...existing,
      code: trimmedCode,
      location: String(siteData.location).trim(),
      facingDirection: String(siteData.facingDirection ?? existing.facingDirection),
      state: String(siteData.state || existing.state),
      zone: String(siteData.zone || existing.zone),
      mediaType: String(siteData.mediaType || existing.mediaType),
      type: String(siteData.type || existing.type),
      status:
        inventoryStatus === 'Inactive'
          ? 'Blocked'
          : (siteData.status as InventorySite['status']) ||
            (existing.status === 'Blocked' ? 'Available' : existing.status),
      inventoryStatus,
      inactiveReason: inventoryStatus === 'Inactive' ? inactiveReason : undefined,
      dateOfErection:
        siteData.dateOfErection !== undefined
          ? String(siteData.dateOfErection || '').trim() || undefined
          : existing.dateOfErection,
      widthFt,
      heightFt,
      totalSqFt,
      position: (siteData.position as InventorySite['position']) || existing.position,
      ownership,
      lat: Number(siteData.lat ?? existing.lat),
      lng: Number(siteData.lng ?? existing.lng),
      landlordId: isHired ? null : siteData.landlordId ?? existing.landlordId ?? null,
      landlordName: isHired
        ? 'N/A'
        : String(siteData.landlordName || existing.landlordName || 'Unassigned'),
      hiredAgencyName: isHired ? hiredAgencyName : undefined,
      photos: (() => {
        const photoKeys: (keyof InventorySite['photos'])[] = [
          'gpsShortView',
          'gpsLongView',
          'normalShortView',
          'normalLongView',
          'paperDatedPhoto',
        ];
        const source = siteData.photos || existing.photos;
        const clean: InventorySite['photos'] = {
          gpsShortView: '',
          gpsLongView: '',
          normalShortView: '',
          normalLongView: '',
          paperDatedPhoto: '',
        };
        for (const key of photoKeys) {
          const val = String(source?.[key] || '').trim();
          clean[key] = val.startsWith('/src/assets/images/') ? '' : val;
        }
        return clean;
      })(),
      photoDates: (() => {
        const photoKeys: (keyof InventorySite['photos'])[] = [
          'gpsShortView',
          'gpsLongView',
          'normalShortView',
          'normalLongView',
          'paperDatedPhoto',
        ];
        const source =
          siteData.photoDates !== undefined ? siteData.photoDates : existing.photoDates || {};
        const clean: Partial<Record<keyof InventorySite['photos'], string>> = {};
        for (const key of photoKeys) {
          const val = String(source?.[key] || '').trim();
          if (/^(19|20)\d{2}-\d{2}-\d{2}$/.test(val)) {
            clean[key] = val;
          }
        }
        return clean;
      })(),
      photoDateFrozen: (() => {
        const photoKeys: (keyof InventorySite['photos'])[] = [
          'gpsShortView',
          'gpsLongView',
          'normalShortView',
          'normalLongView',
          'paperDatedPhoto',
        ];
        const source =
          siteData.photoDateFrozen !== undefined
            ? siteData.photoDateFrozen
            : existing.photoDateFrozen || {};
        const nextPhotos = siteData.photos || existing.photos;
        const nextDates =
          siteData.photoDates !== undefined ? siteData.photoDates : existing.photoDates || {};
        const clean: Partial<Record<keyof InventorySite['photos'], boolean>> = {};
        for (const key of photoKeys) {
          const rawUrl = String(nextPhotos?.[key] || '').trim();
          const hasPhoto = Boolean(rawUrl && !rawUrl.startsWith('/src/assets/images/'));
          const hasDate = /^(19|20)\d{2}-\d{2}-\d{2}$/.test(String(nextDates?.[key] || '').trim());
          if (source?.[key] && (hasPhoto || hasDate)) {
            clean[key] = true;
          }
        }
        return clean;
      })(),
      defaultRatePerSqFt: Number(siteData.defaultRatePerSqFt ?? existing.defaultRatePerSqFt),
      updatedAt: new Date().toISOString(),
    };

    db.inventory = db.inventory.map((s) => (s.id === existing.id ? updated : s));
    broadcastState(`Modified site ${updated.code}`, 'Super Admin');
    return res.json(updated);
  });

  app.delete('/api/inventory/:id', (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({ error: 'Super Admin User ID & Password required to delete inventory.' });
    }
    const target = db.inventory.find((s) => s.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Site not found.' });
    db.inventory = db.inventory.filter((s) => s.id !== req.params.id);
    broadcastState(`Deleted site ${target.code}`, 'Super Admin');
    return res.json({ deleted: true });
  });

  app.patch('/api/inventory/:id/status', (req, res) => {
    const site = db.inventory.find((s) => s.id === req.params.id);
    if (!site) return res.status(404).json({ error: 'Site not found.' });
    site.status = req.body.status || site.status;
    site.updatedAt = new Date().toISOString();
    broadcastState(`Updated status for ${site.code} to ${site.status}`, req.body.actor || 'Team');
    return res.json(site);
  });

  // Masters mutations
  app.post('/api/masters/:kind', (req, res) => {
    const { kind } = req.params;
    const payload =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
    const id = `${kind.slice(0, 3)}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

    switch (kind) {
      case 'clients':
        db.masters.clients.push({
          ...(payload as unknown as Omit<AppDatabaseState['masters']['clients'][number], 'id'>),
          id,
          name: String(payload.name || '').trim(),
          openingBalanceAsOn010426: Number(payload.openingBalanceAsOn010426 || 0),
          openingBalanceDate:
            typeof payload.openingBalanceDate === 'string' && payload.openingBalanceDate.trim()
              ? payload.openingBalanceDate.trim()
              : '2026-04-01',
        });
        break;
      case 'campaigns':
        db.masters.campaigns.push({
          ...(payload as unknown as Omit<AppDatabaseState['masters']['campaigns'][number], 'id'>),
          id,
        });
        break;
      case 'landlords':
        db.masters.landlords.push({
          id,
          name: String(payload.name || '').trim(),
          officeFileNo: String(payload.officeFileNo || '').trim(),
          contactNo: String(payload.contactNo || '').trim(),
          email: payload.email ? String(payload.email).trim() : undefined,
          address: payload.address ? String(payload.address).trim() : undefined,
        });
        break;
      case 'workers':
        db.masters.workers.push({
          ...(payload as unknown as Omit<AppDatabaseState['masters']['workers'][number], 'id'>),
          id,
        });
        break;
      case 'revenueHeads': {
        const name = String(payload.name || '').trim();
        if (!name) return res.status(400).json({ error: 'Name is required.' });
        if (!db.masters.revenueHeads.includes(name)) db.masters.revenueHeads.push(name);
        break;
      }
      case 'ownerships': {
        const name = String(payload.name || '').trim();
        if (!name) return res.status(400).json({ error: 'Name is required.' });
        if (!db.masters.ownerships.includes(name)) db.masters.ownerships.push(name);
        break;
      }
      case 'hiredAgencies': {
        const agencyName = String(payload.name || '').trim();
        if (!agencyName) break;
        if (!db.masters.hiredAgencies) db.masters.hiredAgencies = [];
        if (!db.masters.hiredAgencies.includes(agencyName)) {
          db.masters.hiredAgencies.push(agencyName);
        }
        if (!db.masters.hiredAgencyRecords) db.masters.hiredAgencyRecords = [];
        if (
          !db.masters.hiredAgencyRecords.some(
            (a) => a.name.toLowerCase() === agencyName.toLowerCase()
          )
        ) {
          db.masters.hiredAgencyRecords.push({
            id,
            name: agencyName,
            contactNo: String(payload.contactNo || '').trim(),
            gstNo: String(payload.gstNo || '').trim(),
            address: String(payload.address || '').trim(),
          });
        }
        break;
      }
      case 'states': {
        const stateName = String(payload.name || '').trim();
        if (!isSafeObjectKey(stateName)) {
          return res.status(400).json({ error: 'Valid state name is required.' });
        }
        if (!db.masters.states.includes(stateName)) {
          db.masters.states.push(stateName);
          if (!Object.prototype.hasOwnProperty.call(db.masters.zonesByState, stateName)) {
            db.masters.zonesByState[stateName] = [];
          }
        }
        break;
      }
      case 'zones': {
        const stateName = String(payload.state || '').trim();
        const zoneName = String(payload.zone || '').trim();
        if (!isSafeObjectKey(stateName) || !zoneName) {
          return res.status(400).json({ error: 'Valid state and zone names are required.' });
        }
        if (!Object.prototype.hasOwnProperty.call(db.masters.zonesByState, stateName)) {
          db.masters.zonesByState[stateName] = [];
        }
        if (!db.masters.zonesByState[stateName].includes(zoneName)) {
          db.masters.zonesByState[stateName].push(zoneName);
        }
        break;
      }
      case 'mediaTypes': {
        const name = String(payload.name || '').trim();
        if (!name) return res.status(400).json({ error: 'Name is required.' });
        if (!db.masters.mediaTypes.includes(name)) db.masters.mediaTypes.push(name);
        break;
      }
      case 'expenseHeads': {
        const name = String(payload.name || '').trim();
        if (!name) return res.status(400).json({ error: 'Name is required.' });
        if (!db.masters.expenseHeads.includes(name)) db.masters.expenseHeads.push(name);
        break;
      }
      case 'voucherExpenseHeads': {
        const headName = String(payload.name || '').trim();
        if (!headName) break;
        if (!Array.isArray(db.masters.voucherExpenseHeads)) {
          db.masters.voucherExpenseHeads = [];
        }
        const exists = db.masters.voucherExpenseHeads.some(
          (h) => h.toLowerCase() === headName.toLowerCase()
        );
        if (!exists) {
          db.masters.voucherExpenseHeads.push(headName);
        }
        break;
      }
      case 'poPurposes': {
        const purposeName = String(payload.name || '').trim();
        if (!purposeName) break;
        if (!Array.isArray(db.masters.poPurposes)) {
          db.masters.poPurposes = createInitialDatabase().masters.poPurposes || [];
        }
        const exists = db.masters.poPurposes.some(
          (p) => p.toLowerCase() === purposeName.toLowerCase()
        );
        if (!exists) {
          db.masters.poPurposes.push(purposeName);
        }
        break;
      }
      case 'inactiveReasons': {
        const reason = String(payload.name || '').trim();
        if (!reason) break;
        if (!db.masters.inactiveReasons) db.masters.inactiveReasons = [];
        if (!db.masters.inactiveReasons.includes(reason)) {
          db.masters.inactiveReasons.push(reason);
        }
        break;
      }
      case 'users': {
        if (!verifySuperAdmin(req.headers, req.body)) {
          return res
            .status(403)
            .json({ error: 'Super Admin authorisation required to create user accounts.' });
        }
        const userEmail = String(payload.email || payload.userId || '').trim();
        const userName = String(payload.name || '').trim();
        if (!userEmail || !userName) {
          return res.status(400).json({ error: 'Full Name and Work Email / User ID are required.' });
        }
        const initialPassword =
          typeof payload.password === 'string' ? payload.password.trim() : '';
        if (initialPassword && (initialPassword.length < 6 || initialPassword.length > 128)) {
          return res
            .status(400)
            .json({ error: 'Initial password must be between 6 and 128 characters.' });
        }
        const duplicate = (db.masters.users || []).some(
          (u) =>
            u.userId.trim().toLowerCase() === userEmail.toLowerCase() ||
            u.email.trim().toLowerCase() === userEmail.toLowerCase()
        );
        if (duplicate) {
          return res.status(400).json({ error: 'A user with this User ID / Email already exists.' });
        }
        const confirmationCode = String(Math.floor(100000 + Math.random() * 900000));
        const allowedDepts: Department[] = ['Management', 'Marketing', 'Operations', 'Finance', 'HR'];
        const allowedRoles: Array<'Super Admin' | 'Department Lead' | 'Executive'> = [
          'Super Admin',
          'Department Lead',
          'Executive',
        ];
        const safeDept = allowedDepts.includes(payload.department as Department)
          ? (payload.department as Department)
          : 'Marketing';
        const safeRole = allowedRoles.includes(
          payload.role as 'Super Admin' | 'Department Lead' | 'Executive'
        )
          ? (payload.role as 'Super Admin' | 'Department Lead' | 'Executive')
          : 'Executive';
        db.masters.users.push({
          id,
          userId: userEmail,
          name: userName,
          email: userEmail,
          department: safeDept,
          role: safeRole,
          emailVerified: false,
          confirmationCode,
          createdAt: new Date().toISOString(),
        });
        if (initialPassword) {
          const authStore = loadAuthStore();
          authStore.passwordHashes[userEmail.toLowerCase()] = hashPassword(initialPassword);
          assertAuthStoreSaved(authStore);
        }
        break;
      }
      default:
        return res.status(400).json({ error: `Unknown master type: ${kind}` });
    }
    broadcastState(`Updated ${kind} master`, String(payload.actor || 'Admin'));
    return res.json({ ok: true, masters: db.masters });
  });

  app.delete('/api/masters/voucherExpenseHeads', (req, res) => {
    const headName = String(req.body?.name || '').trim();
    if (!headName) {
      return res.status(400).json({ error: 'Expense head name is required.' });
    }
    const current = db.masters.voucherExpenseHeads || [];
    db.masters.voucherExpenseHeads = current.filter((h) => h !== headName);
    broadcastState(`Removed voucher expense head "${headName}"`, req.body?.actor || 'Admin');
    return res.json({ ok: true, masters: db.masters });
  });

  app.delete('/api/masters/poPurposes', (req, res) => {
    const purposeName = String(req.body?.name || '').trim();
    if (!purposeName) {
      return res.status(400).json({ error: 'PO Purpose name is required.' });
    }
    const current = db.masters.poPurposes || [];
    db.masters.poPurposes = current.filter((p) => p !== purposeName);
    broadcastState(`Removed PO purpose "${purposeName}"`, req.body?.actor || 'Admin');
    return res.json({ ok: true, masters: db.masters });
  });

  app.delete('/api/masters/users/:id', (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res
        .status(403)
        .json({ error: 'Super Admin authorisation required to delete user accounts.' });
    }
    const targetId = String(req.params.id || '').trim();
    const idx = (db.masters.users || []).findIndex(
      (u) => u.id === targetId || u.userId.trim().toLowerCase() === targetId.toLowerCase()
    );
    if (idx === -1) {
      return res.status(404).json({ error: 'User account not found.' });
    }
    const [removed] = db.masters.users.splice(idx, 1);
    const authStore = loadAuthStore();
    const keysToDelete = new Set(
      [removed.userId, removed.email]
        .filter(Boolean)
        .map((k) => String(k).trim().toLowerCase())
    );
    for (const k of keysToDelete) {
      delete authStore.passwordHashes[k];
      delete authStore.twoFactorByUser[k];
    }
    assertAuthStoreSaved(authStore);
    broadcastState(`Deleted user account ${removed.userId}`, 'Super Admin');
    return res.json({ ok: true, masters: db.masters });
  });

  app.delete('/api/masters/:kind/:id', (req, res) => {
    const { kind, id } = req.params;
    const actor = String(req.body?.actor || 'Admin').trim() || 'Admin';
    switch (kind) {
      case 'clients': {
        const before = db.masters.clients.length;
        db.masters.clients = db.masters.clients.filter((c) => c.id !== id);
        if (db.masters.clients.length === before) {
          return res.status(404).json({ error: 'Client not found.' });
        }
        break;
      }
      case 'campaigns': {
        const before = db.masters.campaigns.length;
        db.masters.campaigns = db.masters.campaigns.filter((c) => c.id !== id);
        if (db.masters.campaigns.length === before) {
          return res.status(404).json({ error: 'Campaign not found.' });
        }
        break;
      }
      case 'landlords': {
        const before = db.masters.landlords.length;
        db.masters.landlords = db.masters.landlords.filter((l) => l.id !== id);
        if (db.masters.landlords.length === before) {
          return res.status(404).json({ error: 'Landlord not found.' });
        }
        break;
      }
      case 'workers': {
        const before = db.masters.workers.length;
        db.masters.workers = db.masters.workers.filter((w) => w.id !== id);
        if (db.masters.workers.length === before) {
          return res.status(404).json({ error: 'Worker not found.' });
        }
        break;
      }
      case 'hiredAgencies': {
        const rec = (db.masters.hiredAgencyRecords || []).find((a) => a.id === id);
        if (!rec) {
          return res.status(404).json({ error: 'Hired Agency not found.' });
        }
        db.masters.hiredAgencyRecords = (db.masters.hiredAgencyRecords || []).filter(
          (a) => a.id !== id
        );
        db.masters.hiredAgencies = (db.masters.hiredAgencies || []).filter(
          (n) => n.toLowerCase() !== rec.name.toLowerCase()
        );
        break;
      }
      default:
        return res.status(400).json({ error: `Cannot delete item from master "${kind}".` });
    }
    broadcastState(`Deleted entry from ${kind} master`, actor);
    return res.json({ ok: true, masters: db.masters });
  });

  app.delete('/api/masters/:kind', (req, res) => {
    const { kind } = req.params;
    const itemName = String(req.body?.name || '').trim();
    const actor = String(req.body?.actor || 'Admin').trim() || 'Admin';
    if (!itemName) {
      return res.status(400).json({ error: 'Item name is required.' });
    }
    switch (kind) {
      case 'revenueHeads':
        db.masters.revenueHeads = db.masters.revenueHeads.filter((x) => x !== itemName);
        break;
      case 'ownerships':
        db.masters.ownerships = db.masters.ownerships.filter((x) => x !== itemName);
        break;
      case 'mediaTypes':
        db.masters.mediaTypes = db.masters.mediaTypes.filter((x) => x !== itemName);
        break;
      case 'expenseHeads':
        db.masters.expenseHeads = db.masters.expenseHeads.filter((x) => x !== itemName);
        break;
      case 'inactiveReasons':
        db.masters.inactiveReasons = (db.masters.inactiveReasons || []).filter(
          (x) => x !== itemName
        );
        break;
      case 'states':
        db.masters.states = db.masters.states.filter((x) => x !== itemName);
        delete db.masters.zonesByState[itemName];
        break;
      case 'zones': {
        const st = String(req.body?.state || '').trim();
        if (st && Array.isArray(db.masters.zonesByState[st])) {
          db.masters.zonesByState[st] = db.masters.zonesByState[st].filter((z) => z !== itemName);
        }
        break;
      }
      default:
        return res.status(400).json({ error: `Cannot remove item from "${kind}".` });
    }
    broadcastState(`Removed "${itemName}" from ${kind}`, actor);
    return res.json({ ok: true, masters: db.masters });
  });

  app.post('/api/system/reset-fresh', (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: 'Super Admin authorisation required to wipe all data and start fresh.',
      });
    }
    const freshDb = createInitialDatabase();
    for (const key of Object.keys(db) as (keyof AppDatabaseState)[]) {
      (db as unknown as Record<string, unknown>)[key] = freshDb[key];
    }
    assertAuthStoreSaved({ passwordHashes: {}, twoFactorByUser: {} });
    broadcastState('Reset all users and data to fresh empty state', 'Super Admin');
    return res.json({ ok: true, state: db });
  });

  // Super Admin Only: Set, modify, lock, or unlock a client's Opening Balance with Opening Balance Date
  app.patch('/api/masters/clients/:id/opening-balance', (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: 'Super Admin authentication is required to modify or lock client Opening Balance.',
      });
    }
    const { id } = req.params;
    const client = db.masters.clients.find((c) => c.id === id);
    if (!client) {
      return res.status(404).json({ error: 'Client not found.' });
    }
    const actor = String(req.body?.actor || 'Super Admin').trim() || 'Super Admin';
    const nowIso = new Date().toISOString();

    if (req.body?.lockOnly === true) {
      const nextLocked = req.body?.lock !== false;
      client.openingBalanceLocked = nextLocked;
      if (nextLocked) {
        client.openingBalanceLockedBy = actor;
        client.openingBalanceLockedAt = nowIso;
      }
      broadcastState(
        `${nextLocked ? 'Locked' : 'Unlocked'} Opening Balance for ${client.name}`,
        actor
      );
      return res.json({ ok: true, client });
    }

    const rawAmount = req.body?.openingBalance;
    const openingBalance = Number(rawAmount);
    if (rawAmount === '' || rawAmount === null || rawAmount === undefined || !Number.isFinite(openingBalance)) {
      return res.status(400).json({ error: 'Valid numeric Opening Balance amount is required.' });
    }
    const openingBalanceDate = String(req.body?.openingBalanceDate || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(openingBalanceDate)) {
      return res.status(400).json({ error: 'Valid Opening Balance Date (YYYY-MM-DD) is required.' });
    }
    const shouldLock = req.body?.lock !== false;
    client.openingBalanceAsOn010426 = Math.round(openingBalance * 100) / 100;
    client.openingBalanceDate = openingBalanceDate;
    client.openingBalanceLocked = shouldLock;
    if (shouldLock) {
      client.openingBalanceLockedBy = actor;
      client.openingBalanceLockedAt = nowIso;
    }
    client.openingBalanceUpdatedBy = actor;
    client.openingBalanceUpdatedAt = nowIso;

    broadcastState(
      `Updated & ${shouldLock ? 'locked' : 'unlocked'} Opening Balance for ${client.name} to Rs ${client.openingBalanceAsOn010426.toLocaleString('en-IN')} as on ${openingBalanceDate}`,
      actor
    );
    return res.json({ ok: true, client });
  });

  app.put('/api/masters/landlords/:id', (req, res) => {
    const { id } = req.params;
    const landlord = db.masters.landlords.find((l) => l.id === id);
    if (!landlord) {
      return res.status(404).json({ error: 'Landlord not found.' });
    }
    const payload = req.body || {};
    if (payload.name !== undefined) {
      const nextName = String(payload.name).trim();
      if (nextName) landlord.name = nextName;
    }
    if (payload.officeFileNo !== undefined) {
      landlord.officeFileNo = String(payload.officeFileNo).trim();
    }
    if (payload.contactNo !== undefined) {
      landlord.contactNo = String(payload.contactNo).trim();
    }
    if (payload.email !== undefined) {
      landlord.email = String(payload.email).trim() || undefined;
    }
    if (payload.address !== undefined) {
      landlord.address = String(payload.address).trim() || undefined;
    }
    for (const site of db.inventory) {
      if (site.landlordId === landlord.id) {
        site.landlordName = landlord.name;
      }
    }
    broadcastState(`Updated landlord ${landlord.name}`, payload.actor || 'Admin');
    return res.json({ ok: true, landlord, masters: db.masters });
  });

  // Bookings & Proposals (Marketing -> Operations & Finance)
  app.post('/api/bookings', (req, res) => {
    const data = req.body as Partial<BookingRecord>;
    const isProposal = data.sourceType === 'Proposal';
    const seq = db.bookings.length + 101;
    const booking: BookingRecord = {
      id: `bkg-${Date.now()}`,
      bookingNo: isProposal ? `BNAS-PR-2026-${seq}` : `BNAS-BK-2026-${seq}`,
      sourceType: isProposal ? 'Proposal' : 'Booking',
      clientId: String(data.clientId || ''),
      clientName: String(data.clientName || ''),
      campaignId: String(data.campaignId || ''),
      campaignName: String(data.campaignName || ''),
      lineItems: Array.isArray(data.lineItems)
        ? data.lineItems.map((li) => {
            const site = db.inventory.find((s) => s.id === li.siteId);
            const isHired = (site?.ownership || '').toUpperCase() === 'HIRED';
            const opt =
              li.mountingOption === 'Mounting by Client'
                ? 'Mounting by Client'
                : li.mountingOption === 'Mounting Not Applicable'
                ? 'Mounting Not Applicable'
                : li.mountingOption === 'Flex Printing'
                ? 'Flex Printing'
                : 'Mounting Execution';
            const isFlexPrint =
              opt === 'Flex Printing' || li.revenueHead === '2. Flex Printing';
            return {
              ...li,
              mountingOption: opt,
              hiredPoRate:
                isHired && Number(li.hiredPoRate) > 0
                  ? Number(li.hiredPoRate)
                  : undefined,
              flexPrintPoRate:
                isFlexPrint && Number(li.flexPrintPoRate) > 0
                  ? Number(li.flexPrintPoRate)
                  : undefined,
            };
          })
        : [],
      applyGst18: Boolean(data.applyGst18 ?? true),
      subtotal: Number(data.subtotal || 0),
      gstAmount: Number(data.gstAmount || 0),
      totalAmount: Number(data.totalAmount || 0),
      status: data.status === 'Confirmed' ? 'Confirmed' : 'Draft',
      billingMode: data.billingMode || 'PO by Client',
      attachedDetailsName: data.attachedDetailsName,
      attachedDetailsDataUrl: data.attachedDetailsDataUrl,
      billingAdviceNotes: String(data.billingAdviceNotes || ''),
      billingStatus: 'Pending Billing',
      remarks: String(data.remarks || ''),
      createdAt: new Date().toISOString(),
      createdBy: String(data.createdBy || 'Marketing User'),
    };

    if (booking.status === 'Confirmed') {
      for (const li of booking.lineItems) {
        if (li.revenueHead === '1. Display') {
          const site = db.inventory.find((s) => s.id === li.siteId);
          if (site) site.status = 'Booked';
        }
      }
    }

    db.bookings.unshift(booking);
    broadcastState(
      `${booking.sourceType} ${booking.bookingNo} ${booking.status}`,
      booking.createdBy
    );
    return res.json(booking);
  });

  app.put('/api/bookings/:id', (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: 'Super Admin authorisation is required to modify confirmed bookings/proposals with date.',
      });
    }
    const idx = db.bookings.findIndex((b) => b.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Booking not found.' });

    const existing = db.bookings[idx];
    const updated: BookingRecord = {
      ...existing,
      ...req.body.booking,
      id: existing.id,
      modifiedDate: req.body.modifiedDate || new Date().toISOString().slice(0, 10),
      modifiedBy: req.body.modifiedBy || 'Super Admin',
    };
    db.bookings[idx] = updated;
    for (const li of updated.lineItems || []) {
      const site = db.inventory.find((s) => s.id === li.siteId);
      const isHired = (site?.ownership || '').toUpperCase() === 'HIRED';
      const opt =
        li.mountingOption === 'Mounting by Client'
          ? 'Mounting by Client'
          : li.mountingOption === 'Mounting Not Applicable'
          ? 'Mounting Not Applicable'
          : li.mountingOption === 'Flex Printing'
          ? 'Flex Printing'
          : 'Mounting Execution';
      const isFlexPrint =
        opt === 'Flex Printing' || li.revenueHead === '2. Flex Printing';
      li.mountingOption = opt;
      li.hiredPoRate =
        isHired && Number(li.hiredPoRate) > 0 ? Number(li.hiredPoRate) : undefined;
      li.flexPrintPoRate =
        isFlexPrint && Number(li.flexPrintPoRate) > 0
          ? Number(li.flexPrintPoRate)
          : undefined;
      const linkedJob = db.mountingJobs.find(
        (j) => j.bookingId === updated.id && j.lineItemId === li.id
      );
      if (linkedJob) {
        linkedJob.mountingOption = opt;
        if (opt === 'Mounting by Client' || opt === 'Mounting Not Applicable') {
          linkedJob.workerId = undefined;
          linkedJob.workerName = undefined;
          linkedJob.ratePerSqFt = undefined;
          linkedJob.jobAmount = 0;
          linkedJob.poNumber = undefined;
          if (linkedJob.status === 'Worker Assigned') {
            linkedJob.status = 'Queued for Execution';
          }
        }
      }
    }
    broadcastState(`Modified ${updated.bookingNo}`, updated.modifiedBy);
    return res.json(updated);
  });

  app.patch('/api/bookings/:id/confirm', (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (booking.status === 'Cancelled') {
      return res.status(400).json({ error: 'Cancelled bookings cannot be confirmed.' });
    }
    booking.status = 'Confirmed';
    for (const li of booking.lineItems) {
      if (li.revenueHead === '1. Display') {
        const site = db.inventory.find((s) => s.id === li.siteId);
        if (site) site.status = 'Booked';
      }
    }
    broadcastState(`Confirmed ${booking.bookingNo} to Operations`, req.body.actor || 'Marketing');
    return res.json(booking);
  });

  app.post('/api/bookings/:id/extend', (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (booking.status !== 'Confirmed' && booking.status !== 'Sent to Execution') {
      return res.status(400).json({
        error: 'Only Confirmed / Sent to Execution bookings can be extended.',
      });
    }

    const calcDays = (from: string, to: string): number => {
      if (!from || !to) return 0;
      const d1 = new Date(from);
      const d2 = new Date(to);
      if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return 0;
      const diff = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      return diff > 0 ? diff : 0;
    };

    const sanitizeAndComputeLine = (
      li: BookingLineItem
    ): BookingLineItem => {
      const site = db.inventory.find((s) => s.id === li.siteId);
      const isHired = (site?.ownership || '').toUpperCase() === 'HIRED';
      const opt: MountingOption =
        li.mountingOption === 'Mounting by Client'
          ? 'Mounting by Client'
          : li.mountingOption === 'Mounting Not Applicable'
          ? 'Mounting Not Applicable'
          : li.mountingOption === 'Flex Printing'
          ? 'Flex Printing'
          : 'Mounting Execution';
      const isFlexPrint =
        opt === 'Flex Printing' || li.revenueHead === '2. Flex Printing';
      const isDisplay =
        li.revenueHead === '1. Display' ||
        (li.revenueHead === 'Not Applicable' && Boolean(li.periodFrom));
      const days = isDisplay
        ? calcDays(li.periodFrom, li.periodTo)
        : Number(li.daysOfBooking || 0);
      let monthlyRate30 = Number(li.monthlyRate30Days || 0);
      if (isDisplay) {
        if (li.rateBasis === 'Monthly (30 Days)') {
          monthlyRate30 = li.totalSqFt * li.rate;
        } else if (li.rateBasis === 'Yearly') {
          monthlyRate30 = Math.round((li.totalSqFt * li.rate) / 12);
        } else if (li.rateBasis === 'Per Day') {
          monthlyRate30 = li.totalSqFt * li.rate * 30;
        } else {
          monthlyRate30 = li.totalSqFt * li.rate;
        }
      }
      let autoAmount = 0;
      if (!isDisplay) {
        autoAmount = Math.round(li.totalSqFt * li.rate);
      } else if (li.rateBasis === 'Per Day') {
        autoAmount = Math.round(li.totalSqFt * li.rate * (days || 1));
      } else if (li.rateBasis === 'Per Sq Ft') {
        autoAmount = Math.round(li.totalSqFt * li.rate);
      } else {
        autoAmount = Math.round((monthlyRate30 / 30) * (days || 30));
      }

      const finalAmount = li.isManualAmount
        ? Math.round(Number(li.amount || 0))
        : autoAmount;

      if (isDisplay && li.isManualAmount) {
        const effectiveDays = days > 0 ? days : 30;
        monthlyRate30 = Math.round((finalAmount / effectiveDays) * 30);
      }

      return {
        ...li,
        mountingOption: opt,
        daysOfBooking: days,
        monthlyRate30Days: monthlyRate30,
        amount: finalAmount,
        hiredPoRate:
          isHired && Number(li.hiredPoRate) > 0 ? Number(li.hiredPoRate) : undefined,
        flexPrintPoRate:
          isFlexPrint && Number(li.flexPrintPoRate) > 0
            ? Number(li.flexPrintPoRate)
            : undefined,
      };
    };

    const extensionRemarks = String(req.body?.extensionRemarks || '').trim();
    const actor = String(req.body?.actor || 'Marketing');
    const preExtensionItems: BookingLineItem[] = booking.lineItems.map((li) => ({ ...li }));
    const preExtensionSubtotal = booking.subtotal;
    const preExtensionGst = booking.gstAmount;
    const preExtensionTotal = booking.totalAmount;

    if (Array.isArray(req.body?.lineItems)) {
      const incoming = req.body.lineItems as BookingRecord['lineItems'];
      if (incoming.length === 0) {
        return res.status(400).json({
          error: 'Booking extension must have at least one active site line item. Use Cancel Booking to cancel all sites.',
        });
      }
      for (const li of incoming) {
        if (li.periodFrom && li.periodTo && li.periodTo < li.periodFrom) {
          return res.status(400).json({
            error: `Extended end date (${li.periodTo}) cannot be earlier than start date (${li.periodFrom}) for ${li.siteCode}.`,
          });
        }
      }

      const previousItems = booking.lineItems;
      const sanitized = incoming.map(sanitizeAndComputeLine);
      const nextItemIds = new Set(sanitized.map((li) => li.id));

      // Release Display sites that were removed if no other active booking holds them
      for (const oldLi of previousItems) {
        if (!nextItemIds.has(oldLi.id)) {
          const wasDisplay =
            oldLi.revenueHead === '1. Display' ||
            (oldLi.revenueHead === 'Not Applicable' && Boolean(oldLi.periodFrom));
          if (wasDisplay) {
            const stillInNext = sanitized.some(
              (n) =>
                n.siteId === oldLi.siteId &&
                (n.revenueHead === '1. Display' ||
                  (n.revenueHead === 'Not Applicable' && Boolean(n.periodFrom)))
            );
            const stillBookedElsewhere = db.bookings.some(
              (other) =>
                other.id !== booking.id &&
                (other.status === 'Confirmed' || other.status === 'Sent to Execution') &&
                other.lineItems.some(
                  (oli) =>
                    oli.siteId === oldLi.siteId &&
                    (oli.revenueHead === '1. Display' ||
                      (oli.revenueHead === 'Not Applicable' && Boolean(oli.periodFrom)))
                )
            );
            if (!stillInNext && !stillBookedElsewhere) {
              const site = db.inventory.find((s) => s.id === oldLi.siteId);
              if (site) {
                site.status =
                  site.inventoryStatus === 'Inactive' ? 'Blocked' : 'Available';
              }
            }
          }
          db.mountingJobs = db.mountingJobs.filter(
            (j) =>
              !(
                j.bookingId === booking.id &&
                j.lineItemId === oldLi.id &&
                j.status !== 'Mounted'
              )
          );
        }
      }

      // Mark retained/added Display sites as Booked and sync existing Ops jobs
      for (const li of sanitized) {
        if (
          li.revenueHead === '1. Display' ||
          (li.revenueHead === 'Not Applicable' && Boolean(li.periodFrom))
        ) {
          const site = db.inventory.find((s) => s.id === li.siteId);
          if (site && site.inventoryStatus !== 'Inactive') {
            site.status = 'Booked';
          }
        }
        const linkedJob = db.mountingJobs.find(
          (j) => j.bookingId === booking.id && j.lineItemId === li.id
        );
        if (linkedJob) {
          linkedJob.mountingOption = li.mountingOption;
        }
      }

      booking.lineItems = sanitized;
      if (req.body.applyGst18 !== undefined) {
        booking.applyGst18 = Boolean(req.body.applyGst18);
      }
      if (req.body.remarks !== undefined) {
        booking.remarks = String(req.body.remarks || '');
      }
      if (req.body.billingAdviceNotes !== undefined) {
        booking.billingAdviceNotes = String(req.body.billingAdviceNotes || '');
      }
      if (req.body.billingMode) {
        booking.billingMode = req.body.billingMode;
      }
    } else {
      const updates = Array.isArray(req.body?.lineItemUpdates)
        ? (req.body.lineItemUpdates as Array<{
            id: string;
            periodTo?: string;
            isManualAmount?: boolean;
            amount?: number;
          }>)
        : [];
      const globalNewPeriodTo = req.body?.newPeriodTo
        ? String(req.body.newPeriodTo).trim()
        : '';

      for (let i = 0; i < booking.lineItems.length; i++) {
        const li = booking.lineItems[i];
        const upd = updates.find((u) => u.id === li.id);
        const nextPeriodTo = (upd?.periodTo || globalNewPeriodTo || '').trim();
        if (!nextPeriodTo || !li.periodFrom) continue;
        if (nextPeriodTo < li.periodFrom) {
          return res.status(400).json({
            error: `Extended end date (${nextPeriodTo}) cannot be earlier than start date (${li.periodFrom}) for ${li.siteCode}.`,
          });
        }
        li.periodTo = nextPeriodTo;
        if (upd?.isManualAmount && typeof upd.amount === 'number') {
          li.isManualAmount = true;
          li.amount = Math.round(upd.amount);
        } else if (li.revenueHead === '1. Display') {
          li.isManualAmount = false;
        }
        booking.lineItems[i] = sanitizeAndComputeLine(li);
        if (li.revenueHead === '1. Display') {
          const site = db.inventory.find((s) => s.id === li.siteId);
          if (site && site.inventoryStatus !== 'Inactive') {
            site.status = 'Booked';
          }
        }
      }
    }

    let maxPeriodTo = '';
    for (const li of booking.lineItems) {
      if (li.periodTo && (!maxPeriodTo || li.periodTo > maxPeriodTo)) {
        maxPeriodTo = li.periodTo;
      }
    }

    booking.previousConfirmedSubtotal = preExtensionSubtotal;
    booking.previousConfirmedGstAmount = preExtensionGst;
    booking.previousConfirmedAmount = preExtensionTotal;

    const subtotal = booking.lineItems.reduce((sum, li) => sum + Number(li.amount || 0), 0);
    const gstAmount = booking.applyGst18 ? Math.round(subtotal * 0.18) : 0;
    booking.subtotal = subtotal;
    booking.gstAmount = gstAmount;
    booking.totalAmount = subtotal + gstAmount;
    const todayIso = new Date().toISOString().slice(0, 10);
    booking.extendedDate = todayIso;
    if (maxPeriodTo) booking.extendedTo = maxPeriodTo;
    if (extensionRemarks) booking.extensionRemarks = extensionRemarks;
    booking.extensionCount = (booking.extensionCount || 0) + 1;

    const prevById = new Map(preExtensionItems.map((li) => [li.id, li]));
    const nextById = new Map(booking.lineItems.map((li) => [li.id, li]));
    const lineChanges: BookingExtensionLineChange[] = [];
    for (const li of booking.lineItems) {
      const oldLi = prevById.get(li.id);
      if (!oldLi) {
        lineChanges.push({
          siteCode: li.siteCode,
          changeType: 'Added',
          previousPeriod: '—',
          extendedPeriod: li.periodFrom ? `${li.periodFrom} → ${li.periodTo}` : 'Job Only',
          previousAmount: 0,
          newAmount: li.amount,
          diffAmount: li.amount,
        });
      } else {
        const prevP = oldLi.periodFrom ? `${oldLi.periodFrom} → ${oldLi.periodTo}` : 'Job Only';
        const nextP = li.periodFrom ? `${li.periodFrom} → ${li.periodTo}` : 'Job Only';
        const changed = prevP !== nextP || oldLi.amount !== li.amount;
        lineChanges.push({
          siteCode: li.siteCode,
          changeType: changed ? 'Extended' : 'Unchanged',
          previousPeriod: prevP,
          extendedPeriod: nextP,
          previousAmount: oldLi.amount,
          newAmount: li.amount,
          diffAmount: li.amount - oldLi.amount,
        });
      }
    }
    for (const oldLi of preExtensionItems) {
      if (!nextById.has(oldLi.id)) {
        lineChanges.push({
          siteCode: oldLi.siteCode,
          changeType: 'Removed',
          previousPeriod: oldLi.periodFrom ? `${oldLi.periodFrom} → ${oldLi.periodTo}` : 'Job Only',
          extendedPeriod: 'Removed',
          previousAmount: oldLi.amount,
          newAmount: 0,
          diffAmount: -oldLi.amount,
        });
      }
    }

    let prevMinFrom = '';
    let prevMaxTo = '';
    for (const oldLi of preExtensionItems) {
      if (oldLi.periodFrom && (!prevMinFrom || oldLi.periodFrom < prevMinFrom)) {
        prevMinFrom = oldLi.periodFrom;
      }
      if (oldLi.periodTo && (!prevMaxTo || oldLi.periodTo > prevMaxTo)) {
        prevMaxTo = oldLi.periodTo;
      }
    }

    const snapshot: BookingExtensionSnapshot = {
      extensionNo: booking.extensionCount,
      extendedDate: todayIso,
      extendedBy: actor,
      previousPeriodFrom: prevMinFrom || undefined,
      previousPeriodTo: prevMaxTo || undefined,
      extendedPeriodTo: maxPeriodTo || prevMaxTo || todayIso,
      previousSiteCodes: preExtensionItems.map((li) => li.siteCode),
      newSiteCodes: booking.lineItems.map((li) => li.siteCode),
      addedSiteCodes: booking.lineItems
        .filter((li) => !prevById.has(li.id))
        .map((li) => li.siteCode),
      removedSiteCodes: preExtensionItems
        .filter((oldLi) => !nextById.has(oldLi.id))
        .map((oldLi) => oldLi.siteCode),
      previousSubtotal: preExtensionSubtotal,
      previousGstAmount: preExtensionGst,
      previousTotalAmount: preExtensionTotal,
      newSubtotal: subtotal,
      newGstAmount: gstAmount,
      newTotalAmount: booking.totalAmount,
      netDifferenceAmount: booking.totalAmount - preExtensionTotal,
      extensionRemarks: extensionRemarks || undefined,
      lineChanges,
    };
    booking.extensionHistory = [...(booking.extensionHistory || []), snapshot];

    broadcastState(
      `Extended ${booking.bookingNo}${maxPeriodTo ? ` to ${maxPeriodTo}` : ''}`,
      actor
    );
    return res.json(booking);
  });

  app.post('/api/bookings/:id/cancel', (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (booking.status === 'Cancelled') {
      return res.status(400).json({ error: 'Booking is already cancelled.' });
    }
    if (booking.status !== 'Confirmed' && booking.status !== 'Sent to Execution') {
      return res.status(400).json({
        error: 'Only Confirmed / Sent to Execution bookings can be cancelled.',
      });
    }

    const reason = String(req.body?.reason || '').trim();
    if (!reason) {
      return res.status(400).json({ error: 'Cancellation reason is required.' });
    }
    const actor = String(req.body?.actor || 'Marketing');

    booking.status = 'Cancelled';
    booking.cancelledDate = new Date().toISOString().slice(0, 10);
    booking.cancelledBy = actor;
    booking.cancellationReason = reason;

    // Release Display sites back to Available if no other active Confirmed booking holds them
    for (const li of booking.lineItems) {
      if (li.revenueHead === '1. Display') {
        const stillBookedElsewhere = db.bookings.some(
          (other) =>
            other.id !== booking.id &&
            (other.status === 'Confirmed' || other.status === 'Sent to Execution') &&
            other.lineItems.some(
              (oli) => oli.siteId === li.siteId && oli.revenueHead === '1. Display'
            )
        );
        if (!stillBookedElsewhere) {
          const site = db.inventory.find((s) => s.id === li.siteId);
          if (site) {
            site.status = site.inventoryStatus === 'Inactive' ? 'Blocked' : 'Available';
          }
        }
      }
      li.mountingStatus = 'Pending';
    }

    // Remove pending/non-mounted Operations mounting jobs for the cancelled booking
    db.mountingJobs = db.mountingJobs.filter(
      (j) => !(j.bookingId === booking.id && j.status !== 'Mounted')
    );

    broadcastState(`Cancelled ${booking.bookingNo} (${reason})`, actor);
    return res.json(booking);
  });

  app.patch('/api/bookings/:id/billing-advice', (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (req.body.billingMode) booking.billingMode = req.body.billingMode;
    if (req.body.billingAdviceNotes !== undefined) booking.billingAdviceNotes = req.body.billingAdviceNotes;
    if (req.body.attachedDetailsName) booking.attachedDetailsName = req.body.attachedDetailsName;
    if (req.body.attachedDetailsDataUrl) booking.attachedDetailsDataUrl = req.body.attachedDetailsDataUrl;
    if (req.body.billingStatus) booking.billingStatus = req.body.billingStatus;
    broadcastState(`Updated Billing Advice for ${booking.bookingNo}`, req.body.actor || 'Team');
    return res.json(booking);
  });

  // Assign/Re-assign Flex Mounting job from Marketing -> Operations Mounting Execution
  app.post('/api/bookings/:id/assign-mounting', (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    const { lineItemId, remarks, actor } = req.body;
    const li = booking.lineItems.find((item) => item.id === lineItemId) || booking.lineItems[0];
    if (!li) return res.status(400).json({ error: 'No line item found.' });

    li.mountingReassignRemarks = String(remarks || 'Re-assigned for Flex Mounting');
    li.mountingStatus = 'Confirmed for Execution';

    const existingJob = db.mountingJobs.find(
      (j) => j.bookingId === booking.id && j.siteId === li.siteId
    );
    if (existingJob) {
      existingJob.mountingOption = li.mountingOption || existingJob.mountingOption || 'Mounting Execution';
      existingJob.marketingRemarks = li.mountingReassignRemarks;
      existingJob.status = 'Remounting Required';
      existingJob.updatedAt = new Date().toISOString();
    } else {
      db.mountingJobs.unshift({
        id: `job-${Date.now()}`,
        bookingId: booking.id,
        bookingNo: booking.bookingNo,
        lineItemId: li.id,
        siteId: li.siteId,
        siteCode: li.siteCode,
        siteLocation: li.siteLocation,
        clientName: booking.clientName,
        campaignName: booking.campaignName,
        totalSqFt: li.totalSqFt,
        mountingOption: li.mountingOption || 'Mounting Execution',
        marketingRemarks: li.mountingReassignRemarks,
        status: 'Queued for Execution',
        scheduledDate: new Date().toISOString().slice(0, 10),
        flexReceivedStatus: 'Pending Print',
        updatedAt: new Date().toISOString(),
      });
    }
    broadcastState(`Assigned mounting job on ${li.siteCode}`, actor || 'Marketing');
    return res.json({ ok: true });
  });

  const isLineItemExecutionConfirmed = (li: BookingLineItem): boolean =>
    li.mountingStatus === 'Confirmed for Execution' ||
    li.mountingStatus === 'Assigned to Worker' ||
    li.mountingStatus === 'Completed';

  const UNDO_WINDOW_MS = 30 * 60 * 1000;

  const isLineItemWithin30MinUndo = (
    li: BookingLineItem,
    linkedJob?: MountingExecutionJob
  ): boolean => {
    const rawTs =
      li.executionConfirmedAt ||
      linkedJob?.updatedAt ||
      (li.executionConfirmedDate ? `${li.executionConfirmedDate}T00:00:00` : '');
    if (!rawTs) return false;
    const ts = new Date(rawTs).getTime();
    if (Number.isNaN(ts)) return false;
    return Date.now() - ts <= UNDO_WINDOW_MS;
  };

  // Operations confirms booking for execution -> readies sites under Assign Mounting Job; real mounting execution starts after branch assignment
  app.post('/api/operations/confirm-execution/:bookingId', (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.bookingId);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });

    const actor = String(req.body?.actor || 'Operations').trim() || 'Operations';
    const nowIso = new Date().toISOString();
    const todayIso = nowIso.slice(0, 10);
    const explicitBranch =
      req.body?.mountingBranch && MOUNTING_BRANCH_PARTS.includes(req.body.mountingBranch)
        ? (req.body.mountingBranch as MountingBranchPart)
        : undefined;
    booking.status = 'Sent to Execution';
    const createdJobs = [];
    for (const li of booking.lineItems) {
      if (li.mountingStatus === 'Confirm Later') {
        li.issueSolvedBy = actor;
        li.issueSolvedDate = todayIso;
      }
      li.mountingStatus = 'Confirmed for Execution';
      li.executionConfirmedBy = li.executionConfirmedBy || actor;
      li.executionConfirmedDate = li.executionConfirmedDate || todayIso;
      li.executionConfirmedAt = li.executionConfirmedAt || nowIso;
      const existingReceipt =
        (db.flexReceipts || []).find(
          (r) => r.bookingId === booking.id && r.lineItemId === li.id
        ) ||
        (db.flexReceipts || []).find(
          (r) =>
            r.bookingId === booking.id &&
            !r.lineItemId &&
            !r.mountingJobId &&
            r.siteId === li.siteId
        );
      const existingJob =
        db.mountingJobs.find(
          (j) => j.bookingId === booking.id && j.lineItemId === li.id
        ) ||
        db.mountingJobs.find(
          (j) => j.bookingId === booking.id && !j.lineItemId && j.siteId === li.siteId
        );
      if (existingJob) {
        existingJob.confirmedBy = existingJob.confirmedBy || actor;
        if (explicitBranch) {
          existingJob.mountingBranch = explicitBranch;
          existingJob.branchAssignedBy = actor;
          existingJob.branchAssignedAt = nowIso;
        }
        if (existingReceipt && !existingJob.flexReceiptNo) {
          existingJob.flexReceiptId = existingReceipt.id;
          existingJob.flexReceiptNo = existingReceipt.receiptNo;
          existingJob.flexReceivedDate = existingReceipt.receivedDate;
          existingJob.flexDespatchDate = existingReceipt.despatchDate;
          existingJob.flexReceivedStatus =
            existingReceipt.despatchStatus === 'Dispatched to Worker'
              ? 'Dispatched to Site'
              : 'Flex Received';
          existingReceipt.mountingJobId = existingJob.id;
          existingReceipt.movedToMountingJob = true;
        }
      } else if (explicitBranch) {
        const job: MountingExecutionJob = {
          id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          bookingId: booking.id,
          bookingNo: booking.bookingNo,
          lineItemId: li.id,
          siteId: li.siteId,
          siteCode: li.siteCode,
          siteLocation: li.siteLocation,
          clientName: booking.clientName,
          campaignName: booking.campaignName,
          totalSqFt: li.totalSqFt,
          mountingOption: li.mountingOption || ('Mounting Execution' as const),
          mountingBranch: explicitBranch,
          branchAssignedBy: actor,
          branchAssignedAt: nowIso,
          marketingRemarks: li.mountingReassignRemarks || booking.remarks || 'Standard execution',
          status: 'Queued for Execution' as const,
          scheduledDate: li.periodFrom || todayIso,
          flexReceivedDate: existingReceipt?.receivedDate,
          flexReceivedStatus: existingReceipt
            ? existingReceipt.despatchStatus === 'Dispatched to Worker'
              ? 'Dispatched to Site'
              : 'Flex Received'
            : 'Pending Print',
          flexReceiptId: existingReceipt?.id,
          flexReceiptNo: existingReceipt?.receiptNo,
          flexDespatchDate: existingReceipt?.despatchDate,
          confirmedBy: actor,
          updatedAt: nowIso,
        };
        db.mountingJobs.unshift(job);
        createdJobs.push(job);
        if (existingReceipt) {
          existingReceipt.mountingJobId = job.id;
          existingReceipt.movedToMountingJob = true;
          existingReceipt.movedToMountingJobAt = nowIso;
          existingReceipt.movedToMountingJobBy = actor;
        }
      }
    }
    broadcastState(
      explicitBranch
        ? `Confirmed ${booking.bookingNo} and assigned to ${explicitBranch}`
        : `Confirmed ${booking.bookingNo} for branch assignment`,
      actor
    );
    return res.json({ booking, createdJobs });
  });

  // Per-site-code Confirm for Execution under Operations (also solves Confirm Later issue; real mounting starts after branch assignment)
  app.post('/api/operations/confirm-execution/:bookingId/site/:lineItemId', (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.bookingId);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    const li = booking.lineItems.find((item) => item.id === req.params.lineItemId);
    if (!li) return res.status(404).json({ error: 'Site line item not found.' });

    const actor = String(req.body?.actor || 'Operations').trim() || 'Operations';
    const nowIso = new Date().toISOString();
    const todayIso = nowIso.slice(0, 10);
    const explicitBranch =
      req.body?.mountingBranch && MOUNTING_BRANCH_PARTS.includes(req.body.mountingBranch)
        ? (req.body.mountingBranch as MountingBranchPart)
        : undefined;
    const solvedHold = li.mountingStatus === 'Confirm Later' || Boolean(req.body?.solveIssue);
    if (solvedHold && li.confirmLaterReason) {
      li.issueSolvedBy = actor;
      li.issueSolvedDate = todayIso;
    }
    li.mountingStatus = 'Confirmed for Execution';
    li.executionConfirmedBy = actor;
    li.executionConfirmedDate = todayIso;
    li.executionConfirmedAt = nowIso;
    const existingReceipt =
      (db.flexReceipts || []).find(
        (r) => r.bookingId === booking.id && r.lineItemId === li.id
      ) ||
      (db.flexReceipts || []).find(
        (r) =>
          r.bookingId === booking.id &&
          !r.lineItemId &&
          !r.mountingJobId &&
          r.siteId === li.siteId
      );
    let job =
      db.mountingJobs.find(
        (j) => j.bookingId === booking.id && j.lineItemId === li.id
      ) ||
      db.mountingJobs.find(
        (j) => j.bookingId === booking.id && !j.lineItemId && j.siteId === li.siteId
      );
    if (job) {
      job.confirmedBy = actor;
      if (explicitBranch) {
        job.mountingBranch = explicitBranch;
        job.branchAssignedBy = actor;
        job.branchAssignedAt = nowIso;
      }
      if (existingReceipt && !job.flexReceiptNo) {
        job.flexReceiptId = existingReceipt.id;
        job.flexReceiptNo = existingReceipt.receiptNo;
        job.flexReceivedDate = existingReceipt.receivedDate;
        job.flexDespatchDate = existingReceipt.despatchDate;
        job.flexReceivedStatus =
          existingReceipt.despatchStatus === 'Dispatched to Worker'
            ? 'Dispatched to Site'
            : 'Flex Received';
        existingReceipt.mountingJobId = job.id;
        existingReceipt.movedToMountingJob = true;
      }
    } else if (explicitBranch) {
      job = {
        id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        bookingId: booking.id,
        bookingNo: booking.bookingNo,
        lineItemId: li.id,
        siteId: li.siteId,
        siteCode: li.siteCode,
        siteLocation: li.siteLocation,
        clientName: booking.clientName,
        campaignName: booking.campaignName,
        totalSqFt: li.totalSqFt,
        mountingOption: li.mountingOption || ('Mounting Execution' as const),
        mountingBranch: explicitBranch,
        branchAssignedBy: actor,
        branchAssignedAt: nowIso,
        marketingRemarks: li.mountingReassignRemarks || booking.remarks || 'Standard execution',
        status: 'Queued for Execution' as const,
        scheduledDate: li.periodFrom || todayIso,
        flexReceivedDate: existingReceipt?.receivedDate,
        flexReceivedStatus: existingReceipt
          ? existingReceipt.despatchStatus === 'Dispatched to Worker'
            ? 'Dispatched to Site'
            : 'Flex Received'
          : 'Pending Print',
        flexReceiptId: existingReceipt?.id,
        flexReceiptNo: existingReceipt?.receiptNo,
        flexDespatchDate: existingReceipt?.despatchDate,
        confirmedBy: actor,
        updatedAt: nowIso,
      };
      db.mountingJobs.unshift(job);
      if (existingReceipt) {
        existingReceipt.mountingJobId = job.id;
        existingReceipt.movedToMountingJob = true;
        existingReceipt.movedToMountingJobAt = nowIso;
        existingReceipt.movedToMountingJobBy = actor;
      }
    }
    const allConfirmed = booking.lineItems.every((item) => isLineItemExecutionConfirmed(item));
    if (allConfirmed) {
      booking.status = 'Sent to Execution';
    }
    broadcastState(
      solvedHold
        ? `Solved issue & confirmed ${li.siteCode} (${booking.bookingNo}) for branch assignment`
        : `Confirmed ${li.siteCode} (${booking.bookingNo}) for branch assignment`,
      actor
    );
    return res.json({ booking, lineItem: li, job });
  });

  // Per-site-code Confirm Later (hold with reason: Landlord Issue, Payment to Landlord Issue, Other Issue)
  app.post('/api/operations/confirm-later/:bookingId/site/:lineItemId', (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.bookingId);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    const li = booking.lineItems.find((item) => item.id === req.params.lineItemId);
    if (!li) return res.status(404).json({ error: 'Site line item not found.' });

    const linkedJob = db.mountingJobs.find(
      (j) => j.bookingId === booking.id && j.lineItemId === li.id
    );
    const alreadyConfirmed = Boolean(linkedJob) || isLineItemExecutionConfirmed(li);
    if (
      alreadyConfirmed &&
      !isLineItemWithin30MinUndo(li, linkedJob) &&
      !verifySuperAdmin(req.headers, req.body)
    ) {
      return res.status(403).json({
        error:
          '30-minute modification window has expired. Only Super Admin can modify an already-confirmed execution.',
      });
    }

    const allowedReasons: ConfirmLaterReason[] = [
      'Landlord Issue',
      'Payment to Landlord Issue',
      'Other Issue',
    ];
    const rawReason = String(req.body?.reason || '').trim() as ConfirmLaterReason;
    const reason: ConfirmLaterReason = allowedReasons.includes(rawReason)
      ? rawReason
      : 'Other Issue';
    const remarks = String(req.body?.remarks || '').trim();
    const actor = String(req.body?.actor || 'Operations').trim() || 'Operations';
    const todayIso = new Date().toISOString().slice(0, 10);

    li.mountingStatus = 'Confirm Later';
    li.confirmLaterReason = reason;
    li.confirmLaterRemarks = remarks || undefined;
    li.confirmLaterBy = actor;
    li.confirmLaterDate = todayIso;
    li.executionConfirmedBy = undefined;
    li.executionConfirmedDate = undefined;
    li.executionConfirmedAt = undefined;
    li.issueSolvedBy = undefined;
    li.issueSolvedDate = undefined;

    const removedIds = new Set(
      db.mountingJobs
        .filter((j) => j.bookingId === booking.id && j.lineItemId === li.id)
        .map((j) => j.id)
    );
    db.mountingJobs = db.mountingJobs.filter(
      (j) => !(j.bookingId === booking.id && j.lineItemId === li.id)
    );
    for (const r of db.flexReceipts || []) {
      if (r.mountingJobId && removedIds.has(r.mountingJobId)) {
        r.mountingJobId = undefined;
        r.movedToMountingJob = false;
      }
    }
    if (booking.status === 'Sent to Execution') {
      booking.status = 'Confirmed';
    }
    broadcastState(
      `Marked ${li.siteCode} (${booking.bookingNo}) as Confirm Later: ${reason}`,
      actor
    );
    return res.json({ booking, lineItem: li });
  });

  // Reset Confirm Later hold back to Pending
  app.post('/api/operations/clear-confirm-later/:bookingId/site/:lineItemId', (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.bookingId);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    const li = booking.lineItems.find((item) => item.id === req.params.lineItemId);
    if (!li) return res.status(404).json({ error: 'Site line item not found.' });

    const actor = String(req.body?.actor || 'Operations').trim() || 'Operations';
    li.mountingStatus = 'Pending';
    li.confirmLaterReason = undefined;
    li.confirmLaterRemarks = undefined;
    li.confirmLaterBy = undefined;
    li.confirmLaterDate = undefined;
    li.issueSolvedBy = undefined;
    li.issueSolvedDate = undefined;

    broadcastState(`Cleared Confirm Later hold on ${li.siteCode} (${booking.bookingNo})`, actor);
    return res.json({ booking, lineItem: li });
  });

  // Per-site-code Undo Confirm for Execution under Operations
  app.post('/api/operations/undo-execution/:bookingId/site/:lineItemId', (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.bookingId);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    const li = booking.lineItems.find((item) => item.id === req.params.lineItemId);
    if (!li) return res.status(404).json({ error: 'Site line item not found.' });

    const linkedJob = db.mountingJobs.find(
      (j) => j.bookingId === booking.id && j.lineItemId === li.id
    );
    if (
      !isLineItemWithin30MinUndo(li, linkedJob) &&
      !verifySuperAdmin(req.headers, req.body)
    ) {
      return res.status(403).json({
        error:
          '30-minute undo window has expired. Only Super Admin can modify this execution confirmation.',
      });
    }

    li.mountingStatus = 'Pending';
    li.executionConfirmedBy = undefined;
    li.executionConfirmedDate = undefined;
    li.executionConfirmedAt = undefined;
    const removedIds = new Set(
      db.mountingJobs
        .filter((j) => j.bookingId === booking.id && j.lineItemId === li.id)
        .map((j) => j.id)
    );
    db.mountingJobs = db.mountingJobs.filter(
      (j) => !(j.bookingId === booking.id && j.lineItemId === li.id)
    );
    for (const r of db.flexReceipts || []) {
      if (r.mountingJobId && removedIds.has(r.mountingJobId)) {
        r.mountingJobId = undefined;
        r.movedToMountingJob = false;
      }
    }
    const allConfirmed = booking.lineItems.every((item) => isLineItemExecutionConfirmed(item));
    if (!allConfirmed && booking.status === 'Sent to Execution') {
      booking.status = 'Confirmed';
    }
    broadcastState(
      `Undid execution confirmation for ${li.siteCode} (${booking.bookingNo})`,
      req.body?.actor || 'Operations'
    );
    return res.json({ booking, lineItem: li });
  });

  // Whole-booking Undo Confirm for Execution
  app.post('/api/operations/undo-execution/:bookingId', (req, res) => {
    const booking = db.bookings.find((b) => b.id === req.params.bookingId);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });

    const hasExpiredSite = booking.lineItems.some((li) => {
      const linkedJob = db.mountingJobs.find(
        (j) => j.bookingId === booking.id && j.lineItemId === li.id
      );
      const isConfirmed = Boolean(linkedJob) || isLineItemExecutionConfirmed(li);
      return isConfirmed && !isLineItemWithin30MinUndo(li, linkedJob);
    });
    if (hasExpiredSite && !verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error:
          '30-minute undo window has expired on one or more sites. Super Admin authorisation is required.',
      });
    }

    for (const li of booking.lineItems) {
      li.mountingStatus = 'Pending';
      li.executionConfirmedBy = undefined;
      li.executionConfirmedDate = undefined;
      li.executionConfirmedAt = undefined;
    }
    const itemIds = new Set(booking.lineItems.map((li) => li.id));
    const removedIds = new Set(
      db.mountingJobs
        .filter((j) => j.bookingId === booking.id && (!j.lineItemId || itemIds.has(j.lineItemId)))
        .map((j) => j.id)
    );
    db.mountingJobs = db.mountingJobs.filter(
      (j) => !(j.bookingId === booking.id && (!j.lineItemId || itemIds.has(j.lineItemId)))
    );
    for (const r of db.flexReceipts || []) {
      if (r.mountingJobId && removedIds.has(r.mountingJobId)) {
        r.mountingJobId = undefined;
        r.movedToMountingJob = false;
      }
    }
    booking.status = 'Confirmed';
    broadcastState(
      `Undid execution confirmation for ${booking.bookingNo}`,
      req.body?.actor || 'Operations'
    );
    return res.json({ booking });
  });

  app.patch('/api/operations/mounting-jobs/:id', (req, res) => {
    const job = db.mountingJobs.find((j) => j.id === req.params.id);
    if (!job) return res.status(404).json({ error: 'Mounting job not found.' });
    const actor = String(req.body?.actor || 'Operations').trim() || 'Operations';
    const nowIso = new Date().toISOString();
    const requestedBranch = req.body?.mountingBranch;
    const isChangingFrozenBranch =
      Boolean(requestedBranch) &&
      MOUNTING_BRANCH_PARTS.includes(requestedBranch) &&
      isJobBranchConfirmedFrozen(job) &&
      requestedBranch !== job.mountingBranch;
    if (isChangingFrozenBranch && !verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error:
          'Execution branch is frozen once confirmed. Super Admin authentication is required to modify.',
      });
    }
    const hasConfirmedBranchAfterRequest =
      isJobBranchConfirmedFrozen(job) ||
      Boolean(requestedBranch && MOUNTING_BRANCH_PARTS.includes(requestedBranch));
    const isStartingMountingExecution = Boolean(
      req.body?.workerId ||
        req.body?.ratePerSqFt !== undefined ||
        req.body?.jobAmount !== undefined ||
        (req.body?.status && req.body.status !== 'Queued for Execution')
    );
    if (isStartingMountingExecution && !hasConfirmedBranchAfterRequest) {
      return res.status(403).json({
        error:
          'Mounting Job cannot start before Execution Branch is confirmed and frozen in Assign Mounting Job.',
      });
    }
    const effectiveBranchAfter =
      requestedBranch && MOUNTING_BRANCH_PARTS.includes(requestedBranch)
        ? requestedBranch
        : job.mountingBranch;
    const isAssigningWorkerExecution = Boolean(
      req.body?.workerId ||
        req.body?.ratePerSqFt !== undefined ||
        req.body?.jobAmount !== undefined ||
        req.body?.status === 'Worker Assigned'
    );
    if (
      isAssigningWorkerExecution &&
      effectiveBranchAfter &&
      effectiveBranchAfter !== GUWAHATI_HO_BRANCH
    ) {
      return res.status(403).json({
        error:
          'Mounting Execution (Worker Assignment & Work Order) is allowed ONLY for Sent to Guwahati HO FOR MOUNTING. Other branches track Flex Despatched Date, Flex Received Date & First Mounting Photo Date only.',
      });
    }
    const isModifyingFrozenWorkerFields = Boolean(
      (job.workerFrozen || job.poNumber) &&
        !req.body?.unfreezeWorker &&
        ((req.body?.workerId !== undefined && req.body.workerId !== job.workerId) ||
          (req.body?.workerName !== undefined && req.body.workerName !== job.workerName) ||
          (req.body?.executionMode !== undefined &&
            req.body.executionMode !== job.executionMode) ||
          (req.body?.isFixedRate !== undefined &&
            Boolean(req.body.isFixedRate) !== Boolean(job.isFixedRate)) ||
          (req.body?.ratePerSqFt !== undefined &&
            Number(req.body.ratePerSqFt) !== Number(job.ratePerSqFt || 0)) ||
          (req.body?.jobAmount !== undefined &&
            Number(req.body.jobAmount) !== Number(job.jobAmount || 0)))
    );
    if (isModifyingFrozenWorkerFields && !verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: job.poNumber
          ? `Work Order (${job.poNumber}) is already issued. Admin authentication is required to modify.`
          : 'Worker assignment & fixed rate are frozen. Super Admin authentication is required to unlock or modify.',
      });
    }
    if (req.body?.unfreezeWorker && !verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: 'Super Admin authentication is required to unlock a frozen worker assignment.',
      });
    }
    const noWorkOrder =
      job.mountingOption === 'Mounting by Client' ||
      job.mountingOption === 'Mounting Not Applicable';
    if (noWorkOrder) {
      const {
        status,
        flexReceivedStatus,
        flexReceivedDate,
        flexDespatchDate,
        mountingBranch,
        branchAssignmentRemarks,
        scheduledDate,
        executionMode,
      } = req.body || {};
      if (status && status !== 'Worker Assigned') job.status = status;
      if (executionMode === 'Direct from HO' || executionMode === 'Despatched to Worker') {
        job.executionMode = executionMode;
      }
      if (flexReceivedStatus) job.flexReceivedStatus = flexReceivedStatus;
      if (typeof flexReceivedDate === 'string') {
        job.flexReceivedDate = flexReceivedDate || undefined;
        if (flexReceivedDate && job.flexReceivedStatus === 'Pending Print') {
          job.flexReceivedStatus = 'Flex Received';
        }
      }
      if (typeof flexDespatchDate === 'string') {
        job.flexDespatchDate = flexDespatchDate || undefined;
        if (flexDespatchDate) {
          job.flexReceivedStatus = 'Dispatched to Site';
        }
      }
      if (scheduledDate) job.scheduledDate = scheduledDate;
      if (mountingBranch && MOUNTING_BRANCH_PARTS.includes(mountingBranch)) {
        job.mountingBranch = mountingBranch;
        job.branchAssignedBy = actor;
        job.branchAssignedAt = nowIso;
      }
      if (typeof branchAssignmentRemarks === 'string') {
        job.branchAssignmentRemarks = branchAssignmentRemarks.trim() || undefined;
      }
      job.workerId = undefined;
      job.workerName = undefined;
      job.workerFrozen = false;
      job.workerFrozenBy = undefined;
      job.workerFrozenAt = undefined;
      job.isFixedRate = false;
      job.ratePerSqFt = undefined;
      job.jobAmount = 0;
      job.poNumber = undefined;
      job.updatedAt = nowIso;
    } else {
      const nextBranch = req.body?.mountingBranch;
      const cleanBody = { ...(req.body || {}) };
      delete cleanBody.actor;
      delete cleanBody.superAdminId;
      delete cleanBody.superAdminPassword;
      delete cleanBody.mountingBranch;
      delete cleanBody.branchAssignedBy;
      delete cleanBody.branchAssignedAt;
      delete cleanBody.freezeWorker;
      delete cleanBody.unfreezeWorker;
      delete cleanBody.workerFrozen;
      delete cleanBody.workerFrozenBy;
      delete cleanBody.workerFrozenAt;
      Object.assign(job, cleanBody, { updatedAt: nowIso });
      if (req.body?.unfreezeWorker) {
        job.workerFrozen = false;
        job.workerFrozenBy = undefined;
        job.workerFrozenAt = undefined;
      } else if (req.body?.freezeWorker) {
        if (!job.workerId && !job.workerName) {
          return res.status(400).json({
            error: 'Select a Worker from Master before freezing worker assignment.',
          });
        }
        job.workerFrozen = true;
        job.workerFrozenBy = actor;
        job.workerFrozenAt = nowIso;
        if (job.status === 'Queued for Execution') {
          job.status = 'Worker Assigned';
        }
      }
      if (typeof req.body?.flexReceivedDate === 'string') {
        job.flexReceivedDate = req.body.flexReceivedDate || undefined;
        if (req.body.flexReceivedDate && job.flexReceivedStatus === 'Pending Print') {
          job.flexReceivedStatus = 'Flex Received';
        }
      }
      if (typeof req.body?.flexDespatchDate === 'string') {
        job.flexDespatchDate = req.body.flexDespatchDate || undefined;
        if (req.body.flexDespatchDate) {
          job.flexReceivedStatus = 'Dispatched to Site';
        }
      }
      if (nextBranch && MOUNTING_BRANCH_PARTS.includes(nextBranch)) {
        job.mountingBranch = nextBranch;
        job.branchAssignedBy = actor;
        job.branchAssignedAt = nowIso;
      }
      if (typeof req.body?.branchAssignmentRemarks === 'string') {
        job.branchAssignmentRemarks = req.body.branchAssignmentRemarks.trim() || undefined;
      }
    }
    if (job.flexReceiptId) {
      const linkedReceipt = (db.flexReceipts || []).find((r) => r.id === job.flexReceiptId);
      if (linkedReceipt) {
        if (typeof req.body?.flexReceivedDate === 'string' && req.body.flexReceivedDate) {
          linkedReceipt.receivedDate = req.body.flexReceivedDate;
        }
        if (typeof req.body?.flexDespatchDate === 'string' && req.body.flexDespatchDate) {
          linkedReceipt.despatchDate = req.body.flexDespatchDate;
          linkedReceipt.despatchStatus = 'Dispatched to Worker';
        }
        linkedReceipt.updatedAt = nowIso;
      }
    }
    broadcastState(`Updated mounting job ${job.siteCode}`, actor);
    return res.json(job);
  });

  // Super Admin Only: Unassign / unlock a frozen execution branch back to Assign Mounting Job
  app.post('/api/operations/mounting-jobs/:id/unassign-branch', (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error:
          'Super Admin authentication is required to unlock or unassign a confirmed execution branch.',
      });
    }
    const idx = db.mountingJobs.findIndex((j) => j.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Mounting job not found.' });
    const job = db.mountingJobs[idx];
    const actor = String(req.body?.actor || 'Super Admin').trim() || 'Super Admin';
    const remarks = String(req.body?.remarks || '').trim();
    const nowIso = new Date().toISOString();

    if (!job.flexReceiptId && !job.poNumber && !job.workerId) {
      db.mountingJobs.splice(idx, 1);
      for (const r of db.flexReceipts || []) {
        if (r.mountingJobId === job.id) {
          r.mountingJobId = undefined;
          r.movedToMountingJob = false;
        }
      }
    } else {
      job.mountingBranch = undefined;
      job.branchAssignedBy = undefined;
      job.branchAssignedAt = undefined;
      if (remarks) {
        job.branchAssignmentRemarks = remarks;
      }
      if (job.status === 'Worker Assigned' && !job.poNumber) {
        job.workerId = undefined;
        job.workerName = undefined;
        job.ratePerSqFt = undefined;
        job.jobAmount = undefined;
        job.status = 'Queued for Execution';
      }
      job.updatedAt = nowIso;
    }

    const bkg = db.bookings.find((b) => b.id === job.bookingId);
    const li = bkg?.lineItems?.find(
      (item) => item.id === job.lineItemId || (!job.lineItemId && item.siteId === job.siteId)
    );
    if (li) {
      li.mountingStatus = 'Confirmed for Execution';
    }

    broadcastState(
      `Super Admin unlocked & unassigned branch for ${job.siteCode} (${job.bookingNo})`,
      actor
    );
    return res.json({ ok: true, unassignedJobId: job.id });
  });

  // Create or assign a Mounting Job directly to Silchar / Meghalaya / Tripura / Guwahati HO
  app.post('/api/operations/mounting-jobs', (req, res) => {
    const body = req.body || {};
    const actor = String(body.actor || 'Operations').trim() || 'Operations';
    const nowIso = new Date().toISOString();
    const todayIso = nowIso.slice(0, 10);

    const mountingBranch: MountingBranchPart = MOUNTING_BRANCH_PARTS.includes(
      body.mountingBranch
    )
      ? body.mountingBranch
      : inferMountingBranchFromSite(
          body.siteId,
          body.siteCode,
          body.siteLocation,
          db.inventory
        );

    const booking = body.bookingId
      ? db.bookings.find((b) => b.id === body.bookingId)
      : undefined;
    const lineItem =
      (body.lineItemId
        ? booking?.lineItems?.find((li) => li.id === body.lineItemId)
        : undefined) ||
      (!body.lineItemId && body.siteId
        ? booking?.lineItems?.find((li) => li.siteId === body.siteId)
        : undefined);
    const site =
      db.inventory.find(
        (s) =>
          (body.siteId && s.id === body.siteId) ||
          (lineItem?.siteId && s.id === lineItem.siteId) ||
          (body.siteCode && s.code === body.siteCode)
      ) || undefined;

    if (!site && !lineItem && !body.siteCode) {
      return res.status(400).json({ error: 'Please select a valid hoarding site or booking site.' });
    }

    const resolvedSiteId = lineItem?.siteId || site?.id || String(body.siteId || '');
    const resolvedSiteCode = lineItem?.siteCode || site?.code || String(body.siteCode || '');
    const resolvedLocation =
      lineItem?.siteLocation || site?.location || String(body.siteLocation || '');
    const resolvedSqFt = Number(body.totalSqFt || lineItem?.totalSqFt || site?.totalSqFt || 0);
    const resolvedOption: MountingOption =
      body.mountingOption || lineItem?.mountingOption || 'Mounting Execution';
    const noWorkOrder =
      resolvedOption === 'Mounting by Client' ||
      resolvedOption === 'Mounting Not Applicable';
    const worker =
      !noWorkOrder && mountingBranch === GUWAHATI_HO_BRANCH && body.workerId
        ? db.masters.workers.find((w) => w.id === body.workerId)
        : undefined;
    const isFixedRate = Boolean(worker && body.isFixedRate);
    const rate = worker
      ? isFixedRate
        ? 0
        : Number(body.ratePerSqFt !== undefined ? body.ratePerSqFt : 4.5)
      : undefined;
    const computedJobAmount = worker
      ? isFixedRate
        ? Math.max(0, Number(body.jobAmount || 0))
        : body.jobAmount !== undefined
        ? Math.max(0, Number(body.jobAmount || 0))
        : Math.round((rate || 4.5) * resolvedSqFt)
      : noWorkOrder
      ? 0
      : undefined;
    const shouldFreezeWorker = Boolean(worker && body.freezeWorker);
    const scheduledDate = String(body.scheduledDate || lineItem?.periodFrom || todayIso);
    const branchRemarks = String(body.branchAssignmentRemarks || '').trim();
    const remarks =
      String(body.marketingRemarks || '').trim() ||
      lineItem?.mountingReassignRemarks ||
      booking?.remarks ||
      branchRemarks ||
      `Assigned to ${mountingBranch}`;

    if (booking && lineItem) {
      if (lineItem.mountingStatus === 'Confirm Later' && lineItem.confirmLaterReason) {
        lineItem.issueSolvedBy = actor;
        lineItem.issueSolvedDate = todayIso;
      }
      lineItem.mountingStatus = worker ? 'Assigned to Worker' : 'Confirmed for Execution';
      lineItem.executionConfirmedBy = lineItem.executionConfirmedBy || actor;
      lineItem.executionConfirmedDate = lineItem.executionConfirmedDate || todayIso;
      lineItem.executionConfirmedAt = lineItem.executionConfirmedAt || nowIso;
      if (booking.lineItems.every((item) => isLineItemExecutionConfirmed(item))) {
        booking.status = 'Sent to Execution';
      }
    }

    const existingReceipt =
      booking && lineItem
        ? (db.flexReceipts || []).find(
            (r) => r.bookingId === booking.id && r.lineItemId === lineItem.id
          ) ||
          (db.flexReceipts || []).find(
            (r) =>
              r.bookingId === booking.id &&
              !r.lineItemId &&
              !r.mountingJobId &&
              r.siteId === lineItem.siteId
          )
        : undefined;

    const existingJob =
      booking && lineItem
        ? db.mountingJobs.find(
            (j) => j.bookingId === booking.id && j.lineItemId === lineItem.id
          ) ||
          db.mountingJobs.find(
            (j) => j.bookingId === booking.id && !j.lineItemId && j.siteId === lineItem.siteId
          )
        : undefined;

    if (existingJob) {
      if (
        isJobBranchConfirmedFrozen(existingJob) &&
        existingJob.mountingBranch !== mountingBranch &&
        !verifySuperAdmin(req.headers, req.body)
      ) {
        return res.status(403).json({
          error:
            'Execution branch is frozen once confirmed. Super Admin authentication is required to modify.',
        });
      }
      existingJob.mountingBranch = mountingBranch;
      existingJob.branchAssignedBy = actor;
      existingJob.branchAssignedAt = nowIso;
      if (branchRemarks) existingJob.branchAssignmentRemarks = branchRemarks;
      if (remarks) existingJob.marketingRemarks = remarks;
      if (scheduledDate) existingJob.scheduledDate = scheduledDate;
      if (worker && !noWorkOrder) {
        existingJob.workerId = worker.id;
        existingJob.workerName = worker.name;
        existingJob.isFixedRate = isFixedRate;
        existingJob.ratePerSqFt = rate;
        existingJob.jobAmount = isFixedRate
          ? Math.max(0, Number(body.jobAmount || 0))
          : body.jobAmount !== undefined
          ? Math.max(0, Number(body.jobAmount || 0))
          : Math.round((rate || 4.5) * existingJob.totalSqFt);
        existingJob.status = 'Worker Assigned';
        if (shouldFreezeWorker) {
          existingJob.workerFrozen = true;
          existingJob.workerFrozenBy = actor;
          existingJob.workerFrozenAt = nowIso;
        }
      }
      if (existingReceipt && !existingJob.flexReceiptNo) {
        existingJob.flexReceiptId = existingReceipt.id;
        existingJob.flexReceiptNo = existingReceipt.receiptNo;
        existingJob.flexReceivedDate = existingReceipt.receivedDate;
        existingJob.flexDespatchDate = existingReceipt.despatchDate;
        existingJob.flexReceivedStatus =
          existingReceipt.despatchStatus === 'Dispatched to Worker'
            ? 'Dispatched to Site'
            : 'Flex Received';
        existingReceipt.mountingJobId = existingJob.id;
        existingReceipt.movedToMountingJob = true;
      }
      existingJob.updatedAt = nowIso;
      broadcastState(
        `Assigned ${existingJob.siteCode} to ${mountingBranch}`,
        actor
      );
      return res.json(existingJob);
    }

    const newJob: MountingExecutionJob = {
      id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      bookingId: booking?.id || `direct-mnt-${Date.now()}`,
      bookingNo: booking?.bookingNo || `MNT-ASN-${Date.now().toString().slice(-5)}`,
      lineItemId: lineItem?.id || `direct-li-${Date.now()}`,
      siteId: resolvedSiteId,
      siteCode: resolvedSiteCode,
      siteLocation: resolvedLocation,
      clientName: String(body.clientName || booking?.clientName || 'Direct / Internal Assignment').trim(),
      campaignName: String(body.campaignName || booking?.campaignName || 'Direct Branch Mounting Assignment').trim(),
      totalSqFt: resolvedSqFt,
      mountingOption: resolvedOption,
      mountingBranch,
      branchAssignedBy: actor,
      branchAssignedAt: nowIso,
      branchAssignmentRemarks: branchRemarks || undefined,
      marketingRemarks: remarks,
      workerId: worker?.id,
      workerName: worker?.name,
      workerFrozen: shouldFreezeWorker || undefined,
      workerFrozenBy: shouldFreezeWorker ? actor : undefined,
      workerFrozenAt: shouldFreezeWorker ? nowIso : undefined,
      isFixedRate: worker ? isFixedRate : undefined,
      ratePerSqFt: rate,
      jobAmount: computedJobAmount,
      status: worker ? 'Worker Assigned' : 'Queued for Execution',
      scheduledDate,
      flexReceivedDate: existingReceipt?.receivedDate,
      flexReceivedStatus: existingReceipt
        ? existingReceipt.despatchStatus === 'Dispatched to Worker'
          ? 'Dispatched to Site'
          : 'Flex Received'
        : 'Pending Print',
      flexReceiptId: existingReceipt?.id,
      flexReceiptNo: existingReceipt?.receiptNo,
      flexDespatchDate: existingReceipt?.despatchDate,
      confirmedBy: actor,
      updatedAt: nowIso,
    };

    db.mountingJobs.unshift(newJob);
    if (existingReceipt) {
      existingReceipt.mountingJobId = newJob.id;
      existingReceipt.movedToMountingJob = true;
      existingReceipt.movedToMountingJobAt = nowIso;
      existingReceipt.movedToMountingJobBy = actor;
    }
    broadcastState(`Assigned mounting job ${newJob.siteCode} to ${mountingBranch}`, actor);
    return res.status(201).json(newJob);
  });

  // Bulk or single branch assignment for existing Mounting Jobs AND Booking Confirm* line items
  app.post('/api/operations/mounting-jobs/bulk-assign-branch', (req, res) => {
    const body = req.body || {};
    const jobIds: string[] = Array.isArray(body.jobIds) ? body.jobIds : [];
    const items: { jobId?: string; bookingId?: string; lineItemId?: string }[] =
      Array.isArray(body.items) ? body.items : [];
    const mountingBranch: MountingBranchPart = body.mountingBranch;
    if (!MOUNTING_BRANCH_PARTS.includes(mountingBranch)) {
      return res.status(400).json({
        error: 'Please select a valid target branch (Silchar, Meghalaya, Tripura, or Guwahati HO).',
      });
    }
    if (jobIds.length === 0 && items.length === 0) {
      return res.status(400).json({ error: 'Please select at least one job from Booking Confirm* to assign.' });
    }

    const actor = String(body.actor || 'Operations').trim() || 'Operations';
    const nowIso = new Date().toISOString();
    const todayIso = nowIso.slice(0, 10);
    const worker =
      mountingBranch === GUWAHATI_HO_BRANCH && body.workerId
        ? db.masters.workers.find((w) => w.id === body.workerId)
        : undefined;
    const scheduledDate = String(body.scheduledDate || '').trim();
    const remarks = String(body.branchAssignmentRemarks || '').trim();

    let updatedCount = 0;
    const updatedJobs: MountingExecutionJob[] = [];

    const normalizedTargets: { jobId?: string; bookingId?: string; lineItemId?: string }[] =
      items.length > 0 ? items : jobIds.map((jobId) => ({ jobId }));

    for (const target of normalizedTargets) {
      let job = target.jobId
        ? db.mountingJobs.find((j) => j.id === target.jobId)
        : undefined;

      if (!job && target.bookingId && target.lineItemId) {
        const booking = db.bookings.find((b) => b.id === target.bookingId);
        const li = booking?.lineItems?.find((item) => item.id === target.lineItemId);
        if (!booking || !li) continue;

        job =
          db.mountingJobs.find(
            (j) => j.bookingId === booking.id && j.lineItemId === li.id
          ) ||
          db.mountingJobs.find(
            (j) => j.bookingId === booking.id && !j.lineItemId && j.siteId === li.siteId
          );

        if (li.mountingStatus === 'Confirm Later' && li.confirmLaterReason) {
          li.issueSolvedBy = actor;
          li.issueSolvedDate = todayIso;
        }
        li.mountingStatus = worker ? 'Assigned to Worker' : 'Confirmed for Execution';
        li.executionConfirmedBy = li.executionConfirmedBy || actor;
        li.executionConfirmedDate = li.executionConfirmedDate || todayIso;
        li.executionConfirmedAt = li.executionConfirmedAt || nowIso;
        if (booking.lineItems.every((item) => isLineItemExecutionConfirmed(item))) {
          booking.status = 'Sent to Execution';
        }

        if (!job) {
          const existingReceipt =
            (db.flexReceipts || []).find(
              (r) => r.bookingId === booking.id && r.lineItemId === li.id
            ) ||
            (db.flexReceipts || []).find(
              (r) =>
                r.bookingId === booking.id &&
                !r.lineItemId &&
                !r.mountingJobId &&
                r.siteId === li.siteId
            );
          const noWorkOrder =
            li.mountingOption === 'Mounting by Client' ||
            li.mountingOption === 'Mounting Not Applicable';
          const rate = !noWorkOrder && worker ? 4.5 : undefined;
          job = {
            id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            bookingId: booking.id,
            bookingNo: booking.bookingNo,
            lineItemId: li.id,
            siteId: li.siteId,
            siteCode: li.siteCode,
            siteLocation: li.siteLocation,
            clientName: booking.clientName,
            campaignName: booking.campaignName,
            totalSqFt: li.totalSqFt,
            mountingOption: li.mountingOption || 'Mounting Execution',
            mountingBranch,
            branchAssignedBy: actor,
            branchAssignedAt: nowIso,
            branchAssignmentRemarks: remarks || undefined,
            marketingRemarks: li.mountingReassignRemarks || booking.remarks || 'Standard execution',
            workerId: !noWorkOrder && worker ? worker.id : undefined,
            workerName: !noWorkOrder && worker ? worker.name : undefined,
            ratePerSqFt: rate,
            jobAmount: !noWorkOrder && worker ? Math.round((rate || 4.5) * li.totalSqFt) : noWorkOrder ? 0 : undefined,
            status: !noWorkOrder && worker ? 'Worker Assigned' : 'Queued for Execution',
            scheduledDate: scheduledDate || li.periodFrom || todayIso,
            flexReceivedDate: existingReceipt?.receivedDate,
            flexReceivedStatus: existingReceipt
              ? existingReceipt.despatchStatus === 'Dispatched to Worker'
                ? 'Dispatched to Site'
                : 'Flex Received'
              : 'Pending Print',
            flexReceiptId: existingReceipt?.id,
            flexReceiptNo: existingReceipt?.receiptNo,
            flexDespatchDate: existingReceipt?.despatchDate,
            confirmedBy: actor,
            updatedAt: nowIso,
          };
          db.mountingJobs.unshift(job);
          if (existingReceipt) {
            existingReceipt.mountingJobId = job.id;
            existingReceipt.movedToMountingJob = true;
            existingReceipt.movedToMountingJobAt = nowIso;
            existingReceipt.movedToMountingJobBy = actor;
          }
          updatedCount += 1;
          updatedJobs.push(job);
          continue;
        }
      }

      if (!job) continue;
      if (
        isJobBranchConfirmedFrozen(job) &&
        job.mountingBranch !== mountingBranch &&
        !verifySuperAdmin(req.headers, req.body)
      ) {
        return res.status(403).json({
          error: `Execution branch for ${job.siteCode} is frozen. Super Admin authentication is required to modify.`,
        });
      }
      if (job.mountingBranch !== mountingBranch || !job.branchAssignedBy) {
        job.mountingBranch = mountingBranch;
        job.branchAssignedBy = actor;
        job.branchAssignedAt = nowIso;
      }
      if (remarks) job.branchAssignmentRemarks = remarks;
      if (scheduledDate) job.scheduledDate = scheduledDate;

      const noWorkOrder =
        job.mountingOption === 'Mounting by Client' ||
        job.mountingOption === 'Mounting Not Applicable';
      if (worker && !noWorkOrder) {
        const rate = job.ratePerSqFt || 4.5;
        job.workerId = worker.id;
        job.workerName = worker.name;
        job.ratePerSqFt = rate;
        job.jobAmount = Math.round(rate * job.totalSqFt);
        if (job.status === 'Queued for Execution') {
          job.status = 'Worker Assigned';
        }
      }
      job.updatedAt = nowIso;
      updatedCount += 1;
      updatedJobs.push(job);
    }

    if (updatedCount === 0) {
      return res.status(404).json({ error: 'No matching jobs found to assign.' });
    }

    broadcastState(`Assigned ${updatedCount} mounting job(s) to ${mountingBranch}`, actor);
    return res.json({ updatedCount, mountingBranch, jobs: updatedJobs });
  });

  const generateNextFlexReceiptNo = () => {
    let maxSeq = 0;
    for (const r of db.flexReceipts || []) {
      const m = /(\d+)$/.exec(r.receiptNo || '');
      if (m) {
        const n = Number(m[1]);
        if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
      }
    }
    return `BNAS-FLX-2026-${String(maxSeq + 1).padStart(3, '0')}`;
  };

  const generateNextFlexDespatchNo = () => {
    let maxSeq = 0;
    for (const r of db.flexReceipts || []) {
      const m = /(\d+)$/.exec(r.despatchNo || '');
      if (m) {
        const n = Number(m[1]);
        if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
      }
    }
    return `BNAS-DSP-2026-${String(maxSeq + 1).padStart(3, '0')}`;
  };

  const syncOrCreateMountingJobFromReceipt = (
    receipt: FlexReceiptRecord,
    actor: string,
    createIfMissing: boolean
  ): MountingExecutionJob | undefined => {
    const nowIso = new Date().toISOString();
    let job = db.mountingJobs.find(
      (j) =>
        (receipt.mountingJobId && j.id === receipt.mountingJobId) ||
        (receipt.bookingId &&
          receipt.lineItemId &&
          j.bookingId === receipt.bookingId &&
          j.lineItemId === receipt.lineItemId) ||
        (receipt.bookingId && j.bookingId === receipt.bookingId && j.siteId === receipt.siteId)
    );

    if (!job && createIfMissing) {
      const bkg = receipt.bookingId
        ? db.bookings.find((b) => b.id === receipt.bookingId)
        : undefined;
      const li = bkg?.lineItems?.find(
        (item) =>
          (receipt.lineItemId && item.id === receipt.lineItemId) ||
          (receipt.siteId && item.siteId === receipt.siteId)
      );
      if (bkg && li) {
        if (li.mountingStatus === 'Confirm Later' && li.confirmLaterReason) {
          li.issueSolvedBy = actor;
          li.issueSolvedDate = receipt.receivedDate;
        }
        li.mountingStatus = 'Confirmed for Execution';
        li.executionConfirmedBy = li.executionConfirmedBy || actor;
        li.executionConfirmedDate = li.executionConfirmedDate || receipt.receivedDate;
        li.executionConfirmedAt = li.executionConfirmedAt || new Date().toISOString();
        const allConfirmed = bkg.lineItems.every((item) => isLineItemExecutionConfirmed(item));
        if (allConfirmed) {
          bkg.status = 'Sent to Execution';
        }
      }

      job = {
        id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        bookingId: bkg?.id || receipt.bookingId || `flex-job-${receipt.id}`,
        bookingNo: bkg?.bookingNo || receipt.bookingNo || receipt.receiptNo,
        lineItemId: li?.id || receipt.lineItemId || receipt.id,
        siteId: li?.siteId || receipt.siteId,
        siteCode: li?.siteCode || receipt.siteCode,
        siteLocation: li?.siteLocation || receipt.siteLocation,
        clientName: bkg?.clientName || receipt.clientName,
        campaignName: bkg?.campaignName || receipt.campaignName,
        totalSqFt: li?.totalSqFt || receipt.totalSqFt,
        mountingOption: li?.mountingOption || 'Mounting Execution',
        marketingRemarks:
          li?.mountingReassignRemarks ||
          bkg?.remarks ||
          receipt.receiptRemarks ||
          `Flex Receipt ${receipt.receiptNo} (${receipt.printerOrSource})`,
        status: 'Queued for Execution',
        scheduledDate: receipt.despatchDate || li?.periodFrom || receipt.receivedDate,
        flexReceivedDate: receipt.receivedDate,
        flexReceivedTime: receipt.receivedTime,
        flexReceivedStatus:
          receipt.despatchStatus === 'Dispatched to Worker'
            ? 'Dispatched to Site'
            : 'Flex Received',
        flexReceiptId: receipt.id,
        flexReceiptNo: receipt.receiptNo,
        flexMovedToJobAt: receipt.movedToMountingJobAt || nowIso,
        flexDespatchDate: receipt.despatchDate,
        flexDespatchTime: receipt.despatchTime,
        confirmedBy: actor,
        updatedAt: nowIso,
      };
      db.mountingJobs.unshift(job);
    }

    if (job) {
      const movedAt = receipt.movedToMountingJobAt || nowIso;
      job.flexReceiptId = receipt.id;
      job.flexReceiptNo = receipt.receiptNo;
      job.flexReceivedDate = receipt.receivedDate;
      job.flexReceivedTime = receipt.receivedTime;
      job.flexMovedToJobAt = movedAt;
      job.flexReceivedStatus =
        receipt.despatchStatus === 'Dispatched to Worker'
          ? 'Dispatched to Site'
          : 'Flex Received';
      if (receipt.despatchDate) {
        job.flexDespatchDate = receipt.despatchDate;
      }
      if (receipt.despatchTime) {
        job.flexDespatchTime = receipt.despatchTime;
      }
      const noWorkOrder =
        job.mountingOption === 'Mounting by Client' ||
        job.mountingOption === 'Mounting Not Applicable';
      if (
        isJobBranchConfirmedFrozen(job) &&
        receipt.despatchStatus === 'Dispatched to Worker' &&
        !noWorkOrder &&
        receipt.workerId
      ) {
        job.workerId = receipt.workerId;
        job.workerName = receipt.workerName;
        const rate = job.ratePerSqFt || 4.5;
        job.ratePerSqFt = rate;
        job.jobAmount = Math.round(rate * job.totalSqFt);
        if (receipt.despatchDate) job.scheduledDate = receipt.despatchDate;
        if (job.status === 'Queued for Execution') {
          job.status = 'Worker Assigned';
        }
      }
      job.updatedAt = nowIso;

      receipt.mountingJobId = job.id;
      receipt.movedToMountingJob = true;
      receipt.movedToMountingJobAt = movedAt;
      receipt.movedToMountingJobBy = receipt.movedToMountingJobBy || actor;
    }

    return job;
  };

  // Flex Receipt Register & Despatch to Worker for Mounting Execution
  app.post('/api/operations/flex-receipts', (req, res) => {
    const body = req.body || {};
    const now = new Date();
    const nowIso = now.toISOString();
    const fallbackTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const receivedDate = String(body.receivedDate || nowIso.slice(0, 10)).trim();
    const receivedTime = String(body.receivedTime || fallbackTime).trim();
    const siteId = String(body.siteId || '').trim();
    const site = db.inventory.find((s) => s.id === siteId);
    const siteCode = String(body.siteCode || site?.code || '').trim();
    const siteLocation = String(body.siteLocation || site?.location || '').trim();
    if (!siteCode) {
      return res.status(400).json({ error: 'Site Code is required for Flex Receipt.' });
    }

    const actor = String(body.actor || 'Operations').trim() || 'Operations';
    const despatchNow = Boolean(body.despatchNow && body.workerId && body.despatchDate);
    const despatchTime = despatchNow
      ? String(body.despatchTime || fallbackTime).trim()
      : undefined;
    const moveToMountingJob = body.moveToMountingJob !== false || despatchNow;
    const worker = body.workerId
      ? db.masters.workers.find((w) => w.id === body.workerId)
      : undefined;

    const matchedJob = db.mountingJobs.find(
      (j) =>
        (body.mountingJobId && j.id === body.mountingJobId) ||
        (body.bookingId && body.lineItemId && j.bookingId === body.bookingId && j.lineItemId === body.lineItemId) ||
        (body.bookingId && j.bookingId === body.bookingId && j.siteId === siteId)
    );

    const receipt: FlexReceiptRecord = {
      id: `flx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      receiptNo: generateNextFlexReceiptNo(),
      receivedDate,
      receivedTime,
      bookingId: body.bookingId || matchedJob?.bookingId || undefined,
      bookingNo: body.bookingNo || matchedJob?.bookingNo || undefined,
      lineItemId: body.lineItemId || matchedJob?.lineItemId || undefined,
      mountingJobId: body.mountingJobId || matchedJob?.id || undefined,
      siteId: siteId || matchedJob?.siteId || '',
      siteCode,
      siteLocation,
      clientName: String(body.clientName || matchedJob?.clientName || 'Direct / Store Stock'),
      campaignName: String(body.campaignName || matchedJob?.campaignName || 'General Campaign'),
      totalSqFt: Number(body.totalSqFt || site?.totalSqFt || matchedJob?.totalSqFt || 0),
      printerOrSource: String(body.printerOrSource || 'Printer / Store').trim(),
      rollsOrQty: Math.max(1, Number(body.rollsOrQty || 1)),
      condition:
        body.condition === 'Damaged / Reprint Needed'
          ? 'Damaged / Reprint Needed'
          : 'Good / Ready',
      receiptRemarks: String(body.receiptRemarks || '').trim(),
      receivedBy: actor,
      despatchStatus: despatchNow ? 'Dispatched to Worker' : 'Received (In Store)',
      despatchDate: despatchNow ? String(body.despatchDate) : undefined,
      despatchTime,
      workerId: despatchNow ? worker?.id || String(body.workerId) : undefined,
      workerName: despatchNow ? worker?.name || String(body.workerName || '') : undefined,
      despatchRemarks: despatchNow ? String(body.despatchRemarks || '').trim() : undefined,
      dispatchedBy: despatchNow ? actor : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (!Array.isArray(db.flexReceipts)) db.flexReceipts = [];
    db.flexReceipts.unshift(receipt);

    const syncedJob = syncOrCreateMountingJobFromReceipt(
      receipt,
      actor,
      moveToMountingJob
    );

    broadcastState(
      `Generated Flex Receipt ${receipt.receiptNo} (${receipt.siteCode}) on ${receivedDate} ${receivedTime}${
        syncedJob ? ' & moved to Mounting Job' : ''
      }${despatchNow ? ` & dispatched to ${receipt.workerName}` : ''}`,
      actor
    );
    return res.json(receipt);
  });

  app.post('/api/operations/flex-receipts/:id/move-to-mounting', (req, res) => {
    const receipt = (db.flexReceipts || []).find((r) => r.id === req.params.id);
    if (!receipt) return res.status(404).json({ error: 'Flex receipt record not found.' });

    const actor = String(req.body?.actor || 'Operations').trim() || 'Operations';
    const nowIso = new Date().toISOString();
    receipt.movedToMountingJobAt = nowIso;
    receipt.movedToMountingJobBy = actor;
    const job = syncOrCreateMountingJobFromReceipt(receipt, actor, true);
    receipt.updatedAt = nowIso;

    broadcastState(
      `Moved Flex Receipt ${receipt.receiptNo} (${receipt.siteCode}) to Mounting Job`,
      actor
    );
    return res.json({ receipt, job });
  });

  // Direct Flex Despatch Entry (Flex Despatched Register)
  app.post('/api/operations/flex-despatch', (req, res) => {
    const body = req.body || {};
    const now = new Date();
    const nowIso = now.toISOString();
    const fallbackTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const despatchDate = String(body.despatchDate || nowIso.slice(0, 10)).trim();
    const despatchTime = String(body.despatchTime || fallbackTime).trim();
    const siteId = String(body.siteId || '').trim();
    const site = db.inventory.find((s) => s.id === siteId);
    const siteCode = String(body.siteCode || site?.code || '').trim();
    const siteLocation = String(body.siteLocation || site?.location || '').trim();
    if (!siteCode) {
      return res.status(400).json({ error: 'Site Code is required for Flex Despatch.' });
    }

    const despatchMode: FlexDespatchMode = (
      ['Handover to Worker', 'Branch Courier / Bus', 'Company Vehicle', 'Self Pickup by Client', 'Other'].includes(
        body.despatchMode
      )
        ? body.despatchMode
        : body.workerId
        ? 'Handover to Worker'
        : 'Branch Courier / Bus'
    ) as FlexDespatchMode;

    const despatchBranch: MountingBranchPart | undefined =
      body.despatchBranch && MOUNTING_BRANCH_PARTS.includes(body.despatchBranch)
        ? (body.despatchBranch as MountingBranchPart)
        : inferMountingBranchFromSite(siteId, siteCode, siteLocation, db.inventory);

    const worker = body.workerId
      ? db.masters.workers.find((w) => w.id === body.workerId)
      : undefined;
    if (body.workerId && !worker) {
      return res.status(404).json({ error: 'Selected worker not found in Master.' });
    }
    if (despatchMode === 'Handover to Worker' && !worker && !body.despatchBranch) {
      return res
        .status(400)
        .json({ error: 'Please select a worker or target branch for flex despatch.' });
    }

    const actor = String(body.actor || 'Operations').trim() || 'Operations';
    const matchedJob = db.mountingJobs.find(
      (j) =>
        (body.mountingJobId && j.id === body.mountingJobId) ||
        (body.bookingId && body.lineItemId && j.bookingId === body.bookingId && j.lineItemId === body.lineItemId) ||
        (body.bookingId && j.bookingId === body.bookingId && j.siteId === siteId)
    );

    const receipt: FlexReceiptRecord = {
      id: `flx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      receiptNo: generateNextFlexReceiptNo(),
      despatchNo: generateNextFlexDespatchNo(),
      receivedDate: String(body.receivedDate || despatchDate),
      receivedTime: String(body.receivedTime || despatchTime),
      bookingId: body.bookingId || matchedJob?.bookingId || undefined,
      bookingNo: body.bookingNo || matchedJob?.bookingNo || undefined,
      lineItemId: body.lineItemId || matchedJob?.lineItemId || undefined,
      mountingJobId: body.mountingJobId || matchedJob?.id || undefined,
      siteId: siteId || matchedJob?.siteId || '',
      siteCode,
      siteLocation,
      clientName: String(body.clientName || matchedJob?.clientName || 'Direct / Store Stock'),
      campaignName: String(body.campaignName || matchedJob?.campaignName || 'General Campaign'),
      totalSqFt: Number(body.totalSqFt || site?.totalSqFt || matchedJob?.totalSqFt || 0),
      printerOrSource: String(body.printerOrSource || 'Flex Store / Direct').trim(),
      rollsOrQty: Math.max(1, Number(body.rollsOrQty || 1)),
      condition:
        body.condition === 'Damaged / Reprint Needed'
          ? 'Damaged / Reprint Needed'
          : 'Good / Ready',
      receiptRemarks: String(body.receiptRemarks || 'Logged via Flex Despatched Register').trim(),
      receivedBy: actor,
      despatchStatus: 'Dispatched to Worker',
      despatchDate,
      despatchTime,
      despatchBranch,
      despatchMode,
      challanOrLrNo: String(body.challanOrLrNo || '').trim() || undefined,
      workerId: worker?.id,
      workerName: worker?.name,
      despatchRemarks: String(body.despatchRemarks || '').trim() || undefined,
      dispatchedBy: actor,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (!Array.isArray(db.flexReceipts)) db.flexReceipts = [];
    db.flexReceipts.unshift(receipt);

    // Sync only if a MountingExecutionJob already exists (branch-assigned)
    syncOrCreateMountingJobFromReceipt(receipt, actor, false);

    broadcastState(
      `Recorded Flex Despatch ${receipt.despatchNo} (${receipt.siteCode}) on ${despatchDate} ${despatchTime}`,
      actor
    );
    return res.json(receipt);
  });

  app.post('/api/operations/flex-receipts/:id/despatch', (req, res) => {
    const receipt = (db.flexReceipts || []).find((r) => r.id === req.params.id);
    if (!receipt) return res.status(404).json({ error: 'Flex receipt record not found.' });

    const {
      despatchDate,
      despatchTime,
      workerId,
      despatchBranch,
      despatchMode,
      challanOrLrNo,
      despatchRemarks,
      actor,
    } = req.body || {};
    if (!despatchDate) {
      return res.status(400).json({ error: 'Despatch date is required.' });
    }
    const resolvedMode: FlexDespatchMode = (
      ['Handover to Worker', 'Branch Courier / Bus', 'Company Vehicle', 'Self Pickup by Client', 'Other'].includes(
        despatchMode
      )
        ? despatchMode
        : workerId
        ? 'Handover to Worker'
        : 'Branch Courier / Bus'
    ) as FlexDespatchMode;
    const worker = workerId
      ? db.masters.workers.find((w) => w.id === workerId)
      : undefined;
    if (workerId && !worker) {
      return res.status(404).json({ error: 'Selected worker not found in Master.' });
    }
    const resolvedBranch: MountingBranchPart | undefined =
      despatchBranch && MOUNTING_BRANCH_PARTS.includes(despatchBranch)
        ? (despatchBranch as MountingBranchPart)
        : receipt.despatchBranch ||
          inferMountingBranchFromSite(
            receipt.siteId,
            receipt.siteCode,
            receipt.siteLocation,
            db.inventory
          );

    if (resolvedMode === 'Handover to Worker' && !worker && !despatchBranch) {
      return res.status(400).json({
        error: 'Please select a mounting worker or target branch for despatch.',
      });
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const fallbackTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const actorName = String(actor || 'Operations').trim() || 'Operations';
    receipt.despatchNo = receipt.despatchNo || generateNextFlexDespatchNo();
    receipt.despatchStatus = 'Dispatched to Worker';
    receipt.despatchDate = String(despatchDate);
    receipt.despatchTime = String(despatchTime || fallbackTime).trim();
    receipt.despatchBranch = resolvedBranch;
    receipt.despatchMode = resolvedMode;
    receipt.challanOrLrNo = String(challanOrLrNo || '').trim() || undefined;
    receipt.workerId = worker?.id;
    receipt.workerName = worker?.name;
    receipt.despatchRemarks = String(despatchRemarks || '').trim();
    receipt.dispatchedBy = actorName;
    receipt.updatedAt = nowIso;

    // Sync to existing branch-assigned Mounting Job if present (do not create before branch assignment)
    syncOrCreateMountingJobFromReceipt(receipt, actorName, false);

    broadcastState(
      `Dispatched ${receipt.siteCode} (${receipt.despatchNo} / ${receipt.receiptNo})${
        worker ? ` to ${worker.name}` : resolvedBranch ? ` to ${resolvedBranch}` : ''
      } on ${despatchDate} ${receipt.despatchTime}`,
      actorName
    );
    return res.json(receipt);
  });

  app.post('/api/operations/flex-receipts/:id/undo-despatch', (req, res) => {
    const receipt = (db.flexReceipts || []).find((r) => r.id === req.params.id);
    if (!receipt) return res.status(404).json({ error: 'Flex receipt record not found.' });

    const nowIso = new Date().toISOString();
    receipt.despatchStatus = 'Received (In Store)';
    receipt.despatchNo = undefined;
    receipt.despatchDate = undefined;
    receipt.despatchTime = undefined;
    receipt.despatchBranch = undefined;
    receipt.despatchMode = undefined;
    receipt.challanOrLrNo = undefined;
    receipt.workerId = undefined;
    receipt.workerName = undefined;
    receipt.despatchRemarks = undefined;
    receipt.dispatchedBy = undefined;
    receipt.updatedAt = nowIso;

    const job = db.mountingJobs.find(
      (j) =>
        (receipt.mountingJobId && j.id === receipt.mountingJobId) ||
        (receipt.bookingId &&
          receipt.lineItemId &&
          j.bookingId === receipt.bookingId &&
          j.lineItemId === receipt.lineItemId)
    );
    if (job) {
      job.flexReceivedStatus = 'Flex Received';
      job.flexDespatchDate = undefined;
      job.flexDespatchTime = undefined;
      job.updatedAt = nowIso;
    }

    broadcastState(
      `Reverted flex despatch for ${receipt.siteCode} back to In Store`,
      String(req.body?.actor || 'Operations')
    );
    return res.json(receipt);
  });

  app.delete('/api/operations/flex-receipts/:id', (req, res) => {
    const idx = (db.flexReceipts || []).findIndex((r) => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Flex receipt record not found.' });
    const removed = db.flexReceipts[idx];
    db.flexReceipts.splice(idx, 1);

    const hasOtherForJob = db.flexReceipts.find(
      (r) =>
        (removed.mountingJobId && r.mountingJobId === removed.mountingJobId) ||
        (removed.bookingId &&
          removed.lineItemId &&
          r.bookingId === removed.bookingId &&
          r.lineItemId === removed.lineItemId)
    );
    const job = db.mountingJobs.find(
      (j) =>
        (removed.mountingJobId && j.id === removed.mountingJobId) ||
        (removed.bookingId &&
          removed.lineItemId &&
          j.bookingId === removed.bookingId &&
          j.lineItemId === removed.lineItemId)
    );
    if (job) {
      if (hasOtherForJob) {
        job.flexReceiptId = hasOtherForJob.id;
        job.flexReceiptNo = hasOtherForJob.receiptNo;
        job.flexReceivedDate = hasOtherForJob.receivedDate;
        job.flexReceivedTime = hasOtherForJob.receivedTime;
        job.flexMovedToJobAt = hasOtherForJob.movedToMountingJobAt;
        job.flexDespatchDate = hasOtherForJob.despatchDate;
        job.flexDespatchTime = hasOtherForJob.despatchTime;
        job.flexReceivedStatus =
          hasOtherForJob.despatchStatus === 'Dispatched to Worker'
            ? 'Dispatched to Site'
            : 'Flex Received';
      } else {
        job.flexReceivedStatus = 'Pending Print';
        job.flexReceivedDate = undefined;
        job.flexReceivedTime = undefined;
        job.flexReceiptId = undefined;
        job.flexReceiptNo = undefined;
        job.flexMovedToJobAt = undefined;
        job.flexDespatchDate = undefined;
        job.flexDespatchTime = undefined;
      }
      job.updatedAt = new Date().toISOString();
    }

    broadcastState(`Deleted flex receipt ${removed.receiptNo}`, 'Operations');
    return res.json({ ok: true });
  });

  // PPT Proposals
  app.post('/api/ppt-proposals', (req, res) => {
    const proposal = {
      id: `ppt-${Date.now()}`,
      ...req.body,
      createdAt: new Date().toISOString(),
    };
    db.pptProposals.unshift(proposal);
    broadcastState(`Saved PPT Proposal "${proposal.title}"`, proposal.createdBy || 'Marketing');
    return res.json(proposal);
  });

  // Purchase Orders & Work Orders (Marketing & Operations)
  app.post('/api/purchase-orders', (req, res) => {
    const requestedJobIds: string[] = Array.from(
      new Set(
        [
          ...(Array.isArray(req.body?.mountingJobIds) ? req.body.mountingJobIds : []),
          ...(req.body?.mountingJobId ? [req.body.mountingJobId] : []),
        ]
          .map((id) => String(id || '').trim())
          .filter(Boolean)
      )
    );
    const targetJobs = requestedJobIds
      .map((id) => db.mountingJobs.find((j) => j.id === id))
      .filter((j): j is MountingExecutionJob => Boolean(j));

    if (requestedJobIds.length > 0 && targetJobs.length !== requestedJobIds.length) {
      return res.status(404).json({ error: 'One or more selected mounting jobs were not found.' });
    }

    if (
      req.body?.poCategory === 'Mounting Execution' ||
      (requestedJobIds.length > 0 &&
        (req.body?.poCategory === 'Flex Printing' || req.body?.documentType === 'Work Order'))
    ) {
      for (const tJob of targetJobs) {
        if (!isJobBranchConfirmedFrozen(tJob)) {
          return res.status(403).json({
            error: `Confirm & Lock Execution Branch for ${tJob.siteCode} in Assign Mounting Job before issuing a Mounting Work Order.`,
          });
        }
        if (tJob.mountingBranch !== GUWAHATI_HO_BRANCH) {
          return res.status(403).json({
            error: `Work Order / Mounting Execution PO can ONLY be issued for Sent to Guwahati HO FOR MOUNTING (${tJob.siteCode} is under ${tJob.mountingBranch}).`,
          });
        }
        if (
          tJob.mountingOption === 'Mounting by Client' ||
          tJob.mountingOption === 'Mounting Not Applicable'
        ) {
          return res.status(400).json({
            error: `No Work Order / Worker PO is allowed when mounting is set to ${tJob.mountingOption} (${tJob.siteCode}).`,
          });
        }
      }

      if (targetJobs.length === 0) {
        const effectiveOpt = req.body?.mountingOption;
        if (
          effectiveOpt === 'Mounting by Client' ||
          effectiveOpt === 'Mounting Not Applicable'
        ) {
          return res.status(400).json({
            error: `No Work Order / Worker PO is allowed when mounting is set to ${effectiveOpt}.`,
          });
        }
      }

      if (targetJobs.length > 1) {
        const workerKeys = new Set(
          targetJobs.map((j) => (j.workerId || j.workerName || '').trim()).filter(Boolean)
        );
        if (workerKeys.size === 0) {
          return res.status(400).json({
            error:
              'Please select a Worker from Master for the mounting jobs before issuing a consolidated Work Order.',
          });
        }
        if (workerKeys.size > 1) {
          return res.status(400).json({
            error:
              'One consolidated Work Order can only combine mounting jobs assigned to the SAME worker.',
          });
        }
      }
    }

    const seq = db.purchaseOrders.length + 41;
    const isWorkOrder =
      req.body?.documentType === 'Work Order' ||
      req.body?.department === 'Operations';
    const printClientName =
      req.body?.printClientName !== undefined
        ? Boolean(req.body.printClientName)
        : req.body?.printClientAndCampaign !== undefined
        ? Boolean(req.body.printClientAndCampaign)
        : true;
    const printCampaignName =
      req.body?.printCampaignName !== undefined
        ? Boolean(req.body.printCampaignName)
        : req.body?.printClientAndCampaign !== undefined
        ? Boolean(req.body.printClientAndCampaign)
        : true;
    const resolveInventorySpec = (siteId?: string, siteCode?: string) => {
      const matched = db.inventory.find(
        (s) => (siteId && s.id === siteId) || (siteCode && s.code === siteCode)
      );
      if (!matched) return null;
      return {
        size:
          matched.widthFt && matched.heightFt
            ? `${matched.widthFt} x ${matched.heightFt} ft`
            : undefined,
        widthFt: matched.widthFt || undefined,
        heightFt: matched.heightFt || undefined,
        lightingType: matched.type || undefined,
      };
    };
    const enrichedItems = Array.isArray(req.body?.items)
      ? req.body.items.map((it: Record<string, unknown>) => {
          const spec = resolveInventorySpec(
            it.siteId ? String(it.siteId) : undefined,
            it.siteCode ? String(it.siteCode) : undefined
          );
          return {
            ...it,
            size:
              it.size && String(it.size).trim()
                ? String(it.size).trim()
                : spec?.size,
            widthFt:
              it.widthFt !== undefined && Number(it.widthFt) > 0
                ? Number(it.widthFt)
                : spec?.widthFt,
            heightFt:
              it.heightFt !== undefined && Number(it.heightFt) > 0
                ? Number(it.heightFt)
                : spec?.heightFt,
            lightingType:
              it.lightingType && String(it.lightingType).trim()
                ? String(it.lightingType).trim()
                : spec?.lightingType,
          };
        })
      : undefined;
    const topSiteSpec = resolveInventorySpec(
      req.body?.siteId ? String(req.body.siteId) : undefined,
      req.body?.siteCode ? String(req.body.siteCode) : undefined
    );
    const normalizedBudgetLineItems = Array.isArray(req.body?.budgetLineItems)
      ? req.body.budgetLineItems
          .map((row: Record<string, unknown>, idx: number) => {
            const amountMode = row.amountMode === 'direct' ? 'direct' : 'calculated';
            const qty = Math.max(1, Number(row.qty || 1));
            const unitRate = Math.max(0, Number(row.unitRate || 0));
            const rawAmt = Math.max(0, Number(row.amount ?? row.estimatedAmount ?? 0));
            const amount =
              amountMode === 'direct'
                ? rawAmt
                : rawAmt > 0
                ? rawAmt
                : Math.round(qty * unitRate);
            return {
              id: String(row.id || `po-bgt-${Date.now()}-${idx}`),
              head: String(row.head || 'Operations').trim() || 'Operations',
              particulars: String(row.particulars || '').trim(),
              amountMode,
              qty: amountMode === 'direct' ? 1 : qty,
              unitRate: amountMode === 'direct' ? 0 : unitRate,
              amount,
            };
          })
          .filter(
            (r: { particulars: string; amount: number }) =>
              Boolean(r.particulars) || r.amount > 0
          )
      : undefined;
    const isOpDirectWorkOrder =
      req.body?.workOrderSeries === 'OPDIRECT' ||
      (req.body?.department === 'Operations' &&
        requestedJobIds.length === 0 &&
        req.body?.poCategory !== 'Mounting Execution');
    const currentYear = new Date().getFullYear();
    const opDirectPrefix = `BNAS/OPDIRECT/${currentYear}/`;
    const nextOpDirectSl =
      db.purchaseOrders.reduce((maxSl, existingPo) => {
        const num = String(existingPo.poNumber || '');
        if (!num.startsWith(opDirectPrefix)) return maxSl;
        const parsed = parseInt(num.slice(opDirectPrefix.length), 10);
        return Number.isFinite(parsed) && parsed > maxSl ? parsed : maxSl;
      }, 0) + 1;
    const generatedPoNumber = isOpDirectWorkOrder
      ? `${opDirectPrefix}${String(nextOpDirectSl).padStart(3, '0')}`
      : isWorkOrder
      ? `BNAS-WO-${currentYear}-0${seq}`
      : `BNAS-PO-${currentYear}-0${seq}`;

    const po = {
      id: `po-${Date.now()}`,
      ...req.body,
      jobBookRefNo:
        req.body?.jobBookRefNo && String(req.body.jobBookRefNo).trim()
          ? String(req.body.jobBookRefNo).trim()
          : undefined,
      removeBookRefNo:
        req.body?.removeBookRefNo && String(req.body.removeBookRefNo).trim()
          ? String(req.body.removeBookRefNo).trim()
          : undefined,
      size:
        req.body?.size && String(req.body.size).trim()
          ? String(req.body.size).trim()
          : topSiteSpec?.size,
      lightingType:
        req.body?.lightingType && String(req.body.lightingType).trim()
          ? String(req.body.lightingType).trim()
          : topSiteSpec?.lightingType,
      items: enrichedItems ?? req.body?.items,
      budgetLineItems:
        normalizedBudgetLineItems && normalizedBudgetLineItems.length > 0
          ? normalizedBudgetLineItems
          : undefined,
      mountingJobIds: requestedJobIds.length > 0 ? requestedJobIds : undefined,
      printClientName,
      printCampaignName,
      printClientAndCampaign: printClientName && printCampaignName,
      poNumber: generatedPoNumber,
      documentType: isWorkOrder ? 'Work Order' : 'PO',
      workOrderStatus:
        req.body?.workOrderStatus === 'Pending' ||
        req.body?.workOrderStatus === 'In-Progress' ||
        req.body?.workOrderStatus === 'Completed'
          ? req.body.workOrderStatus
          : 'Pending',
      createdAt: new Date().toISOString(),
    };
    db.purchaseOrders.unshift(po);
    for (const linkedJob of targetJobs) {
      linkedJob.poNumber = po.poNumber;
      linkedJob.updatedAt = new Date().toISOString();
    }
    broadcastState(
      `Issued ${isWorkOrder ? 'Work Order' : 'PO'} ${po.poNumber}${
        targetJobs.length > 1 ? ` (${targetJobs.length} Mounting Jobs)` : ''
      }`,
      po.createdBy || 'Team'
    );
    return res.json(po);
  });

  app.patch('/api/purchase-orders/:id/status', (req, res) => {
    const existing = db.purchaseOrders.find((p) => p.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Work Order / Purchase Order not found.' });
    }
    const nextStatus = req.body?.workOrderStatus;
    if (
      nextStatus !== 'Pending' &&
      nextStatus !== 'In-Progress' &&
      nextStatus !== 'Completed'
    ) {
      return res.status(400).json({
        error: 'Status must be Pending, In-Progress, or Completed.',
      });
    }
    const actor =
      String(req.body?.actor || req.body?.modifiedBy || 'Operations').trim() ||
      'Operations';
    existing.workOrderStatus = nextStatus;
    existing.updatedAt = new Date().toISOString();
    existing.modifiedBy = actor;
    broadcastState(
      `Updated ${existing.poNumber} status to ${nextStatus}`,
      actor
    );
    return res.json(existing);
  });

  app.patch('/api/purchase-orders/:id', (req, res) => {
    const existing = db.purchaseOrders.find((p) => p.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Work Order / Purchase Order not found.' });
    }

    const isWorkOrder =
      existing.documentType === 'Work Order' ||
      existing.poNumber.includes('-WO-') ||
      existing.department === 'Operations';
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: isWorkOrder
          ? `Work Order ${existing.poNumber} is already issued. Admin (Super Admin) authentication is required to modify.`
          : `Purchase Order ${existing.poNumber} is already issued. Admin (Super Admin) authentication is required to modify.`,
      });
    }
    const actor = String(req.body?.modifiedBy || req.body?.actor || 'Operations').trim() || 'Operations';

    // Validate linked mounting jobs when modifying a Work Order or Mounting Execution PO
    const incomingItems = Array.isArray(req.body?.items) ? req.body.items : existing.items;
    const incomingJobIds: string[] = Array.isArray(req.body?.mountingJobIds)
      ? Array.from(
          new Set(
            req.body.mountingJobIds
              .map((id: unknown) => String(id || '').trim())
              .filter(Boolean)
          )
        )
      : Array.isArray(incomingItems)
      ? Array.from(
          new Set(
            incomingItems
              .map((it: { mountingJobId?: string }) => String(it?.mountingJobId || '').trim())
              .filter(Boolean)
          )
        )
      : existing.mountingJobIds || (existing.mountingJobId ? [existing.mountingJobId] : []);

    const linkedJobs = incomingJobIds
      .map((id) => db.mountingJobs.find((j) => j.id === id))
      .filter((j): j is MountingExecutionJob => Boolean(j));

    if (
      (isWorkOrder || existing.poCategory === 'Mounting Execution') &&
      incomingJobIds.length > 0
    ) {
      if (linkedJobs.length !== incomingJobIds.length) {
        return res.status(404).json({ error: 'One or more linked mounting jobs were not found.' });
      }
      for (const tJob of linkedJobs) {
        if (!isJobBranchConfirmedFrozen(tJob)) {
          return res.status(403).json({
            error: `Confirm & Lock Execution Branch for ${tJob.siteCode} before linking it to a Work Order.`,
          });
        }
        if (tJob.mountingBranch !== GUWAHATI_HO_BRANCH) {
          return res.status(403).json({
            error: `Work Order can ONLY include Sent to Guwahati HO FOR MOUNTING jobs (${tJob.siteCode} is under ${tJob.mountingBranch}).`,
          });
        }
        if (
          tJob.mountingOption === 'Mounting by Client' ||
          tJob.mountingOption === 'Mounting Not Applicable'
        ) {
          return res.status(400).json({
            error: `Cannot include ${tJob.siteCode} (${tJob.mountingOption}) in a Mounting Work Order.`,
          });
        }
      }
    }

    // Resolve worker from master if workerId changed
    const resolvedWorker = req.body?.workerId
      ? db.masters.workers.find((w) => w.id === req.body.workerId)
      : existing.workerId
      ? db.masters.workers.find((w) => w.id === existing.workerId)
      : undefined;

    const nextVendorOrWorkerName =
      req.body?.vendorOrWorkerName !== undefined
        ? String(req.body.vendorOrWorkerName).trim() || existing.vendorOrWorkerName
        : resolvedWorker?.name || existing.vendorOrWorkerName;
    const nextWorkerId =
      req.body?.workerId !== undefined ? req.body.workerId || undefined : existing.workerId;
    const nextWorkerMobile =
      req.body?.workerMobile !== undefined
        ? String(req.body.workerMobile || '').trim() || undefined
        : resolvedWorker?.mobileNo || existing.workerMobile;

    const nextExecutionMode =
      req.body?.executionMode === 'Direct from HO' ||
      req.body?.executionMode === 'Despatched to Worker'
        ? req.body.executionMode
        : existing.executionMode;

    const nextPrintClientName =
      req.body?.printClientName !== undefined
        ? Boolean(req.body.printClientName)
        : existing.printClientName !== undefined
        ? existing.printClientName
        : existing.printClientAndCampaign !== undefined
        ? existing.printClientAndCampaign
        : true;

    const nextPrintCampaignName =
      req.body?.printCampaignName !== undefined
        ? Boolean(req.body.printCampaignName)
        : existing.printCampaignName !== undefined
        ? existing.printCampaignName
        : existing.printClientAndCampaign !== undefined
        ? existing.printClientAndCampaign
        : true;

    const normalizedItems = Array.isArray(incomingItems)
      ? incomingItems.map((it: Record<string, unknown>) => {
          const sqFt = Number(it.totalSqFt || 0);
          const rate = Number(it.rate || 0);
          const amount =
            it.amount !== undefined && it.amount !== null && !Number.isNaN(Number(it.amount))
              ? Number(it.amount)
              : Math.round(sqFt * rate);
          const siteIdStr = String(it.siteId || '');
          const siteCodeStr = String(it.siteCode || '');
          const matchedSite = db.inventory.find(
            (s) =>
              (siteIdStr && s.id === siteIdStr) ||
              (siteCodeStr && s.code === siteCodeStr)
          );
          const fallbackSize =
            matchedSite && matchedSite.widthFt && matchedSite.heightFt
              ? `${matchedSite.widthFt} x ${matchedSite.heightFt} ft`
              : undefined;
          return {
            mountingJobId: it.mountingJobId ? String(it.mountingJobId) : undefined,
            bookingNo: it.bookingNo ? String(it.bookingNo) : undefined,
            siteId: siteIdStr,
            siteCode: siteCodeStr,
            siteLocation: String(it.siteLocation || ''),
            size:
              it.size !== undefined && String(it.size).trim()
                ? String(it.size).trim()
                : fallbackSize,
            widthFt:
              it.widthFt !== undefined && Number(it.widthFt) > 0
                ? Number(it.widthFt)
                : matchedSite?.widthFt || undefined,
            heightFt:
              it.heightFt !== undefined && Number(it.heightFt) > 0
                ? Number(it.heightFt)
                : matchedSite?.heightFt || undefined,
            lightingType:
              it.lightingType !== undefined && String(it.lightingType).trim()
                ? String(it.lightingType).trim()
                : matchedSite?.type || undefined,
            clientName: it.clientName !== undefined ? String(it.clientName) : undefined,
            campaignName: it.campaignName !== undefined ? String(it.campaignName) : undefined,
            executionMode:
              it.executionMode === 'Direct from HO' || it.executionMode === 'Despatched to Worker'
                ? it.executionMode
                : nextExecutionMode,
            jobStatus: it.jobStatus ? String(it.jobStatus) : undefined,
            totalSqFt: sqFt,
            rate,
            amount,
            isFixedRate: Boolean(it.isFixedRate),
          };
        })
      : undefined;

    const computedTotalSqFt =
      normalizedItems && normalizedItems.length > 0
        ? normalizedItems.reduce((sum, it) => sum + Number(it.totalSqFt || 0), 0)
        : req.body?.totalSqFt !== undefined
        ? Number(req.body.totalSqFt || 0)
        : existing.totalSqFt;

    const nextBudgetLineItems = Array.isArray(req.body?.budgetLineItems)
      ? req.body.budgetLineItems
          .map((row: Record<string, unknown>, idx: number) => {
            const amountMode = row.amountMode === 'direct' ? 'direct' : 'calculated';
            const qty = Math.max(1, Number(row.qty || 1));
            const unitRate = Math.max(0, Number(row.unitRate || 0));
            const rawAmt = Math.max(0, Number(row.amount ?? row.estimatedAmount ?? 0));
            const amount =
              amountMode === 'direct'
                ? rawAmt
                : rawAmt > 0
                ? rawAmt
                : Math.round(qty * unitRate);
            return {
              id: String(row.id || `po-bgt-${Date.now()}-${idx}`),
              head: String(row.head || 'Operations').trim() || 'Operations',
              particulars: String(row.particulars || '').trim(),
              amountMode,
              qty: amountMode === 'direct' ? 1 : qty,
              unitRate: amountMode === 'direct' ? 0 : unitRate,
              amount,
            };
          })
          .filter(
            (r: { particulars: string; amount: number }) =>
              Boolean(r.particulars) || r.amount > 0
          )
      : existing.budgetLineItems;

    const budgetLinesSum = Array.isArray(nextBudgetLineItems)
      ? nextBudgetLineItems.reduce((sum, it) => sum + Number(it.amount || 0), 0)
      : 0;

    const computedAmount =
      normalizedItems && normalizedItems.length > 0
        ? normalizedItems.reduce((sum, it) => sum + Number(it.amount || 0), 0) + budgetLinesSum
        : req.body?.amount !== undefined
        ? Number(req.body.amount || 0)
        : budgetLinesSum > 0
        ? budgetLinesSum
        : existing.amount;

    const nextLinkedBookings =
      normalizedItems && normalizedItems.length > 0
        ? Array.from(new Set(normalizedItems.map((i) => i.bookingNo || '').filter(Boolean)))
        : existing.linkedBookingNos;

    const derivedClients =
      normalizedItems && normalizedItems.length > 0
        ? Array.from(new Set(normalizedItems.map((i) => (i.clientName || '').trim()).filter(Boolean)))
        : [];
    const derivedCampaigns =
      normalizedItems && normalizedItems.length > 0
        ? Array.from(
            new Set(normalizedItems.map((i) => (i.campaignName || '').trim()).filter(Boolean))
          )
        : [];

    const prevJobIds = new Set<string>(
      existing.mountingJobIds && existing.mountingJobIds.length > 0
        ? existing.mountingJobIds
        : existing.mountingJobId
        ? [existing.mountingJobId]
        : []
    );

    // Update PurchaseOrder / WorkOrder record
    existing.vendorOrWorkerName = nextVendorOrWorkerName;
    existing.workerId = nextWorkerId;
    existing.workerMobile = nextWorkerMobile;
    existing.executionMode = nextExecutionMode;
    existing.printClientName = nextPrintClientName;
    existing.printCampaignName = nextPrintCampaignName;
    existing.printClientAndCampaign = nextPrintClientName && nextPrintCampaignName;
    if (req.body?.description !== undefined) {
      existing.description = String(req.body.description);
    }
    if (req.body?.jobBookRefNo !== undefined) {
      const trimmedJobRef = String(req.body.jobBookRefNo || '').trim();
      existing.jobBookRefNo = trimmedJobRef || undefined;
    }
    if (req.body?.removeBookRefNo !== undefined) {
      const trimmedRemoveRef = String(req.body.removeBookRefNo || '').trim();
      existing.removeBookRefNo = trimmedRemoveRef || undefined;
    }
    if (
      req.body?.workOrderStatus === 'Pending' ||
      req.body?.workOrderStatus === 'In-Progress' ||
      req.body?.workOrderStatus === 'Completed'
    ) {
      existing.workOrderStatus = req.body.workOrderStatus;
    }
    if (req.body?.budgetLineItems !== undefined) {
      existing.budgetLineItems =
        nextBudgetLineItems && nextBudgetLineItems.length > 0
          ? nextBudgetLineItems
          : undefined;
    }
    if (normalizedItems) {
      existing.items = normalizedItems;
      existing.siteCode =
        normalizedItems.length === 1
          ? normalizedItems[0].siteCode
          : normalizedItems.length > 1
          ? `${normalizedItems.length} Sites (${normalizedItems.map((i) => i.siteCode).join(', ')})`
          : existing.siteCode;
      existing.siteId = normalizedItems.length === 1 ? normalizedItems[0].siteId : undefined;
      existing.rate = normalizedItems.length === 1 ? normalizedItems[0].rate : undefined;
    } else if (req.body?.rate !== undefined) {
      existing.rate = Number(req.body.rate);
    }
    existing.totalSqFt = computedTotalSqFt;
    existing.amount = computedAmount;
    existing.linkedBookingNos = nextLinkedBookings;
    existing.clientName =
      req.body?.clientName !== undefined
        ? String(req.body.clientName)
        : derivedClients.length > 0
        ? derivedClients.join(', ')
        : existing.clientName;
    existing.campaignName =
      req.body?.campaignName !== undefined
        ? String(req.body.campaignName)
        : derivedCampaigns.length > 0
        ? derivedCampaigns.join(', ')
        : existing.campaignName;
    existing.mountingJobIds = incomingJobIds.length > 0 ? incomingJobIds : undefined;
    existing.mountingJobId = incomingJobIds[0] || undefined;
    existing.updatedAt = new Date().toISOString();
    existing.modifiedBy = actor;

    // Detach poNumber from jobs removed from this Work Order
    for (const oldJobId of prevJobIds) {
      if (!incomingJobIds.includes(oldJobId)) {
        const removedJob = db.mountingJobs.find((j) => j.id === oldJobId);
        if (removedJob && removedJob.poNumber === existing.poNumber) {
          removedJob.poNumber = undefined;
          removedJob.updatedAt = new Date().toISOString();
        }
      }
    }

    // Sync linked mounting jobs with updated WO details
    for (const linkedJob of linkedJobs) {
      linkedJob.poNumber = existing.poNumber;
      if (nextWorkerId) {
        linkedJob.workerId = nextWorkerId;
        linkedJob.workerName = nextVendorOrWorkerName;
      }
      const matchedLine = normalizedItems?.find((i) => i.mountingJobId === linkedJob.id);
      if (matchedLine) {
        linkedJob.isFixedRate = Boolean(matchedLine.isFixedRate);
        if (matchedLine.isFixedRate) {
          linkedJob.jobAmount = matchedLine.amount;
        } else if (matchedLine.rate > 0) {
          linkedJob.ratePerSqFt = matchedLine.rate;
          linkedJob.jobAmount = matchedLine.amount;
        }
        if (
          matchedLine.executionMode === 'Direct from HO' ||
          matchedLine.executionMode === 'Despatched to Worker'
        ) {
          linkedJob.executionMode = matchedLine.executionMode;
        }
        if (
          matchedLine.jobStatus === 'Queued for Execution' ||
          matchedLine.jobStatus === 'Worker Assigned' ||
          matchedLine.jobStatus === 'Mounted' ||
          matchedLine.jobStatus === 'Remounting Required'
        ) {
          linkedJob.status = matchedLine.jobStatus;
        }
      }
      linkedJob.updatedAt = new Date().toISOString();
    }

    broadcastState(
      `Modified ${isWorkOrder ? 'Work Order' : 'PO'} ${existing.poNumber}`,
      actor
    );
    return res.json(existing);
  });

  // Expenses (Operations & Finance)
  const buildMonthlyExpenseBreakup = (
    periodFrom: string,
    periodTo: string,
    totalAmount: number
  ) => {
    const startMatch = periodFrom.match(/^(\d{4})-(\d{2})-\d{2}$/);
    const endMatch = periodTo.match(/^(\d{4})-(\d{2})-\d{2}$/);
    if (!startMatch || !endMatch) return null;
    const startY = Number(startMatch[1]);
    const startM = Number(startMatch[2]);
    const endY = Number(endMatch[1]);
    const endM = Number(endMatch[2]);
    const totalMonths = (endY - startY) * 12 + (endM - startM) + 1;
    if (totalMonths < 1 || totalMonths > 120) return null;

    const MONTH_NAMES = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const baseMonthly = Math.floor((totalAmount / totalMonths) * 100) / 100;
    const rows: { monthKey: string; monthLabel: string; amount: number }[] = [];
    let running = 0;
    for (let i = 0; i < totalMonths; i++) {
      const mIdx = (startM - 1 + i) % 12;
      const y = startY + Math.floor((startM - 1 + i) / 12);
      const monthKey = `${y}-${String(mIdx + 1).padStart(2, '0')}`;
      const monthLabel = `${MONTH_NAMES[mIdx]} ${y}`;
      const amt =
        i === totalMonths - 1
          ? Math.round((totalAmount - running) * 100) / 100
          : baseMonthly;
      running = Math.round((running + amt) * 100) / 100;
      rows.push({ monthKey, monthLabel, amount: amt });
    }
    const monthlyAmount = Math.round((totalAmount / totalMonths) * 100) / 100;
    return { periodMonths: totalMonths, monthlyAmount, monthlyBreakup: rows };
  };

  app.post('/api/expenses', (req, res) => {
    const expenseHead = String(req.body?.expenseHead || '').trim().slice(0, 120);
    if (!expenseHead) {
      return res.status(400).json({ error: 'Expense Head / Tax Category is required.' });
    }
    const requiresTransportMode = /\b(transport|transportation|courier|freight|logistics|cargo)\b/i.test(
      expenseHead
    );
    const modeOfTransport = String(req.body?.modeOfTransport || '').trim().slice(0, 120);
    if (requiresTransportMode && !modeOfTransport) {
      return res.status(400).json({
        error: 'Mode of Transport is required when Transportation / Courier is selected.',
      });
    }
    const amount = Math.round(Number(req.body?.amount || 0) * 100) / 100;
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Expense amount must be greater than zero.' });
    }
    const expenseDate =
      String(req.body?.expenseDate || '').trim() || new Date().toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expenseDate)) {
      return res.status(400).json({ error: 'Valid Expense Date (YYYY-MM-DD) is required.' });
    }

    const department: 'Operations' | 'Finance' =
      req.body?.department === 'Operations' ? 'Operations' : 'Finance';

    const rawSiteId = String(req.body?.siteId || '').trim();
    const matchedSite = rawSiteId
      ? db.inventory.find((s) => s.id === rawSiteId)
      : undefined;

    const periodFrom = String(req.body?.periodFrom || '').trim();
    const periodTo = String(req.body?.periodTo || '').trim();
    let periodMeta:
      | {
          periodFrom: string;
          periodTo: string;
          periodMonths: number;
          monthlyAmount: number;
          monthlyBreakup: { monthKey: string; monthLabel: string; amount: number }[];
        }
      | undefined;

    if (periodFrom || periodTo) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(periodFrom) || !/^\d{4}-\d{2}-\d{2}$/.test(periodTo)) {
        return res
          .status(400)
          .json({ error: 'Both Period From and Period To dates (YYYY-MM-DD) are required.' });
      }
      if (periodTo < periodFrom) {
        return res
          .status(400)
          .json({ error: 'Period To date cannot be earlier than Period From date.' });
      }
      const computed = buildMonthlyExpenseBreakup(periodFrom, periodTo, amount);
      if (!computed) {
        return res
          .status(400)
          .json({ error: 'Expense period must be between 1 and 120 months.' });
      }
      periodMeta = {
        periodFrom,
        periodTo,
        ...computed,
      };
    }

    const jvYear = expenseDate.slice(0, 4);
    const jvPrefix = `BNAS-JV-${jvYear}-`;
    let maxJvSeq = 0;
    const expPrefix = `BNAS-EXP-${jvYear}-`;
    let maxExpSeq = 0;
    for (const existing of db.expenses) {
      const m = String(existing.journalNo || '').match(/^BNAS-JV-(\d{4})-(\d+)$/);
      if (m && m[1] === jvYear) {
        maxJvSeq = Math.max(maxJvSeq, parseInt(m[2], 10) || 0);
      }
      const em = String(existing.expenseNo || '').match(/^BNAS-EXP-(\d{4})-(\d+)$/);
      if (em && em[1] === jvYear) {
        maxExpSeq = Math.max(maxExpSeq, parseInt(em[2], 10) || 0);
      }
    }
    const journalNo = `${jvPrefix}${String(maxJvSeq + 1).padStart(3, '0')}`;
    const expenseNo = `${expPrefix}${String(maxExpSeq + 1).padStart(3, '0')}`;

    const exp = {
      id: `exp-${Date.now()}`,
      expenseNo,
      journalNo,
      department,
      siteId: matchedSite ? matchedSite.id : rawSiteId || undefined,
      siteCode: matchedSite
        ? matchedSite.code
        : String(req.body?.siteCode || '').trim().slice(0, 60) || undefined,
      siteLocation: matchedSite
        ? matchedSite.location
        : String(req.body?.siteLocation || '').trim().slice(0, 200) || undefined,
      expenseHead,
      modeOfTransport: modeOfTransport || undefined,
      amount,
      expenseDate,
      ...(periodMeta || {}),
      remarks: String(req.body?.remarks || '').trim().slice(0, 400),
      createdBy: String(req.body?.createdBy || 'Team').trim().slice(0, 80) || 'Team',
      createdAt: new Date().toISOString(),
    };
    db.expenses.unshift(exp);
    broadcastState(
      periodMeta
        ? `Issued ${expenseNo} / ${journalNo} for ${exp.expenseHead} (${periodMeta.periodMonths} mos @ Rs ${periodMeta.monthlyAmount.toLocaleString('en-IN')}/mo)`
        : `Issued ${expenseNo} for ${exp.expenseHead}`,
      exp.createdBy || 'Team'
    );
    return res.json(exp);
  });

  // Actual Billing (Operations & Finance)
  app.post('/api/actual-billings', (req, res) => {
    const billNo = String(req.body?.billNo || '').trim();
    const baseAmount = Number(req.body?.baseAmount || 0);
    if (!billNo || baseAmount <= 0) {
      return res.status(400).json({ error: 'Bill No and Base Amount (> 0) are required.' });
    }
    const actor = String(req.body?.actor || 'Finance').trim() || 'Finance';
    const bill = {
      id: `bill-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      ...req.body,
      billNo,
      baseAmount,
      createdAt: new Date().toISOString(),
    };
    db.actualBillings.unshift(bill);
    const bkg = db.bookings.find((b) => b.id === bill.bookingId);
    if (bkg && bkg.billingStatus !== 'Settled') bkg.billingStatus = 'Billed';
    broadcastState(`Recorded Actual Bill ${bill.billNo}`, actor);
    return res.json(bill);
  });

  app.post('/api/actual-billings/batch', (req, res) => {
    const rawBills = Array.isArray(req.body?.bills) ? req.body.bills : [];
    const actor = String(req.body?.actor || 'Finance').trim() || 'Finance';
    if (rawBills.length === 0) {
      return res.status(400).json({ error: 'No site bills provided.' });
    }
    const nowIso = new Date().toISOString();
    const created = rawBills
      .filter((b: Record<string, unknown>) => String(b?.billNo || '').trim() && Number(b?.baseAmount || 0) > 0)
      .map((b: Record<string, unknown>, idx: number) => ({
        id: `bill-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        ...b,
        billNo: String(b.billNo).trim(),
        baseAmount: Number(b.baseAmount),
        createdAt: nowIso,
      }));
    if (created.length === 0) {
      return res.status(400).json({ error: 'Each site bill requires Bill No and Base Amount (> 0).' });
    }
    for (let i = created.length - 1; i >= 0; i -= 1) {
      db.actualBillings.unshift(created[i] as (typeof db.actualBillings)[number]);
    }
    const bookingIds = new Set(created.map((c: { bookingId?: unknown }) => String(c.bookingId || '')));
    for (const bkg of db.bookings) {
      if (bookingIds.has(bkg.id) && bkg.billingStatus !== 'Settled') {
        bkg.billingStatus = 'Billed';
      }
    }
    broadcastState(`Posted ${created.length} site-wise Actual Bill(s)`, actor);
    return res.json({ created });
  });

  // Billing Despatched Register (Marketing)
  const ALLOWED_BILLING_DESPATCH_MODES: BillingDespatchMode[] = [
    'SCAN',
    'COURIER',
    'BOTH SCAN & COURIER',
    'HARD COPY',
  ];
  const isCourierDespatchMode = (mode: BillingDespatchMode) =>
    mode === 'COURIER' || mode === 'BOTH SCAN & COURIER';
  const sanitizeIsoDate = (value: unknown): string => {
    const s = String(value || '').trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
  };

  app.post('/api/billing-despatches', (req, res) => {
    const mode = String(req.body?.modeOfDespatch || '').trim() as BillingDespatchMode;
    if (!ALLOWED_BILLING_DESPATCH_MODES.includes(mode)) {
      return res.status(400).json({
        error: 'Mode of Despatch must be SCAN, COURIER, BOTH SCAN & COURIER, or HARD COPY.',
      });
    }

    const billNoInput = String(req.body?.billNo || '').trim().slice(0, 80);
    const bookingIdInput = String(req.body?.bookingId || '').trim().slice(0, 80);
    const deliveryDate = sanitizeIsoDate(req.body?.deliveryDate);
    if (!deliveryDate) {
      return res.status(400).json({ error: 'Valid Delivery Date (YYYY-MM-DD) is required.' });
    }

    // Auto-resolve Amount and Client / Buyer from Finance Actual Bills (grouped by billNo) or Booking
    let resolvedBillId: string | undefined;
    let resolvedBillNo = billNoInput;
    let resolvedBillDate = sanitizeIsoDate(req.body?.billDate) || undefined;
    let resolvedBookingId = bookingIdInput || undefined;
    let resolvedBookingNo = String(req.body?.bookingNo || '').trim().slice(0, 80) || undefined;
    let resolvedClientId = String(req.body?.clientId || '').trim().slice(0, 80);
    let resolvedClientName = String(req.body?.clientName || '').trim().slice(0, 160);
    let resolvedAmount = Number(req.body?.amount || 0);

    const matchedBills = billNoInput
      ? (db.actualBillings || []).filter(
          (ab) => ab.billNo.trim().toLowerCase() === billNoInput.toLowerCase()
        )
      : [];

    if (matchedBills.length > 0) {
      resolvedBillId = matchedBills[0].id;
      resolvedBillNo = matchedBills[0].billNo;
      resolvedBillDate = matchedBills[0].billDate;
      resolvedBookingId = matchedBills[0].bookingId;
      resolvedBookingNo = matchedBills[0].bookingNo;
      resolvedClientId = matchedBills[0].clientId;
      resolvedClientName = matchedBills[0].clientName;
      resolvedAmount = matchedBills.reduce((sum, b) => sum + Number(b.totalBillAmount || 0), 0);
    } else if (bookingIdInput) {
      const matchedBkg = (db.bookings || []).find((b) => b.id === bookingIdInput);
      if (matchedBkg) {
        resolvedBookingId = matchedBkg.id;
        resolvedBookingNo = matchedBkg.bookingNo;
        resolvedBillNo = billNoInput || matchedBkg.bookingNo;
        resolvedClientId = matchedBkg.clientId;
        resolvedClientName = matchedBkg.clientName;
        resolvedAmount = Number(matchedBkg.totalAmount || 0);
      }
    }

    if (!resolvedBillNo) {
      return res.status(400).json({ error: 'Select a Bill / Invoice or enter a Bill No.' });
    }
    if (!resolvedClientName) {
      return res.status(400).json({ error: 'Client / Buyer name could not be resolved.' });
    }
    if (!Number.isFinite(resolvedAmount) || resolvedAmount < 0) {
      return res.status(400).json({ error: 'Valid non-negative Bill Amount is required.' });
    }

    const dateReceivedByClient = sanitizeIsoDate(req.body?.dateReceivedByClient) || undefined;
    const isCourier = isCourierDespatchMode(mode);
    const acknowledgementNo = isCourier
      ? String(req.body?.acknowledgementNo || '').trim().slice(0, 120) || undefined
      : undefined;
    const acknowledgementDate = isCourier
      ? sanitizeIsoDate(req.body?.acknowledgementDate) || undefined
      : undefined;
    const remarks = String(req.body?.remarks || '').trim().slice(0, 400);
    const actor = String(req.body?.actor || 'Marketing').trim().slice(0, 100) || 'Marketing';

    const list = db.billingDespatches || [];
    let maxSeq = 0;
    for (const r of list) {
      const m = /(\d+)$/.exec(r.despatchRefNo || '');
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
    }
    const year = deliveryDate.slice(0, 4) || String(new Date().getFullYear());
    const nowIso = new Date().toISOString();
    const freezeOnSave = Boolean(req.body?.freezeOnSave);

    const record: BillingDespatchRecord = {
      id: `bdsp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      despatchRefNo: `BNAS-BDR-${year}-${String(maxSeq + 1).padStart(3, '0')}`,
      billId: resolvedBillId,
      billNo: resolvedBillNo,
      billDate: resolvedBillDate,
      bookingId: resolvedBookingId,
      bookingNo: resolvedBookingNo,
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      amount: Math.round(resolvedAmount),
      modeOfDespatch: mode,
      deliveryDate,
      dateReceivedByClient,
      acknowledgementNo,
      acknowledgementDate,
      remarks,
      isFrozen: freezeOnSave,
      frozenBy: freezeOnSave ? actor : undefined,
      frozenAt: freezeOnSave ? nowIso : undefined,
      createdBy: actor,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.billingDespatches = [record, ...list];
    broadcastState(
      freezeOnSave
        ? `Logged & Frozen Billing Despatch ${record.billNo} (${record.modeOfDespatch})`
        : `Logged Billing Despatch ${record.billNo} (${record.modeOfDespatch})`,
      actor
    );
    return res.json(record);
  });

  app.post('/api/billing-despatches/:id/freeze', (req, res) => {
    const record = (db.billingDespatches || []).find((r) => r.id === req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Billing despatch record not found.' });
    }
    if (record.isFrozen) {
      return res.json(record);
    }
    const actor = String(req.body?.actor || 'Marketing').trim().slice(0, 100) || 'Marketing';
    const nowIso = new Date().toISOString();
    record.isFrozen = true;
    record.frozenBy = actor;
    record.frozenAt = nowIso;
    record.updatedAt = nowIso;
    broadcastState(`Frozen Billing Despatch ${record.billNo}`, actor);
    return res.json(record);
  });

  app.patch('/api/billing-despatches/:id', (req, res) => {
    const record = (db.billingDespatches || []).find((r) => r.id === req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Billing despatch record not found.' });
    }

    const wasFrozen = Boolean(record.isFrozen);
    if (wasFrozen && !verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error:
          'This Billing Despatched Register entry is frozen. Super Admin User ID & Password required to modify.',
      });
    }

    if (req.body?.modeOfDespatch !== undefined) {
      const nextMode = String(req.body.modeOfDespatch).trim() as BillingDespatchMode;
      if (!ALLOWED_BILLING_DESPATCH_MODES.includes(nextMode)) {
        return res.status(400).json({
          error: 'Mode of Despatch must be SCAN, COURIER, BOTH SCAN & COURIER, or HARD COPY.',
        });
      }
      record.modeOfDespatch = nextMode;
    }

    if (req.body?.deliveryDate !== undefined) {
      const nextDelivery = sanitizeIsoDate(req.body.deliveryDate);
      if (!nextDelivery) {
        return res.status(400).json({ error: 'Valid Delivery Date (YYYY-MM-DD) is required.' });
      }
      record.deliveryDate = nextDelivery;
    }

    if (req.body?.dateReceivedByClient !== undefined) {
      record.dateReceivedByClient = sanitizeIsoDate(req.body.dateReceivedByClient) || undefined;
    }

    if (isCourierDespatchMode(record.modeOfDespatch)) {
      if (req.body?.acknowledgementNo !== undefined) {
        record.acknowledgementNo =
          String(req.body.acknowledgementNo || '').trim().slice(0, 120) || undefined;
      }
      if (req.body?.acknowledgementDate !== undefined) {
        record.acknowledgementDate = sanitizeIsoDate(req.body.acknowledgementDate) || undefined;
      }
    } else {
      record.acknowledgementNo = undefined;
      record.acknowledgementDate = undefined;
    }

    if (req.body?.remarks !== undefined) {
      record.remarks = String(req.body.remarks || '').trim().slice(0, 400);
    }

    const actor =
      String(req.body?.actor || (wasFrozen ? 'Super Admin' : 'Marketing'))
        .trim()
        .slice(0, 100) || (wasFrozen ? 'Super Admin' : 'Marketing');
    const nowIso = new Date().toISOString();

    if (wasFrozen) {
      if (req.body?.unfreeze === true) {
        record.isFrozen = false;
        record.frozenBy = undefined;
        record.frozenAt = undefined;
      } else {
        // Re-freeze after Super Admin modification by default
        record.isFrozen = true;
        record.frozenBy = record.frozenBy || actor;
        record.frozenAt = record.frozenAt || nowIso;
      }
      record.modifiedBy = actor;
      record.modifiedAt = nowIso;
    } else if (req.body?.freeze === true) {
      record.isFrozen = true;
      record.frozenBy = actor;
      record.frozenAt = nowIso;
    }

    record.updatedAt = nowIso;
    broadcastState(
      wasFrozen
        ? req.body?.unfreeze === true
          ? `Super Admin unfroze Billing Despatch ${record.billNo}`
          : `Super Admin modified & re-froze Billing Despatch ${record.billNo}`
        : `Updated Billing Despatch ${record.billNo}`,
      actor
    );
    return res.json(record);
  });

  app.delete('/api/billing-despatches/:id', (req, res) => {
    const list = db.billingDespatches || [];
    const idx = list.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Billing despatch record not found.' });
    }
    const target = list[idx];
    if (target.isFrozen && !verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error:
          'This Billing Despatched Register entry is frozen. Super Admin User ID & Password required to delete.',
      });
    }
    const [removed] = list.splice(idx, 1);
    const actor =
      String(req.body?.actor || (target.isFrozen ? 'Super Admin' : 'Marketing'))
        .trim()
        .slice(0, 100) || 'Marketing';
    broadcastState(
      target.isFrozen
        ? `Super Admin removed frozen Billing Despatch ${removed.billNo}`
        : `Removed Billing Despatch ${removed.billNo}`,
      actor
    );
    return res.json({ deleted: true });
  });

  // Landlord Agreements (Locked/Frozen + Status Expired + Renewal) & Payments
  app.post('/api/landlord-agreements', (req, res) => {
    const { lastPayment, ...agrBody } = req.body || {};
    const agr = {
      id: `agr-${Date.now()}`,
      ...agrBody,
      status: agrBody.status === 'Expired' ? 'Expired' : 'Active',
      isLocked: true, // Freeze/lock existing record on save
      createdAt: new Date().toISOString(),
    };
    if (agr.renewedFromId) {
      const parent = db.landlordAgreements.find((a) => a.id === agr.renewedFromId);
      if (parent) {
        parent.status = 'Expired';
        parent.expiredAt = parent.expiredAt || new Date().toISOString();
      }
    }
    let createdLastPayment = null;
    if (lastPayment && Number(lastPayment.amountPaid) > 0) {
      const seq = db.landlordPayments.length + 88;
      const paymentDate =
        typeof lastPayment.paymentDate === 'string' && lastPayment.paymentDate
          ? lastPayment.paymentDate
          : new Date().toISOString().slice(0, 10);
      const year = /^\d{4}/.test(paymentDate)
        ? paymentDate.slice(0, 4)
        : String(new Date().getFullYear());
      const periodFrom =
        typeof lastPayment.periodFrom === 'string' ? lastPayment.periodFrom : '';
      const periodTo =
        typeof lastPayment.periodTo === 'string' ? lastPayment.periodTo : '';
      if (periodTo && (!agr.paidUptoDate || periodTo > agr.paidUptoDate)) {
        agr.paidUptoDate = periodTo;
      }
      const bankDetails = [
        agr.bankName ? `Bank: ${agr.bankName}` : '',
        agr.accountNumber ? `A/C: ${agr.accountNumber}` : '',
        agr.ifscCode ? `IFSC: ${agr.ifscCode}` : '',
        agr.upiId ? `UPI: ${agr.upiId}` : '',
      ]
        .filter(Boolean)
        .join(' | ');
      createdLastPayment = {
        id: `lpay-${Date.now() + 1}`,
        receiptNo: `BNAS-LR-${year}-${String(seq).padStart(3, '0')}`,
        agreementId: agr.id,
        landlordName: agr.landlordName,
        siteCode: Array.isArray(agr.siteCodes) ? agr.siteCodes.join(', ') : '',
        zone: agr.zone || '',
        fileNo: agr.fileNo || '',
        paymentDate,
        periodFrom,
        periodTo,
        periodCovered:
          lastPayment.periodCovered ||
          (periodFrom && periodTo ? `${periodFrom} to ${periodTo}` : ''),
        amountPaid: Number(lastPayment.amountPaid),
        paymentMode: lastPayment.paymentMode || 'Cheque',
        referenceNo: lastPayment.referenceNo || '',
        bankDetails,
        remarks:
          lastPayment.remarks || `Last recorded payment against ${agr.fileNo}`,
      };
      db.landlordPayments.unshift(createdLastPayment);
    }
    db.landlordAgreements.unshift(agr);
    broadcastState(
      createdLastPayment
        ? `Saved & locked agreement ${agr.fileNo} with last payment ${createdLastPayment.receiptNo}`
        : `Saved & locked agreement ${agr.fileNo}`,
      'Operations'
    );
    return res.json({ ...agr, createdLastPayment });
  });

  app.patch('/api/landlord-agreements/:id/status', (req, res) => {
    const agr = db.landlordAgreements.find((a) => a.id === req.params.id);
    if (!agr) {
      return res.status(404).json({ error: 'Landlord agreement not found.' });
    }
    const nextStatus = req.body.status === 'Expired' ? 'Expired' : 'Active';
    agr.status = nextStatus;
    if (nextStatus === 'Expired') {
      agr.expiredAt = new Date().toISOString();
    } else {
      delete agr.expiredAt;
    }
    broadcastState(
      `Marked agreement ${agr.fileNo} as ${nextStatus}`,
      req.body.actor || 'Operations'
    );
    return res.json(agr);
  });

  app.patch('/api/landlord-agreements/:id/details', (req, res) => {
    const agr = db.landlordAgreements.find((a) => a.id === req.params.id);
    if (!agr) {
      return res.status(404).json({ error: 'Landlord agreement not found.' });
    }
    if (typeof req.body.paidUptoDate === 'string') {
      if (agr.isLocked !== false && !verifySuperAdmin(req.headers, req.body)) {
        return res.status(403).json({
          error: 'Agreement is Auto-Frozen. Super Admin authorization required to modify Paid Upto date.',
        });
      }
      agr.paidUptoDate = req.body.paidUptoDate || undefined;
    }
    if (typeof req.body.importantNotes === 'string') {
      agr.importantNotes = req.body.importantNotes;
    }
    broadcastState(
      `Updated agreement ${agr.fileNo} details`,
      req.body.actor || 'Operations'
    );
    return res.json(agr);
  });

  app.put('/api/landlord-agreements/:id', (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: 'Super Admin ID & Password required to modify an Auto-Frozen landlord agreement.',
      });
    }
    const agr = db.landlordAgreements.find((a) => a.id === req.params.id);
    if (!agr) {
      return res.status(404).json({ error: 'Landlord agreement not found.' });
    }
    const {
      fileNo,
      periodFrom,
      periodTo,
      agreementAmount,
      monthlyAmount,
      paidUptoDate,
      importantNotes,
      status,
      bankAccountName,
      bankName,
      accountNumber,
      ifscCode,
      upiId,
      proofFileName,
      proofDataUrl,
    } = req.body || {};

    if (typeof fileNo === 'string' && fileNo.trim()) agr.fileNo = fileNo.trim();
    if (typeof periodFrom === 'string' && periodFrom) agr.periodFrom = periodFrom;
    if (typeof periodTo === 'string' && periodTo) agr.periodTo = periodTo;
    if (agreementAmount !== undefined) agr.agreementAmount = Number(agreementAmount || 0);
    if (monthlyAmount !== undefined) agr.monthlyAmount = Number(monthlyAmount || 0);
    if (typeof paidUptoDate === 'string') {
      agr.paidUptoDate = paidUptoDate || undefined;
    }
    if (typeof importantNotes === 'string') {
      agr.importantNotes = importantNotes.trim() || undefined;
    }
    if (status === 'Expired' || status === 'Active') {
      agr.status = status;
      if (status === 'Expired') {
        agr.expiredAt = agr.expiredAt || new Date().toISOString();
      } else {
        delete agr.expiredAt;
      }
    }
    if (typeof bankAccountName === 'string') agr.bankAccountName = bankAccountName;
    if (typeof bankName === 'string') agr.bankName = bankName;
    if (typeof accountNumber === 'string') agr.accountNumber = accountNumber;
    if (typeof ifscCode === 'string') agr.ifscCode = ifscCode;
    if (typeof upiId === 'string') agr.upiId = upiId;
    if (typeof proofFileName === 'string') agr.proofFileName = proofFileName || undefined;
    if (typeof proofDataUrl === 'string') agr.proofDataUrl = proofDataUrl || undefined;
    agr.isLocked = true;

    broadcastState(
      `Super Admin modified Auto-Frozen agreement ${agr.fileNo}`,
      'Super Admin'
    );
    return res.json(agr);
  });

  app.post('/api/landlord-payments', (req, res) => {
    const seq = db.landlordPayments.length + 88;
    const year =
      typeof req.body.paymentDate === 'string' && /^\d{4}/.test(req.body.paymentDate)
        ? req.body.paymentDate.slice(0, 4)
        : String(new Date().getFullYear());
    const pay = {
      id: `lpay-${Date.now()}`,
      receiptNo: `BNAS-LR-${year}-${String(seq).padStart(3, '0')}`,
      ...req.body,
    };
    if (pay.agreementId && typeof pay.periodTo === 'string' && pay.periodTo) {
      const agr = db.landlordAgreements.find((a) => a.id === pay.agreementId);
      if (agr && (!agr.paidUptoDate || pay.periodTo > agr.paidUptoDate)) {
        agr.paidUptoDate = pay.periodTo;
      }
    }
    db.landlordPayments.unshift(pay);
    broadcastState(`Issued Landlord Payment Receipt ${pay.receiptNo}`, 'Operations');
    return res.json(pay);
  });

  // Campaign Photos
  app.post('/api/campaign-photos', (req, res) => {
    const nowIso = new Date().toISOString();
    const mountingDate =
      String(req.body?.mountingDate || '').trim() || nowIso.slice(0, 10);
    const rawStage = String(req.body?.stage || '').trim();
    const stageMap: Record<string, string> = {
      'First Mounting': 'First Mounting',
      'Middle Monitoring': 'Middle Monitoring',
      'Middle Mounting': 'Middle Monitoring',
      'End Date Monitoring': 'End Date Monitoring',
      'End Date': 'End Date Monitoring',
      Remounting: 'Remounting',
      'Remounting Photo': 'Remounting',
    };
    const stage = stageMap[rawStage] || 'First Mounting';

    const photoKeys = [
      'gpsShortView',
      'gpsLongView',
      'paperDatedShortView',
      'paperDatedLongView',
      'viewAppsPhoto',
      'highResShortView',
      'highResLongView',
    ] as const;
    const rawDates =
      req.body?.photoDates && typeof req.body.photoDates === 'object'
        ? (req.body.photoDates as Record<string, unknown>)
        : null;
    const photoDates: Record<string, string> = {};
    for (const key of photoKeys) {
      const val = String(rawDates?.[key] || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) {
        return res.status(400).json({
          error: 'Individual Photo Date (YYYY-MM-DD) is required for all 7 campaign photos.',
        });
      }
      photoDates[key] = val;
    }

    const set = {
      id: `cph-${Date.now()}`,
      ...req.body,
      stage,
      mountingDate,
      photoDates,
      uploadedAt: nowIso,
    };
    db.campaignPhotos.unshift(set);

    // Connect First Mounting photo proof directly to matching MountingExecutionJob
    if (set.stage === 'First Mounting') {
      for (const job of db.mountingJobs) {
        const matchesBooking =
          (set.bookingId && job.bookingId === set.bookingId) ||
          (set.bookingNo && job.bookingNo === set.bookingNo);
        const matchesSite =
          (set.siteId && job.siteId === set.siteId) ||
          (set.siteCode && job.siteCode === set.siteCode);
        if (matchesBooking && matchesSite) {
          job.firstMountingPhotoId = set.id;
          job.firstMountingDate = mountingDate;
          job.status = 'Mounted';
          job.updatedAt = nowIso;
        }
      }
    }

    broadcastState(`Uploaded ${set.stage} photos for ${set.siteCode}`, set.uploadedBy || 'Operations');
    return res.json(set);
  });

  // Super Admin Only: Modify a frozen individual photo date on a saved Campaign Photo Set
  app.patch('/api/campaign-photos/:id/photo-date', (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: 'Super Admin authentication is required to modify a frozen photo date.',
      });
    }
    const set = db.campaignPhotos.find((p) => p.id === req.params.id);
    if (!set) {
      return res.status(404).json({ error: 'Campaign photo set not found.' });
    }
    const allowedKeys = new Set([
      'gpsShortView',
      'gpsLongView',
      'paperDatedShortView',
      'paperDatedLongView',
      'viewAppsPhoto',
      'highResShortView',
      'highResLongView',
    ]);
    const photoKey = String(req.body?.photoKey || '').trim();
    const photoDate = String(req.body?.photoDate || '').trim();
    if (!allowedKeys.has(photoKey)) {
      return res.status(400).json({ error: 'Invalid campaign photo slot.' });
    }
    if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(photoDate)) {
      return res.status(400).json({
        error: 'Valid Photo Date (YYYY-MM-DD) is required.',
      });
    }
    set.photoDates = {
      ...(set.photoDates || {}),
      [photoKey]: photoDate,
    };
    const actor = String(req.body?.actor || 'Super Admin').trim() || 'Super Admin';
    broadcastState(
      `Admin modified frozen photo date (${photoKey} → ${photoDate}) for ${set.siteCode}`,
      actor
    );
    return res.json(set);
  });

  // Finance Company Documents
  app.post('/api/company-documents', (req, res) => {
    const doc = {
      id: `doc-${Date.now()}`,
      ...req.body,
      uploadedAt: new Date().toISOString(),
    };
    db.companyDocuments.unshift(doc);
    broadcastState(`Stored document ${doc.documentName}`, 'Finance');
    return res.json(doc);
  });

  // Finance Money Receipts
  app.post('/api/money-receipts', (req, res) => {
    const seq = db.moneyReceipts.length + 51;
    const receiptDateStr = String(req.body?.receiptDate || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(receiptDateStr)) {
      return res.status(400).json({ error: 'Valid Receipt Date (YYYY-MM-DD) is required.' });
    }
    const yr = receiptDateStr.slice(0, 4);

    const clientId = String(req.body?.clientId || '').trim();
    const matchedClient = db.masters.clients.find((c) => c.id === clientId);
    const resolvedClientId = matchedClient ? matchedClient.id : clientId;
    const resolvedClientName = matchedClient
      ? matchedClient.name
      : String(req.body?.clientName || '').trim().slice(0, 160);
    if (!resolvedClientName) {
      return res.status(400).json({ error: 'Valid client selection is required.' });
    }

    const amountReceived = Math.round(Number(req.body?.amountReceived || 0) * 100) / 100;
    const tdsAndDeduction = Math.round(Number(req.body?.tdsAndDeduction || 0) * 100) / 100;
    if (!Number.isFinite(amountReceived) || amountReceived <= 0) {
      return res.status(400).json({ error: 'Amount Received must be greater than zero.' });
    }
    if (!Number.isFinite(tdsAndDeduction) || tdsAndDeduction < 0) {
      return res.status(400).json({ error: 'TDS & Other Deduction cannot be negative.' });
    }

    const rawBillNo = String(req.body?.billNo || '').trim().slice(0, 400);
    let resolvedBillId = String(req.body?.billId || '').trim().slice(0, 80);
    const rawPurpose = String(req.body?.paymentPurpose || '').trim();
    const paymentPurpose: 'Against Bill' | 'On Account' | 'Advance' =
      rawPurpose === 'On Account' || rawPurpose === 'Advance' || rawPurpose === 'Against Bill'
        ? rawPurpose
        : rawBillNo && !['ON ACCOUNT', 'ADVANCE'].includes(rawBillNo.toUpperCase())
        ? 'Against Bill'
        : 'On Account';

    const resolveBillIdByNo = (bNo: string, preferredId?: string) => {
      if (preferredId && preferredId.trim()) return preferredId.trim().slice(0, 80);
      const normNo = bNo.trim().toUpperCase();
      if (!normNo) return '';
      const matched = db.actualBillings.find(
        (b) =>
          b.billNo.trim().toUpperCase() === normNo &&
          (!resolvedClientId ||
            b.clientId === resolvedClientId ||
            b.clientName === resolvedClientName)
      );
      return matched ? matched.id : '';
    };

    let billAllocations: MoneyReceiptBillAllocation[] | undefined;
    if (paymentPurpose === 'Against Bill' && Array.isArray(req.body?.billAllocations)) {
      const cleaned: MoneyReceiptBillAllocation[] = [];
      for (const item of req.body.billAllocations) {
        if (!item || typeof item !== 'object') continue;
        const bNo = String(item.billNo || '').trim().slice(0, 80);
        if (!bNo) continue;
        const bId = resolveBillIdByNo(bNo, String(item.billId || ''));
        const recAmt = Number(item.amountReceived || 0);
        const tdsAmt = Number(item.tdsAndDeduction || 0);
        cleaned.push({
          billId: bId,
          billNo: bNo,
          amountReceived: Number.isFinite(recAmt) && recAmt >= 0 ? Math.round(recAmt * 100) / 100 : 0,
          tdsAndDeduction: Number.isFinite(tdsAmt) && tdsAmt >= 0 ? Math.round(tdsAmt * 100) / 100 : 0,
          markBillAsPaid: Boolean(item.markBillAsPaid),
        });
      }
      if (cleaned.length > 0) {
        billAllocations = cleaned;
      }
    }

    let finalBillNo = rawBillNo;
    let finalMarkPaid = paymentPurpose === 'Against Bill' ? Boolean(req.body?.markBillAsPaid) : false;

    if (paymentPurpose === 'Against Bill') {
      if (billAllocations && billAllocations.length > 0) {
        finalBillNo = billAllocations.map((a) => a.billNo).join(', ');
        resolvedBillId = billAllocations[0].billId || '';
        finalMarkPaid = billAllocations.some((a) => Boolean(a.markBillAsPaid));
      } else if (rawBillNo && !resolvedBillId) {
        resolvedBillId = resolveBillIdByNo(rawBillNo);
      }
    } else {
      resolvedBillId = '';
      billAllocations = undefined;
    }

    const paymentMode = String(req.body?.paymentMode || 'NEFT').trim().slice(0, 40) || 'NEFT';
    const bankName = String(req.body?.bankName || '').trim().slice(0, 120);
    const referenceNo = String(req.body?.referenceNo || '').trim().slice(0, 120);
    const instrumentDate = String(req.body?.instrumentDate || '').trim().slice(0, 20);
    const remarks = String(req.body?.remarks || '').trim().slice(0, 400);

    const receipt = {
      id: `mr-${Date.now()}`,
      receiptNo: `BNAS-MR-${yr}-${String(seq).padStart(3, '0')}`,
      receiptDate: receiptDateStr,
      clientId: resolvedClientId,
      clientName: resolvedClientName,
      paymentPurpose,
      billId: paymentPurpose === 'Against Bill' ? resolvedBillId : '',
      billNo: finalBillNo,
      ...(billAllocations ? { billAllocations } : {}),
      markBillAsPaid: finalMarkPaid,
      amountReceived,
      tdsAndDeduction,
      paymentMode,
      ...(bankName ? { bankName } : {}),
      referenceNo,
      ...(instrumentDate ? { instrumentDate } : {}),
      remarks,
      createdAt: new Date().toISOString(),
    };
    db.moneyReceipts.unshift(receipt);
    broadcastState(`Issued Money Receipt ${receipt.receiptNo}`, 'Finance');
    return res.json(receipt);
  });

  // Finance TDS & Other Client Adjustments (Credits Client Outstanding)
  const ALLOWED_CLIENT_ADJUSTMENT_TYPES: ClientAdjustmentType[] = [
    'TDS Deduction',
    'Vendor Bill Adjustment',
    'Credit Note / Rate Difference',
    'Discount / Rebate',
    'GST Adjustment',
    'Short Payment / Write-Off',
    'Other Adjustment',
  ];

  app.post('/api/client-adjustments', (req, res) => {
    if (!Array.isArray(db.clientAdjustments)) {
      db.clientAdjustments = [];
    }
    const clientId = String(req.body?.clientId || '').trim();
    const matchedClient = db.masters.clients.find((c) => c.id === clientId);
    if (!matchedClient) {
      return res.status(400).json({ error: 'Valid client selection is required.' });
    }

    const adjustmentDate = String(req.body?.adjustmentDate || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(adjustmentDate)) {
      return res.status(400).json({ error: 'Valid Adjustment Date (YYYY-MM-DD) is required.' });
    }

    const rawType = String(req.body?.adjustmentType || '').trim() as ClientAdjustmentType;
    if (!ALLOWED_CLIENT_ADJUSTMENT_TYPES.includes(rawType)) {
      return res.status(400).json({ error: 'Valid Adjustment Type is required.' });
    }

    const purpose: 'Against Bill' | 'On Account' =
      req.body?.purpose === 'On Account' ? 'On Account' : 'Against Bill';

    const rawAmount = Number(req.body?.amount);
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      return res.status(400).json({ error: 'Credit adjustment amount must be greater than zero.' });
    }
    const amount = Math.round(rawAmount * 100) / 100;

    const rawBillNo = String(req.body?.billNo || '').trim().slice(0, 80);
    let resolvedBillId = String(req.body?.billId || '').trim().slice(0, 80);
    if (purpose === 'Against Bill') {
      if (!rawBillNo) {
        return res.status(400).json({
          error: 'Bill No is required when posting an adjustment Against Bill.',
        });
      }
      if (!resolvedBillId) {
        const normNo = rawBillNo.toUpperCase();
        const matchedBill = db.actualBillings.find(
          (b) =>
            b.billNo.trim().toUpperCase() === normNo &&
            (b.clientId === matchedClient.id || b.clientName === matchedClient.name)
        );
        if (matchedBill) {
          resolvedBillId = matchedBill.id;
        }
      }
    }

    const yr = adjustmentDate.slice(0, 4);
    let maxSeq = 0;
    for (const existing of db.clientAdjustments) {
      const m = String(existing.adjustmentNo || '').match(/(\d+)$/);
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
    }
    const seq = maxSeq + 1;
    const tdsSectionOrRef = String(req.body?.tdsSectionOrRef || '').trim().slice(0, 120);
    const vendorName = String(req.body?.vendorName || '').trim().slice(0, 140);
    const vendorBillNo = String(req.body?.vendorBillNo || '').trim().slice(0, 80);
    const rawVendorBillDate = String(req.body?.vendorBillDate || '').trim();
    const vendorBillDate = /^\d{4}-\d{2}-\d{2}$/.test(rawVendorBillDate)
      ? rawVendorBillDate
      : '';
    const defaultVendorRemark = [
      'Less: Vendor Bill Adjustment',
      vendorName ? `(${vendorName})` : '',
      vendorBillNo ? `V.Bill ${vendorBillNo}` : '',
      purpose === 'Against Bill' ? `against Bill ${rawBillNo}` : 'on account',
    ]
      .filter(Boolean)
      .join(' ');
    const remarks =
      String(req.body?.remarks || '').trim().slice(0, 300) ||
      (rawType === 'Vendor Bill Adjustment'
        ? defaultVendorRemark
        : purpose === 'Against Bill'
        ? `${rawType} credited against Bill ${rawBillNo}`
        : `${rawType} credited on account`);
    const createdBy = String(req.body?.createdBy || 'Finance').trim().slice(0, 80) || 'Finance';

    const record: ClientAdjustmentRecord = {
      id: `adj-${Date.now()}`,
      adjustmentNo: `BNAS-ADJ-${yr}-${String(seq).padStart(3, '0')}`,
      adjustmentDate,
      clientId: matchedClient.id,
      clientName: matchedClient.name,
      adjustmentType: rawType,
      purpose,
      billId: purpose === 'Against Bill' ? resolvedBillId : '',
      billNo: purpose === 'Against Bill' ? rawBillNo : 'ON ACCOUNT',
      markBillAsPaid: purpose === 'Against Bill' ? Boolean(req.body?.markBillAsPaid) : false,
      amount,
      tdsSectionOrRef: tdsSectionOrRef || (vendorBillNo ? `V.Bill ${vendorBillNo}` : undefined),
      vendorName: vendorName || undefined,
      vendorBillNo: vendorBillNo || undefined,
      vendorBillDate: vendorBillDate || undefined,
      remarks,
      createdBy,
      createdAt: new Date().toISOString(),
    };

    db.clientAdjustments.unshift(record);
    broadcastState(
      `Posted ${record.adjustmentType} ${record.adjustmentNo} (Rs ${record.amount.toLocaleString('en-IN')}) for ${record.clientName}`,
      createdBy
    );
    return res.json(record);
  });

  app.delete('/api/client-adjustments/:id', (req, res) => {
    if (!verifySuperAdmin(req.headers, req.body)) {
      return res.status(403).json({
        error: 'Super Admin authentication is required to delete a TDS / Adjustment entry.',
      });
    }
    const { id } = req.params;
    if (!Array.isArray(db.clientAdjustments)) {
      db.clientAdjustments = [];
    }
    const idx = db.clientAdjustments.findIndex((a) => a.id === id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Adjustment record not found.' });
    }
    const [removed] = db.clientAdjustments.splice(idx, 1);
    const actor = String(req.body?.actor || 'Super Admin').trim() || 'Super Admin';
    broadcastState(
      `Deleted ${removed.adjustmentType} ${removed.adjustmentNo} for ${removed.clientName}`,
      actor
    );
    return res.json({ ok: true, id });
  });

  // Collaborative Tasks (Synced between Management & Respective Departments)
  const ALLOWED_DIRECTOR_CATEGORIES = new Set([
    'Strategic',
    'Approval',
    'Finance',
    'Client',
    'Operations',
    'HR',
    'Personal',
  ]);

  const sanitizeSubtasks = (raw: unknown) => {
    if (!Array.isArray(raw)) return undefined;
    return raw
      .slice(0, 30)
      .map((item, idx) => {
        if (!item || typeof item !== 'object') return null;
        const obj = item as Record<string, unknown>;
        const text = String(obj.text || '').trim().slice(0, 200);
        if (!text) return null;
        return {
          id: String(obj.id || `st-${Date.now()}-${idx}`).slice(0, 60),
          text,
          done: Boolean(obj.done),
        };
      })
      .filter((x): x is { id: string; text: string; done: boolean } => x !== null);
  };

  app.post('/api/tasks', (req, res) => {
    const title = String(req.body?.title || '').trim().slice(0, 240);
    if (!title) {
      return res.status(400).json({ error: 'Task title is required.' });
    }
    const nowIso = new Date().toISOString();
    const assignedBy = String(req.body?.assignedBy || req.body?.actor || 'Management').trim().slice(0, 100);
    const initialNote = String(req.body?.initialNote || '').trim().slice(0, 500);
    const department = req.body?.department || 'Operations';
    const status = req.body?.status || 'To Do';
    const rawCat = String(req.body?.category || '').trim();
    const category = ALLOWED_DIRECTOR_CATEGORIES.has(rawCat)
      ? (rawCat as 'Strategic' | 'Approval' | 'Finance' | 'Client' | 'Operations' | 'HR' | 'Personal')
      : undefined;
    const reminderTime = req.body?.reminderTime
      ? String(req.body.reminderTime).trim().slice(0, 20)
      : undefined;
    const subtasks = sanitizeSubtasks(req.body?.subtasks);

    const task = {
      id: `tsk-${Date.now()}`,
      title,
      department,
      assigneeName: String(req.body?.assigneeName || '').trim().slice(0, 100) || department,
      priority: req.body?.priority || 'Medium',
      status,
      dueDate: String(req.body?.dueDate || nowIso.slice(0, 10)).slice(0, 20),
      linkedSiteCode: req.body?.linkedSiteCode
        ? String(req.body.linkedSiteCode).trim().slice(0, 60)
        : undefined,
      linkedBookingNo: req.body?.linkedBookingNo
        ? String(req.body.linkedBookingNo).trim().slice(0, 60)
        : undefined,
      assignedBy,
      latestUpdate: initialNote || undefined,
      updatedBy: assignedBy,
      directorFocus: Boolean(req.body?.directorFocus),
      category,
      reminderTime,
      subtasks: subtasks || [],
      updates: initialNote
        ? [
            {
              id: `tu-${Date.now()}`,
              status,
              note: initialNote,
              updatedBy: assignedBy,
              department: 'Management' as const,
              createdAt: nowIso,
            },
          ]
        : [],
      updatedAt: nowIso,
    };
    db.tasks.unshift(task);
    broadcastState(
      `Assigned task "${task.title}" to ${task.department}`,
      assignedBy
    );
    return res.json(task);
  });

  app.patch('/api/tasks/:id', (req, res) => {
    const task = db.tasks.find((t) => t.id === req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    const nowIso = new Date().toISOString();
    const prevStatus = task.status;
    const actor = String(req.body?.actor || req.body?.updatedBy || 'Team').trim().slice(0, 100);
    const actorDepartment = req.body?.actorDepartment || task.department;
    const updateNote =
      typeof req.body?.updateNote === 'string' ? req.body.updateNote.trim().slice(0, 500) : '';

    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      task.title = req.body.title.trim().slice(0, 240);
    }
    if (req.body?.department) task.department = req.body.department;
    if (typeof req.body?.assigneeName === 'string') {
      task.assigneeName = req.body.assigneeName.trim().slice(0, 100);
    }
    if (req.body?.priority) task.priority = req.body.priority;
    if (req.body?.status) task.status = req.body.status;
    if (typeof req.body?.dueDate === 'string' && req.body.dueDate.trim()) {
      task.dueDate = req.body.dueDate.trim().slice(0, 20);
    }
    if (typeof req.body?.linkedSiteCode === 'string') {
      task.linkedSiteCode = req.body.linkedSiteCode.trim().slice(0, 60) || undefined;
    }
    if (typeof req.body?.linkedBookingNo === 'string') {
      task.linkedBookingNo = req.body.linkedBookingNo.trim().slice(0, 60) || undefined;
    }
    if (typeof req.body?.directorFocus === 'boolean') {
      task.directorFocus = req.body.directorFocus;
    }
    if (req.body?.category !== undefined) {
      const rawCat = String(req.body.category || '').trim();
      task.category = ALLOWED_DIRECTOR_CATEGORIES.has(rawCat)
        ? (rawCat as 'Strategic' | 'Approval' | 'Finance' | 'Client' | 'Operations' | 'HR' | 'Personal')
        : undefined;
    }
    if (typeof req.body?.reminderTime === 'string') {
      task.reminderTime = req.body.reminderTime.trim().slice(0, 20) || undefined;
    }
    if (Array.isArray(req.body?.subtasks)) {
      task.subtasks = sanitizeSubtasks(req.body.subtasks) || [];
    }

    const statusChanged = Boolean(req.body?.status && req.body.status !== prevStatus);
    if (!Array.isArray(task.updates)) {
      task.updates = [];
    }

    if (updateNote || statusChanged) {
      const noteText =
        updateNote || `Status updated from ${prevStatus} to ${task.status}`;
      task.updates.unshift({
        id: `tu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        status: task.status,
        note: noteText,
        updatedBy: actor,
        department: actorDepartment,
        createdAt: nowIso,
      });
      if (updateNote) {
        task.latestUpdate = updateNote;
      } else if (!task.latestUpdate) {
        task.latestUpdate = noteText;
      }
      task.updatedBy = actor;
    }

    task.updatedAt = nowIso;

    const summaryText = updateNote
      ? `[${task.department}] ${task.title} — ${task.status}: "${updateNote.slice(0, 60)}"`
      : `[${task.department}] Updated task "${task.title}" -> ${task.status}`;
    broadcastState(summaryText, actor);
    return res.json(task);
  });

  app.delete('/api/tasks/:id', (req, res) => {
    db.tasks = db.tasks.filter((t) => t.id !== req.params.id);
    broadcastState('Removed task', 'Team');
    return res.json({ deleted: true });
  });

  // Real-time Team Comments
  app.post('/api/comments', (req, res) => {
    const comment = {
      id: `cmt-${Date.now()}`,
      ...req.body,
      createdAt: new Date().toISOString(),
    };
    db.comments.unshift(comment);
    broadcastState(`New note from ${comment.authorName}`, comment.authorName);
    return res.json(comment);
  });

  // HR Dashboard Endpoints: Staff Directory, Attendance, Leaves & Payroll
  app.post('/api/hr/employees', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const designation = String(req.body?.designation || '').trim();
    if (!name || !designation) {
      return res.status(400).json({ error: 'Employee name and designation are required.' });
    }
    const list = db.hrEmployees || [];
    let maxSeq = 0;
    for (const emp of list) {
      const m = /(\d+)$/.exec(emp.empCode || '');
      if (m) {
        const n = Number(m[1]);
        if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
      }
    }
    const empCode = `BNAS-EMP-${String(maxSeq + 1).padStart(3, '0')}`;
    const newEmp: HREmployeeRecord = {
      id: `emp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      empCode,
      name,
      designation,
      department: (req.body?.department as Department) || 'Operations',
      phone: String(req.body?.phone || '').trim(),
      email: String(req.body?.email || '').trim(),
      joiningDate: String(req.body?.joiningDate || new Date().toISOString().slice(0, 10)),
      employmentType: req.body?.employmentType || 'Full-Time',
      workLocation: String(req.body?.workLocation || 'Guwahati HQ (Ulubari)').trim(),
      monthlySalary: Math.max(0, Number(req.body?.monthlySalary || 0)),
      status: req.body?.status || 'Active',
      bankAccountNo: String(req.body?.bankAccountNo || '').trim() || undefined,
      panNo: String(req.body?.panNo || '').trim() || undefined,
      aadharNo: String(req.body?.aadharNo || '').trim() || undefined,
      passportPhotoUrl: String(req.body?.passportPhotoUrl || '').trim() || undefined,
      passportPhotoName: String(req.body?.passportPhotoName || '').trim() || undefined,
      aadharDocName: String(req.body?.aadharDocName || '').trim() || undefined,
      aadharDocUrl: String(req.body?.aadharDocUrl || '').trim() || undefined,
      panDocName: String(req.body?.panDocName || '').trim() || undefined,
      panDocUrl: String(req.body?.panDocUrl || '').trim() || undefined,
      emergencyContact: String(req.body?.emergencyContact || '').trim() || undefined,
    };
    db.hrEmployees = [newEmp, ...list];
    broadcastState(`Added employee ${newEmp.name} (${newEmp.empCode})`, req.body?.actor || 'HR');
    return res.json(newEmp);
  });

  app.patch('/api/hr/employees/:id', (req, res) => {
    const emp = (db.hrEmployees || []).find((e) => e.id === req.params.id);
    if (!emp) return res.status(404).json({ error: 'Employee record not found.' });
    const { actor: _actor, ...updates } = req.body || {};
    Object.assign(emp, updates);
    if (updates.monthlySalary !== undefined) {
      emp.monthlySalary = Math.max(0, Number(updates.monthlySalary || 0));
    }
    broadcastState(
      `Updated staff profile for ${emp.name} (${emp.empCode})`,
      req.body?.actor || 'HR'
    );
    return res.json(emp);
  });

  app.delete('/api/hr/employees/:id', (req, res) => {
    const idx = (db.hrEmployees || []).findIndex((e) => e.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Employee record not found.' });
    const [removed] = db.hrEmployees.splice(idx, 1);
    broadcastState(
      `Removed employee ${removed.name} (${removed.empCode})`,
      req.body?.actor || 'HR'
    );
    return res.json({ deleted: true });
  });

  app.post('/api/hr/attendance', (req, res) => {
    const employeeId = String(req.body?.employeeId || '').trim();
    const date = String(req.body?.date || new Date().toISOString().slice(0, 10)).trim();
    const status = (req.body?.status || 'Present') as HRAttendanceStatus;
    const emp = (db.hrEmployees || []).find((e) => e.id === employeeId);
    if (!emp) return res.status(404).json({ error: 'Employee not found.' });

    const actor = String(req.body?.actor || 'HR').trim() || 'HR';
    const existing = (db.hrAttendance || []).find(
      (a) => a.employeeId === emp.id && a.date === date
    );
    if (existing) {
      existing.status = status;
      if (req.body?.checkInTime !== undefined) existing.checkInTime = req.body.checkInTime || undefined;
      if (req.body?.checkOutTime !== undefined) existing.checkOutTime = req.body.checkOutTime || undefined;
      if (req.body?.remarks !== undefined) existing.remarks = req.body.remarks || undefined;
      existing.markedBy = actor;
      existing.updatedAt = new Date().toISOString();
      broadcastState(`Updated ${date} attendance for ${emp.name}: ${status}`, actor);
      return res.json(existing);
    }

    const record: HRAttendanceRecord = {
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      department: emp.department,
      date,
      status,
      checkInTime: req.body?.checkInTime || (status === 'Present' || status === 'On Field Duty' ? '09:45' : undefined),
      checkOutTime: req.body?.checkOutTime || undefined,
      remarks: String(req.body?.remarks || '').trim() || undefined,
      markedBy: actor,
      updatedAt: new Date().toISOString(),
    };
    db.hrAttendance = [record, ...(db.hrAttendance || [])];
    broadcastState(`Marked ${date} attendance for ${emp.name}: ${status}`, actor);
    return res.json(record);
  });

  app.post('/api/hr/attendance/mark-all-present', (req, res) => {
    const date = String(req.body?.date || new Date().toISOString().slice(0, 10)).trim();
    const actor = String(req.body?.actor || 'HR').trim() || 'HR';
    const existingList = db.hrAttendance || [];
    let count = 0;

    for (const emp of db.hrEmployees || []) {
      if (emp.status !== 'Active') continue;
      const alreadyMarked = existingList.some(
        (a) => a.employeeId === emp.id && a.date === date
      );
      if (alreadyMarked) continue;
      const rec: HRAttendanceRecord = {
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        employeeId: emp.id,
        empCode: emp.empCode,
        employeeName: emp.name,
        department: emp.department,
        date,
        status: 'Present',
        checkInTime: '09:45',
        remarks: 'Bulk marked active present',
        markedBy: actor,
        updatedAt: new Date().toISOString(),
      };
      existingList.unshift(rec);
      count += 1;
    }
    db.hrAttendance = existingList;
    broadcastState(`Marked ${count} active staff present for ${date}`, actor);
    return res.json({ markedCount: count });
  });

  app.post('/api/hr/leaves', (req, res) => {
    const employeeId = String(req.body?.employeeId || '').trim();
    const emp = (db.hrEmployees || []).find((e) => e.id === employeeId);
    if (!emp) return res.status(404).json({ error: 'Employee not found.' });

    const fromDate = String(req.body?.fromDate || '').trim();
    const toDate = String(req.body?.toDate || fromDate).trim();
    const reason = String(req.body?.reason || '').trim();
    if (!fromDate || !reason) {
      return res.status(400).json({ error: 'Leave date range and reason are required.' });
    }
    const d1 = new Date(fromDate);
    const d2 = new Date(toDate);
    const diffDays =
      !Number.isNaN(d1.getTime()) && !Number.isNaN(d2.getTime()) && d2 >= d1
        ? Math.floor((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1
        : 1;

    const leave: HRLeaveRequest = {
      id: `lve-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      department: emp.department,
      leaveType: (req.body?.leaveType || 'Casual Leave') as HRLeaveType,
      fromDate,
      toDate,
      days: Number(req.body?.days || diffDays),
      reason,
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };
    db.hrLeaves = [leave, ...(db.hrLeaves || [])];
    broadcastState(`New leave request from ${emp.name} (${leave.days}d)`, req.body?.actor || emp.name);
    return res.json(leave);
  });

  app.patch('/api/hr/leaves/:id', (req, res) => {
    const leave = (db.hrLeaves || []).find((l) => l.id === req.params.id);
    if (!leave) return res.status(404).json({ error: 'Leave request not found.' });
    const status = req.body?.status as 'Pending' | 'Approved' | 'Rejected';
    if (status !== 'Approved' && status !== 'Rejected' && status !== 'Pending') {
      return res.status(400).json({ error: 'Invalid leave status.' });
    }
    const actor = String(req.body?.actor || 'HR').trim() || 'HR';
    leave.status = status;
    leave.reviewedBy = actor;
    leave.reviewedDate = new Date().toISOString().slice(0, 10);

    const emp = (db.hrEmployees || []).find((e) => e.id === leave.employeeId);
    if (emp && status === 'Approved') {
      const todayIso = new Date().toISOString().slice(0, 10);
      if (leave.fromDate <= todayIso && todayIso <= leave.toDate) {
        emp.status = 'On Leave';
      }
    }
    broadcastState(`${status} leave request for ${leave.employeeName}`, actor);
    return res.json(leave);
  });

  app.post('/api/hr/payroll', (req, res) => {
    const employeeId = String(req.body?.employeeId || '').trim();
    const emp = (db.hrEmployees || []).find((e) => e.id === employeeId);
    if (!emp) return res.status(404).json({ error: 'Employee not found.' });

    const month = String(req.body?.month || '2026-11').trim();
    const workingDays = Math.max(1, Number(req.body?.workingDays || 26));
    const presentDays = Math.max(0, Math.min(workingDays, Number(req.body?.presentDays ?? workingDays)));
    const grossSalary = Math.round((emp.monthlySalary * presentDays) / workingDays);
    const allowances = Math.max(0, Number(req.body?.allowances || 0));
    const deductions = Math.max(0, Number(req.body?.deductions || 0));
    const netPayable = Math.max(0, grossSalary + allowances - deductions);
    const actor = String(req.body?.actor || 'HR').trim() || 'HR';

    const list = db.hrPayrolls || [];
    const seq = list.length + 1;
    const monthTag = month.replace('-', '');
    const record: HRPayrollRecord = {
      id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      payrollNo: `BNAS-PAY-${monthTag}-${String(seq).padStart(3, '0')}`,
      month,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      department: emp.department,
      designation: emp.designation,
      workingDays,
      presentDays,
      grossSalary,
      allowances,
      deductions,
      netPayable,
      paymentStatus: 'Pending',
      generatedBy: actor,
      createdAt: new Date().toISOString(),
    };
    db.hrPayrolls = [record, ...list];
    broadcastState(`Generated payslip ${record.payrollNo} for ${emp.name}`, actor);
    return res.json(record);
  });

  app.post('/api/hr/payroll/generate-month', (req, res) => {
    const month = String(req.body?.month || '2026-11').trim();
    const workingDays = Math.max(1, Number(req.body?.workingDays || 26));
    const actor = String(req.body?.actor || 'HR').trim() || 'HR';
    const list = db.hrPayrolls || [];
    let generatedCount = 0;

    for (const emp of db.hrEmployees || []) {
      if (emp.status === 'Inactive') continue;
      const alreadyExists = list.some(
        (p) => p.month === month && p.employeeId === emp.id
      );
      if (alreadyExists) continue;

      const monthAttendance = (db.hrAttendance || []).filter(
        (a) => a.employeeId === emp.id && a.date.startsWith(month)
      );
      const absentDays = monthAttendance.filter((a) => a.status === 'Absent').length;
      const halfDays = monthAttendance.filter((a) => a.status === 'Half Day').length;
      const presentDays = Math.max(0, workingDays - absentDays - halfDays * 0.5);
      const grossSalary = Math.round((emp.monthlySalary * presentDays) / workingDays);
      const netPayable = grossSalary;
      const seq = list.length + 1;
      const monthTag = month.replace('-', '');
      const rec: HRPayrollRecord = {
        id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        payrollNo: `BNAS-PAY-${monthTag}-${String(seq).padStart(3, '0')}`,
        month,
        employeeId: emp.id,
        empCode: emp.empCode,
        employeeName: emp.name,
        department: emp.department,
        designation: emp.designation,
        workingDays,
        presentDays,
        grossSalary,
        allowances: 0,
        deductions: 0,
        netPayable,
        paymentStatus: 'Pending',
        generatedBy: actor,
        createdAt: new Date().toISOString(),
      };
      list.unshift(rec);
      generatedCount += 1;
    }
    db.hrPayrolls = list;
    broadcastState(`Generated ${generatedCount} payslip(s) for ${month}`, actor);
    return res.json({ generatedCount });
  });

  app.patch('/api/hr/payroll/:id/mark-paid', (req, res) => {
    const rec = (db.hrPayrolls || []).find((p) => p.id === req.params.id);
    if (!rec) return res.status(404).json({ error: 'Payroll record not found.' });
    rec.paymentStatus = 'Paid';
    rec.paidDate = String(req.body?.paidDate || new Date().toISOString().slice(0, 10));
    rec.paymentMode = String(req.body?.paymentMode || 'NEFT');
    rec.referenceNo = String(req.body?.referenceNo || '').trim() || `UTR-BNAS-${Date.now().toString().slice(-6)}`;
    broadcastState(`Disbursed salary ${rec.payrollNo} to ${rec.employeeName}`, req.body?.actor || 'HR');
    return res.json(rec);
  });

  app.delete('/api/hr/leaves/:id', (req, res) => {
    const idx = (db.hrLeaves || []).findIndex((l) => l.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Leave request not found.' });
    const [removed] = db.hrLeaves.splice(idx, 1);
    broadcastState(
      `Withdrew leave request for ${removed.employeeName}`,
      req.body?.actor || removed.employeeName
    );
    return res.json({ deleted: true });
  });

  // HR Live Office Duty Tracking & Fuel Reimbursement Cross-Check
  const ALLOWED_DUTY_VEHICLE_MODES: DutyVehicleMode[] = [
    'Two-Wheeler',
    'Four-Wheeler',
    'Company Vehicle',
    'Cab / Auto',
  ];
  const ALLOWED_DUTY_AUDIT_STATUSES: DutyAuditStatus[] = [
    'Pending Audit',
    'Verified & Approved',
    'Variance Flagged',
    'Disputed / Hold',
  ];
  const ALLOWED_WAYPOINT_SOURCES: DutyGpsWaypoint['source'][] = [
    'Browser GPS',
    'Manual Check-in',
    'Site Geotag',
  ];

  const isValidCoord = (lat: unknown, lng: unknown): boolean => {
    const nLat = Number(lat);
    const nLng = Number(lng);
    return (
      Number.isFinite(nLat) &&
      Number.isFinite(nLng) &&
      nLat >= -90 &&
      nLat <= 90 &&
      nLng >= -180 &&
      nLng <= 180
    );
  };

  const haversineKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const computeRouteDistanceKm = (waypoints: DutyGpsWaypoint[]): number => {
    if (!Array.isArray(waypoints) || waypoints.length < 2) return 0;
    let total = 0;
    for (let i = 1; i < waypoints.length; i += 1) {
      const prev = waypoints[i - 1];
      const curr = waypoints[i];
      const leg = haversineKm(prev.lat, prev.lng, curr.lat, curr.lng);
      if (Number.isFinite(leg) && leg >= 0) {
        total += leg;
      }
    }
    return Math.round(total * 100) / 100;
  };

  const computeAutoAuditStatus = (
    gpsDistanceKm: number,
    claimedDistanceKm: number
  ): DutyAuditStatus => {
    if (claimedDistanceKm <= 0) return 'Pending Audit';
    if (gpsDistanceKm < 0.25 && claimedDistanceKm > 2) return 'Variance Flagged';
    if (gpsDistanceKm > 0) {
      const variancePct = ((claimedDistanceKm - gpsDistanceKm) / gpsDistanceKm) * 100;
      if (variancePct > 20) return 'Variance Flagged';
    }
    return 'Pending Audit';
  };

  app.post('/api/hr/duty-trips', (req, res) => {
    const body = req.body || {};
    if (body.consentGranted !== true) {
      return res.status(400).json({
        error: 'Explicit staff GPS location consent is required before starting live duty tracking.',
      });
    }
    const employeeId = String(body.employeeId || '').trim();
    const emp = (db.hrEmployees || []).find((e) => e.id === employeeId);
    if (!emp) {
      return res.status(404).json({ error: 'Selected staff member not found.' });
    }
    const dutyPurpose = String(body.dutyPurpose || '').trim().slice(0, 240);
    if (!dutyPurpose) {
      return res.status(400).json({ error: 'Office duty purpose is required.' });
    }
    const destinationSummary =
      String(body.destinationSummary || '').trim().slice(0, 240) || 'Guwahati Field Duty';
    const rawMode = String(body.vehicleMode || 'Two-Wheeler') as DutyVehicleMode;
    const vehicleMode: DutyVehicleMode = ALLOWED_DUTY_VEHICLE_MODES.includes(rawMode)
      ? rawMode
      : 'Two-Wheeler';
    const defaultRate =
      vehicleMode === 'Two-Wheeler'
        ? 5
        : vehicleMode === 'Four-Wheeler'
        ? 10
        : vehicleMode === 'Cab / Auto'
        ? 18
        : 0;
    const rawRate = body.fuelRatePerKm !== undefined ? Number(body.fuelRatePerKm) : defaultRate;
    if (!Number.isFinite(rawRate) || rawRate < 0 || rawRate > 200) {
      return res.status(400).json({ error: 'Fuel rate per km must be between 0 and 200.' });
    }
    const lat = body.startLat !== undefined ? Number(body.startLat) : 26.1708;
    const lng = body.startLng !== undefined ? Number(body.startLng) : 91.7619;
    if (!isValidCoord(lat, lng)) {
      return res.status(400).json({ error: 'Invalid starting GPS coordinates.' });
    }
    const rawSource = String(body.startSource || 'Browser GPS') as DutyGpsWaypoint['source'];
    const startSource: DutyGpsWaypoint['source'] = ALLOWED_WAYPOINT_SOURCES.includes(rawSource)
      ? rawSource
      : 'Browser GPS';

    const nowIso = new Date().toISOString();
    const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || ''))
      ? String(body.date)
      : nowIso.slice(0, 10);

    let linkedConveyanceId: string | undefined;
    let claimedDistanceKm = Math.max(0, Number(body.claimedDistanceKm) || 0);
    let claimedAmount = Math.max(0, Number(body.claimedAmount) || 0);
    let billRefNo = String(body.billRefNo || '').trim().slice(0, 80) || undefined;

    if (body.linkedConveyanceId) {
      const cnv = (db.dailyConveyances || []).find((c) => c.id === String(body.linkedConveyanceId));
      if (cnv) {
        linkedConveyanceId = cnv.id;
        if (!claimedDistanceKm) claimedDistanceKm = cnv.distanceKm;
        if (!claimedAmount) claimedAmount = cnv.amount;
        if (!billRefNo && cnv.billRefNo) billRefNo = cnv.billRefNo;
      }
    }

    const list = db.hrDutyTrips || [];
    const seq = list.length + 1;
    const yearTag = dateStr.slice(0, 4) || '2026';

    const firstWaypoint: DutyGpsWaypoint = {
      id: `wp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      timestamp: nowIso,
      accuracyM:
        Number.isFinite(Number(body.accuracyM)) && Number(body.accuracyM) >= 0
          ? Math.round(Number(body.accuracyM))
          : undefined,
      speedKmh:
        Number.isFinite(Number(body.speedKmh)) && Number(body.speedKmh) >= 0
          ? Math.round(Number(body.speedKmh) * 10) / 10
          : 0,
      label: String(body.startLabel || 'Ulubari HQ (Departure)').trim().slice(0, 120),
      source: startSource,
    };

    const trip: HRDutyTripRecord = {
      id: `trip-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      tripNo: `BNAS-TRK-${yearTag}-${String(seq).padStart(3, '0')}`,
      date: dateStr,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      department: emp.department,
      dutyPurpose,
      destinationSummary,
      vehicleMode,
      fuelRatePerKm: Math.round(rawRate * 100) / 100,
      status: 'On Duty (Live)',
      consentGrantedAt: nowIso,
      startedAt: nowIso,
      lastPingAt: nowIso,
      waypoints: [firstWaypoint],
      gpsDistanceKm: 0,
      claimedDistanceKm: Math.round(claimedDistanceKm * 100) / 100,
      claimedAmount: Math.round(claimedAmount),
      gpsEligibleAmount: 0,
      linkedConveyanceId,
      billRefNo,
      auditStatus: 'Pending Audit',
      createdBy: String(body.actor || emp.name).trim() || emp.name,
      updatedAt: nowIso,
    };

    list.unshift(trip);
    db.hrDutyTrips = list;
    broadcastState(`Started live office duty tracking ${trip.tripNo} for ${emp.name}`, trip.createdBy);
    return res.status(201).json(trip);
  });

  app.post('/api/hr/duty-trips/:id/ping', (req, res) => {
    const trip = (db.hrDutyTrips || []).find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Duty trip not found.' });
    if (trip.status !== 'On Duty (Live)') {
      return res.status(400).json({ error: 'Cannot record GPS ping on a completed duty trip.' });
    }
    const body = req.body || {};
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!isValidCoord(lat, lng)) {
      return res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
    }
    const rawSource = String(body.source || 'Browser GPS') as DutyGpsWaypoint['source'];
    const source: DutyGpsWaypoint['source'] = ALLOWED_WAYPOINT_SOURCES.includes(rawSource)
      ? rawSource
      : 'Browser GPS';
    const nowIso = new Date().toISOString();

    const waypoint: DutyGpsWaypoint = {
      id: `wp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      timestamp: nowIso,
      accuracyM:
        Number.isFinite(Number(body.accuracyM)) && Number(body.accuracyM) >= 0
          ? Math.round(Number(body.accuracyM))
          : undefined,
      speedKmh:
        Number.isFinite(Number(body.speedKmh)) && Number(body.speedKmh) >= 0
          ? Math.round(Number(body.speedKmh) * 10) / 10
          : undefined,
      label: String(body.label || '').trim().slice(0, 120) || undefined,
      source,
    };

    trip.waypoints.push(waypoint);
    trip.lastPingAt = nowIso;
    trip.gpsDistanceKm = computeRouteDistanceKm(trip.waypoints);
    trip.gpsEligibleAmount = Math.round(trip.gpsDistanceKm * trip.fuelRatePerKm);
    trip.updatedAt = nowIso;

    broadcastState(
      `GPS checkpoint recorded for ${trip.employeeName} (${trip.gpsDistanceKm.toFixed(2)} km)`,
      String(body.actor || trip.employeeName)
    );
    return res.json(trip);
  });

  app.patch('/api/hr/duty-trips/:id/complete', (req, res) => {
    const trip = (db.hrDutyTrips || []).find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Duty trip not found.' });
    const body = req.body || {};
    const nowIso = new Date().toISOString();

    if (body.endLat !== undefined && body.endLng !== undefined) {
      const endLat = Number(body.endLat);
      const endLng = Number(body.endLng);
      if (isValidCoord(endLat, endLng)) {
        const last = trip.waypoints[trip.waypoints.length - 1];
        const moved = !last || haversineKm(last.lat, last.lng, endLat, endLng) > 0.02;
        if (moved) {
          trip.waypoints.push({
            id: `wp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            lat: Number(endLat.toFixed(6)),
            lng: Number(endLng.toFixed(6)),
            timestamp: nowIso,
            label: String(body.endLabel || 'Duty Ended').trim().slice(0, 120),
            source: 'Browser GPS',
          });
        }
      }
    }

    trip.status = 'Completed';
    trip.endedAt = nowIso;
    trip.lastPingAt = nowIso;
    trip.gpsDistanceKm = computeRouteDistanceKm(trip.waypoints);
    trip.gpsEligibleAmount = Math.round(trip.gpsDistanceKm * trip.fuelRatePerKm);

    if (body.claimedDistanceKm !== undefined) {
      const cd = Number(body.claimedDistanceKm);
      if (Number.isFinite(cd) && cd >= 0 && cd <= 5000) {
        trip.claimedDistanceKm = Math.round(cd * 100) / 100;
      }
    }
    if (body.claimedAmount !== undefined) {
      const ca = Number(body.claimedAmount);
      if (Number.isFinite(ca) && ca >= 0 && ca <= 500000) {
        trip.claimedAmount = Math.round(ca);
      }
    }
    if (body.billRefNo !== undefined) {
      trip.billRefNo = String(body.billRefNo || '').trim().slice(0, 80) || undefined;
    }
    if (body.linkedConveyanceId !== undefined) {
      const cnvId = String(body.linkedConveyanceId || '').trim();
      if (!cnvId) {
        trip.linkedConveyanceId = undefined;
      } else {
        const cnv = (db.dailyConveyances || []).find((c) => c.id === cnvId);
        if (cnv) {
          trip.linkedConveyanceId = cnv.id;
          if (!trip.claimedDistanceKm) trip.claimedDistanceKm = cnv.distanceKm;
          if (!trip.claimedAmount) trip.claimedAmount = cnv.amount;
        }
      }
    }

    trip.auditStatus = computeAutoAuditStatus(trip.gpsDistanceKm, trip.claimedDistanceKm);
    trip.updatedAt = nowIso;

    broadcastState(
      `Completed duty trip ${trip.tripNo} for ${trip.employeeName} (${trip.gpsDistanceKm.toFixed(2)} km GPS)`,
      String(body.actor || trip.employeeName)
    );
    return res.json(trip);
  });

  app.patch('/api/hr/duty-trips/:id/claim', (req, res) => {
    const trip = (db.hrDutyTrips || []).find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Duty trip not found.' });
    const body = req.body || {};

    if (body.linkedConveyanceId !== undefined) {
      const cnvId = String(body.linkedConveyanceId || '').trim();
      if (!cnvId) {
        trip.linkedConveyanceId = undefined;
      } else {
        const cnv = (db.dailyConveyances || []).find((c) => c.id === cnvId);
        if (!cnv) return res.status(404).json({ error: 'Linked conveyance record not found.' });
        trip.linkedConveyanceId = cnv.id;
        if (body.claimedDistanceKm === undefined) trip.claimedDistanceKm = cnv.distanceKm;
        if (body.claimedAmount === undefined) trip.claimedAmount = cnv.amount;
        if (body.billRefNo === undefined && cnv.billRefNo) trip.billRefNo = cnv.billRefNo;
      }
    }
    if (body.claimedDistanceKm !== undefined) {
      const cd = Number(body.claimedDistanceKm);
      if (!Number.isFinite(cd) || cd < 0 || cd > 5000) {
        return res.status(400).json({ error: 'Claimed distance must be between 0 and 5000 km.' });
      }
      trip.claimedDistanceKm = Math.round(cd * 100) / 100;
    }
    if (body.claimedAmount !== undefined) {
      const ca = Number(body.claimedAmount);
      if (!Number.isFinite(ca) || ca < 0 || ca > 500000) {
        return res.status(400).json({ error: 'Claimed amount must be between 0 and 500,000.' });
      }
      trip.claimedAmount = Math.round(ca);
    }
    if (body.fuelRatePerKm !== undefined) {
      const rate = Number(body.fuelRatePerKm);
      if (Number.isFinite(rate) && rate >= 0 && rate <= 200) {
        trip.fuelRatePerKm = Math.round(rate * 100) / 100;
        trip.gpsEligibleAmount = Math.round(trip.gpsDistanceKm * trip.fuelRatePerKm);
      }
    }
    if (body.billRefNo !== undefined) {
      trip.billRefNo = String(body.billRefNo || '').trim().slice(0, 80) || undefined;
    }
    if (trip.auditStatus !== 'Verified & Approved') {
      trip.auditStatus = computeAutoAuditStatus(trip.gpsDistanceKm, trip.claimedDistanceKm);
    }
    trip.updatedAt = new Date().toISOString();

    broadcastState(
      `Updated fuel claim cross-check on ${trip.tripNo} (${trip.employeeName})`,
      String(body.actor || 'HR')
    );
    return res.json(trip);
  });

  app.patch('/api/hr/duty-trips/:id/audit', (req, res) => {
    const trip = (db.hrDutyTrips || []).find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Duty trip not found.' });
    const body = req.body || {};
    const status = String(body.auditStatus || '') as DutyAuditStatus;
    if (!ALLOWED_DUTY_AUDIT_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid audit status.' });
    }
    const actor = String(body.actor || 'HR Manager').trim() || 'HR Manager';
    const nowIso = new Date().toISOString();

    if (body.approvedAmount !== undefined && body.approvedAmount !== '') {
      const approvedAmt = Number(body.approvedAmount);
      if (!Number.isFinite(approvedAmt) || approvedAmt < 0 || approvedAmt > 500000) {
        return res.status(400).json({ error: 'Approved amount must be a valid non-negative number.' });
      }
      trip.approvedAmount = Math.round(approvedAmt);
    } else if (status === 'Verified & Approved' && trip.approvedAmount === undefined) {
      trip.approvedAmount = trip.gpsEligibleAmount || trip.claimedAmount;
    }

    trip.auditStatus = status;
    trip.auditRemarks = String(body.auditRemarks || '').trim().slice(0, 320) || undefined;
    trip.auditedBy = actor;
    trip.auditedAt = nowIso;
    trip.updatedAt = nowIso;

    if (
      body.syncConveyance === true &&
      trip.linkedConveyanceId &&
      status === 'Verified & Approved'
    ) {
      const cnv = (db.dailyConveyances || []).find((c) => c.id === trip.linkedConveyanceId);
      if (cnv && cnv.status === 'Pending') {
        cnv.status = 'Approved';
        cnv.approvedBy = actor;
        cnv.approvedDate = nowIso.slice(0, 10);
      }
    }

    broadcastState(
      `HR fuel audit ${status} on ${trip.tripNo} (${trip.employeeName})`,
      actor
    );
    return res.json(trip);
  });

  app.delete('/api/hr/duty-trips/:id', (req, res) => {
    const idx = (db.hrDutyTrips || []).findIndex((t) => t.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Duty trip not found.' });
    const [removed] = db.hrDutyTrips.splice(idx, 1);
    broadcastState(
      `Deleted duty tracking log ${removed.tripNo} (${removed.employeeName})`,
      String(req.body?.actor || 'HR')
    );
    return res.json({ deleted: true });
  });

  // All Employee Dashboard Endpoints:
  // 1. Voucher Printing
  const computeNextVoucherNo = (
    list: EmployeeVoucherRecord[],
    paymentMode: 'Cash' | 'Bank',
    voucherDate: string,
    excludeId?: string
  ) => {
    const year = String(voucherDate || new Date().toISOString().slice(0, 10)).slice(0, 4) || '2026';
    const modeTag = paymentMode === 'Bank' ? 'BANK' : 'CASH';
    const prefix = `BNAS/${modeTag}/${year}/`;
    let maxSl = 0;
    for (const v of list) {
      if (excludeId && v.id === excludeId) continue;
      const no = String(v.voucherNo || '');
      if (no.startsWith(prefix)) {
        const parsedSl = parseInt(no.slice(prefix.length), 10);
        if (!Number.isNaN(parsedSl) && parsedSl > maxSl) {
          maxSl = parsedSl;
        }
      }
    }
    return `${prefix}${String(maxSl + 1).padStart(3, '0')}`;
  };

  app.post('/api/employee/vouchers', (req, res) => {
    const employeeId = String(req.body?.employeeId || '').trim();
    const emp =
      (db.hrEmployees || []).find((e) => e.id === employeeId) ||
      (db.hrEmployees || [])[0];
    const expenseHead = String(
      req.body?.expenseHead ||
        db.masters?.voucherExpenseHeads?.[0] ||
        db.masters?.expenseHeads?.[0] ||
        ''
    ).trim();
    if (!expenseHead) {
      return res.status(400).json({ error: 'Select an Expenses Head from Master Registry.' });
    }

    const narration = String(req.body?.narration || '').trim();
    const rawItems = Array.isArray(req.body?.lineItems) ? req.body.lineItems : [];
    let lineItems: EmployeeVoucherLineItem[] = rawItems
      .map((item: Partial<EmployeeVoucherLineItem>, idx: number) => ({
        id: item.id || `vli-${Date.now()}-${idx}`,
        particulars: String(item.particulars || '').trim(),
        billRefNo: String(item.billRefNo || '').trim() || undefined,
        amount: Math.max(0, Number(item.amount || 0)),
      }))
      .filter((item: EmployeeVoucherLineItem) => item.particulars && item.amount > 0);

    const directAmount = Math.max(0, Number(req.body?.amount || 0));
    if (lineItems.length === 0 && directAmount > 0) {
      lineItems = [
        {
          id: `vli-${Date.now()}-0`,
          particulars: narration || expenseHead,
          amount: directAmount,
        },
      ];
    }

    if (lineItems.length === 0) {
      return res.status(400).json({ error: 'Enter a valid voucher amount.' });
    }

    const totalAmount = lineItems.reduce((sum, item) => sum + item.amount, 0);
    const list = db.employeeVouchers || [];
    const voucherDate = String(req.body?.voucherDate || new Date().toISOString().slice(0, 10));
    const actor = String(req.body?.actor || emp?.name || 'Employee').trim() || 'Employee';

    const allowedVoucherTypes: EmployeeVoucherType[] = [
      'Petty Cash Voucher',
      'Payment Voucher',
      'Journal Voucher (Advance / Imprest)',
    ];
    const requestedType = String(req.body?.voucherType || '').trim() as EmployeeVoucherType;
    const voucherType: EmployeeVoucherType = allowedVoucherTypes.includes(requestedType)
      ? requestedType
      : 'Petty Cash Voucher';

    const paymentMode = req.body?.paymentMode === 'Bank' ? 'Bank' : 'Cash';
    const allowedBankModes = ['UPI', 'NEFT', 'RTGS', 'IMPS', 'Cheque'] as const;
    const rawBankMode = String(req.body?.bankMode || '').trim();
    const bankMode =
      paymentMode === 'Bank'
        ? (allowedBankModes.includes(rawBankMode as (typeof allowedBankModes)[number])
            ? (rawBankMode as (typeof allowedBankModes)[number])
            : 'UPI')
        : undefined;
    const bankRefNo =
      paymentMode === 'Bank' ? String(req.body?.bankRefNo || '').trim() : undefined;
    const bankRefDate =
      paymentMode === 'Bank' ? String(req.body?.bankRefDate || '').trim() : undefined;

    if (paymentMode === 'Bank' && (!bankRefNo || !bankRefDate)) {
      return res.status(400).json({
        error: 'Cheque / NEFT / RTGS / UPI No and Date are required for Bank payment mode.',
      });
    }

    const payeeName = String(req.body?.payeeName || '').trim();
    if (!payeeName) {
      return res.status(400).json({ error: 'Paid To / Payee Name is required.' });
    }

    const voucherNo = computeNextVoucherNo(list, paymentMode, voucherDate);

    const matchedUser = (db.masters?.users || []).find(
      (u) =>
        u.name.toLowerCase() === actor.toLowerCase() ||
        u.userId.toLowerCase() === String(req.body?.createdByUserId || '').trim().toLowerCase()
    );
    const createdByUserId =
      String(req.body?.createdByUserId || '').trim() ||
      matchedUser?.userId ||
      emp?.email ||
      emp?.empCode ||
      undefined;

    const voucher: EmployeeVoucherRecord = {
      id: `vch-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      voucherNo,
      voucherDate,
      voucherType,
      expenseHead,
      employeeId: emp?.id || '',
      empCode: emp?.empCode || 'BNAS-STAFF',
      employeeName: emp?.name || actor,
      department: emp?.department || 'Operations',
      designation: emp?.designation || 'Staff',
      payeeName,
      paymentMode,
      bankMode,
      bankRefNo,
      bankRefDate,
      costCenterOrSite: String(req.body?.costCenterOrSite || '').trim() || undefined,
      lineItems,
      totalAmount,
      narration: narration || undefined,
      status: req.body?.status || 'Submitted',
      createdBy: actor,
      createdByUserId,
      createdAt: new Date().toISOString(),
    };
    db.employeeVouchers = [voucher, ...list];
    broadcastState(`Generated voucher ${voucher.voucherNo} (${expenseHead})`, actor);
    return res.json(voucher);
  });

  app.put('/api/employee/vouchers/:id', (req, res) => {
    const list = db.employeeVouchers || [];
    const existing = list.find((v) => v.id === req.params.id);
    if (!existing) return res.status(404).json({ error: 'Voucher not found.' });
    if (existing.status === 'Approved' || existing.status === 'Paid') {
      return res.status(400).json({ error: 'Approved vouchers cannot be modified.' });
    }

    const expenseHead = String(req.body?.expenseHead || existing.expenseHead || '').trim();
    if (!expenseHead) {
      return res.status(400).json({ error: 'Select an Expenses Head from Master Registry.' });
    }

    const narration = String(req.body?.narration ?? '').trim();
    const directAmount = Math.max(0, Number(req.body?.amount || 0));
    const rawItems = Array.isArray(req.body?.lineItems) ? req.body.lineItems : [];
    let lineItems: EmployeeVoucherLineItem[] = rawItems
      .map((item: Partial<EmployeeVoucherLineItem>, idx: number) => ({
        id: item.id || `vli-${Date.now()}-${idx}`,
        particulars: String(item.particulars || '').trim(),
        billRefNo: String(item.billRefNo || '').trim() || undefined,
        amount: Math.max(0, Number(item.amount || 0)),
      }))
      .filter((item: EmployeeVoucherLineItem) => item.particulars && item.amount > 0);

    if (lineItems.length === 0 && directAmount > 0) {
      lineItems = [
        {
          id: `vli-${Date.now()}-0`,
          particulars: narration || expenseHead,
          amount: directAmount,
        },
      ];
    }

    if (lineItems.length === 0) {
      return res.status(400).json({ error: 'Enter a valid voucher amount.' });
    }

    const voucherDate = String(req.body?.voucherDate || existing.voucherDate);
    const allowedVoucherTypes: EmployeeVoucherType[] = [
      'Petty Cash Voucher',
      'Payment Voucher',
      'Journal Voucher (Advance / Imprest)',
    ];
    const requestedType = String(req.body?.voucherType || '').trim() as EmployeeVoucherType;
    const voucherType: EmployeeVoucherType = allowedVoucherTypes.includes(requestedType)
      ? requestedType
      : existing.voucherType;

    const paymentMode = req.body?.paymentMode === 'Bank' ? 'Bank' : 'Cash';
    const allowedBankModes = ['UPI', 'NEFT', 'RTGS', 'IMPS', 'Cheque'] as const;
    const rawBankMode = String(req.body?.bankMode || '').trim();
    const bankMode =
      paymentMode === 'Bank'
        ? (allowedBankModes.includes(rawBankMode as (typeof allowedBankModes)[number])
            ? (rawBankMode as (typeof allowedBankModes)[number])
            : 'UPI')
        : undefined;
    const bankRefNo =
      paymentMode === 'Bank' ? String(req.body?.bankRefNo || '').trim() : undefined;
    const bankRefDate =
      paymentMode === 'Bank' ? String(req.body?.bankRefDate || '').trim() : undefined;

    if (paymentMode === 'Bank' && (!bankRefNo || !bankRefDate)) {
      return res.status(400).json({
        error: 'Cheque / NEFT / RTGS / UPI No and Date are required for Bank payment mode.',
      });
    }

    const expectedPrefix = `BNAS/${paymentMode === 'Bank' ? 'BANK' : 'CASH'}/${
      voucherDate.slice(0, 4) || '2026'
    }/`;
    const voucherNo = existing.voucherNo.startsWith(expectedPrefix)
      ? existing.voucherNo
      : computeNextVoucherNo(list, paymentMode, voucherDate, existing.id);

    const payeeName = String(req.body?.payeeName ?? existing.payeeName ?? '').trim();
    if (!payeeName) {
      return res.status(400).json({ error: 'Paid To / Payee Name is required.' });
    }

    const totalAmount = lineItems.reduce((sum, item) => sum + item.amount, 0);
    const actor = String(req.body?.actor || existing.createdBy || 'Staff').trim() || 'Staff';

    existing.voucherNo = voucherNo;
    existing.voucherDate = voucherDate;
    existing.voucherType = voucherType;
    existing.expenseHead = expenseHead;
    existing.payeeName = payeeName;
    existing.paymentMode = paymentMode;
    existing.bankMode = bankMode;
    existing.bankRefNo = bankRefNo;
    existing.bankRefDate = bankRefDate;
    existing.lineItems = lineItems;
    existing.totalAmount = totalAmount;
    existing.narration = narration || undefined;

    broadcastState(`Modified voucher ${existing.voucherNo}`, actor);
    return res.json(existing);
  });

  app.patch('/api/employee/vouchers/:id/status', (req, res) => {
    const voucher = (db.employeeVouchers || []).find((v) => v.id === req.params.id);
    if (!voucher) return res.status(404).json({ error: 'Voucher not found.' });
    const status = req.body?.status as EmployeeVoucherRecord['status'];
    if (!['Draft', 'Submitted', 'Approved', 'Paid'].includes(status)) {
      return res.status(400).json({ error: 'Invalid voucher status.' });
    }
    const actor = String(req.body?.actor || 'Finance').trim() || 'Finance';
    voucher.status = status;
    if (status === 'Approved' || status === 'Paid') {
      voucher.approvedBy = actor;
      voucher.approvedDate = new Date().toISOString().slice(0, 10);
    }
    broadcastState(`Updated voucher ${voucher.voucherNo} -> ${status}`, actor);
    return res.json(voucher);
  });

  app.delete('/api/employee/vouchers/:id', (req, res) => {
    const idx = (db.employeeVouchers || []).findIndex((v) => v.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Voucher not found.' });
    const [removed] = db.employeeVouchers.splice(idx, 1);
    broadcastState(`Deleted voucher ${removed.voucherNo}`, req.body?.actor || 'Staff');
    return res.json({ deleted: true });
  });

  // 2. Tour Report Generation
  app.post('/api/employee/tour-reports', (req, res) => {
    const employeeId = String(req.body?.employeeId || '').trim();
    const emp = (db.hrEmployees || []).find((e) => e.id === employeeId);
    if (!emp) return res.status(404).json({ error: 'Employee not found.' });

    const tourTitle = String(req.body?.tourTitle || '').trim();
    const destination = String(req.body?.destination || '').trim();
    const findingsSummary = String(req.body?.findingsSummary || '').trim();
    if (!tourTitle || !destination || !findingsSummary) {
      return res
        .status(400)
        .json({ error: 'Tour title, destination, and visit findings summary are required.' });
    }

    const travelFare = Math.max(0, Number(req.body?.travelFare || 0));
    const lodgingExpense = Math.max(0, Number(req.body?.lodgingExpense || 0));
    const foodDailyAllowance = Math.max(0, Number(req.body?.foodDailyAllowance || 0));
    const localConveyance = Math.max(0, Number(req.body?.localConveyance || 0));
    const otherExpense = Math.max(0, Number(req.body?.otherExpense || 0));
    const totalExpense =
      travelFare + lodgingExpense + foodDailyAllowance + localConveyance + otherExpense;
    const advanceTaken = Math.max(0, Number(req.body?.advanceTaken || 0));
    const netBalance = totalExpense - advanceTaken;

    const list = db.tourReports || [];
    const seq = list.length + 1;
    const fromDate = String(req.body?.fromDate || new Date().toISOString().slice(0, 10));
    const toDate = String(req.body?.toDate || fromDate);
    const year = fromDate.slice(0, 4) || '2026';
    const actor = String(req.body?.actor || emp.name).trim() || emp.name;

    const sitesVisited = Array.isArray(req.body?.sitesVisited)
      ? req.body.sitesVisited.map((s: unknown) => String(s).trim()).filter(Boolean)
      : [];

    const report: TourReportRecord = {
      id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      reportNo: `BNAS-TR-${year}-${String(seq).padStart(3, '0')}`,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      department: emp.department,
      designation: emp.designation,
      tourTitle,
      destination,
      fromDate,
      fromTime: String(req.body?.fromTime || '').trim() || undefined,
      toDate,
      toTime: String(req.body?.toTime || '').trim() || undefined,
      travelMode: req.body?.travelMode || 'Train',
      sitesVisited,
      clientsMet: String(req.body?.clientsMet || '').trim() || undefined,
      findingsSummary,
      actionItems: String(req.body?.actionItems || '').trim() || undefined,
      travelFare,
      lodgingExpense,
      foodDailyAllowance,
      localConveyance,
      otherExpense,
      totalExpense,
      advanceTaken,
      netBalance,
      status: 'Submitted',
      createdBy: actor,
      createdAt: new Date().toISOString(),
    };
    db.tourReports = [report, ...list];
    broadcastState(`Generated Tour Report ${report.reportNo} (${emp.name})`, actor);
    return res.json(report);
  });

  app.patch('/api/employee/tour-reports/:id/status', (req, res) => {
    const report = (db.tourReports || []).find((t) => t.id === req.params.id);
    if (!report) return res.status(404).json({ error: 'Tour report not found.' });
    const status = req.body?.status as TourReportRecord['status'];
    if (!['Submitted', 'Reviewed', 'Approved', 'Settled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid tour report status.' });
    }
    const actor = String(req.body?.actor || 'Management').trim() || 'Management';
    report.status = status;
    report.reviewedBy = actor;
    report.reviewedDate = new Date().toISOString().slice(0, 10);
    broadcastState(`Tour Report ${report.reportNo} marked ${status}`, actor);
    return res.json(report);
  });

  app.delete('/api/employee/tour-reports/:id', (req, res) => {
    const idx = (db.tourReports || []).findIndex((t) => t.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Tour report not found.' });
    const [removed] = db.tourReports.splice(idx, 1);
    broadcastState(`Deleted Tour Report ${removed.reportNo}`, req.body?.actor || 'Staff');
    return res.json({ deleted: true });
  });

  // 3. Budget Preparation
  app.post('/api/employee/budgets', (req, res) => {
    const employeeId = String(req.body?.employeeId || '').trim();
    const emp = (db.hrEmployees || []).find((e) => e.id === employeeId);
    if (!emp) return res.status(404).json({ error: 'Employee not found.' });

    const title = String(req.body?.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Budget title is required.' });

    const rawItems = Array.isArray(req.body?.lineItems) ? req.body.lineItems : [];
    const lineItems: EmployeeBudgetLineItem[] = rawItems
      .map((item: Partial<EmployeeBudgetLineItem>, idx: number) => {
        const isDirect = item.amountMode === 'direct' || (Number(item.unitRate || 0) === 0 && Number(item.estimatedAmount || 0) > 0);
        const qty = isDirect ? 1 : Math.max(1, Number(item.qty || 1));
        const unitRate = isDirect ? 0 : Math.max(0, Number(item.unitRate || 0));
        const estimatedAmount =
          item.estimatedAmount !== undefined && Number(item.estimatedAmount) > 0
            ? Number(item.estimatedAmount)
            : qty * unitRate;
        const actualAmount = Math.max(0, Number(item.actualAmount || 0));
        return {
          id: item.id || `bli-${Date.now()}-${idx}`,
          head: String(item.head || 'General').trim() || 'General',
          particulars: String(item.particulars || '').trim(),
          amountMode: isDirect ? ('direct' as const) : ('calculated' as const),
          qty,
          unitRate,
          estimatedAmount,
          actualAmount,
          remarks: String(item.remarks || '').trim() || undefined,
        };
      })
      .filter((item: EmployeeBudgetLineItem) => item.particulars && item.estimatedAmount > 0);

    if (lineItems.length === 0) {
      return res
        .status(400)
        .json({ error: 'Add at least one budget line item with particulars and rate or direct amount.' });
    }

    const totalEstimated = lineItems.reduce((s, l) => s + l.estimatedAmount, 0);
    const totalActual = lineItems.reduce((s, l) => s + l.actualAmount, 0);
    const list = db.employeeBudgets || [];
    const seq = list.length + 1;
    const fiscalPeriod = String(
      req.body?.fiscalPeriod || new Date().toISOString().slice(0, 7)
    ).trim();
    const year = fiscalPeriod.slice(0, 4) || '2026';
    const actor = String(req.body?.actor || emp.name).trim() || emp.name;
    const nowIso = new Date().toISOString();
    const preparationDate = String(
      req.body?.preparationDate || nowIso.slice(0, 10)
    ).trim();

    const budget: EmployeeBudgetRecord = {
      id: `bgt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      budgetNo: `BNAS-BGT-${year}-${String(seq).padStart(3, '0')}`,
      title,
      category: req.body?.category || 'Operations & Maintenance',
      fiscalPeriod,
      preparationDate,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      department: emp.department,
      lineItems,
      totalEstimated,
      totalActual,
      notes: String(req.body?.notes || '').trim() || undefined,
      status: req.body?.status || 'Submitted',
      createdBy: actor,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.employeeBudgets = [budget, ...list];
    broadcastState(`Prepared budget ${budget.budgetNo} (${emp.name})`, actor);
    return res.json(budget);
  });

  app.patch('/api/employee/budgets/:id', (req, res) => {
    const budget = (db.employeeBudgets || []).find((b) => b.id === req.params.id);
    if (!budget) return res.status(404).json({ error: 'Budget record not found.' });
    const actor = String(req.body?.actor || 'Management').trim() || 'Management';

    if (Array.isArray(req.body?.lineItems)) {
      budget.lineItems = req.body.lineItems.map((item: EmployeeBudgetLineItem) => ({
        ...item,
        estimatedAmount:
          item.estimatedAmount > 0 ? item.estimatedAmount : item.qty * item.unitRate,
        actualAmount: Math.max(0, Number(item.actualAmount || 0)),
      }));
      budget.totalEstimated = budget.lineItems.reduce((s, l) => s + l.estimatedAmount, 0);
      budget.totalActual = budget.lineItems.reduce((s, l) => s + l.actualAmount, 0);
    }
    if (req.body?.status) {
      budget.status = req.body.status;
      if (req.body.status === 'Approved') {
        budget.approvedBy = actor;
        budget.approvedDate = new Date().toISOString().slice(0, 10);
      }
    }
    if (req.body?.notes !== undefined) budget.notes = String(req.body.notes).trim() || undefined;
    budget.updatedAt = new Date().toISOString();

    broadcastState(`Updated budget ${budget.budgetNo} (${budget.status})`, actor);
    return res.json(budget);
  });

  app.delete('/api/employee/budgets/:id', (req, res) => {
    const idx = (db.employeeBudgets || []).findIndex((b) => b.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Budget record not found.' });
    const [removed] = db.employeeBudgets.splice(idx, 1);
    broadcastState(`Deleted budget ${removed.budgetNo}`, req.body?.actor || 'Staff');
    return res.json({ deleted: true });
  });

  // 4. Daily Conveyance Entry
  app.post('/api/employee/conveyance', (req, res) => {
    const employeeId = String(req.body?.employeeId || '').trim();
    const emp = (db.hrEmployees || []).find((e) => e.id === employeeId);
    if (!emp) return res.status(404).json({ error: 'Employee not found.' });

    const fromLocation = String(req.body?.fromLocation || '').trim();
    const toLocation = String(req.body?.toLocation || '').trim();
    const purpose = String(req.body?.purpose || '').trim();
    if (!fromLocation || !toLocation || !purpose) {
      return res
        .status(400)
        .json({ error: 'From location, To location, and visit purpose are required.' });
    }

    const distanceKm = Math.max(0, Number(req.body?.distanceKm || 0));
    const ratePerKm = Math.max(0, Number(req.body?.ratePerKm || 0));
    const rawAmount = Number(req.body?.amount || 0);
    const amount =
      rawAmount > 0 ? Math.round(rawAmount) : Math.round(distanceKm * ratePerKm);
    if (amount <= 0) {
      return res.status(400).json({ error: 'Enter fare amount or distance × rate per km.' });
    }

    const list = db.dailyConveyances || [];
    const seq = list.length + 1;
    const date = String(req.body?.date || new Date().toISOString().slice(0, 10)).trim();
    const year = date.slice(0, 4) || '2026';
    const actor = String(req.body?.actor || emp.name).trim() || emp.name;

    const entry: DailyConveyanceRecord = {
      id: `cnv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      entryNo: `BNAS-CNV-${year}-${String(seq).padStart(3, '0')}`,
      date,
      employeeId: emp.id,
      empCode: emp.empCode,
      employeeName: emp.name,
      department: emp.department,
      travelMode: req.body?.travelMode || 'Two-Wheeler',
      fromLocation,
      toLocation,
      siteOrClientVisited: String(req.body?.siteOrClientVisited || '').trim() || undefined,
      purpose,
      distanceKm,
      ratePerKm,
      amount,
      billRefNo: String(req.body?.billRefNo || '').trim() || undefined,
      status: 'Pending',
      createdBy: actor,
      createdAt: new Date().toISOString(),
    };
    db.dailyConveyances = [entry, ...list];
    broadcastState(`Logged conveyance ${entry.entryNo} (Rs ${entry.amount})`, actor);
    return res.json(entry);
  });

  app.patch('/api/employee/conveyance/:id/status', (req, res) => {
    const entry = (db.dailyConveyances || []).find((c) => c.id === req.params.id);
    if (!entry) return res.status(404).json({ error: 'Conveyance entry not found.' });
    const status = req.body?.status as DailyConveyanceRecord['status'];
    if (!['Pending', 'Approved', 'Reimbursed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid conveyance status.' });
    }
    const actor = String(req.body?.actor || 'Finance').trim() || 'Finance';
    entry.status = status;
    if (status === 'Approved' || status === 'Reimbursed') {
      entry.approvedBy = actor;
      entry.approvedDate = new Date().toISOString().slice(0, 10);
    }
    broadcastState(`Conveyance ${entry.entryNo} -> ${status}`, actor);
    return res.json(entry);
  });

  app.delete('/api/employee/conveyance/:id', (req, res) => {
    const idx = (db.dailyConveyances || []).findIndex((c) => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Conveyance entry not found.' });
    const [removed] = db.dailyConveyances.splice(idx, 1);
    broadcastState(`Deleted conveyance ${removed.entryNo}`, req.body?.actor || 'Staff');
    return res.json({ deleted: true });
  });

  // Total Liabilities List (Finance Dashboard <-> Management Dashboard Synced)
  const ALLOWED_LIABILITY_CATEGORIES: LiabilityCategory[] = [
    'Other Creditors',
    'Payable Against Materials',
    'Payable Against Rent',
    'Worker (Jobs)',
    'VENDORS',
    'Operational & Other Payables',
  ];
  const ALLOWED_LIABILITY_PAY_STATUSES: LiabilityPaymentStatus[] = [
    'Pending',
    'Approved',
    'Part Approved',
    'Hold',
    'Paid',
  ];

  const sanitizeLiabilityItems = (rawItems: unknown): LiabilityPartyItem[] => {
    if (!Array.isArray(rawItems)) return [];
    return rawItems
      .map((raw, idx) => {
        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const partyName = String(obj.partyName || '').trim();
        if (!partyName) return null;
        const rawCat = String(obj.category || '').trim() as LiabilityCategory;
        const category: LiabilityCategory = ALLOWED_LIABILITY_CATEGORIES.includes(rawCat)
          ? rawCat
          : 'VENDORS';
        const amountPayable = Number(obj.amountPayable);
        const rawApproved = obj.amountApproved;
        const amountApproved =
          rawApproved === null || rawApproved === undefined || rawApproved === ''
            ? null
            : Number.isFinite(Number(rawApproved))
            ? Number(Number(rawApproved).toFixed(2))
            : null;
        const rawStatus = String(obj.paymentStatus || '').trim() as LiabilityPaymentStatus;
        const paymentStatus: LiabilityPaymentStatus = ALLOWED_LIABILITY_PAY_STATUSES.includes(
          rawStatus
        )
          ? rawStatus
          : amountApproved !== null && amountApproved > 0
          ? 'Approved'
          : 'Pending';
        return {
          id: String(obj.id || `li-${Date.now()}-${idx}`),
          category,
          partyName,
          amountPayable: Number.isFinite(amountPayable) ? Number(amountPayable.toFixed(2)) : 0,
          amountApproved,
          remarks: String(obj.remarks || '').trim(),
          paymentStatus,
          approvedBy: obj.approvedBy ? String(obj.approvedBy) : undefined,
          approvedAt: obj.approvedAt ? String(obj.approvedAt) : undefined,
        } as LiabilityPartyItem;
      })
      .filter((it): it is LiabilityPartyItem => it !== null);
  };

  app.post('/api/liability-sheets', (req, res) => {
    if (!Array.isArray(db.liabilitySheets)) db.liabilitySheets = [];
    const nowIso = new Date().toISOString();
    const asOnDate = String(req.body?.asOnDate || '').trim();
    if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(asOnDate)) {
      return res.status(400).json({ error: 'Valid Updated As On Date (YYYY-MM-DD) is required.' });
    }
    const actor = String(req.body?.actor || 'Accounts Desk').trim() || 'Accounts Desk';
    const yr = asOnDate.slice(0, 4);
    const existingCount = db.liabilitySheets.filter((s) =>
      String(s.sheetNo || '').startsWith(`BNAS-LIAB-${yr}-`)
    ).length;
    const sheetNo = `BNAS-LIAB-${yr}-${String(existingCount + 1).padStart(3, '0')}`;

    let items: LiabilityPartyItem[] = [];
    if (req.body?.cloneFromId) {
      const source = db.liabilitySheets.find((s) => s.id === String(req.body.cloneFromId));
      if (source) {
        items = source.items.map((it, idx) => ({
          ...it,
          id: `li-${Date.now()}-${idx}`,
          amountApproved: null,
          paymentStatus: 'Pending',
          approvedBy: undefined,
          approvedAt: undefined,
        }));
      }
    } else if (Array.isArray(req.body?.items)) {
      items = sanitizeLiabilityItems(req.body.items);
    }

    const status: TotalLiabilitySheetRecord['status'] =
      req.body?.status === 'Submitted to Management' ? 'Submitted to Management' : 'Draft';

    const newSheet: TotalLiabilitySheetRecord = {
      id: `liab-${Date.now()}`,
      sheetNo,
      asOnDate,
      title: String(req.body?.title || 'TOTAL LIABILITIES LIST').trim() || 'TOTAL LIABILITIES LIST',
      status,
      items,
      createdBy: actor,
      createdAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso,
      submittedToManagementAt: status === 'Submitted to Management' ? nowIso : undefined,
      submittedToManagementBy: status === 'Submitted to Management' ? actor : undefined,
    };

    db.liabilitySheets.unshift(newSheet);
    broadcastState(
      `Created Total Liabilities List ${sheetNo} as on ${asOnDate}`,
      actor
    );
    return res.json(newSheet);
  });

  app.put('/api/liability-sheets/:id', (req, res) => {
    const sheet = (db.liabilitySheets || []).find((s) => s.id === req.params.id);
    if (!sheet) return res.status(404).json({ error: 'Total Liability List not found.' });
    const nowIso = new Date().toISOString();
    const actor = String(req.body?.actor || 'Accounts Desk').trim() || 'Accounts Desk';

    if (req.body?.asOnDate !== undefined) {
      const nextDate = String(req.body.asOnDate || '').trim();
      if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(nextDate)) {
        return res.status(400).json({ error: 'Valid Updated As On Date (YYYY-MM-DD) is required.' });
      }
      sheet.asOnDate = nextDate;
    }
    if (req.body?.title !== undefined) {
      sheet.title = String(req.body.title || '').trim() || 'TOTAL LIABILITIES LIST';
    }
    if (Array.isArray(req.body?.items)) {
      sheet.items = sanitizeLiabilityItems(req.body.items);
    }
    if (
      req.body?.status === 'Draft' ||
      req.body?.status === 'Submitted to Management' ||
      req.body?.status === 'Management Approved'
    ) {
      sheet.status = req.body.status;
      if (req.body.status === 'Submitted to Management') {
        sheet.submittedToManagementAt = nowIso;
        sheet.submittedToManagementBy = actor;
      }
    }
    sheet.updatedBy = actor;
    sheet.updatedAt = nowIso;

    broadcastState(
      `Updated Total Liabilities List ${sheet.sheetNo} (As on ${sheet.asOnDate})`,
      actor
    );
    return res.json(sheet);
  });

  app.patch('/api/liability-sheets/:id/management-approval', (req, res) => {
    const sheet = (db.liabilitySheets || []).find((s) => s.id === req.params.id);
    if (!sheet) return res.status(404).json({ error: 'Total Liability List not found.' });
    const nowIso = new Date().toISOString();
    const actor = String(req.body?.actor || 'Management').trim() || 'Management';

    const approvals = Array.isArray(req.body?.approvals)
      ? (req.body.approvals as Record<string, unknown>[])
      : [];

    const approvalById = new Map<string, Record<string, unknown>>();
    for (const a of approvals) {
      const id = String(a?.id || '').trim();
      if (id) approvalById.set(id, a);
    }

    sheet.items = sheet.items.map((it) => {
      const patch = approvalById.get(it.id);
      if (!patch) return it;
      const rawApproved = patch.amountApproved;
      const nextApproved =
        rawApproved === null || rawApproved === undefined || rawApproved === ''
          ? null
          : Number.isFinite(Number(rawApproved))
          ? Number(Number(rawApproved).toFixed(2))
          : it.amountApproved;
      const rawStatusStr = String(patch.paymentStatus || '').trim();
      const isAllowedStatus = ALLOWED_LIABILITY_PAY_STATUSES.includes(
        rawStatusStr as LiabilityPaymentStatus
      );
      let nextStatus: LiabilityPaymentStatus = isAllowedStatus
        ? (rawStatusStr as LiabilityPaymentStatus)
        : it.paymentStatus || 'Pending';
      if (!rawStatusStr || !isAllowedStatus) {
        if (nextApproved === null) nextStatus = 'Pending';
        else if (Math.abs(nextApproved - it.amountPayable) < 0.01 && nextApproved !== 0)
          nextStatus = 'Approved';
        else if (nextApproved > 0) nextStatus = 'Part Approved';
      }
      const nextRemarks =
        patch.remarks !== undefined ? String(patch.remarks || '').trim() : it.remarks;
      return {
        ...it,
        amountApproved: nextApproved,
        paymentStatus: nextStatus,
        remarks: nextRemarks,
        approvedBy: nextApproved !== null ? actor : undefined,
        approvedAt: nextApproved !== null ? nowIso : undefined,
      };
    });

    if (req.body?.managementNotes !== undefined) {
      sheet.managementNotes = String(req.body.managementNotes || '').trim();
    }
    sheet.managementReviewedBy = actor;
    sheet.managementReviewedAt = nowIso;
    if (req.body?.markApproved === true) {
      sheet.status = 'Management Approved';
    } else if (sheet.status === 'Draft') {
      sheet.status = 'Submitted to Management';
    }
    sheet.updatedBy = actor;
    sheet.updatedAt = nowIso;

    broadcastState(
      `Management updated approvals on ${sheet.sheetNo} (As on ${sheet.asOnDate})`,
      actor
    );
    return res.json(sheet);
  });

  app.delete('/api/liability-sheets/:id', (req, res) => {
    const idx = (db.liabilitySheets || []).findIndex((s) => s.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Total Liability List not found.' });
    const [removed] = db.liabilitySheets.splice(idx, 1);
    broadcastState(`Deleted Total Liabilities List ${removed.sheetNo}`, req.body?.actor || 'Finance');
    return res.json({ deleted: true });
  });

  // ==================== BANK BALANCE REPORTING (SYNCED FINANCE <-> MANAGEMENT) ====================
  const sanitizeBankReconLines = (raw: unknown, prefix: string): BankReconciliationLineItem[] => {
    if (!Array.isArray(raw)) return [];
    return raw
      .slice(0, 200)
      .map((item, idx) => {
        const obj = (item || {}) as Record<string, unknown>;
        const particulars = String(obj.particulars || '').trim().slice(0, 200);
        const amount = Number(obj.amount);
        const date = String(obj.date || '').trim().slice(0, 40);
        const chequeNo = String(obj.chequeNo || '').trim().slice(0, 60);
        const remarks = String(obj.remarks || '').trim().slice(0, 240);
        if (!particulars && (!Number.isFinite(amount) || amount === 0)) return null;
        return {
          id: String(obj.id || `${prefix}-${Date.now()}-${idx}`).slice(0, 80),
          date,
          particulars: particulars || 'Entry',
          chequeNo,
          amount: Number.isFinite(amount) ? Number(amount.toFixed(2)) : 0,
          remarks,
          highlightBlue: Boolean(obj.highlightBlue),
        } as BankReconciliationLineItem;
      })
      .filter((x): x is BankReconciliationLineItem => x !== null);
  };

  const sanitizeBankAccounts = (raw: unknown): BankAccountBalanceSheet[] => {
    if (!Array.isArray(raw)) return [];
    return raw
      .slice(0, 30)
      .map((item, idx) => {
        const obj = (item || {}) as Record<string, unknown>;
        const bankTitle = String(obj.bankTitle || '').trim().slice(0, 120);
        const accountNo = String(obj.accountNo || '').trim().slice(0, 60);
        if (!bankTitle && !accountNo) return null;
        const accountType: BankAccountCategory =
          obj.accountType === 'OD' ? 'OD' : 'CURRENT';
        const odLimitRaw = Number(obj.odLimitAmount);
        const bankBalRaw = Number(obj.bankBalanceAmount);
        return {
          id: String(obj.id || `ba-${Date.now()}-${idx}`).slice(0, 80),
          bankTitle: bankTitle || `BANK ACCOUNT ${idx + 1}`,
          accountNo,
          accountType,
          odDateLabel: String(obj.odDateLabel || '').trim().slice(0, 40),
          odParticulars: String(obj.odParticulars || (accountType === 'OD' ? 'OD BALANCE' : ''))
            .trim()
            .slice(0, 180),
          odLimitAmount:
            accountType === 'OD' && Number.isFinite(odLimitRaw)
              ? Number(odLimitRaw.toFixed(2))
              : 0,
          odRemarks: String(obj.odRemarks || '').trim().slice(0, 200),
          bankParticulars:
            String(
              obj.bankParticulars ||
                (accountType === 'OD' ? 'BALANCE AS PER BANK = UTILIZE' : 'BALANCE')
            )
              .trim()
              .slice(0, 180) || 'BALANCE',
          bankBalanceAmount: Number.isFinite(bankBalRaw)
            ? Number(bankBalRaw.toFixed(2))
            : 0,
          bankRemarks: String(obj.bankRemarks || '').trim().slice(0, 200),
          chequesIssued: sanitizeBankReconLines(obj.chequesIssued, `ci-${idx}`),
          chequesDeposited: sanitizeBankReconLines(obj.chequesDeposited, `cd-${idx}`),
        } as BankAccountBalanceSheet;
      })
      .filter((x): x is BankAccountBalanceSheet => x !== null);
  };

  app.post('/api/bank-balance-reports', (req, res) => {
    if (!Array.isArray(db.bankBalanceReports)) db.bankBalanceReports = [];
    const nowIso = new Date().toISOString();
    const asOnDate = String(req.body?.asOnDate || '').trim();
    if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(asOnDate)) {
      return res.status(400).json({ error: 'Valid As On Date (YYYY-MM-DD) is required.' });
    }
    const actor = String(req.body?.actor || 'Accounts Desk').trim().slice(0, 100) || 'Accounts Desk';
    const yr = asOnDate.slice(0, 4);
    let maxSeq = 0;
    for (const r of db.bankBalanceReports) {
      const m = new RegExp(`^BNAS-BANK-${yr}-(\\d+)$`).exec(String(r.reportNo || ''));
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
    }
    const reportNo = `BNAS-BANK-${yr}-${String(maxSeq + 1).padStart(3, '0')}`;

    let accounts: BankAccountBalanceSheet[] = [];
    if (req.body?.cloneFromId) {
      const source = db.bankBalanceReports.find(
        (r) => r.id === String(req.body.cloneFromId)
      );
      if (source) {
        const keepPendingCheques = req.body?.keepPendingCheques !== false;
        accounts = source.accounts.map((acc, idx) => ({
          ...acc,
          id: `ba-${Date.now()}-${idx}`,
          chequesIssued: keepPendingCheques
            ? acc.chequesIssued.map((ci, cIdx) => ({
                ...ci,
                id: `ci-${Date.now()}-${idx}-${cIdx}`,
              }))
            : [],
          chequesDeposited: keepPendingCheques
            ? acc.chequesDeposited.map((cd, cIdx) => ({
                ...cd,
                id: `cd-${Date.now()}-${idx}-${cIdx}`,
              }))
            : [],
        }));
      }
    } else if (Array.isArray(req.body?.accounts)) {
      accounts = sanitizeBankAccounts(req.body.accounts);
    }

    if (accounts.length === 0) {
      accounts = [
        {
          id: `ba-${Date.now()}-0`,
          bankTitle: 'PRIMARY BANK ACCOUNT',
          accountNo: '',
          accountType: 'OD',
          odDateLabel: 'BANK OD',
          odParticulars: 'OD LIMIT',
          odLimitAmount: 0,
          odRemarks: '',
          bankParticulars: 'BALANCE AS PER BANK',
          bankBalanceAmount: 0,
          bankRemarks: '',
          chequesIssued: [],
          chequesDeposited: [],
        },
      ];
    }

    const status: BankBalanceReportRecord['status'] =
      req.body?.status === 'Submitted to Management'
        ? 'Submitted to Management'
        : 'Draft';

    const newReport: BankBalanceReportRecord = {
      id: `bank-${Date.now()}`,
      reportNo,
      asOnDate,
      status,
      accounts,
      financeNotes: String(req.body?.financeNotes || '').trim().slice(0, 500),
      createdBy: actor,
      createdAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso,
      submittedToManagementBy:
        status === 'Submitted to Management' ? actor : undefined,
      submittedToManagementAt:
        status === 'Submitted to Management' ? nowIso : undefined,
    };

    db.bankBalanceReports.unshift(newReport);
    broadcastState(
      `Created Bank Balance Report ${reportNo} as on ${asOnDate}`,
      actor
    );
    return res.json(newReport);
  });

  app.put('/api/bank-balance-reports/:id', (req, res) => {
    const report = (db.bankBalanceReports || []).find((r) => r.id === req.params.id);
    if (!report) {
      return res.status(404).json({ error: 'Bank Balance Report not found.' });
    }
    const nowIso = new Date().toISOString();
    const actor = String(req.body?.actor || 'Accounts Desk').trim().slice(0, 100) || 'Accounts Desk';

    if (req.body?.asOnDate !== undefined) {
      const nextDate = String(req.body.asOnDate || '').trim();
      if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(nextDate)) {
        return res.status(400).json({ error: 'Valid As On Date (YYYY-MM-DD) is required.' });
      }
      report.asOnDate = nextDate;
    }
    if (Array.isArray(req.body?.accounts)) {
      report.accounts = sanitizeBankAccounts(req.body.accounts);
    }
    if (req.body?.financeNotes !== undefined) {
      report.financeNotes = String(req.body.financeNotes || '').trim().slice(0, 500);
    }
    if (
      req.body?.status === 'Draft' ||
      req.body?.status === 'Submitted to Management' ||
      req.body?.status === 'Management Reviewed'
    ) {
      report.status = req.body.status;
      if (req.body.status === 'Submitted to Management') {
        report.submittedToManagementBy = actor;
        report.submittedToManagementAt = nowIso;
      }
    }
    report.updatedBy = actor;
    report.updatedAt = nowIso;

    broadcastState(
      `Updated Bank Balance Report ${report.reportNo} (As on ${report.asOnDate})`,
      actor
    );
    return res.json(report);
  });

  app.patch('/api/bank-balance-reports/:id/management-review', (req, res) => {
    const report = (db.bankBalanceReports || []).find((r) => r.id === req.params.id);
    if (!report) {
      return res.status(404).json({ error: 'Bank Balance Report not found.' });
    }
    const nowIso = new Date().toISOString();
    const actor = String(req.body?.actor || 'Management').trim().slice(0, 100) || 'Management';

    if (req.body?.managementNotes !== undefined) {
      report.managementNotes = String(req.body.managementNotes || '').trim().slice(0, 500);
    }
    report.managementReviewedBy = actor;
    report.managementReviewedAt = nowIso;
    if (req.body?.markReviewed !== false) {
      report.status = 'Management Reviewed';
    }
    report.updatedBy = actor;
    report.updatedAt = nowIso;

    broadcastState(
      `Management reviewed Bank Balance Report ${report.reportNo} (As on ${report.asOnDate})`,
      actor
    );
    return res.json(report);
  });

  app.delete('/api/bank-balance-reports/:id', (req, res) => {
    const idx = (db.bankBalanceReports || []).findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Bank Balance Report not found.' });
    }
    const [removed] = db.bankBalanceReports.splice(idx, 1);
    broadcastState(
      `Deleted Bank Balance Report ${removed.reportNo}`,
      String(req.body?.actor || 'Finance').trim().slice(0, 100) || 'Finance'
    );
    return res.json({ deleted: true });
  });

  // ---------------------------------------------------------------------------
  // Hoarding Electricity Expenses (Monthly Register under Operations)
  // ---------------------------------------------------------------------------
  const ALLOWED_ELEC_MODES: HoardingElectricityMode[] = [
    'LUMPSUM PAYMENT',
    'AS PER METER READING',
    'OWN BILL PAYMENT',
    'EMERGENCY PAYMENT',
  ];
  const ALLOWED_ELEC_STATUSES: HoardingElectricityPaymentStatus[] = [
    'Paid',
    'Pending',
    'Partially Paid',
  ];
  const MONTH_KEY_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
  const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  const toNonNegNumber = (val: unknown, fallback = 0): number => {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return fallback;
    return Math.round(n * 100) / 100;
  };

  const nextElectricityEntryNo = (billingMonth: string): string => {
    const ym = billingMonth.replace('-', '');
    let maxSeq = 0;
    for (const r of db.hoardingElectricityExpenses || []) {
      if (r.billingMonth === billingMonth) {
        const m = String(r.entryNo || '').match(/(\d+)$/);
        if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
      }
    }
    return `BNAS-ELEC-${ym}-${String(maxSeq + 1).padStart(3, '0')}`;
  };

  const resolveElectricityComputation = (
    mode: HoardingElectricityMode,
    raw: Record<string, unknown>
  ) => {
    if (mode === 'LUMPSUM PAYMENT') {
      const lumpsum = toNonNegNumber(
        raw.lumpsumAmount !== undefined ? raw.lumpsumAmount : raw.amount,
        0
      );
      return {
        lumpsumAmount: lumpsum,
        openingMeterReading: undefined,
        closingMeterReading: undefined,
        unitsConsumed: undefined,
        ratePerUnit: undefined,
        billNo: undefined,
        billDate: undefined,
        amount: lumpsum,
      };
    }
    if (mode === 'AS PER METER READING') {
      const opening = toNonNegNumber(raw.openingMeterReading, 0);
      const closing = toNonNegNumber(raw.closingMeterReading, 0);
      const units = closing >= opening ? Math.round((closing - opening) * 100) / 100 : 0;
      const rate = toNonNegNumber(raw.ratePerUnit, 0);
      const computedAmount = Math.round(units * rate * 100) / 100;
      return {
        lumpsumAmount: undefined,
        openingMeterReading: opening,
        closingMeterReading: closing,
        unitsConsumed: units,
        ratePerUnit: rate,
        billNo: undefined,
        billDate: undefined,
        amount: computedAmount,
      };
    }
    if (mode === 'OWN BILL PAYMENT') {
      const amt = toNonNegNumber(raw.amount, 0);
      const rawBillDate = String(raw.billDate || '').trim();
      return {
        lumpsumAmount: undefined,
        openingMeterReading: undefined,
        closingMeterReading: undefined,
        unitsConsumed: undefined,
        ratePerUnit: undefined,
        billNo: String(raw.billNo || '').trim().slice(0, 60),
        billDate: ISO_DATE_RE.test(rawBillDate) ? rawBillDate : '',
        amount: amt,
      };
    }
    // EMERGENCY PAYMENT
    const amt = toNonNegNumber(raw.amount, 0);
    return {
      lumpsumAmount: undefined,
      openingMeterReading: undefined,
      closingMeterReading: undefined,
      unitsConsumed: undefined,
      ratePerUnit: undefined,
      billNo: String(raw.billNo || '').trim().slice(0, 60) || undefined,
      billDate: undefined,
      amount: amt,
    };
  };

  app.post('/api/operations/electricity-expenses', (req, res) => {
    if (!Array.isArray(db.hoardingElectricityExpenses)) {
      db.hoardingElectricityExpenses = [];
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const billingMonth = String(body.billingMonth || '').trim();
    if (!MONTH_KEY_RE.test(billingMonth)) {
      return res.status(400).json({ error: 'Valid Billing Month (YYYY-MM) is required.' });
    }
    const mode = String(body.mode || '').trim() as HoardingElectricityMode;
    if (!ALLOWED_ELEC_MODES.includes(mode)) {
      return res.status(400).json({ error: 'Invalid electricity payment mode selected.' });
    }
    const siteId = String(body.siteId || '').trim();
    const site = db.inventory.find((s) => s.id === siteId);
    if (!site) {
      return res.status(404).json({ error: 'Selected hoarding site not found in inventory.' });
    }
    if (mode === 'AS PER METER READING') {
      const opening = toNonNegNumber(body.openingMeterReading, 0);
      const closing = toNonNegNumber(body.closingMeterReading, 0);
      if (closing > 0 && closing < opening) {
        return res
          .status(400)
          .json({ error: 'Closing meter reading cannot be less than opening meter reading.' });
      }
    }

    const paymentStatusRaw = String(body.paymentStatus || 'Pending').trim() as HoardingElectricityPaymentStatus;
    const paymentStatus = ALLOWED_ELEC_STATUSES.includes(paymentStatusRaw)
      ? paymentStatusRaw
      : 'Pending';
    const rawPaidAsOn = String(body.paidAsOn || '').trim();
    const paidAsOn =
      paymentStatus === 'Pending'
        ? ''
        : ISO_DATE_RE.test(rawPaidAsOn)
        ? rawPaidAsOn
        : new Date().toISOString().slice(0, 10);

    const calc = resolveElectricityComputation(mode, body);
    const actor = String(body.actor || body.createdBy || 'Operations').trim().slice(0, 100) || 'Operations';
    const nowIso = new Date().toISOString();

    const record: HoardingElectricityExpenseRecord = {
      id: `elec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      entryNo: nextElectricityEntryNo(billingMonth),
      billingMonth,
      siteId: site.id,
      siteCode: site.code,
      siteLocation: site.location,
      siteState: site.state,
      siteZone: site.zone,
      illuminationType: site.type || 'Frontlit',
      ownership: String(site.ownership || 'BNAS'),
      landlordName: site.landlordName || 'N/A',
      consumerNo: String(body.consumerNo || '').trim().slice(0, 60),
      mode,
      ...calc,
      paymentStatus,
      paidAsOn,
      paymentMode: String(body.paymentMode || '').trim().slice(0, 40),
      paymentRef: String(body.paymentRef || '').trim().slice(0, 80),
      remarks: String(body.remarks || '').trim().slice(0, 300),
      createdBy: actor,
      createdAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso,
    };

    db.hoardingElectricityExpenses.unshift(record);
    broadcastState(
      `Recorded electricity expense ${record.entryNo} for ${site.code} (${billingMonth})`,
      actor
    );
    return res.status(201).json(record);
  });

  app.put('/api/operations/electricity-expenses/:id', (req, res) => {
    if (!Array.isArray(db.hoardingElectricityExpenses)) {
      db.hoardingElectricityExpenses = [];
    }
    const existing = db.hoardingElectricityExpenses.find((r) => r.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Electricity expense record not found.' });
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const mode = (String(body.mode || existing.mode).trim() as HoardingElectricityMode);
    if (!ALLOWED_ELEC_MODES.includes(mode)) {
      return res.status(400).json({ error: 'Invalid electricity payment mode.' });
    }
    if (mode === 'AS PER METER READING') {
      const opening = toNonNegNumber(
        body.openingMeterReading !== undefined
          ? body.openingMeterReading
          : existing.openingMeterReading,
        0
      );
      const closing = toNonNegNumber(
        body.closingMeterReading !== undefined
          ? body.closingMeterReading
          : existing.closingMeterReading,
        0
      );
      if (closing > 0 && closing < opening) {
        return res
          .status(400)
          .json({ error: 'Closing meter reading cannot be less than opening meter reading.' });
      }
    }

    const paymentStatusRaw = String(
      body.paymentStatus !== undefined ? body.paymentStatus : existing.paymentStatus
    ).trim() as HoardingElectricityPaymentStatus;
    const paymentStatus = ALLOWED_ELEC_STATUSES.includes(paymentStatusRaw)
      ? paymentStatusRaw
      : existing.paymentStatus;

    const rawPaidAsOn = String(
      body.paidAsOn !== undefined ? body.paidAsOn : existing.paidAsOn || ''
    ).trim();
    const paidAsOn =
      paymentStatus === 'Pending'
        ? ''
        : ISO_DATE_RE.test(rawPaidAsOn)
        ? rawPaidAsOn
        : existing.paidAsOn || new Date().toISOString().slice(0, 10);

    const calc = resolveElectricityComputation(mode, {
      lumpsumAmount:
        body.lumpsumAmount !== undefined ? body.lumpsumAmount : existing.lumpsumAmount,
      openingMeterReading:
        body.openingMeterReading !== undefined
          ? body.openingMeterReading
          : existing.openingMeterReading,
      closingMeterReading:
        body.closingMeterReading !== undefined
          ? body.closingMeterReading
          : existing.closingMeterReading,
      ratePerUnit:
        body.ratePerUnit !== undefined ? body.ratePerUnit : existing.ratePerUnit,
      billNo: body.billNo !== undefined ? body.billNo : existing.billNo,
      billDate: body.billDate !== undefined ? body.billDate : existing.billDate,
      amount: body.amount !== undefined ? body.amount : existing.amount,
    });

    const actor = String(body.actor || 'Operations').trim().slice(0, 100) || 'Operations';
    existing.mode = mode;
    existing.lumpsumAmount = calc.lumpsumAmount;
    existing.openingMeterReading = calc.openingMeterReading;
    existing.closingMeterReading = calc.closingMeterReading;
    existing.unitsConsumed = calc.unitsConsumed;
    existing.ratePerUnit = calc.ratePerUnit;
    existing.billNo = calc.billNo;
    existing.billDate = calc.billDate;
    existing.amount = calc.amount;
    if (body.consumerNo !== undefined) {
      existing.consumerNo = String(body.consumerNo || '').trim().slice(0, 60);
    }
    existing.paymentStatus = paymentStatus;
    existing.paidAsOn = paidAsOn;
    if (body.paymentMode !== undefined) {
      existing.paymentMode = String(body.paymentMode || '').trim().slice(0, 40);
    }
    if (body.paymentRef !== undefined) {
      existing.paymentRef = String(body.paymentRef || '').trim().slice(0, 80);
    }
    if (body.remarks !== undefined) {
      existing.remarks = String(body.remarks || '').trim().slice(0, 300);
    }
    existing.updatedBy = actor;
    existing.updatedAt = new Date().toISOString();

    broadcastState(
      `Updated electricity expense ${existing.entryNo} for ${existing.siteCode}`,
      actor
    );
    return res.json(existing);
  });

  app.post('/api/operations/electricity-expenses/carry-forward', (req, res) => {
    if (!Array.isArray(db.hoardingElectricityExpenses)) {
      db.hoardingElectricityExpenses = [];
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const targetMonth = String(body.targetMonth || '').trim();
    const sourceMonth = String(body.sourceMonth || '').trim();
    if (!MONTH_KEY_RE.test(targetMonth) || !MONTH_KEY_RE.test(sourceMonth)) {
      return res
        .status(400)
        .json({ error: 'Valid sourceMonth and targetMonth (YYYY-MM) are required.' });
    }
    const actor = String(body.actor || 'Operations').trim().slice(0, 100) || 'Operations';
    const sourceRecords = db.hoardingElectricityExpenses.filter(
      (r) => r.billingMonth === sourceMonth && r.mode !== 'EMERGENCY PAYMENT'
    );
    const existingTargetSites = new Set(
      db.hoardingElectricityExpenses
        .filter((r) => r.billingMonth === targetMonth && r.mode !== 'EMERGENCY PAYMENT')
        .map((r) => r.siteId)
    );

    const created: HoardingElectricityExpenseRecord[] = [];
    const nowIso = new Date().toISOString();
    const seenSourceSite = new Set<string>();

    for (const src of sourceRecords) {
      if (existingTargetSites.has(src.siteId) || seenSourceSite.has(src.siteId)) continue;
      seenSourceSite.add(src.siteId);
      const site = db.inventory.find((s) => s.id === src.siteId);
      if (!site) continue;

      const isMeter = src.mode === 'AS PER METER READING';
      const isLumpsum = src.mode === 'LUMPSUM PAYMENT';
      const openingFromPrev = isMeter
        ? toNonNegNumber(src.closingMeterReading ?? src.openingMeterReading ?? 0, 0)
        : undefined;

      const rec: HoardingElectricityExpenseRecord = {
        id: `elec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        entryNo: nextElectricityEntryNo(targetMonth),
        billingMonth: targetMonth,
        siteId: site.id,
        siteCode: site.code,
        siteLocation: site.location,
        siteState: site.state,
        siteZone: site.zone,
        illuminationType: site.type || src.illuminationType,
        ownership: String(site.ownership || src.ownership),
        landlordName: site.landlordName || src.landlordName,
        consumerNo: src.consumerNo || '',
        mode: src.mode,
        lumpsumAmount: isLumpsum ? toNonNegNumber(src.lumpsumAmount ?? src.amount, 0) : undefined,
        openingMeterReading: openingFromPrev,
        closingMeterReading: undefined,
        unitsConsumed: isMeter ? 0 : undefined,
        ratePerUnit: isMeter ? toNonNegNumber(src.ratePerUnit, 0) : undefined,
        billNo: undefined,
        billDate: undefined,
        amount: isLumpsum ? toNonNegNumber(src.lumpsumAmount ?? src.amount, 0) : 0,
        paymentStatus: 'Pending',
        paidAsOn: '',
        paymentMode: src.paymentMode || '',
        paymentRef: '',
        remarks: isMeter
          ? `Carried forward from ${sourceMonth} (Opening = prev closing ${openingFromPrev})`
          : `Carried forward from ${sourceMonth}`,
        createdBy: actor,
        createdAt: nowIso,
        updatedBy: actor,
        updatedAt: nowIso,
      };
      db.hoardingElectricityExpenses.unshift(rec);
      created.push(rec);
    }

    if (created.length > 0) {
      broadcastState(
        `Carried forward ${created.length} hoarding electricity entries from ${sourceMonth} to ${targetMonth}`,
        actor
      );
    }
    return res.json({ count: created.length, records: created });
  });

  app.delete('/api/operations/electricity-expenses/:id', (req, res) => {
    const idx = (db.hoardingElectricityExpenses || []).findIndex(
      (r) => r.id === req.params.id
    );
    if (idx === -1) {
      return res.status(404).json({ error: 'Electricity expense record not found.' });
    }
    const [removed] = db.hoardingElectricityExpenses.splice(idx, 1);
    const actor = String(req.body?.actor || 'Operations').trim().slice(0, 100) || 'Operations';
    broadcastState(
      `Deleted electricity expense ${removed.entryNo} (${removed.siteCode})`,
      actor
    );
    return res.json({ deleted: true });
  });

  // ---------------------------------------------------------------------------
  // Director Working Calculation Sheets (under Management Dashboard)
  // ---------------------------------------------------------------------------
  const ALLOWED_CALC_TEMPLATES: DirectorCalcTemplateType[] = [
    'General Working',
    'Campaign P&L',
    'Cash Flow Working',
    'New Site Capex ROI',
  ];
  const ALLOWED_CALC_OPS: DirectorCalcOperation[] = ['ADD', 'LESS', 'INFO'];

  const sanitizeCalcRows = (rawRows: unknown): DirectorCalcRow[] => {
    if (!Array.isArray(rawRows)) return [];
    return rawRows.slice(0, 250).map((item, idx) => {
      const r = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const rawOp = String(r.operation || 'ADD').trim().toUpperCase() as DirectorCalcOperation;
      const operation: DirectorCalcOperation = ALLOWED_CALC_OPS.includes(rawOp)
        ? rawOp
        : 'ADD';
      const qtyNum = Number(r.quantity);
      const quantity = Number.isFinite(qtyNum) && qtyNum >= 0 ? Math.round(qtyNum * 1000) / 1000 : 1;
      const rateNum = Number(r.rate);
      const rate = Number.isFinite(rateNum) ? Math.round(rateNum * 100) / 100 : 0;
      const gstNum = Number(r.gstPercent);
      const gstPercent =
        Number.isFinite(gstNum) && gstNum >= 0 && gstNum <= 100
          ? Math.round(gstNum * 100) / 100
          : 0;
      const baseAmount = Math.round(quantity * rate * 100) / 100;
      const gstAmount = Math.round(((baseAmount * gstPercent) / 100) * 100) / 100;
      const totalAmount = Math.round((baseAmount + gstAmount) * 100) / 100;
      return {
        id:
          String(r.id || '').trim().slice(0, 60) ||
          `dcr-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        section: String(r.section || 'General').trim().slice(0, 80) || 'General',
        particulars: String(r.particulars || '').trim().slice(0, 220),
        operation,
        quantity,
        unitLabel: String(r.unitLabel || '').trim().slice(0, 30),
        rate,
        gstPercent,
        baseAmount,
        gstAmount,
        totalAmount,
        remarks: String(r.remarks || '').trim().slice(0, 240),
      };
    });
  };

  const nextDirectorCalcSheetNo = (sheetDate: string): string => {
    const yr = (sheetDate || new Date().toISOString().slice(0, 10)).slice(0, 4);
    let maxSeq = 0;
    for (const s of db.directorCalculationSheets || []) {
      const m = String(s.sheetNo || '').match(/(\d+)$/);
      if (m) maxSeq = Math.max(maxSeq, Number(m[1]));
    }
    return `DIR-CALC-${yr}-${String(maxSeq + 1).padStart(3, '0')}`;
  };

  app.post('/api/management/calculation-sheets', (req, res) => {
    if (!Array.isArray(db.directorCalculationSheets)) {
      db.directorCalculationSheets = [];
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const title = String(body.title || '').trim().slice(0, 160);
    if (!title) {
      return res.status(400).json({ error: 'Calculation Sheet title is required.' });
    }
    const rawDate = String(body.sheetDate || '').trim();
    const sheetDate = ISO_DATE_RE.test(rawDate)
      ? rawDate
      : new Date().toISOString().slice(0, 10);
    const rawTpl = String(body.templateType || 'General Working').trim() as DirectorCalcTemplateType;
    const templateType = ALLOWED_CALC_TEMPLATES.includes(rawTpl)
      ? rawTpl
      : 'General Working';
    const status = body.status === 'Finalized' ? 'Finalized' : 'Working';
    const rawTds = Number(body.tdsPercent ?? 0);
    const tdsPercent =
      Number.isFinite(rawTds) && rawTds >= 0 && rawTds <= 50
        ? Math.round(rawTds * 100) / 100
        : 0;
    const actor = String(body.actor || 'Managing Director').trim().slice(0, 100) || 'Managing Director';
    const nowIso = new Date().toISOString();

    const record: DirectorCalculationSheetRecord = {
      id: `dcalc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sheetNo: nextDirectorCalcSheetNo(sheetDate),
      title,
      sheetDate,
      templateType,
      status,
      clientOrProject: String(body.clientOrProject || '').trim().slice(0, 160),
      rows: sanitizeCalcRows(body.rows),
      tdsPercent,
      directorNotes: String(body.directorNotes || '').trim().slice(0, 1000),
      createdBy: actor,
      createdAt: nowIso,
      updatedBy: actor,
      updatedAt: nowIso,
    };

    db.directorCalculationSheets.unshift(record);
    broadcastState(`Created Director Calculation Sheet ${record.sheetNo}: ${record.title}`, actor);
    return res.status(201).json(record);
  });

  app.put('/api/management/calculation-sheets/:id', (req, res) => {
    if (!Array.isArray(db.directorCalculationSheets)) {
      db.directorCalculationSheets = [];
    }
    const existing = db.directorCalculationSheets.find((s) => s.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Calculation Sheet not found.' });
    }
    const body = (req.body || {}) as Record<string, unknown>;
    if (body.title !== undefined) {
      const nextTitle = String(body.title || '').trim().slice(0, 160);
      if (!nextTitle) {
        return res.status(400).json({ error: 'Calculation Sheet title cannot be empty.' });
      }
      existing.title = nextTitle;
    }
    if (body.sheetDate !== undefined) {
      const rawDate = String(body.sheetDate || '').trim();
      if (ISO_DATE_RE.test(rawDate)) existing.sheetDate = rawDate;
    }
    if (body.templateType !== undefined) {
      const rawTpl = String(body.templateType || '').trim() as DirectorCalcTemplateType;
      if (ALLOWED_CALC_TEMPLATES.includes(rawTpl)) existing.templateType = rawTpl;
    }
    if (body.status === 'Working' || body.status === 'Finalized') {
      existing.status = body.status;
    }
    if (body.clientOrProject !== undefined) {
      existing.clientOrProject = String(body.clientOrProject || '').trim().slice(0, 160);
    }
    if (body.rows !== undefined) {
      existing.rows = sanitizeCalcRows(body.rows);
    }
    if (body.tdsPercent !== undefined) {
      const rawTds = Number(body.tdsPercent);
      if (Number.isFinite(rawTds) && rawTds >= 0 && rawTds <= 50) {
        existing.tdsPercent = Math.round(rawTds * 100) / 100;
      }
    }
    if (body.directorNotes !== undefined) {
      existing.directorNotes = String(body.directorNotes || '').trim().slice(0, 1000);
    }
    const actor = String(body.actor || 'Managing Director').trim().slice(0, 100) || 'Managing Director';
    existing.updatedBy = actor;
    existing.updatedAt = new Date().toISOString();

    broadcastState(`Saved Director Calculation Sheet ${existing.sheetNo}`, actor);
    return res.json(existing);
  });

  app.delete('/api/management/calculation-sheets/:id', (req, res) => {
    const idx = (db.directorCalculationSheets || []).findIndex(
      (s) => s.id === req.params.id
    );
    if (idx === -1) {
      return res.status(404).json({ error: 'Calculation Sheet not found.' });
    }
    const [removed] = db.directorCalculationSheets.splice(idx, 1);
    const actor = String(req.body?.actor || 'Managing Director').trim().slice(0, 100) || 'Managing Director';
    broadcastState(`Deleted Director Calculation Sheet ${removed.sheetNo}`, actor);
    return res.json({ deleted: true });
  });

  app.use(
    (
      err: Error & { statusCode?: number; status?: number; type?: string },
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (res.headersSent) {
        return next(err);
      }
      if (req.path.startsWith('/api/')) {
        const status =
          typeof err.statusCode === 'number'
            ? err.statusCode
            : typeof err.status === 'number'
            ? err.status
            : 500;
        const message =
          err.type === 'entity.too.large'
            ? 'Upload is too large to save (limit 25 MB). Please compress large photos and try again.'
            : err.type === 'entity.parse.failed'
            ? 'Invalid request format sent to server.'
            : err.message || 'Failed to save data on the server.';
        console.error(`API error on ${req.method} ${req.path}:`, err.message);
        return res.status(status).json({ error: message });
      }
      return next(err);
    }
  );

  return { app, server, wss, db, saveDatabase };
}

async function startServer() {
  const { app, server, wss, db } = await createServerApp({ enableSockets: true });

  // Vite middleware in dev / static files in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    const legacyImagesPath = path.join(__dirname, 'src', 'assets', 'images');
    if (fs.existsSync(legacyImagesPath)) {
      app.use('/src/assets/images', express.static(legacyImagesPath, { maxAge: '7d' }));
    }
    app.use(express.static(distPath, { maxAge: '1h' }));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found' });
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        return res.sendFile(indexFile);
      }
      return res
        .status(503)
        .send('Frontend bundle (dist/index.html) not found. Run "npm run build" before starting.');
    });
  }

  if (server) {
    const PORT = Number(process.env.PORT || 3000);
    const HOST = process.env.HOST || '0.0.0.0';
    server.listen(PORT, HOST, () => {
      console.log(`BNAS SaaS server listening on http://${HOST}:${PORT}`);
    });

    const gracefulShutdown = (signal: string) => {
      console.log(`Received ${signal}, saving database and shutting down gracefully...`);
      saveDatabase(db);
      if (wss) {
        wss.close(() => {
          server.close(() => {
            process.exit(0);
          });
        });
      } else {
        server.close(() => {
          process.exit(0);
        });
      }
      setTimeout(() => process.exit(0), 5000).unref();
    };

    process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.once('SIGINT', () => gracefulShutdown('SIGINT'));
  }
}

if (!IS_VERCEL && process.env.DISABLE_AUTO_LISTEN !== 'true') {
  startServer().catch((err) => {
    console.error('Failed to start BNAS SaaS server:', err);
    process.exit(1);
  });
}
