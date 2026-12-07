'use client';

import React, { useState } from 'react';
import { Filter, Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { SimpleMasterCrudPanel } from '@/components/sippm/SimpleMasterCrudPanel';
import { useAuth } from '@/hooks/useAuth';

export default function MasterMitraPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('sippm.master.create');

  const [activeTab, setActiveTab] = useState<'tipe' | 'jenis'>('tipe');
  const [tipeFilterSignal, setTipeFilterSignal] = useState(0);
  const [tipeCreateSignal, setTipeCreateSignal] = useState(0);
  const [jenisFilterSignal, setJenisFilterSignal] = useState(0);
  const [jenisCreateSignal, setJenisCreateSignal] = useState(0);

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        title="Master Referensi Mitra"
        description="Kelola master Tipe Mitra dan Jenis Mitra untuk pengajuan proposal penelitian & pengabdian."
        action={
          <div className="flex gap-2">
            <Button
              variant="outline"
              icon={<Filter size={16} />}
              style={{ borderColor: 'var(--module-primary, #0d9488)', color: 'var(--module-primary, #0d9488)' }}
              onClick={() => {
                if (activeTab === 'tipe') setTipeFilterSignal((c) => c + 1);
                else setJenisFilterSignal((c) => c + 1);
              }}
            >
              Filter
            </Button>
            {canCreate && (
              <Button
                icon={<Plus size={16} />}
                onClick={() => {
                  if (activeTab === 'tipe') setTipeCreateSignal((c) => c + 1);
                  else setJenisCreateSignal((c) => c + 1);
                }}
              >
                Tambah {activeTab === 'tipe' ? 'Tipe Mitra' : 'Jenis Mitra'}
              </Button>
            )}
          </div>
        }
      />

      {/* Rounded-top underline tabs */}
      <div className="flex border-b border-slate-200 gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('tipe')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 rounded-t-lg transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'tipe'
              ? 'border-[var(--module-primary,#0d9488)] text-[var(--module-primary,#0d9488)] bg-[var(--module-primary-subtle,rgba(13,148,136,0.08))]'
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100'
          }`}
        >
          Tipe Mitra
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('jenis')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 rounded-t-lg transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'jenis'
              ? 'border-[var(--module-primary,#0d9488)] text-[var(--module-primary,#0d9488)] bg-[var(--module-primary-subtle,rgba(13,148,136,0.08))]'
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100'
          }`}
        >
          Jenis Mitra
        </button>
      </div>

      {activeTab === 'tipe' ? (
        <SimpleMasterCrudPanel
          resource="tipe-mitra"
          entityLabel="Tipe Mitra"
          externalFilterSignal={tipeFilterSignal}
          externalCreateSignal={tipeCreateSignal}
        />
      ) : (
        <SimpleMasterCrudPanel
          resource="jenis-mitra"
          entityLabel="Jenis Mitra"
          externalFilterSignal={jenisFilterSignal}
          externalCreateSignal={jenisCreateSignal}
        />
      )}
    </div>
  );
}
