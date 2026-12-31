import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Eye,
  FileSpreadsheet,
  Image as ImageIcon,
  Lock,
  Map as MapIcon,
  Pencil,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Table as TableIcon,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  InventoryActiveStatus,
  InventorySite,
  SitePhotos,
  SitePosition,
  SiteStatus,
} from '../types';
import {
  downloadInventoryTemplateExcel,
  exportInventoryExcel,
  exportZonewiseInventoryExcel,
  parseInventoryExcelFile,
} from '../utils/exporters';
import { resolveSiteImage } from '../utils/siteAssets';
import { getOwnershipTheme } from '../utils/ownershipColors';
import { InventoryMapView } from './InventoryMapView';
import { DashboardHeader } from './DashboardHeader';
import { ZoneDetailsModal, ZoneDetailsTab } from './ZoneDetailsModal';

const PHOTO_LABELS: { key: keyof SitePhotos; label: string }[] = [
  { key: 'gpsShortView', label: '1. GPS Short View' },
  { key: 'gpsLongView', label: '2. GPS Long View' },
  { key: 'normalShortView', label: '3. Normal Photo Short View' },
  { key: 'normalLongView', label: '4. Normal Photo Long View' },
  { key: 'paperDatedPhoto', label: '5. Paper Dated Photo' },
];

const EMPTY_SITE_PHOTOS: SitePhotos = {
  gpsShortView: '',
  gpsLongView: '',
  normalShortView: '',
  normalLongView: '',
  paperDatedPhoto: '',
};

const DATE_ISO_RE = /^(19|20)\d{2}-\d{2}-\d{2}$/;

function formatPhotoDateDdMmYyyy(iso?: string): string {
  if (!iso || !DATE_ISO_RE.test(iso)) return '';
  const [y, m, d] = iso.split('-');
  return `${d}-${m}-${y}`;
}

export const InventoryModule: React.FC = () => {
  const { db, mapsApiKey, requestSuperAdmin, apiRequest, navigateTo } = useApp();

  const [viewMode, setViewMode] = useState<'table' | 'map'>('table');
  const [search, setSearch] = useState('');
  const [filterOwnership, setFilterOwnership] = useState('ALL');
  const [filterState, setFilterState] = useState('ALL');
  const [filterZone, setFilterZone] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterActiveStatus, setFilterActiveStatus] = useState('ALL');

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingSiteId, setEditingSiteId] = useState<string | null>(null);
  const [deleteConfirmSite, setDeleteConfirmSite] = useState<InventorySite | null>(null);
  const [inspectSite, setInspectSite] = useState<InventorySite | null>(null);
  const [zoneDetailsTarget, setZoneDetailsTarget] = useState<{
    zone: string;
    state: string;
    tab: ZoneDetailsTab;
  } | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savingSite, setSavingSite] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Add site form state
  const [formCode, setFormCode] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formFacing, setFormFacing] = useState('');
  const [formState, setFormState] = useState(db.masters.states[0] || 'Assam');
  const [formZone, setFormZone] = useState('Guwahati');
  const [formMediaType, setFormMediaType] = useState(
    db.masters.mediaTypes[0] || 'Hoarding'
  );
  const [formType, setFormType] = useState('Frontlit');
  const [formStatus, setFormStatus] = useState<SiteStatus>('Available');
  const [formInventoryStatus, setFormInventoryStatus] =
    useState<InventoryActiveStatus>('Active');
  const [formInactiveReason, setFormInactiveReason] = useState(
    db.masters.inactiveReasons?.[0] || ''
  );
  const [addingNewReason, setAddingNewReason] = useState(false);
  const [formDateOfErection, setFormDateOfErection] = useState('');
  const [formWidth, setFormWidth] = useState(40);
  const [formHeight, setFormHeight] = useState(20);
  const [formPosition, setFormPosition] = useState<SitePosition>('Rooftop');
  const [formOwnership, setFormOwnership] = useState('BNAS');
  const [formLandlordId, setFormLandlordId] = useState(
    db.masters.landlords[0]?.id || ''
  );
  const [formHiredAgencyName, setFormHiredAgencyName] = useState(
    db.masters.hiredAgencies?.[0] || ''
  );
  const [addingNewAgency, setAddingNewAgency] = useState(false);
  const [formLat, setFormLat] = useState('26.1542');
  const [formLng, setFormLng] = useState('91.7712');
  const [formRate, setFormRate] = useState('0');
  const [formPhotos, setFormPhotos] = useState<SitePhotos>({ ...EMPTY_SITE_PHOTOS });
  const [formPhotoDates, setFormPhotoDates] = useState<
    Partial<Record<keyof SitePhotos, string>>
  >({});
  const [formPhotoDateFrozen, setFormPhotoDateFrozen] = useState<
    Partial<Record<keyof SitePhotos, boolean>>
  >({});
  const [formPhotoDateAdminUnlocked, setFormPhotoDateAdminUnlocked] = useState<
    Partial<Record<keyof SitePhotos, boolean>>
  >({});

  // KPIs per PDF Page 1 & 2
  const metrics = useMemo(() => {
    const bnasAndBest = db.inventory.filter(
      (s) => s.ownership === 'BNAS' || s.ownership === 'BEST'
    );
    const bnasSites = db.inventory.filter((s) => s.ownership === 'BNAS');
    const bestSites = db.inventory.filter((s) => s.ownership === 'BEST');
    const hiredSites = db.inventory.filter((s) => s.ownership === 'HIRED');

    const totalCombinedSqFt = bnasAndBest.reduce((sum, s) => sum + s.totalSqFt, 0);
    const bookedCombinedSqFt = bnasAndBest
      .filter((s) => s.status === 'Booked')
      .reduce((sum, s) => sum + s.totalSqFt, 0);
    const bookingPct =
      totalCombinedSqFt > 0
        ? Math.round((bookedCombinedSqFt / totalCombinedSqFt) * 100)
        : 0;

    // Zone-wise booking percentage & Sq Ft
    const zoneMap: Record<
      string,
      { zone: string; state: string; totalSqFt: number; bookedSqFt: number; count: number; bnasSqFt: number; bestSqFt: number; hiredCount: number }
    > = {};

    for (const s of db.inventory) {
      const k = `${s.state}::${s.zone}`;
      if (!zoneMap[k]) {
        zoneMap[k] = {
          zone: s.zone,
          state: s.state,
          totalSqFt: 0,
          bookedSqFt: 0,
          count: 0,
          bnasSqFt: 0,
          bestSqFt: 0,
          hiredCount: 0,
        };
      }
      zoneMap[k].totalSqFt += s.totalSqFt;
      zoneMap[k].count += 1;
      if (s.status === 'Booked') zoneMap[k].bookedSqFt += s.totalSqFt;
      if (s.ownership === 'BNAS') zoneMap[k].bnasSqFt += s.totalSqFt;
      if (s.ownership === 'BEST') zoneMap[k].bestSqFt += s.totalSqFt;
      if (s.ownership === 'HIRED') zoneMap[k].hiredCount += 1;
    }

    const stateMap: Record<string, { bnasSqFt: number; bestSqFt: number; hiredSqFt: number }> = {};
    for (const s of db.inventory) {
      if (!stateMap[s.state]) {
        stateMap[s.state] = { bnasSqFt: 0, bestSqFt: 0, hiredSqFt: 0 };
      }
      if (s.ownership === 'BNAS') stateMap[s.state].bnasSqFt += s.totalSqFt;
      else if (s.ownership === 'BEST') stateMap[s.state].bestSqFt += s.totalSqFt;
      else stateMap[s.state].hiredSqFt += s.totalSqFt;
    }

    return {
      totalCombinedCount: bnasAndBest.length,
      totalCombinedSqFt,
      bookingPct,
      bnasCount: bnasSites.length,
      bnasSqFt: bnasSites.reduce((a, b) => a + b.totalSqFt, 0),
      bestCount: bestSites.length,
      bestSqFt: bestSites.reduce((a, b) => a + b.totalSqFt, 0),
      hiredCount: hiredSites.length,
      hiredSqFt: hiredSites.reduce((a, b) => a + b.totalSqFt, 0),
      zones: Object.values(zoneMap),
      states: Object.entries(stateMap),
    };
  }, [db.inventory]);

  const filteredSites = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.inventory.filter((s) => {
      const effActive: InventoryActiveStatus =
        s.inventoryStatus || (s.status === 'Blocked' ? 'Inactive' : 'Active');
      if (filterOwnership !== 'ALL' && s.ownership !== filterOwnership) return false;
      if (filterState !== 'ALL' && s.state !== filterState) return false;
      if (filterZone !== 'ALL' && s.zone !== filterZone) return false;
      if (filterStatus !== 'ALL' && s.status !== filterStatus) return false;
      if (filterActiveStatus !== 'ALL' && effActive !== filterActiveStatus) return false;
      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q) ||
        s.zone.toLowerCase().includes(q) ||
        s.landlordName.toLowerCase().includes(q) ||
        (s.hiredAgencyName || '').toLowerCase().includes(q) ||
        (s.inactiveReason || '').toLowerCase().includes(q)
      );
    });
  }, [
    db.inventory,
    search,
    filterOwnership,
    filterState,
    filterZone,
    filterStatus,
    filterActiveStatus,
  ]);

  const knownHiredAgencies = useMemo(() => {
    const set = new Set<string>(db.masters.hiredAgencies || []);
    for (const rec of db.masters.hiredAgencyRecords || []) {
      if (rec.name) set.add(rec.name);
    }
    for (const s of db.inventory) {
      if (s.hiredAgencyName) set.add(s.hiredAgencyName);
    }
    return Array.from(set);
  }, [db.masters.hiredAgencies, db.masters.hiredAgencyRecords, db.inventory]);

  const knownInactiveReasons = useMemo(() => {
    const set = new Set<string>(db.masters.inactiveReasons || []);
    for (const s of db.inventory) {
      if (s.inactiveReason) set.add(s.inactiveReason);
    }
    return Array.from(set);
  }, [db.masters.inactiveReasons, db.inventory]);

  const availableZones = useMemo(() => {
    if (filterState === 'ALL') {
      return Array.from(new Set(db.inventory.map((s) => s.zone)));
    }
    return db.masters.zonesByState[filterState] || [];
  }, [db.inventory, db.masters.zonesByState, filterState]);

  const resetSiteForm = () => {
    setFormCode('');
    setFormLocation('');
    setFormFacing('');
    const defaultState = db.masters.states[0] || 'Assam';
    setFormState(defaultState);
    setFormZone(db.masters.zonesByState[defaultState]?.[0] || 'Guwahati');
    setFormMediaType(db.masters.mediaTypes[0] || 'Hoarding');
    setFormType('Frontlit');
    setFormStatus('Available');
    setFormInventoryStatus('Active');
    setFormInactiveReason(knownInactiveReasons[0] || '');
    setAddingNewReason(false);
    setFormDateOfErection('');
    setFormWidth(40);
    setFormHeight(20);
    setFormPosition('Rooftop');
    setFormOwnership('BNAS');
    setFormLandlordId(db.masters.landlords[0]?.id || '');
    setFormHiredAgencyName(knownHiredAgencies[0] || '');
    setAddingNewAgency(false);
    setFormLat('26.1542');
    setFormLng('91.7712');
    setFormRate('0');
    setFormPhotos({ ...EMPTY_SITE_PHOTOS });
    setFormPhotoDates({});
    setFormPhotoDateFrozen({});
    setFormPhotoDateAdminUnlocked({});
  };

  const handleOpenAddModal = () => {
    requestSuperAdmin(() => {
      setEditingSiteId(null);
      resetSiteForm();
      setErrorMsg(null);
      setShowAddModal(true);
    });
  };

  const handleOpenEditModal = (site: InventorySite) => {
    requestSuperAdmin(() => {
      const effActive: InventoryActiveStatus =
        site.inventoryStatus || (site.status === 'Blocked' ? 'Inactive' : 'Active');
      setEditingSiteId(site.id);
      setFormCode(site.code);
      setFormLocation(site.location);
      setFormFacing(site.facingDirection);
      setFormState(site.state);
      setFormZone(site.zone);
      setFormMediaType(site.mediaType);
      setFormType(site.type);
      setFormStatus(site.status);
      setFormInventoryStatus(effActive);
      setFormInactiveReason(site.inactiveReason || knownInactiveReasons[0] || '');
      setAddingNewReason(false);
      setFormDateOfErection(site.dateOfErection || '');
      setFormWidth(site.widthFt);
      setFormHeight(site.heightFt);
      setFormPosition(site.position);
      setFormOwnership(site.ownership);
      setFormLandlordId(site.landlordId || db.masters.landlords[0]?.id || '');
      setFormHiredAgencyName(site.hiredAgencyName || knownHiredAgencies[0] || '');
      setAddingNewAgency(false);
      setFormLat(String(site.lat));
      setFormLng(String(site.lng));
      setFormRate(String(site.defaultRatePerSqFt));
      setFormPhotos({
        gpsShortView: resolveSiteImage(site.photos?.gpsShortView),
        gpsLongView: resolveSiteImage(site.photos?.gpsLongView),
        normalShortView: resolveSiteImage(site.photos?.normalShortView),
        normalLongView: resolveSiteImage(site.photos?.normalLongView),
        paperDatedPhoto: resolveSiteImage(site.photos?.paperDatedPhoto),
      });
      setFormPhotoDates({ ...(site.photoDates || {}) });
      setFormPhotoDateFrozen({ ...(site.photoDateFrozen || {}) });
      setFormPhotoDateAdminUnlocked({});
      setInspectSite(null);
      setErrorMsg(null);
      setShowAddModal(true);
    });
  };

  const handleDeleteSite = (site: InventorySite) => {
    requestSuperAdmin(() => {
      setDeleteConfirmSite(site);
    });
  };

  const confirmDeleteSite = async () => {
    if (!deleteConfirmSite) return;
    const target = deleteConfirmSite;
    requestSuperAdmin(async (auth) => {
      try {
        await apiRequest(`/api/inventory/${target.id}`, 'DELETE', undefined, auth);
        setDeleteConfirmSite(null);
        if (inspectSite?.id === target.id) {
          setInspectSite(null);
        }
        setActionMsg(`Deleted hoarding site ${target.code}.`);
      } catch (err) {
        setDeleteConfirmSite(null);
        setErrorMsg(err instanceof Error ? err.message : 'Failed to delete site');
      }
    });
  };

  const handlePhotoUpload = (key: keyof SitePhotos, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormPhotos((prev) => ({ ...prev, [key]: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSite) return;
    setErrorMsg(null);
    requestSuperAdmin(async (auth) => {
      setSavingSite(true);
      try {
        const landlord = db.masters.landlords.find((l) => l.id === formLandlordId);
        const isHired = formOwnership.toUpperCase() === 'HIRED';
        const isInactive = formInventoryStatus === 'Inactive';
        const sitePayload = {
          code: formCode.trim(),
          location: formLocation.trim(),
          facingDirection: formFacing,
          state: formState || 'Assam',
          zone: formZone || 'General',
          mediaType: formMediaType || 'Hoarding',
          type: formType,
          status: isInactive ? ('Blocked' as SiteStatus) : formStatus,
          inventoryStatus: formInventoryStatus,
          inactiveReason: isInactive ? formInactiveReason.trim() : undefined,
          dateOfErection: formDateOfErection.trim() || undefined,
          widthFt: Number(formWidth),
          heightFt: Number(formHeight),
          totalSqFt: Number(formWidth) * Number(formHeight),
          position: formPosition,
          ownership: formOwnership || 'BNAS',
          landlordId: isHired ? null : formLandlordId || null,
          landlordName: isHired ? 'N/A' : landlord?.name || 'Unassigned',
          hiredAgencyName: isHired ? formHiredAgencyName.trim() : undefined,
          lat: Number(formLat),
          lng: Number(formLng),
          defaultRatePerSqFt: Number(formRate) || 0,
          photos: formPhotos,
          photoDates: formPhotoDates,
          photoDateFrozen: formPhotoDateFrozen,
        };

        if (editingSiteId) {
          await apiRequest(
            `/api/inventory/${editingSiteId}`,
            'PUT',
            { site: sitePayload },
            auth
          );
          setShowAddModal(false);
          setEditingSiteId(null);
          resetSiteForm();
          setActionMsg(`Updated hoarding site ${sitePayload.code} in protected inventory base.`);
        } else {
          await apiRequest(
            '/api/inventory',
            'POST',
            { site: sitePayload },
            auth
          );
          setShowAddModal(false);
          resetSiteForm();
          setActionMsg('New hoarding site added to protected inventory base.');
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : editingSiteId
            ? 'Failed to update site'
            : 'Failed to add site'
        );
      } finally {
        setSavingSite(false);
      }
    });
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setErrorMsg(null);
    try {
      const parsed = await parseInventoryExcelFile(file);
      requestSuperAdmin(async (auth) => {
        try {
          const res = await apiRequest<{ imported: number }>(
            '/api/inventory/bulk-import',
            'POST',
            { sites: parsed },
            auth
          );
          setActionMsg(`Imported ${res.imported} hoarding sites from Excel.`);
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Excel import failed');
        }
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Excel import failed');
    }
  };

  return (
    <div className="space-y-6">
      <DashboardHeader
        title="Hoarding Site Inventory Base"
        subtitle="Protected master site database · Addition, modification, and deletion require Super Admin authorisation"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadInventoryTemplateExcel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Import Template
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleExcelImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              Import Excel
            </button>

            <button
              type="button"
              onClick={() =>
                exportInventoryExcel(
                  filteredSites,
                  filterZone !== 'ALL'
                    ? `BNAS_Inventory_${filterZone.replace(/\s+/g, '_')}.xlsx`
                    : 'BNAS_Inventory_Master.xlsx'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Export Excel
            </button>

            <button
              type="button"
              onClick={() => exportZonewiseInventoryExcel(filteredSites)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Zonewise Excel
            </button>

            <button
              type="button"
              onClick={handleOpenAddModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Lock className="h-3.5 w-3.5" />
              Add Hoarding Site
            </button>
          </div>
        }
      />

      {actionMsg && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <span>{actionMsg}</span>
          <button type="button" onClick={() => setActionMsg(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-900">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* KPI Summary Strip per PDF Page 1 & 2 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Total Hoarding (BNAS + BEST)
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.totalCombinedCount} Sites
          </p>
          <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
            {metrics.totalCombinedSqFt.toLocaleString('en-IN')} Sq. Ft. ·{' '}
            <span className="font-semibold text-blue-700">
              {metrics.bookingPct}% Booked
            </span>
          </p>
        </div>

        <div className={`rounded-xl border p-5 ${getOwnershipTheme('BNAS').cardClass}`}>
          <p className={`text-xs font-semibold ${getOwnershipTheme('BNAS').textClass}`}>
            BNAS Owned Inventory
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.bnasSqFt.toLocaleString('en-IN')} Sq Ft
          </p>
          <p className="mt-1 text-xs text-slate-700 tabular-nums">
            {metrics.bnasCount} sites across state & zone masters
          </p>
        </div>

        <div className={`rounded-xl border p-5 ${getOwnershipTheme('BEST').cardClass}`}>
          <p className={`text-xs font-semibold ${getOwnershipTheme('BEST').textClass}`}>
            BEST Owned Inventory
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.bestSqFt.toLocaleString('en-IN')} Sq Ft
          </p>
          <p className="mt-1 text-xs text-slate-700 tabular-nums">
            {metrics.bestCount} sites across state & zone masters
          </p>
        </div>

        <div className={`rounded-xl border p-5 ${getOwnershipTheme('HIRED').cardClass}`}>
          <p className={`text-xs font-semibold ${getOwnershipTheme('HIRED').textClass}`}>
            HIRED Inventory
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.hiredCount} Sites
          </p>
          <p className="mt-1 font-mono text-xs text-slate-700 tabular-nums">
            {metrics.hiredSqFt.toLocaleString('en-IN')} Sq. Ft. · Landlord N/A
          </p>
        </div>
      </div>

      {/* Statewise & Zone-wise Sq Ft & Booking Percentage Matrix */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Statewise Total Sq. Ft. (BNAS / BEST / HIRED)
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 font-medium">State</th>
                  <th className="py-2 text-right font-medium">BNAS Sq Ft</th>
                  <th className="py-2 text-right font-medium">BEST Sq Ft</th>
                  <th className="py-2 text-right font-medium">HIRED Sq Ft</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.states.map(([st, vals]) => (
                  <tr key={st} className="hover:bg-slate-50">
                    <td className="py-2 font-medium text-slate-900">{st}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-700">
                      {vals.bnasSqFt.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-700">
                      {vals.bestSqFt.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-700">
                      {vals.hiredSqFt.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Zone-wise Total Sq. Ft. & Booking Percentage
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Click any zone or Details to open sites &amp; booking breakdown
              </p>
            </div>
            <button
              type="button"
              onClick={() => exportZonewiseInventoryExcel(db.inventory)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 hover:border-blue-700 hover:bg-blue-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3 w-3" />
              Export All Zones (SL No)
            </button>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-2 font-medium">SL</th>
                  <th className="py-2 font-medium">Zone (State)</th>
                  <th className="py-2 text-right font-medium">Sites</th>
                  <th className="py-2 text-right font-medium">Total Sq Ft</th>
                  <th className="py-2 text-right font-medium">Booking %</th>
                  <th className="py-2 text-right font-medium">Details / Excel</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.zones.map((z, idx) => {
                  const pct =
                    z.totalSqFt > 0
                      ? Math.round((z.bookedSqFt / z.totalSqFt) * 100)
                      : 0;
                  const zoneSites = db.inventory.filter(
                    (s) => s.state === z.state && s.zone === z.zone
                  );
                  return (
                    <tr
                      key={`${z.state}-${z.zone}`}
                      onClick={() =>
                        setZoneDetailsTarget({
                          zone: z.zone,
                          state: z.state,
                          tab: 'both',
                        })
                      }
                      className="cursor-pointer transition-colors hover:bg-blue-50/50"
                      title={`Click to view hoarding sites & bookings in ${z.zone}`}
                    >
                      <td className="py-2 pr-2 font-mono tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2 font-medium text-slate-900">
                        <span className="hover:text-blue-700 hover:underline">
                          {z.zone}
                        </span>{' '}
                        <span className="font-normal text-slate-400">
                          / {z.state}
                        </span>
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoneDetailsTarget({
                              zone: z.zone,
                              state: z.state,
                              tab: 'sites',
                            });
                          }}
                          className="font-semibold text-slate-800 underline decoration-slate-300 underline-offset-2 hover:text-blue-700 hover:decoration-blue-600"
                          title={`View ${z.count} hoarding sites in ${z.zone}`}
                        >
                          {z.count}
                        </button>
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-slate-700">
                        {z.totalSqFt.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 text-right font-mono font-semibold tabular-nums">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoneDetailsTarget({
                              zone: z.zone,
                              state: z.state,
                              tab: 'bookings',
                            });
                          }}
                          className="text-blue-700 underline decoration-blue-200 underline-offset-2 hover:decoration-blue-700"
                          title={`View bookings in ${z.zone}`}
                        >
                          {pct}%
                        </button>
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setZoneDetailsTarget({
                                zone: z.zone,
                                state: z.state,
                                tab: 'both',
                              });
                            }}
                            title={`Open sites & booking details for ${z.zone}`}
                            className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 hover:border-blue-700 hover:bg-blue-100 whitespace-nowrap shrink-0"
                          >
                            <Eye className="h-3 w-3" />
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              exportInventoryExcel(
                                zoneSites,
                                `BNAS_Inventory_${z.zone.replace(/\s+/g, '_')}.xlsx`,
                                z.zone
                              );
                            }}
                            title={`Export ${z.zone} inventory with SL No`}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-blue-700 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap shrink-0"
                          >
                            <Download className="h-3 w-3" />
                            Excel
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

      {/* Filters & View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, location, zone, landlord..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-700 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={filterOwnership}
            onChange={(e) => setFilterOwnership(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Ownership</option>
            {db.masters.ownerships.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>

          <select
            value={filterState}
            onChange={(e) => {
              setFilterState(e.target.value);
              setFilterZone('ALL');
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All States</option>
            {db.masters.states.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={filterZone}
            onChange={(e) => setFilterZone(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Zones</option>
            {availableZones.map((zn) => (
              <option key={zn} value={zn}>
                {zn}
              </option>
            ))}
          </select>

          <select
            value={filterActiveStatus}
            onChange={(e) => setFilterActiveStatus(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Active / Inactive</option>
            <option value="Active">Active Sites</option>
            <option value="Inactive">Inactive Sites</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Occupancy</option>
            <option value="Available">Available</option>
            <option value="Booked">Booked</option>
            <option value="Maintenance">Maintenance</option>
            <option value="Blocked">Blocked</option>
          </select>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'table'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TableIcon className="h-3.5 w-3.5" />
            Table View ({filteredSites.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'map'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            Map View
          </button>
        </div>
      </div>

      {/* Main Content: Table or Google Map View */}
      {viewMode === 'map' ? (
        <InventoryMapView
          apiKey={mapsApiKey}
          sites={filteredSites}
          onInspectSite={setInspectSite}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-semibold text-slate-800">
                Ownership Color Key:
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-sky-900">
                <span className="h-3 w-3 rounded-sm border border-sky-400 bg-sky-200" />
                BNAS (Light Blue)
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-900">
                <span className="h-3 w-3 rounded-sm border border-emerald-400 bg-emerald-200" />
                BEST (Light Green)
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-rose-900">
                <span className="h-3 w-3 rounded-sm border border-rose-400 bg-rose-200" />
                HIRED (Light Red)
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              Showing {filteredSites.length} of {db.inventory.length} hoarding sites
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-3 font-semibold">SL No</th>
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-4 py-3 font-semibold">Location & Facing</th>
                  <th className="px-4 py-3 font-semibold">State / Zone</th>
                  <th className="px-4 py-3 font-semibold">Media & Type</th>
                  <th className="px-4 py-3 text-right font-semibold">Dimensions</th>
                  <th className="px-4 py-3 text-right font-semibold">Sq Ft</th>
                  <th className="px-4 py-3 font-semibold">Ownership / Landlord</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {filteredSites.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="px-4 py-10 text-center text-sm text-slate-500"
                    >
                      No hoarding sites match the active filters.
                    </td>
                  </tr>
                ) : (
                  filteredSites.map((s, idx) => {
                    const ownTheme = getOwnershipTheme(s.ownership);
                    return (
                    <tr key={s.id} className={ownTheme.rowClass}>
                      <td className="px-3 py-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setInspectSite(s)}
                          className="text-blue-700 hover:underline"
                        >
                          {s.code}
                        </button>
                      </td>
                      <td className="px-4 py-3 max-w-[260px]">
                        <div className="font-medium text-slate-900 truncate">
                          {s.location}
                        </div>
                        <div className="text-[11px] text-slate-600 truncate">
                          {s.facingDirection} · {s.position}
                          {s.dateOfErection ? ` · Erected ${s.dateOfErection}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-800">
                        {s.zone}
                        <span className="text-slate-500"> / {s.state}</span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-800">
                        {s.mediaType} · {s.type}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {s.widthFt} × {s.heightFt} ft
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                        {s.totalSqFt}
                      </td>
                      <td className="px-4 py-3 max-w-[190px]">
                        <div className={`font-semibold ${ownTheme.textClass}`}>
                          {s.ownership}
                        </div>
                        <div className="text-[11px] text-slate-600 truncate">
                          {s.ownership === 'HIRED'
                            ? `Agency: ${s.hiredAgencyName || 'Unassigned'}`
                            : s.landlordName}
                        </div>
                      </td>
                      <td className="px-4 py-3 max-w-[180px]">
                        {(s.inventoryStatus || (s.status === 'Blocked' ? 'Inactive' : 'Active')) ===
                        'Inactive' ? (
                          <div>
                            <span className="font-semibold text-red-700">Inactive</span>
                            {s.inactiveReason && (
                              <div className="text-[11px] text-red-600 truncate">
                                {s.inactiveReason}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div>
                            <span
                              className={`font-semibold ${
                                s.status === 'Available'
                                  ? 'text-emerald-700'
                                  : s.status === 'Booked'
                                  ? 'text-blue-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              Active · {s.status}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(s)}
                            title="Edit / Modify Site (Super Admin Only)"
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-700 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap shrink-0"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setInspectSite(s)}
                            className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                          >
                            Photos
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSite(s)}
                            title="Delete Site (Super Admin Only)"
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-500 hover:border-red-300 hover:bg-red-50 hover:text-red-600 whitespace-nowrap shrink-0"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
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

      {/* Add / Edit Site Modal (Super Admin Protected) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {editingSiteId
                    ? `Modify Hoarding Site (${formCode})`
                    : 'Add Hoarding Site Inventory'}
                </h2>
                <p className="text-xs text-slate-500">
                  All 15 master inventory attributes + 5 site photo views
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  setEditingSiteId(null);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSite} className="mt-5 space-y-4">
              {errorMsg && (
                <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900">
                  <span>{errorMsg}</span>
                  <button type="button" onClick={() => setErrorMsg(null)}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Site Code *
                  </label>
                  <input
                    required
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="BNAS-GHY-016"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Location *
                  </label>
                  <input
                    required
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    placeholder="Christian Basti Commercial Complex, G.S. Road"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Facing Direction / Visibility
                  </label>
                  <input
                    value={formFacing}
                    onChange={(e) => setFormFacing(e.target.value)}
                    placeholder="Facing Dispur Traffic"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    State (Master)
                  </label>
                  <select
                    value={formState}
                    onChange={(e) => {
                      const nextState = e.target.value;
                      setFormState(nextState);
                      setFormZone(db.masters.zonesByState[nextState]?.[0] || '');
                    }}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    {Array.from(
                      new Set([
                        ...(db.masters.states.length > 0 ? db.masters.states : ['Assam']),
                        ...(formState ? [formState] : []),
                      ])
                    ).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Zone (Master)
                  </label>
                  <select
                    value={formZone}
                    onChange={(e) => setFormZone(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    {Array.from(
                      new Set([
                        ...(db.masters.zonesByState[formState] || ['General']),
                        ...(formZone ? [formZone] : []),
                      ])
                    ).map((zn) => (
                      <option key={zn} value={zn}>
                        {zn}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Media Type
                  </label>
                  <select
                    value={formMediaType}
                    onChange={(e) => setFormMediaType(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    {Array.from(
                      new Set([
                        ...(db.masters.mediaTypes.length > 0 ? db.masters.mediaTypes : ['Hoarding']),
                        ...(formMediaType ? [formMediaType] : []),
                      ])
                    ).map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Lighting Type
                  </label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    <option value="Frontlit">Frontlit</option>
                    <option value="Backlit">Backlit</option>
                    <option value="Non-Lit">Non-Lit</option>
                    <option value="LED">LED</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Position
                  </label>
                  <select
                    value={formPosition}
                    onChange={(e) => setFormPosition(e.target.value as SitePosition)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    <option value="Rooftop">Rooftop</option>
                    <option value="Ground">Ground</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Status * (Active / Inactive)
                  </label>
                  <select
                    required
                    value={formInventoryStatus}
                    onChange={(e) => {
                      const next = e.target.value as InventoryActiveStatus;
                      setFormInventoryStatus(next);
                      if (next === 'Inactive') {
                        setFormStatus('Blocked');
                        if (!formInactiveReason) {
                          setFormInactiveReason(knownInactiveReasons[0] || '');
                        }
                      } else if (formStatus === 'Blocked') {
                        setFormStatus('Available');
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Date of Erection, Occupancy Status & Conditional Reason for Inactive */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Date of Erection
                  </label>
                  <input
                    type="date"
                    value={formDateOfErection}
                    onChange={(e) => setFormDateOfErection(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Occupancy / Booking Status
                  </label>
                  <select
                    disabled={formInventoryStatus === 'Inactive'}
                    value={formInventoryStatus === 'Inactive' ? 'Blocked' : formStatus}
                    onChange={(e) => setFormStatus(e.target.value as SiteStatus)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    <option value="Available">Available</option>
                    <option value="Booked">Booked</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Blocked">Blocked (Inactive)</option>
                  </select>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="block text-xs font-medium text-slate-700">
                      Reason for Inactive {formInventoryStatus === 'Inactive' ? '* (Master)' : '(When Inactive)'}
                    </label>
                    {formInventoryStatus === 'Inactive' && (
                      <button
                        type="button"
                        onClick={() => {
                          if (addingNewReason) {
                            setAddingNewReason(false);
                            setFormInactiveReason(knownInactiveReasons[0] || '');
                          } else {
                            setAddingNewReason(true);
                            setFormInactiveReason('');
                          }
                        }}
                        className="text-[10px] font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
                      >
                        {addingNewReason ? 'Pick from Master' : '+ New Reason'}
                      </button>
                    )}
                  </div>
                  {formInventoryStatus !== 'Inactive' ? (
                    <input
                      disabled
                      value="Not Applicable (Site is Active)"
                      className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs text-slate-400"
                    />
                  ) : addingNewReason || knownInactiveReasons.length === 0 ? (
                    <input
                      required
                      value={formInactiveReason}
                      onChange={(e) => setFormInactiveReason(e.target.value)}
                      placeholder="Enter reason for inactive *"
                      className="w-full rounded-lg border border-red-300 bg-red-50/40 px-3 py-2 text-xs text-slate-900 focus:border-red-600 focus:bg-white focus:outline-none"
                    />
                  ) : (
                    <select
                      required
                      value={formInactiveReason}
                      onChange={(e) => setFormInactiveReason(e.target.value)}
                      className="w-full rounded-lg border border-red-300 bg-red-50/40 px-3 py-2 text-xs text-slate-900 focus:border-red-600 focus:bg-white focus:outline-none"
                    >
                      {knownInactiveReasons.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Width (Ft)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formWidth}
                    onChange={(e) => setFormWidth(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Height (Ft)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formHeight}
                    onChange={(e) => setFormHeight(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Total Sq. Ft. (W×H)
                  </label>
                  <input
                    readOnly
                    value={formWidth * formHeight}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-bold text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Ownership (Master)
                  </label>
                  <select
                    value={formOwnership}
                    onChange={(e) => {
                      const next = e.target.value;
                      setFormOwnership(next);
                      if (next.toUpperCase() === 'HIRED' && !formHiredAgencyName) {
                        setFormHiredAgencyName(knownHiredAgencies[0] || '');
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    {Array.from(
                      new Set([
                        ...(db.masters.ownerships.length > 0 ? db.masters.ownerships : ['BNAS']),
                        ...(formOwnership ? [formOwnership] : []),
                      ])
                    ).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
                {formOwnership.toUpperCase() === 'HIRED' ? (
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label className="block text-xs font-medium text-slate-700">
                        Hired Agency Name * (Master)
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          if (addingNewAgency) {
                            setAddingNewAgency(false);
                            setFormHiredAgencyName(knownHiredAgencies[0] || '');
                          } else {
                            setAddingNewAgency(true);
                            setFormHiredAgencyName('');
                          }
                        }}
                        className="text-[10px] font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
                      >
                        {addingNewAgency ? 'Pick from Master' : '+ New Agency'}
                      </button>
                    </div>
                    {addingNewAgency || knownHiredAgencies.length === 0 ? (
                      <input
                        required
                        value={formHiredAgencyName}
                        onChange={(e) => setFormHiredAgencyName(e.target.value)}
                        placeholder="Enter new Hired Agency Name *"
                        className="w-full rounded-lg border border-blue-300 bg-blue-50/40 px-3 py-2 text-xs text-slate-900 focus:border-blue-700 focus:bg-white focus:outline-none"
                      />
                    ) : (
                      <select
                        required
                        value={formHiredAgencyName}
                        onChange={(e) => setFormHiredAgencyName(e.target.value)}
                        className="w-full rounded-lg border border-blue-300 bg-blue-50/40 px-3 py-2 text-xs text-slate-900 focus:border-blue-700 focus:bg-white focus:outline-none"
                      >
                        {knownHiredAgencies.map((ag) => (
                          <option key={ag} value={ag}>
                            {ag}
                          </option>
                        ))}
                      </select>
                    )}
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      Landlord N/A · Auto-fills PO under Marketing
                    </p>
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Landlord (Master)
                    </label>
                    <select
                      value={formLandlordId}
                      onChange={(e) => setFormLandlordId(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    >
                      <option value="">Unassigned</option>
                      {db.masters.landlords.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                          {l.officeFileNo ? ` · File: ${l.officeFileNo}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={formLat}
                    onChange={(e) => setFormLat(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={formLng}
                    onChange={(e) => setFormLng(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-800">
                    Site Photos (5 Options) — Upload Photo with Date &amp; Freeze
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const readyKeys = PHOTO_LABELS.filter(
                        (p) =>
                          !formPhotoDateFrozen[p.key] &&
                          DATE_ISO_RE.test(formPhotoDates[p.key] || '')
                      );
                      if (readyKeys.length === 0) {
                        setErrorMsg(
                          'Enter a Photo Date on at least one unfrozen photo slot before freezing all.'
                        );
                        return;
                      }
                      setErrorMsg(null);
                      setFormPhotoDateFrozen((prev) => {
                        const next = { ...prev };
                        for (const p of readyKeys) next[p.key] = true;
                        return next;
                      });
                      setFormPhotoDateAdminUnlocked((prev) => {
                        const next = { ...prev };
                        for (const p of readyKeys) next[p.key] = false;
                        return next;
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Lock className="h-3 w-3" />
                    Freeze All With Date
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-5">
                  {PHOTO_LABELS.map((p) => {
                    const imgSrc = resolveSiteImage(formPhotos[p.key]);
                    const dateVal = formPhotoDates[p.key] || '';
                    const isFrozen = Boolean(formPhotoDateFrozen[p.key]);
                    const isAdminUnlocked = Boolean(formPhotoDateAdminUnlocked[p.key]);
                    const hasValidDate = DATE_ISO_RE.test(dateVal);
                    return (
                      <div
                        key={p.key}
                        className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2"
                      >
                        <div>
                          {imgSrc ? (
                            <div className="relative mb-1.5">
                              <img
                                src={imgSrc}
                                alt={p.label}
                                referrerPolicy="no-referrer"
                                className="h-20 w-full rounded object-cover border border-slate-200"
                              />
                              {!isFrozen && (
                                <button
                                  type="button"
                                  title="Remove uploaded photo"
                                  onClick={() =>
                                    setFormPhotos((prev) => ({ ...prev, [p.key]: '' }))
                                  }
                                  className="absolute right-1 top-1 rounded-full bg-slate-900/75 p-0.5 text-white hover:bg-red-600"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="mb-1.5 flex h-20 w-full flex-col items-center justify-center gap-1 rounded border border-dashed border-slate-300 bg-slate-50 text-slate-400">
                              <ImageIcon className="h-4 w-4" />
                              <span className="text-[10px] font-medium">No photo</span>
                            </div>
                          )}

                          <p
                            className="text-[11px] font-medium text-slate-700 truncate text-center"
                            title={p.label}
                          >
                            {p.label}
                          </p>

                          {!isFrozen && (
                            <div className="mt-1 text-center">
                              <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline">
                                <Upload className="h-3 w-3" />
                                {imgSrc ? 'Replace File' : 'Upload File'}
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    e.target.value = '';
                                    if (f) handlePhotoUpload(p.key, f);
                                  }}
                                />
                              </label>
                            </div>
                          )}
                        </div>

                        <div className="border-t border-slate-100 pt-1.5 space-y-1.5">
                          {isFrozen ? (
                            <div className="space-y-1.5 text-center">
                              <span
                                title="Photo & Date Frozen — Super Admin required to modify"
                                className="inline-flex w-full items-center justify-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800"
                              >
                                <Lock className="h-2.5 w-2.5 shrink-0" />
                                {hasValidDate ? formatPhotoDateDdMmYyyy(dateVal) : 'Frozen'}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  requestSuperAdmin(() => {
                                    setErrorMsg(null);
                                    setFormPhotoDateFrozen((prev) => ({
                                      ...prev,
                                      [p.key]: false,
                                    }));
                                    setFormPhotoDateAdminUnlocked((prev) => ({
                                      ...prev,
                                      [p.key]: true,
                                    }));
                                  });
                                }}
                                className="inline-flex w-full items-center justify-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 hover:bg-amber-100"
                              >
                                <ShieldCheck className="h-2.5 w-2.5 shrink-0" />
                                Modify Admin
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <label className="block text-[10px] font-semibold text-slate-600">
                                {isAdminUnlocked ? 'Admin Edit Date' : 'Photo Date'}
                              </label>
                              <input
                                type="date"
                                aria-label={`${p.label} Photo Date`}
                                value={dateVal}
                                onChange={(e) => {
                                  setErrorMsg(null);
                                  const val = e.target.value;
                                  setFormPhotoDates((prev) => ({
                                    ...prev,
                                    [p.key]: val,
                                  }));
                                }}
                                className="w-full rounded border border-slate-200 px-1.5 py-1 font-mono text-[10px] text-slate-800 focus:border-blue-500 focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={!hasValidDate}
                                title={
                                  hasValidDate
                                    ? 'Freeze photo & date'
                                    : 'Enter a valid Photo Date to freeze'
                                }
                                onClick={() => {
                                  if (!hasValidDate) return;
                                  setErrorMsg(null);
                                  setFormPhotoDateFrozen((prev) => ({
                                    ...prev,
                                    [p.key]: true,
                                  }));
                                  setFormPhotoDateAdminUnlocked((prev) => ({
                                    ...prev,
                                    [p.key]: false,
                                  }));
                                }}
                                className="inline-flex w-full items-center justify-center gap-1 rounded bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
                              >
                                <Lock className="h-2.5 w-2.5 shrink-0" />
                                {isAdminUnlocked ? 'Save & Freeze' : 'Freeze'}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setEditingSiteId(null);
                  }}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSite}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {savingSite ? (
                    'Saving...'
                  ) : editingSiteId ? (
                    <>
                      <Save className="h-3.5 w-3.5" />
                      Save Site Modifications
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      Save Protected Site
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspect Site & 5 Photos Modal */}
      {inspectSite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p
                  className={`font-mono text-xs font-bold ${getOwnershipTheme(inspectSite.ownership).textClass}`}
                >
                  {inspectSite.code} · {inspectSite.ownership} ·{' '}
                  {inspectSite.inventoryStatus ||
                    (inspectSite.status === 'Blocked' ? 'Inactive' : 'Active')}{' '}
                  ({inspectSite.status})
                </p>
                <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                  {inspectSite.location}
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  {inspectSite.facingDirection} · {inspectSite.zone}, {inspectSite.state} ·{' '}
                  {inspectSite.widthFt}×{inspectSite.heightFt} ft ({inspectSite.totalSqFt} Sq. Ft.) ·{' '}
                  Coords: {inspectSite.lat}, {inspectSite.lng}
                  {inspectSite.dateOfErection ? ` · Erected: ${inspectSite.dateOfErection}` : ''}
                </p>
                {inspectSite.inventoryStatus === 'Inactive' && inspectSite.inactiveReason && (
                  <p className="mt-1 text-xs font-semibold text-red-700">
                    Reason for Inactive: {inspectSite.inactiveReason}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenEditModal(inspectSite)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-700 hover:bg-blue-50 hover:text-blue-700 whitespace-nowrap shrink-0"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit / Modify
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSite(inspectSite)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setInspectSite(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div
              className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs ${getOwnershipTheme(inspectSite.ownership).cardClass}`}
            >
              <span>
                {inspectSite.ownership === 'HIRED' ? (
                  <>
                    Hired Agency:{' '}
                    <strong>{inspectSite.hiredAgencyName || 'Unassigned'}</strong>{' '}
                    <span className="text-slate-400">(Landlord N/A)</span>
                  </>
                ) : (
                  <>
                    Landlord: <strong>{inspectSite.landlordName}</strong>
                    {(() => {
                      const lnd = db.masters.landlords.find(
                        (l) => l.id === inspectSite.landlordId
                      );
                      return lnd?.officeFileNo ? (
                        <span className="font-mono text-[11px] text-slate-600">
                          {' '}
                          (File: {lnd.officeFileNo})
                        </span>
                      ) : null;
                    })()}
                  </>
                )}{' '}
                · Media:{' '}
                <strong>
                  {inspectSite.mediaType} ({inspectSite.type}, {inspectSite.position})
                </strong>
              </span>
              <div className="flex items-center gap-2">
                <span className="text-slate-500">Quick Status:</span>
                {(['Available', 'Booked', 'Maintenance', 'Blocked'] as SiteStatus[]).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/api/inventory/${inspectSite.id}/status`, 'PATCH', {
                          status: st,
                        });
                        setInspectSite({ ...inspectSite, status: st });
                      }}
                      className={`rounded px-2.5 py-1 text-xs font-medium ${
                        inspectSite.status === st
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {PHOTO_LABELS.map((p) => {
                const imgSrc = resolveSiteImage(inspectSite.photos?.[p.key]);
                const dateVal = inspectSite.photoDates?.[p.key];
                const isFrozen = Boolean(inspectSite.photoDateFrozen?.[p.key]);
                return (
                  <div
                    key={p.key}
                    className="overflow-hidden rounded-lg border border-slate-200 bg-white"
                  >
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={p.label}
                        referrerPolicy="no-referrer"
                        className="h-44 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-44 w-full flex-col items-center justify-center gap-1.5 bg-slate-50 text-slate-400">
                        <ImageIcon className="h-7 w-7" />
                        <span className="text-xs font-medium">No photo uploaded</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                      <span className="font-semibold text-slate-800 truncate">{p.label}</span>
                      {(dateVal || isFrozen) && (
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            isFrozen
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-slate-50 text-slate-700'
                          }`}
                        >
                          {isFrozen && <Lock className="h-2.5 w-2.5 shrink-0" />}
                          {dateVal ? formatPhotoDateDdMmYyyy(dateVal) : 'Frozen'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {/* Delete Site Confirmation Modal (Super Admin Protected) */}
      {deleteConfirmSite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Delete Hoarding Site?
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  This will permanently remove{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {deleteConfirmSite.code}
                  </span>{' '}
                  from the master Inventory Base.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteConfirmSite(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
              <div className="font-semibold text-slate-900">
                {deleteConfirmSite.location}
              </div>
              <div className="text-slate-600">
                {deleteConfirmSite.ownership} · {deleteConfirmSite.totalSqFt} Sq. Ft. ·{' '}
                {deleteConfirmSite.zone}, {deleteConfirmSite.state}
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteConfirmSite(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteSite}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Zone-wise Sites & Booking Details Modal */}
      {zoneDetailsTarget && (
        <ZoneDetailsModal
          zone={zoneDetailsTarget.zone}
          state={zoneDetailsTarget.state}
          sites={db.inventory.filter(
            (s) =>
              s.state === zoneDetailsTarget.state &&
              s.zone === zoneDetailsTarget.zone
          )}
          bookings={db.bookings}
          initialTab={zoneDetailsTarget.tab}
          onClose={() => setZoneDetailsTarget(null)}
          onInspectSite={(site) => setInspectSite(site)}
          onFilterMainTable={(st, zn) => {
            setFilterState(st);
            setFilterZone(zn);
            setViewMode('table');
          }}
          onOpenMarketingBookings={() => navigateTo('marketing', 'booking')}
        />
      )}
    </div>
  );
};
