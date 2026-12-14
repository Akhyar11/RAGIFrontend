export interface IamApiIntegration {
  id: number;
  key: string;
  name: string;
  module: string;
  http_method: string;
  description: string | null;
  expected_schema: Record<string, any> | null;
  /** Prompt serah-terima untuk tim sistem sumber (diisi seeder); null bila belum ada. */
  source_prompt?: string | null;
  display_module?: string | null;
  source_type: 'pddikti' | 'custom_api' | 'sister';
  supported_sources: Array<'pddikti' | 'custom_api' | 'sister'>;
  source_schemas: Partial<Record<'pddikti' | 'custom_api' | 'sister', Record<string, unknown>>>;
  url_api: string | null;
  token_configured: boolean;
  auth_type: 'bearer' | 'header_key';
  is_active: boolean;
  last_synced_at: string | null;
  last_status: 'success' | 'failed' | 'processing' | null;
  created_at: string;
  updated_at: string;
}

export interface UpdateApiIntegrationPayload {
  source_type: 'pddikti' | 'custom_api' | 'sister';
  url_api: string | null;
  token?: string | null;
  sister_id_pengguna?: string | null;
  sister_username?: string | null;
  sister_password?: string | null;
  auth_type: 'bearer' | 'header_key';
  is_active: boolean;
}

export interface TestApiIntegrationPayload {
  source_type?: 'pddikti' | 'custom_api' | 'sister';
  url_api?: string | null;
  token?: string | null;
  sister_id_pengguna?: string | null;
  sister_username?: string | null;
  sister_password?: string | null;
  auth_type?: 'bearer' | 'header_key';
}

export interface TestApiIntegrationResult {
  http_status: number;
  is_success: boolean;
  duration_ms: number;
  headers: Record<string, any>;
  response_sample: any;
  expected_schema: any;
  field_check?: FieldCheckResult | null;
}

export interface FieldCheckResult {
  status: 'cocok' | 'sebagian' | 'tidak_cocok' | 'tidak_ada_data';
  rows_checked: number;
  expected_fields: string[];
  required_fields: string[];
  matched_fields: string[];
  missing_required: string[];
  missing_optional: string[];
  extra_fields: string[];
  type_mismatches: { field: string; expected: string; actual: string }[];
  message: string;
}

/** Label & warna badge status kecocokan field (closed-set dari backend ApiIntegrationFieldChecker). */
export const FIELD_CHECK_STATUS_LABELS: Record<FieldCheckResult['status'], string> = {
  cocok: 'Cocok',
  sebagian: 'Sebagian Cocok',
  tidak_cocok: 'Tidak Cocok',
  tidak_ada_data: 'Belum Ada Data',
};

export const FIELD_CHECK_STATUS_VARIANTS: Record<FieldCheckResult['status'], 'success' | 'warning' | 'danger' | 'gray'> = {
  cocok: 'success',
  sebagian: 'warning',
  tidak_cocok: 'danger',
  tidak_ada_data: 'gray',
};

export interface ApiIntegrationPrerequisite {
  key: string;
  name: string;
  required: boolean;
  ready: boolean;
  running: boolean;
  data_count: number;
  last_status: string | null;
  last_synced_at: string | null;
}

export type PrerequisiteState = 'ready' | 'running' | 'missing' | 'recommended';

/** Label & warna badge status prasyarat sync (diturunkan dari flag backend). */
export const PREREQUISITE_STATE_LABELS: Record<PrerequisiteState, string> = {
  ready: 'Siap',
  running: 'Sedang Berjalan',
  missing: 'Wajib Sync',
  recommended: 'Disarankan',
};

export const PREREQUISITE_STATE_VARIANTS: Record<PrerequisiteState, 'success' | 'warning' | 'danger' | 'gray'> = {
  ready: 'success',
  running: 'warning',
  missing: 'danger',
  recommended: 'gray',
};

export interface ApiIntegrationSyncResult {
  preview?: boolean;
  read_only?: boolean;
  read_count?: number;
  source_total?: number;
  created?: number;
  updated?: number;
  unchanged?: number;
  unmatched_or_conflicted?: number;
  simpeg_unlinked_count?: number;
  sso_created?: number;
  sso_updated?: number;
  sso_linked?: number;
  sso_skipped?: number;
  sso_inactive?: number;
  sso_note?: string | null;
  sso_skipped_items?: Array<{
    source_id: string | number | null;
    item_ref?: string | null;
    reason: string;
  }>;
  synced?: number;
  skipped?: number;
  failed?: number;
  pages?: number;
  assignment_source_total?: number;
  distributions_created?: number;
  distributions_updated?: number;
  assignments_synced?: number;
  assignment_skipped?: number;
  assignment_skipped_items?: Array<{
    source_id: string | number | null;
    item_ref?: string | null;
    row: number;
    reason: string;
  }>;
  skipped_items?: Array<{
    source_id: string | number | null;
    kode_prodi?: string | null;
    item_ref?: string | null;
    row: number;
    reason: string;
  }>;
}

export interface ApiIntegrationProgress {
  progress_id: string;
  integration_id: number;
  status: 'queued' | 'running' | 'completed' | 'failed';
  phase: 'queued' | 'starting' | 'reading' | 'assignments' | 'accounts' | 'preparing' | 'biodata' | 'saving' | 'completed' | 'failed';
  progress: number;
  processed: number;
  total: number | null;
  work_processed?: number;
  work_total?: number | null;
  phase_processed?: number;
  phase_total?: number | null;
  message: string;
  started_at: string;
  finished_at?: string | null;
  result?: ApiIntegrationSyncResult;
}
