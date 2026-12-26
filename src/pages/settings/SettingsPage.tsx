import React, { useState } from 'react';
import { Save, Download, Upload, RotateCcw, ShieldAlert } from 'lucide-react';
import { useStoneWorksStore } from '@/store/useStoneWorksStore';
import { can } from '@/lib/permissions';
import { exportJsonBackup } from '@/lib/exports';
import { Button } from '@/components/common/ui';
import { ConfirmDialog, Field, inputClass, PageHeader } from '@/components/common/overlays';

export const SettingsPage: React.FC = () => {
  const { db, updateSettings, restoreDatabaseFromJson, resetDemoData, pushToast } =
    useStoneWorksStore();
  const canConfig = can(db.activeRole, 'settings', 'configure');

  const [businessName, setBusinessName] = useState(db.settings.businessName);
  const [phone, setPhone] = useState(db.settings.phone);
  const [email, setEmail] = useState(db.settings.email);
  const [address, setAddress] = useState(db.settings.address);
  const [city, setCity] = useState(db.settings.city);
  const [defaultLabour, setDefaultLabour] = useState(String(db.settings.defaultLabourRatePerSqFt));
  const [wasteWarn, setWasteWarn] = useState(String(db.settings.maxWasteWarningPercent));
  const [requireApprove, setRequireApprove] = useState(db.settings.requireEstimateApproval);
  const [requireQc, setRequireQc] = useState(db.settings.requireQcBeforeDispatch);
  const [defaultAreaUnit, setDefaultAreaUnit] = useState(db.settings.defaultAreaUnit);
  const [theme, setTheme] = useState(db.settings.theme);

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const handleSave = () => {
    updateSettings({
      businessName: businessName.trim() || 'LEO StoneWorks',
      phone,
      email,
      address,
      city,
      defaultLabourRatePerSqFt: Math.max(0, Number(defaultLabour) || 0),
      maxWasteWarningPercent: Math.max(1, Number(wasteWarn) || 12),
      requireEstimateApproval: requireApprove,
      requireQcBeforeDispatch: requireQc,
      defaultAreaUnit,
      theme,
    });
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = restoreDatabaseFromJson(text);
    if (!res.ok) {
      pushToast({
        title: 'Restore rejected (existing data preserved)',
        description: res.error,
        variant: 'error',
      });
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader
        title="Settings & Data Management"
        subtitle="Business profile, workflow rules, theme preferences, JSON backup/restore and demo reset."
        actions={
          canConfig && (
            <Button size="sm" onClick={handleSave}>
              <Save className="h-3.5 w-3.5" /> Save Settings
            </Button>
          )
        }
      />

      {!canConfig && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          Switch to the <strong>Showroom / Factory Owner</strong> role in the header profile menu to edit configuration or reset demo data.
        </div>
      )}

      {/* Business Profile */}
      <div className="rounded-xl border border-sandstone-200 bg-white p-5 space-y-4 dark:border-graphite-800 dark:bg-graphite-900">
        <h3 className="text-sm font-semibold">Business Profile &amp; Print Header</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Business Name">
            <input value={businessName} disabled={!canConfig} onChange={(e) => setBusinessName(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Phone (Demo)">
            <input value={phone} disabled={!canConfig} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Email (Demo)">
            <input value={email} disabled={!canConfig} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          </Field>
          <Field label="City">
            <input value={city} disabled={!canConfig} onChange={(e) => setCity(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Address" className="sm:col-span-2">
            <input value={address} disabled={!canConfig} onChange={(e) => setAddress(e.target.value)} className={inputClass} />
          </Field>
        </div>
      </div>

      {/* Rules & Appearance */}
      <div className="rounded-xl border border-sandstone-200 bg-white p-5 space-y-4 dark:border-graphite-800 dark:bg-graphite-900">
        <h3 className="text-sm font-semibold">Operational Rules, Units &amp; Appearance</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Default Labour Rate (INR / sq.ft)">
            <input type="number" min="0" disabled={!canConfig} value={defaultLabour} onChange={(e) => setDefaultLabour(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Wastage Warning Threshold (%)">
            <input type="number" min="1" max="90" disabled={!canConfig} value={wasteWarn} onChange={(e) => setWasteWarn(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Default Area Display Unit">
            <select
              value={defaultAreaUnit}
              disabled={!canConfig}
              onChange={(e) => setDefaultAreaUnit(e.target.value as 'sqft' | 'sqm')}
              className={inputClass}
            >
              <option value="sqft">Square Feet (sq.ft)</option>
              <option value="sqm">Square Metres (sq.m)</option>
            </select>
          </Field>
          <Field label="Theme Appearance">
            <select
              value={theme}
              disabled={!canConfig}
              onChange={(e) => setTheme(e.target.value as 'light' | 'dark')}
              className={inputClass}
            >
              <option value="light">Light (Sandstone &amp; Bronze)</option>
              <option value="dark">Dark (Graphite &amp; Bronze)</option>
            </select>
          </Field>
        </div>
        <div className="space-y-2 pt-1 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canConfig}
              checked={requireApprove}
              onChange={(e) => setRequireApprove(e.target.checked)}
              className="accent-bronze-600"
            />
            Require estimate approval before converting to workshop job
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canConfig}
              checked={requireQc}
              onChange={(e) => setRequireQc(e.target.checked)}
              className="accent-bronze-600"
            />
            Require Accepted or Partial Release QC label before marking dispatched/delivered
          </label>
        </div>
      </div>

      {/* Local Data Backup / Restore / Reset */}
      <div className="rounded-xl border border-sandstone-200 bg-white p-5 space-y-4 dark:border-graphite-800 dark:bg-graphite-900">
        <div>
          <h3 className="text-sm font-semibold">Local Browser Storage &amp; Backups</h3>
          <p className="text-xs text-graphite-500 mt-0.5">
            All records persist locally in <code>localStorage</code> under key <code>leo_stoneworks_db_v1</code>. No external server or database is used.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              exportJsonBackup(`leo-stoneworks-backup-${new Date().toISOString().slice(0, 10)}.json`, db);
              pushToast({ title: 'JSON backup downloaded', variant: 'success' });
            }}
          >
            <Download className="h-3.5 w-3.5" /> Export JSON Backup
          </Button>
          {canConfig && (
            <label className="inline-flex h-8 items-center gap-1.5 rounded-md border border-sandstone-300 bg-white px-2.5 text-xs font-medium text-graphite-800 hover:bg-sandstone-100 cursor-pointer dark:border-graphite-700 dark:bg-graphite-900 dark:text-sandstone-100">
              <Upload className="h-3.5 w-3.5" /> Restore JSON Backup
              <input type="file" accept=".json" onChange={handleRestoreFile} className="hidden" />
            </label>
          )}
          {canConfig && (
            <Button variant="danger" size="sm" onClick={() => setResetConfirmOpen(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
            </Button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={resetDemoData}
        title="Reset all demo data?"
        description="This will overwrite all local changes in your browser and restore the original interconnected Tamil Nadu sample dataset. Export a JSON backup first if you want to keep your changes."
        confirmLabel="Reset Demo Data"
        danger
      />
    </div>
  );
};
