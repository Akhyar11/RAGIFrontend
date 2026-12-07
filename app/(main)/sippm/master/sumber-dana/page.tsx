'use client';

import { SimpleMasterCrudPanel } from '@/components/sippm/SimpleMasterCrudPanel';

export default function MasterSumberDanaPage() {
  return (
    <div className="animate-fade-in">
      <SimpleMasterCrudPanel
        resource="sumber-dana"
        entityLabel="Sumber Dana"
        standaloneTitle="Master Sumber Dana SIPPM"
        standaloneDescription="Kelola referensi sumber dana penelitian dan pengabdian masyarakat."
      />
    </div>
  );
}
