export interface IamApiIntegration {
  id: number;
  key: string;
  name: string;
  module: string;
  http_method: string;
  description: string | null;
  expected_schema: Record<string, any> | null;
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
}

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
