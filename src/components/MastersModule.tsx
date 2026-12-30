import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Mail,
  Plus,
  RotateCcw,
  ShieldOff,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ClientCategory, Department } from '../types';
import { DashboardHeader } from './DashboardHeader';

export const MastersModule: React.FC = () => {
  const { db, currentUser, apiRequest, requestSuperAdmin } = useApp();
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmFreshReset, setConfirmFreshReset] = useState(false);
  const [resettingFresh, setResettingFresh] = useState(false);

  // 1. Client Master
  const [cliCat, setCliCat] = useState<ClientCategory>('Direct Client');
  const [cliName, setCliName] = useState('');
  const [cliAddress, setCliAddress] = useState('');
  const [cliContact, setCliContact] = useState('');
  const [cliGst, setCliGst] = useState('');
  const [cliOpening, setCliOpening] = useState('0');

  // 2. Campaign Master
  const [cmpName, setCmpName] = useState('');
  const [cmpClientId, setCmpClientId] = useState(db.masters.clients[0]?.id || '');

  // 5. Landlord Master
  const [lndName, setLndName] = useState('');
  const [lndOfficeFileNo, setLndOfficeFileNo] = useState('');
  const [lndContact, setLndContact] = useState('');
  const [editingLandlordId, setEditingLandlordId] = useState<string | null>(null);
  const [editLndName, setEditLndName] = useState('');
  const [editLndOfficeFileNo, setEditLndOfficeFileNo] = useState('');
  const [editLndContact, setEditLndContact] = useState('');

  // 6 & 7. State & Zone
  const [newStateName, setNewStateName] = useState('');
  const [zoneState, setZoneState] = useState(db.masters.states[0] || 'Assam');
  const [newZoneName, setNewZoneName] = useState('');

  // 3, 4, 8, 9 Simple List Masters
  const [newRevHead, setNewRevHead] = useState('');
  const [newOwnership, setNewOwnership] = useState('');
  const [newMediaType, setNewMediaType] = useState('');
  const [newExpenseHead, setNewExpenseHead] = useState('');
  const [newVoucherExpenseHead, setNewVoucherExpenseHead] = useState('');
  const [newPoPurpose, setNewPoPurpose] = useState('');
  const [newInactiveReason, setNewInactiveReason] = useState('');

  // 12. Hired Agency Master (For HIRED Hoarding Sites)
  const [hagName, setHagName] = useState('');
  const [hagContact, setHagContact] = useState('');
  const [hagGst, setHagGst] = useState('');
  const [hagAddress, setHagAddress] = useState('');

  // 10. Worker Master
  const [wrkName, setWrkName] = useState('');
  const [wrkMobile, setWrkMobile] = useState('');
  const [wrkAddress, setWrkAddress] = useState('');
  const [wrkPan, setWrkPan] = useState('');
  const [wrkGst, setWrkGst] = useState('');

  // 11. User Creation with Email Confirmation & Login Password
  const [usrName, setUsrName] = useState('');
  const [usrEmail, setUsrEmail] = useState('');
  const [usrPassword, setUsrPassword] = useState('');
  const [usrDept, setUsrDept] = useState<Department>('Marketing');
  const [usrRole, setUsrRole] = useState<'Super Admin' | 'Department Lead' | 'Executive'>('Executive');
  const [verifyCodes, setVerifyCodes] = useState<Record<string, string>>({});
  const [passwordDrafts, setPasswordDrafts] = useState<Record<string, string>>({});

  return (
    <div className="space-y-6">
      <DashboardHeader
        title="Master Registry (15 Core Masters)"
        subtitle="Clients, campaigns, revenue heads, ownerships, landlords, hired agencies, inactive reasons, states, zones, media types, expense heads, PO / WO purposes, workers & email-confirmed users"
        metrics={[
          {
            label: 'Clients',
            value: String(db.masters.clients.length),
            tone: 'blue',
          },
          {
            label: 'Landlords',
            value: String(db.masters.landlords.length),
          },
          {
            label: 'Workers',
            value: String(db.masters.workers.length),
            tone: 'emerald',
          },
          {
            label: 'Users',
            value: String(db.masters.users.length),
          },
        ]}
      />

      {notice && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-2.5 text-xs font-medium ${
            /^(failed|unable|error|add and select)/i.test(notice)
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* 1. Client Master + 2. Campaign Master */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="font-display text-sm font-bold text-slate-900">
            01. Add Client Master
          </h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiRequest('/api/masters/clients', 'POST', {
                  category: cliCat,
                  name: cliName,
                  address: cliAddress,
                  contactNo: cliContact,
                  gstNo: cliGst,
                  openingBalanceAsOn010426: Number(cliOpening || 0),
                });
                setCliName('');
                setCliAddress('');
                setCliContact('');
                setCliGst('');
                setNotice('Client added to Master Registry.');
              } catch (err) {
                setNotice(err instanceof Error ? err.message : 'Failed to add client.');
              }
            }}
            className="grid grid-cols-2 gap-2.5"
          >
            <select
              value={cliCat}
              onChange={(e) => setCliCat(e.target.value as ClientCategory)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            >
              <option value="Direct Client">1. Direct Client</option>
              <option value="Local Agency">2. Local Agency</option>
              <option value="Agency">3. Agency</option>
              <option value="Govt / PSU">4. Govt / PSU</option>
              <option value="Others">5. Others</option>
            </select>
            <input
              required
              placeholder="Client Name *"
              value={cliName}
              onChange={(e) => setCliName(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            />
            <input
              required
              placeholder="Address *"
              value={cliAddress}
              onChange={(e) => setCliAddress(e.target.value)}
              className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            />
            <input
              required
              placeholder="Contact No *"
              value={cliContact}
              onChange={(e) => setCliContact(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
            />
            <input
              placeholder="GST No"
              value={cliGst}
              onChange={(e) => setCliGst(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
            />
            <input
              type="number"
              placeholder="Opening Bal 01.04.26"
              value={cliOpening}
              onChange={(e) => setCliOpening(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Client
            </button>
          </form>
          <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 text-xs">
            {db.masters.clients.length === 0 ? (
              <p className="py-3 text-slate-400">No clients added yet.</p>
            ) : (
              db.masters.clients.map((c) => (
                <div key={c.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900">{c.name}</span>
                    <span className="text-slate-500"> · {c.category}</span>
                    {c.gstNo && (
                      <div className="font-mono text-[11px] text-slate-500">{c.gstNo}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await apiRequest(`/api/masters/clients/${c.id}`, 'DELETE', {
                          actor: currentUser.name,
                        });
                        setNotice(`Deleted client "${c.name}".`);
                      } catch (err) {
                        setNotice(err instanceof Error ? err.message : 'Failed to delete client.');
                      }
                    }}
                    title="Delete client"
                    className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50 shrink-0"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="font-display text-sm font-bold text-slate-900">
            02. Add Campaign Master
          </h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const effectiveClientId = cmpClientId || db.masters.clients[0]?.id || '';
              const cl = db.masters.clients.find((c) => c.id === effectiveClientId);
              if (!cl) {
                setNotice('Add and select a Client first before creating a campaign.');
                return;
              }
              try {
                await apiRequest('/api/masters/campaigns', 'POST', {
                  name: cmpName,
                  clientId: cl.id,
                  clientName: cl.name,
                  startDate: '2026-11-15',
                  endDate: '2026-12-31',
                  notes: '',
                });
                setCmpName('');
                setNotice('Campaign added to Master Registry.');
              } catch (err) {
                setNotice(err instanceof Error ? err.message : 'Failed to add campaign.');
              }
            }}
            className="flex flex-wrap gap-2.5"
          >
            <select
              value={cmpClientId || db.masters.clients[0]?.id || ''}
              onChange={(e) => setCmpClientId(e.target.value)}
              className="flex-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            >
              {db.masters.clients.length === 0 && (
                <option value="">Add a client first...</option>
              )}
              {db.masters.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              required
              placeholder="Campaign Name *"
              value={cmpName}
              onChange={(e) => setCmpName(e.target.value)}
              className="flex-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>
          <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 text-xs">
            {db.masters.campaigns.length === 0 ? (
              <p className="py-3 text-slate-400">No campaigns added yet.</p>
            ) : (
              db.masters.campaigns.map((cmp) => (
                <div key={cmp.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900">{cmp.name}</span>
                    <span className="text-slate-500"> · {cmp.clientName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await apiRequest(`/api/masters/campaigns/${cmp.id}`, 'DELETE', {
                          actor: currentUser.name,
                        });
                        setNotice(`Deleted campaign "${cmp.name}".`);
                      } catch (err) {
                        setNotice(err instanceof Error ? err.message : 'Failed to delete campaign.');
                      }
                    }}
                    title="Delete campaign"
                    className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50 shrink-0"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 3. Revenue Heads, 4. Ownership, 8. Media Types, 9. Expense Heads */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="font-display text-xs font-bold text-slate-900">
            03. Service Revenue Heads
          </h3>
          <div className="flex gap-1.5">
            <input
              value={newRevHead}
              onChange={(e) => setNewRevHead(e.target.value)}
              placeholder="New head..."
              className="flex-1 rounded border border-slate-200 px-2 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                if (!newRevHead.trim()) return;
                try {
                  await apiRequest('/api/masters/revenueHeads', 'POST', {
                    name: newRevHead.trim(),
                  });
                  setNewRevHead('');
                  setNotice('Service revenue head added.');
                } catch (err) {
                  setNotice(err instanceof Error ? err.message : 'Failed to add revenue head.');
                }
              }}
              className="rounded bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white"
            >
              Add
            </button>
          </div>
          <ul className="space-y-1 text-xs text-slate-700">
            {db.masters.revenueHeads.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="font-display text-xs font-bold text-slate-900">
            04. Ownership Types
          </h3>
          <div className="flex gap-1.5">
            <input
              value={newOwnership}
              onChange={(e) => setNewOwnership(e.target.value)}
              placeholder="New ownership..."
              className="flex-1 rounded border border-slate-200 px-2 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                if (!newOwnership.trim()) return;
                try {
                  await apiRequest('/api/masters/ownerships', 'POST', {
                    name: newOwnership.trim().toUpperCase(),
                  });
                  setNewOwnership('');
                  setNotice('Ownership type added.');
                } catch (err) {
                  setNotice(err instanceof Error ? err.message : 'Failed to add ownership type.');
                }
              }}
              className="rounded bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white"
            >
              Add
            </button>
          </div>
          <ul className="space-y-1 text-xs text-slate-700">
            {db.masters.ownerships.map((o) => (
              <li key={o}>
                {o}{' '}
                {o === 'HIRED' && (
                  <span className="text-[11px] text-slate-400">
                    (Landlord N/A · Hired Agency Master)
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="font-display text-xs font-bold text-slate-900">
            08. Media Types
          </h3>
          <div className="flex gap-1.5">
            <input
              value={newMediaType}
              onChange={(e) => setNewMediaType(e.target.value)}
              placeholder="New media type..."
              className="flex-1 rounded border border-slate-200 px-2 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                if (!newMediaType.trim()) return;
                try {
                  await apiRequest('/api/masters/mediaTypes', 'POST', {
                    name: newMediaType.trim(),
                  });
                  setNewMediaType('');
                  setNotice('Media type added.');
                } catch (err) {
                  setNotice(err instanceof Error ? err.message : 'Failed to add media type.');
                }
              }}
              className="rounded bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white"
            >
              Add
            </button>
          </div>
          <ul className="space-y-1 text-xs text-slate-700">
            {db.masters.mediaTypes.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="font-display text-xs font-bold text-slate-900">
            09. Site Expense Heads
          </h3>
          <div className="flex gap-1.5">
            <input
              value={newExpenseHead}
              onChange={(e) => setNewExpenseHead(e.target.value)}
              placeholder="New expense head..."
              className="flex-1 rounded border border-slate-200 px-2 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={async () => {
                if (!newExpenseHead.trim()) return;
                try {
                  await apiRequest('/api/masters/expenseHeads', 'POST', {
                    name: newExpenseHead.trim(),
                  });
                  setNewExpenseHead('');
                  setNotice('Expense head added.');
                } catch (err) {
                  setNotice(err instanceof Error ? err.message : 'Failed to add expense head.');
                }
              }}
              className="rounded bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white"
            >
              Add
            </button>
          </div>
          <ul className="space-y-1 text-xs text-slate-700">
            {db.masters.expenseHeads.map((eh) => (
              <li key={eh}>{eh}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* 5. Landlord Master (Auto-linked Inventory) + 6/7 States & Zones */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="font-display text-sm font-bold text-slate-900">
            05. Landlord Master (Auto-shows Hoarding Site Inventory)
          </h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiRequest('/api/masters/landlords', 'POST', {
                name: lndName,
                officeFileNo: lndOfficeFileNo,
                contactNo: lndContact,
              });
              setLndName('');
              setLndOfficeFileNo('');
              setLndContact('');
              setNotice('Landlord added to Master.');
            }}
            className="grid grid-cols-2 gap-2.5"
          >
            <input
              required
              placeholder="Landlord Name *"
              value={lndName}
              onChange={(e) => setLndName(e.target.value)}
              className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            />
            <input
              placeholder="Office File No (e.g. LND-FILE-0034)"
              value={lndOfficeFileNo}
              onChange={(e) => setLndOfficeFileNo(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
            />
            <div className="flex gap-2">
              <input
                required
                placeholder="Contact No *"
                value={lndContact}
                onChange={(e) => setLndContact(e.target.value)}
                className="flex-1 min-w-0 rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Landlord
              </button>
            </div>
          </form>
          <div className="space-y-2.5 max-h-56 overflow-y-auto">
            {db.masters.landlords.map((l) => {
              const linkedSites = db.inventory.filter((s) => s.landlordId === l.id);
              const isEditing = editingLandlordId === l.id;
              return (
                <div
                  key={l.id}
                  className="rounded-lg border border-slate-200 p-3 text-xs space-y-1.5"
                >
                  {isEditing ? (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={editLndName}
                        onChange={(e) => setEditLndName(e.target.value)}
                        placeholder="Landlord Name *"
                        className="col-span-2 rounded border border-slate-300 px-2 py-1.5 text-xs"
                      />
                      <input
                        value={editLndOfficeFileNo}
                        onChange={(e) => setEditLndOfficeFileNo(e.target.value)}
                        placeholder="Office File No"
                        className="rounded border border-slate-300 px-2 py-1.5 font-mono text-xs"
                      />
                      <input
                        value={editLndContact}
                        onChange={(e) => setEditLndContact(e.target.value)}
                        placeholder="Contact No"
                        className="rounded border border-slate-300 px-2 py-1.5 font-mono text-xs"
                      />
                      <div className="col-span-2 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingLandlordId(null)}
                          className="rounded border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap shrink-0"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!editLndName.trim()) return;
                            await apiRequest(`/api/masters/landlords/${l.id}`, 'PUT', {
                              name: editLndName.trim(),
                              officeFileNo: editLndOfficeFileNo.trim(),
                              contactNo: editLndContact.trim(),
                            });
                            setEditingLandlordId(null);
                            setNotice(`Updated Landlord ${editLndName.trim()} (${editLndOfficeFileNo.trim() || 'No File No'}).`);
                          }}
                          className="rounded bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-slate-900">{l.name}</div>
                          <div className="mt-0.5 font-mono text-[11px] text-slate-600 tabular-nums">
                            Office File No:{' '}
                            <span className="font-semibold text-slate-800">
                              {l.officeFileNo || 'Not Assigned'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-slate-500 tabular-nums">
                            {l.contactNo}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLandlordId(l.id);
                              setEditLndName(l.name);
                              setEditLndOfficeFileNo(l.officeFileNo || '');
                              setEditLndContact(l.contactNo || '');
                            }}
                            className="rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await apiRequest(`/api/masters/landlords/${l.id}`, 'DELETE', {
                                  actor: currentUser.name,
                                });
                                setNotice(`Deleted landlord "${l.name}".`);
                              } catch (err) {
                                setNotice(
                                  err instanceof Error ? err.message : 'Failed to delete landlord.'
                                );
                              }
                            }}
                            title="Delete landlord"
                            className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50 shrink-0"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <p className="font-mono text-[11px] text-blue-700">
                        Auto-Linked Sites ({linkedSites.length}):{' '}
                        {linkedSites.map((s) => s.code).join(', ') || 'None yet'}
                      </p>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              12. Hired Agency Master (For HIRED Hoarding Sites)
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Select Hired Agency Name * in Inventory Master when Ownership is HIRED; auto-populates PO under Marketing
            </p>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiRequest('/api/masters/hiredAgencies', 'POST', {
                  name: hagName,
                  contactNo: hagContact,
                  gstNo: hagGst,
                  address: hagAddress,
                });
                setHagName('');
                setHagContact('');
                setHagGst('');
                setHagAddress('');
                setNotice('Hired Agency added to Master Registry.');
              } catch (err) {
                setNotice(err instanceof Error ? err.message : 'Failed to add hired agency.');
              }
            }}
            className="grid grid-cols-2 gap-2.5"
          >
            <input
              required
              placeholder="Hired Agency Name *"
              value={hagName}
              onChange={(e) => setHagName(e.target.value)}
              className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            />
            <input
              placeholder="Contact No"
              value={hagContact}
              onChange={(e) => setHagContact(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
            />
            <input
              placeholder="GST No"
              value={hagGst}
              onChange={(e) => setHagGst(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
            />
            <input
              placeholder="Office Address"
              value={hagAddress}
              onChange={(e) => setHagAddress(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Hired Agency
            </button>
          </form>
          <div className="space-y-2.5 max-h-56 overflow-y-auto">
            {(
              db.masters.hiredAgencyRecords ||
              (db.masters.hiredAgencies || []).map((name, idx) => ({
                id: `hag-fallback-${idx}`,
                name,
                contactNo: '',
                gstNo: '',
                address: '',
              }))
            ).map((ag) => {
              const linkedHiredSites = db.inventory.filter(
                (s) =>
                  s.ownership === 'HIRED' &&
                  (s.hiredAgencyName || '').toLowerCase() === ag.name.toLowerCase()
              );
              return (
                <div
                  key={ag.id}
                  className="rounded-lg border border-slate-200 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 font-semibold text-slate-900">
                    <span>{ag.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-normal text-slate-500">
                        {ag.contactNo || ag.gstNo || 'Active'}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await apiRequest(`/api/masters/hiredAgencies/${ag.id}`, 'DELETE', {
                              actor: currentUser.name,
                            });
                            setNotice(`Deleted hired agency "${ag.name}".`);
                          } catch (err) {
                            setNotice(
                              err instanceof Error ? err.message : 'Failed to delete hired agency.'
                            );
                          }
                        }}
                        title="Delete hired agency"
                        className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  {ag.address && (
                    <div className="mt-0.5 text-[11px] text-slate-500">{ag.address}</div>
                  )}
                  <p className="mt-1 font-mono text-[11px] text-blue-700">
                    Auto-Linked HIRED Sites ({linkedHiredSites.length}):{' '}
                    {linkedHiredSites.map((s) => s.code).join(', ') || 'None yet'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 06 & 07. State & Zone Masters + 13. Inactive Reason Master */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="font-display text-sm font-bold text-slate-900">
            06 & 07. State & Zone Masters
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="flex gap-1.5">
              <input
                value={newStateName}
                onChange={(e) => setNewStateName(e.target.value)}
                placeholder="Add State..."
                className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newStateName.trim()) return;
                  try {
                    await apiRequest('/api/masters/states', 'POST', {
                      name: newStateName.trim(),
                    });
                    setNewStateName('');
                    setNotice('State added to Master Registry.');
                  } catch (err) {
                    setNotice(err instanceof Error ? err.message : 'Failed to add state.');
                  }
                }}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Add State
              </button>
            </div>
            <div className="flex gap-1.5">
              <select
                value={zoneState}
                onChange={(e) => setZoneState(e.target.value)}
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
              >
                {db.masters.states.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                value={newZoneName}
                onChange={(e) => setNewZoneName(e.target.value)}
                placeholder="Add Zone..."
                className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newZoneName.trim()) return;
                  const targetState = zoneState || db.masters.states[0] || '';
                  if (!targetState) {
                    setNotice('Add and select a State first before adding a zone.');
                    return;
                  }
                  try {
                    await apiRequest('/api/masters/zones', 'POST', {
                      state: targetState,
                      zone: newZoneName.trim(),
                    });
                    setNewZoneName('');
                    setNotice('Zone added to Master Registry.');
                  } catch (err) {
                    setNotice(err instanceof Error ? err.message : 'Failed to add zone.');
                  }
                }}
                className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Add Zone
              </button>
            </div>
          </div>
          <div className="space-y-2 text-xs">
            {db.masters.states.map((st) => (
              <div key={st} className="rounded-lg border border-slate-200 p-2.5">
                <span className="font-bold text-slate-900">{st}: </span>
                <span className="text-slate-600">
                  {(db.masters.zonesByState[st] || []).join(' · ') || 'No zones'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              13. Inactive Reason Master (For Inactive Hoarding Sites)
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Used in Add / Edit Inventory when Status is set to Inactive
            </p>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newInactiveReason.trim()) return;
              try {
                await apiRequest('/api/masters/inactiveReasons', 'POST', {
                  name: newInactiveReason.trim(),
                });
                setNewInactiveReason('');
                setNotice('Reason for Inactive added to Master Registry.');
              } catch (err) {
                setNotice(err instanceof Error ? err.message : 'Failed to add inactive reason.');
              }
            }}
            className="flex gap-2"
          >
            <input
              required
              value={newInactiveReason}
              onChange={(e) => setNewInactiveReason(e.target.value)}
              placeholder="Reason for Inactive (e.g. Road Widening) *"
              className="flex-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Reason
            </button>
          </form>
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {(db.masters.inactiveReasons || []).map((reason) => {
              const linkedInactive = db.inventory.filter(
                (s) =>
                  s.inventoryStatus === 'Inactive' &&
                  (s.inactiveReason || '').toLowerCase() === reason.toLowerCase()
              );
              return (
                <div
                  key={reason}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 text-xs"
                >
                  <span className="font-medium text-slate-900">{reason}</span>
                  <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    {linkedInactive.length} site(s)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 14. Expenses Head (Used for Voucher Printing) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              14. Expenses Head (Used for Voucher)
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Master list populated in All Employee Dashboard → Voucher Printing (Expenses Head *)
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
            {(db.masters.voucherExpenseHeads || []).length} head(s)
          </span>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newVoucherExpenseHead.trim()) return;
            try {
              await apiRequest('/api/masters/voucherExpenseHeads', 'POST', {
                name: newVoucherExpenseHead.trim(),
              });
              setNewVoucherExpenseHead('');
              setNotice('Expenses Head (Used for Voucher) added to Master Registry.');
            } catch (err) {
              setNotice(err instanceof Error ? err.message : 'Failed to add voucher expense head.');
            }
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            required
            value={newVoucherExpenseHead}
            onChange={(e) => setNewVoucherExpenseHead(e.target.value)}
            placeholder="Add Voucher Expenses Head (e.g. Office Rent, Generator Diesel, Stationery) *"
            className="flex-1 min-w-[240px] rounded-lg border border-slate-200 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Voucher Expense Head
          </button>
        </form>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(db.masters.voucherExpenseHeads || []).map((head) => {
            const voucherCount = (db.employeeVouchers || []).filter(
              (v) => (v.expenseHead || '').toLowerCase() === head.toLowerCase()
            ).length;
            return (
              <div
                key={head}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-slate-900">{head}</div>
                  <div className="font-mono text-[10px] text-slate-500">
                    {voucherCount} voucher(s)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await apiRequest('/api/masters/voucherExpenseHeads', 'DELETE', {
                        name: head,
                      });
                      setNotice(`Removed "${head}" from Voucher Expenses Head Master.`);
                    } catch (err) {
                      setNotice(
                        err instanceof Error ? err.message : 'Failed to remove voucher expense head.'
                      );
                    }
                  }}
                  title="Remove from Master"
                  className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50 shrink-0"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 15. PO / WO Purpose Master (Operation Self Created WO/PO) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              15. PO / WO Purpose Master (Operations Direct WO/PO)
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Master list populated in Operations → Ops PO → Operation Self Created WO/PO (Directly Issued) → PO Purpose
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
            {(db.masters.poPurposes || []).length} purpose(s)
          </span>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newPoPurpose.trim()) return;
            try {
              await apiRequest('/api/masters/poPurposes', 'POST', {
                name: newPoPurpose.trim(),
              });
              setNewPoPurpose('');
              setNotice('PO / WO Purpose added to Master Registry.');
            } catch (err) {
              setNotice(err instanceof Error ? err.message : 'Failed to add PO purpose.');
            }
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            required
            value={newPoPurpose}
            onChange={(e) => setNewPoPurpose(e.target.value)}
            placeholder="Add PO / WO Purpose (e.g. Flex Remove, Flex Remounting, Flex Refitting, Others Job) *"
            className="flex-1 min-w-[240px] rounded-lg border border-slate-200 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Add PO Purpose
          </button>
        </form>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(db.masters.poPurposes || []).map((purpose) => {
            const poCount = (db.purchaseOrders || []).filter(
              (p) => (p.poCategory || '').toLowerCase() === purpose.toLowerCase()
            ).length;
            return (
              <div
                key={purpose}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-slate-900">{purpose}</div>
                  <div className="font-mono text-[10px] text-slate-500">
                    {poCount} WO/PO(s)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await apiRequest('/api/masters/poPurposes', 'DELETE', {
                        name: purpose,
                      });
                      setNotice(`Removed "${purpose}" from PO / WO Purpose Master.`);
                    } catch (err) {
                      setNotice(err instanceof Error ? err.message : 'Failed to remove PO purpose.');
                    }
                  }}
                  title="Remove from Master"
                  className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50 shrink-0"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 10. Workers + 11. User Creation with Email Confirmation */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="font-display text-sm font-bold text-slate-900">
            10. Worker Master (Mounting Contractors)
          </h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiRequest('/api/masters/workers', 'POST', {
                  name: wrkName,
                  mobileNo: wrkMobile,
                  address: wrkAddress,
                  panNo: wrkPan,
                  gstNo: wrkGst,
                });
                setWrkName('');
                setWrkMobile('');
                setWrkAddress('');
                setWrkPan('');
                setWrkGst('');
                setNotice('Worker added to Master.');
              } catch (err) {
                setNotice(err instanceof Error ? err.message : 'Failed to add worker.');
              }
            }}
            className="grid grid-cols-2 gap-2.5"
          >
            <input
              required
              placeholder="Worker / Team Name *"
              value={wrkName}
              onChange={(e) => setWrkName(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            />
            <input
              required
              placeholder="Mobile No *"
              value={wrkMobile}
              onChange={(e) => setWrkMobile(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
            />
            <input
              required
              placeholder="Address *"
              value={wrkAddress}
              onChange={(e) => setWrkAddress(e.target.value)}
              className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            />
            <input
              placeholder="PAN No"
              value={wrkPan}
              onChange={(e) => setWrkPan(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
            />
            <div className="flex gap-2">
              <input
                placeholder="GST No"
                value={wrkGst}
                onChange={(e) => setWrkGst(e.target.value)}
                className="flex-1 rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white"
              >
                Add
              </button>
            </div>
          </form>
          <div className="divide-y divide-slate-100 text-xs">
            {db.masters.workers.length === 0 ? (
              <p className="py-3 text-slate-400">No workers added yet.</p>
            ) : (
              db.masters.workers.map((w) => (
                <div key={w.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-slate-900">{w.name}</span>
                    <div className="text-[11px] text-slate-500">{w.address}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right font-mono text-[11px] text-slate-600">
                      <div>{w.mobileNo}</div>
                      {w.panNo && <div>PAN: {w.panNo}</div>}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiRequest(`/api/masters/workers/${w.id}`, 'DELETE', {
                            actor: currentUser.name,
                          });
                          setNotice(`Deleted worker "${w.name}".`);
                        } catch (err) {
                          setNotice(err instanceof Error ? err.message : 'Failed to delete worker.');
                        }
                      }}
                      title="Delete worker"
                      className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="font-display text-sm font-bold text-slate-900">
            11. User Creation, Email Confirmation &amp; Login Passwords
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              requestSuperAdmin(async (auth) => {
                try {
                  await apiRequest(
                    '/api/masters/users',
                    'POST',
                    {
                      name: usrName,
                      email: usrEmail,
                      password: usrPassword || undefined,
                      department: usrDept,
                      role: usrRole,
                    },
                    auth
                  );
                  const hasPwd = Boolean(usrPassword.trim());
                  setUsrName('');
                  setUsrEmail('');
                  setUsrPassword('');
                  setNotice(
                    hasPwd
                      ? 'User account & login password created. Enter confirmation code below to verify email.'
                      : 'User account created. Set a login password below and verify email.'
                  );
                } catch (err) {
                  setNotice(err instanceof Error ? err.message : 'Failed to create user.');
                }
              });
            }}
            className="grid grid-cols-2 gap-2.5"
          >
            <input
              required
              placeholder="Full Name *"
              value={usrName}
              onChange={(e) => setUsrName(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            />
            <input
              type="email"
              required
              placeholder="User ID / Work Email *"
              value={usrEmail}
              onChange={(e) => setUsrEmail(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            />
            <input
              type="password"
              minLength={6}
              placeholder="Login Password (min 6 chars)"
              value={usrPassword}
              onChange={(e) => setUsrPassword(e.target.value)}
              className="col-span-2 rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            />
            <select
              value={usrDept}
              onChange={(e) => setUsrDept(e.target.value as Department)}
              className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
            >
              <option value="Marketing">Marketing</option>
              <option value="Operations">Operations</option>
              <option value="Finance">Finance</option>
              <option value="HR">HR</option>
              <option value="Management">Management</option>
            </select>
            <div className="flex gap-2">
              <select
                value={usrRole}
                onChange={(e) =>
                  setUsrRole(
                    e.target.value as 'Super Admin' | 'Department Lead' | 'Executive'
                  )
                }
                className="flex-1 rounded-lg border border-slate-200 px-2 py-2 text-xs"
              >
                <option value="Executive">Executive</option>
                <option value="Department Lead">Department Lead</option>
                <option value="Super Admin">Super Admin</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                <Mail className="h-3.5 w-3.5" />
                Create
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-100 text-xs">
            {db.masters.users.length === 0 ? (
              <p className="py-3 text-slate-400">
                No staff User IDs created yet. Create a User ID above to grant team access.
              </p>
            ) : (
              db.masters.users.map((u) => (
                <div
                  key={u.id}
                  className="py-2.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-slate-900">{u.name}</span>
                      <span className="text-slate-500">
                        {' '}
                        · {u.department} · {u.role} ·{' '}
                        <span
                          className={
                            u.twoFactorEnabled
                              ? 'font-semibold text-emerald-700'
                              : 'text-slate-500'
                          }
                        >
                          {u.twoFactorEnabled ? '2FA Active' : '2FA Off'}
                        </span>
                      </span>
                      <div className="font-mono text-[11px] text-slate-500">{u.userId || u.email}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {u.twoFactorEnabled && (
                        <button
                          type="button"
                          onClick={() =>
                            requestSuperAdmin(async (auth) => {
                              try {
                                await apiRequest(
                                  '/api/auth/2fa/admin-reset',
                                  'POST',
                                  { targetUserId: u.id },
                                  auth
                                );
                                setNotice(`2FA reset for ${u.userId || u.email}.`);
                              } catch (err) {
                                setNotice(
                                  err instanceof Error ? err.message : 'Failed to reset 2FA.'
                                );
                              }
                            })
                          }
                          className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 whitespace-nowrap"
                        >
                          <ShieldOff className="h-3 w-3" />
                          Reset 2FA
                        </button>
                      )}
                      {u.emailVerified ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <UserCheck className="h-3.5 w-3.5" />
                          Email Verified
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] text-amber-700">
                            Code: {u.confirmationCode}
                          </span>
                          <input
                            placeholder="Enter code"
                            value={verifyCodes[u.id] || ''}
                            onChange={(e) =>
                              setVerifyCodes((prev) => ({
                                ...prev,
                                [u.id]: e.target.value,
                              }))
                            }
                            className="w-20 rounded border border-slate-200 px-2 py-1 font-mono text-xs"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await apiRequest('/api/auth/verify-user-email', 'POST', {
                                  userId: u.id,
                                  code: verifyCodes[u.id] || u.confirmationCode,
                                });
                                setNotice(`Email verified for ${u.name}.`);
                              } catch (err) {
                                setNotice(
                                  err instanceof Error ? err.message : 'Failed to verify user email.'
                                );
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Confirm
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          requestSuperAdmin(async (auth) => {
                            try {
                              await apiRequest(
                                `/api/masters/users/${u.id}`,
                                'DELETE',
                                { actor: currentUser.name },
                                auth
                              );
                              setNotice(`Deleted User ID ${u.userId || u.email}.`);
                            } catch (err) {
                              setNotice(
                                err instanceof Error ? err.message : 'Failed to delete user.'
                              );
                            }
                          })
                        }
                        title="Delete User ID"
                        className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    minLength={6}
                    placeholder="Set / reset login password (min 6 chars)"
                    value={passwordDrafts[u.id] || ''}
                    onChange={(e) =>
                      setPasswordDrafts((prev) => ({
                        ...prev,
                        [u.id]: e.target.value,
                      }))
                    }
                    className="flex-1 rounded border border-slate-200 px-2.5 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const nextPass = (passwordDrafts[u.id] || '').trim();
                      if (nextPass.length < 6) {
                        setNotice('Password must be at least 6 characters.');
                        return;
                      }
                      requestSuperAdmin(async (auth) => {
                        try {
                          await apiRequest(
                            '/api/auth/set-user-password',
                            'POST',
                            { targetUserId: u.id, newPassword: nextPass },
                            auth
                          );
                          setPasswordDrafts((prev) => ({ ...prev, [u.id]: '' }));
                          setNotice(`Login password updated for ${u.userId || u.email}.`);
                        } catch (err) {
                          setNotice(
                            err instanceof Error ? err.message : 'Failed to update password.'
                          );
                        }
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                  >
                    <KeyRound className="h-3 w-3" />
                    Set Password
                  </button>
                </div>
              </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Super Admin Fresh Start / Data Wipe Panel */}
      <div className="rounded-xl border border-red-200 bg-red-50/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-red-900">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <h2 className="font-display text-sm font-bold">
                Start Fresh — Delete All Existing User IDs &amp; Operational Data
              </h2>
            </div>
            <p className="text-xs text-red-800/80">
              Clears all staff User IDs, saved passwords, 2FA secrets, inventory sites, clients, bookings, POs, accounts, and HR records. Super Admin sign-in remains active so you can rebuild from scratch.
            </p>
          </div>
          {!confirmFreshReset ? (
            <button
              type="button"
              onClick={() => setConfirmFreshReset(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Delete All Data &amp; Users
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={resettingFresh}
                onClick={() => setConfirmFreshReset(false)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resettingFresh}
                onClick={() => {
                  requestSuperAdmin(async (auth) => {
                    setResettingFresh(true);
                    try {
                      await apiRequest('/api/system/reset-fresh', 'POST', {}, auth);
                      setConfirmFreshReset(false);
                      setNotice('All existing User IDs and operational data have been wiped clean.');
                    } catch (err) {
                      setNotice(
                        err instanceof Error ? err.message : 'Failed to reset database.'
                      );
                    } finally {
                      setResettingFresh(false);
                    }
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {resettingFresh ? 'Wiping...' : 'Confirm Permanent Wipe'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
