import {
  apiGet,
  apiPost,
  apiPut,
  apiRequest,
  downloadProtectedFile,
  ensureCsrfToken,
  setCsrfToken,
} from './client';
import type {
  Account,
  AccountingPeriod,
  AttachmentStatus,
  AuditEvent,
  AuthUser,
  DocumentInput,
  DocumentRecord,
  FiscalYear,
  ItemsResponse,
  JournalEntry,
  LoginResponse,
  Membership,
  Organization,
  OrganizationCreateInput,
  PaginatedResponse,
  Party,
  PriceList,
  Product,
  ReportEnvelope,
  ReportRun,
  Role,
  StockBalanceRow,
  TaxCode,
  TaxPeriod,
  TaxRuleVersion,
  Unit,
  Warehouse,
} from '../types/api';

// Health
export const healthApi = {
  live: () => apiGet<{ status: string; service: string; version: string }>('/health/live'),
  ready: () => apiGet<{ status: string }>('/health/ready'),
};

// Authentication & MFA
export const authApi = {
  csrf: () => ensureCsrfToken(true),
  me: () => apiGet<AuthUser>('/auth/me'),
  login: async (payload: { username: string; password: string; token?: string }) => {
    await ensureCsrfToken();
    const res = await apiPost<LoginResponse>('/auth/login', {
      username: payload.username,
      password: payload.password,
      token: payload.token || '',
    });
    if (res.csrf_token) {
      setCsrfToken(res.csrf_token);
    }
    return res;
  },
  logout: async () => {
    const res = await apiPost<{ signed_out: boolean }>('/auth/logout', {});
    setCsrfToken(null);
    return res;
  },
  enrollMfa: () => apiPost<{ device_id: number; provisioning_uri: string }>('/auth/mfa/enroll', {}),
  confirmMfa: (token: string) => apiPost<{ enrolled: boolean }>('/auth/mfa/confirm', { token }),
  challengeMfa: (token: string) => apiPost<{ verified: boolean }>('/auth/mfa/challenge', { token }),
  recoveryTokens: () => apiPost<{ recovery_tokens: string[] }>('/auth/mfa/recovery-tokens', {}),
  removeMfa: (payload: { password: string; token: string }) =>
    apiPost<{ removed: boolean; signed_out: boolean }>('/auth/mfa/remove', payload),
  requestPasswordReset: (email: string) =>
    apiPost<{ accepted: boolean }>('/auth/password-reset', { email }),
  confirmPasswordReset: (payload: { uid: string; token: string; new_password: string }) =>
    apiPost<{ password_changed: boolean }>('/auth/password-reset/confirm', payload),
};

// Organizations & Governance
export const orgsApi = {
  list: () => apiGet<ItemsResponse<Organization>>('/orgs'),
  get: (orgId: string) => apiGet<Organization>(`/orgs/${orgId}`),
  create: (payload: OrganizationCreateInput) => apiPost<Organization>('/orgs', payload),
  roles: (orgId: string) => apiGet<ItemsResponse<Role>>(`/orgs/${orgId}/roles`),
  createRole: (orgId: string, payload: { name: string; permissions: string[] }) =>
    apiPost<{ id: string; name: string }>(`/orgs/${orgId}/roles`, payload),
  memberships: (orgId: string) => apiGet<ItemsResponse<Membership>>(`/orgs/${orgId}/memberships`),
  setMembership: (
    orgId: string,
    payload: { user_id: string; role_id: string; warehouse_ids: string[]; active: boolean }
  ) => apiPost<{ id: string; active: boolean }>(`/orgs/${orgId}/memberships`, payload),
  createUser: (orgId: string, payload: { username: string; password: string; email?: string }) =>
    apiPost<{ id: string; username: string }>(`/orgs/${orgId}/users`, payload),
  warehouses: (orgId: string) => apiGet<ItemsResponse<Warehouse>>(`/orgs/${orgId}/warehouses`),
  createWarehouse: (orgId: string, payload: { code: string; name: string; branch_id?: string | null }) =>
    apiPost<{ id: string; code: string; name: string }>(`/orgs/${orgId}/warehouses`, payload),
  createBranch: (orgId: string, payload: { code: string; name: string }) =>
    apiPost<{ id: string; code: string; name: string }>(`/orgs/${orgId}/branches`, payload),
  parties: (orgId: string, limit = 100, offset = 0) =>
    apiGet<PaginatedResponse<Party>>(`/orgs/${orgId}/parties?limit=${limit}&offset=${offset}`),
  createParty: (
    orgId: string,
    payload: {
      name: string;
      kind: 'CUSTOMER' | 'SUPPLIER' | 'BOTH';
      email?: string;
      address?: string;
      tax_registration?: string;
      payment_terms_days?: number;
      credit_limit_minor?: number;
    }
  ) => apiPost<{ id: string; name: string; kind: string }>(`/orgs/${orgId}/parties`, payload),
  updateApprovalPolicy: (
    orgId: string,
    action: 'document' | 'tax',
    payload: { allow_self_approval: boolean; reason: string }
  ) =>
    apiPut<{ id: string; version: number; allow_self_approval: boolean }>(
      `/orgs/${orgId}/approval-policies/${action}`,
      payload
    ),
  updateCostingPolicy: (
    orgId: string,
    payload: { variance_approved: boolean; allow_impairment_reversal: boolean; reason: string }
  ) =>
    apiPut<{ id: string; version: number; variance_approved: boolean }>(
      `/orgs/${orgId}/costing-policy`,
      payload
    ),
};

// Catalog
export const catalogApi = {
  units: (orgId: string) => apiGet<ItemsResponse<Unit>>(`/orgs/${orgId}/units`),
  createUnit: (
    orgId: string,
    payload: { code: string; name: string; dimension?: string; precision?: number }
  ) => apiPost<{ id: string; code: string }>(`/orgs/${orgId}/units`, payload),
  products: (orgId: string, params?: { search?: string; limit?: number; offset?: number }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    q.set('limit', String(params?.limit ?? 50));
    q.set('offset', String(params?.offset ?? 0));
    return apiGet<PaginatedResponse<Product>>(`/orgs/${orgId}/products?${q.toString()}`);
  },
  getProduct: (orgId: string, productId: string) =>
    apiGet<Product>(`/orgs/${orgId}/products/${productId}`),
  createProduct: (
    orgId: string,
    payload: {
      sku: string;
      name: string;
      item_type: 'STOCKED' | 'NON_STOCK' | 'SERVICE';
      base_unit_id: string;
      category_id?: string | null;
      requires_lot?: boolean;
      requires_expiry?: boolean;
      reorder_level?: string;
    }
  ) => apiPost<Product>(`/orgs/${orgId}/products`, payload),
  archiveProduct: (orgId: string, productId: string) =>
    apiPost<Product>(`/orgs/${orgId}/products/${productId}/archive`, {}),
  addConversion: (orgId: string, productId: string, payload: { unit_id: string; factor: string }) =>
    apiPost<{ id: string; factor: string }>(`/orgs/${orgId}/products/${productId}/conversions`, payload),
  addBarcode: (orgId: string, productId: string, payload: { code: string }) =>
    apiPost<{ id: string; code: string }>(`/orgs/${orgId}/products/${productId}/barcodes`, payload),
  createCategory: (orgId: string, payload: { name: string }) =>
    apiPost<{ id: string; name: string }>(`/orgs/${orgId}/categories`, payload),
  priceLists: (orgId: string) => apiGet<ItemsResponse<PriceList>>(`/orgs/${orgId}/price-lists`),
  createPriceList: (
    orgId: string,
    payload: { name: string; items: { product_id: string; unit_price: string }[] }
  ) => apiPost<{ id: string; name: string }>(`/orgs/${orgId}/price-lists`, payload),
};

// Documents & Lifecycle
export const documentsApi = {
  list: (
    orgId: string,
    params?: { kind?: string; status?: string; limit?: number; offset?: number }
  ) => {
    const q = new URLSearchParams();
    if (params?.kind) q.set('kind', params.kind);
    if (params?.status) q.set('status', params.status);
    q.set('limit', String(params?.limit ?? 50));
    q.set('offset', String(params?.offset ?? 0));
    return apiGet<PaginatedResponse<DocumentRecord>>(`/orgs/${orgId}/documents?${q.toString()}`);
  },
  get: async (orgId: string, docId: string) => {
    const res = await apiRequest<DocumentRecord>(`/orgs/${orgId}/documents/${docId}`);
    return res.data;
  },
  createResource: (orgId: string, resource: string, payload: DocumentInput, idempotencyKey?: string) =>
    apiPost<DocumentRecord>(`/orgs/${orgId}/${resource}`, payload, { idempotencyKey }),
  replace: (
    orgId: string,
    docId: string,
    version: number,
    payload: DocumentInput,
    idempotencyKey?: string
  ) =>
    apiPut<DocumentRecord>(`/orgs/${orgId}/documents/${docId}`, payload, {
      ifMatchVersion: version,
      idempotencyKey,
    }),
  action: (
    orgId: string,
    docId: string,
    version: number,
    action: 'submit' | 'approve' | 'cancel',
    reason: string,
    idempotencyKey?: string
  ) =>
    apiPost<DocumentRecord>(
      `/orgs/${orgId}/documents/${docId}/actions`,
      { action, reason },
      { ifMatchVersion: version, idempotencyKey }
    ),
  post: (orgId: string, docId: string, idempotencyKey?: string) =>
    apiPost<Record<string, unknown>>(`/orgs/${orgId}/documents/${docId}/post`, {}, { idempotencyKey }),
  downloadPdf: (orgId: string, docId: string, numberOrId: string) =>
    downloadProtectedFile(`/orgs/${orgId}/documents/${docId}/pdf`, `${numberOrId}.pdf`),
  uploadAttachment: (orgId: string, docId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest<{ id: string; status: string }>(`/orgs/${orgId}/documents/${docId}/attachments`, {
      method: 'POST',
      formData,
    }).then((r) => r.data);
  },
  attachmentStatus: (orgId: string, attachmentId: string) =>
    apiGet<AttachmentStatus>(`/orgs/${orgId}/attachments/${attachmentId}`),
  downloadAttachment: (orgId: string, attachmentId: string, fallbackName: string) =>
    downloadProtectedFile(`/orgs/${orgId}/attachments/${attachmentId}/download`, fallbackName),
};

// Inventory
export const inventoryApi = {
  balances: (orgId: string) => apiGet<ReportEnvelope<StockBalanceRow>>(`/orgs/${orgId}/stock/balances`),
  reserve: (
    orgId: string,
    payload: { order_line_id: string; bucket_id: string; quantity: string; expires_at: string }
  ) =>
    apiPost<{ id: string; quantity: string; remaining: string; expires_at: string }>(
      `/orgs/${orgId}/stock/reservations`,
      payload
    ),
  releaseReservation: (orgId: string, reservationId: string) =>
    apiPost<{ id: string; remaining: string }>(
      `/orgs/${orgId}/stock/reservations/${reservationId}/release`,
      {}
    ),
};

// Accounting & Settlements
export const accountingApi = {
  accounts: (orgId: string) => apiGet<ItemsResponse<Account>>(`/orgs/${orgId}/accounts`),
  createAccount: (
    orgId: string,
    payload: { code: string; name: string; kind: Account['kind']; is_bank?: boolean }
  ) => apiPost<{ id: string; code: string }>(`/orgs/${orgId}/accounts`, payload),
  journals: (orgId: string, limit = 50, offset = 0) =>
    apiGet<PaginatedResponse<JournalEntry>>(
      `/orgs/${orgId}/journals?limit=${limit}&offset=${offset}`
    ),
  createJournalDraft: (
    orgId: string,
    payload: {
      business_date: string;
      reason: string;
      lines: { account_id: string; debit_minor: number; credit_minor: number; party_id?: string | null }[];
    }
  ) => apiPost<DocumentRecord>(`/orgs/${orgId}/journal-drafts`, payload),
  createOpeningJournal: (
    orgId: string,
    payload: {
      business_date: string;
      reason: string;
      lines: { account_id: string; debit_minor: number; credit_minor: number; party_id?: string | null }[];
    }
  ) => apiPost<DocumentRecord>(`/orgs/${orgId}/opening-journals`, payload),
  createOpeningItem: (
    orgId: string,
    payload: {
      kind: 'OPENING_AR' | 'OPENING_AP';
      party_id: string;
      business_date: string;
      due_date: string;
      amount_minor: number;
      reference: string;
      reason: string;
    }
  ) => apiPost<DocumentRecord>(`/orgs/${orgId}/opening-items`, payload),
  createPayment: (
    orgId: string,
    payload: {
      party_id: string;
      bank_account_id: string;
      business_date: string;
      direction: 'RECEIPT' | 'PAYOUT';
      purpose: 'SETTLEMENT' | 'REFUND';
      unapplied_classification: 'NONE' | 'REFUNDABLE_SECURITY_DEPOSIT';
      amount_minor: number;
      reference?: string;
      reason: string;
      allocations: { invoice_id: string; amount_minor: number }[];
    }
  ) => apiPost<DocumentRecord>(`/orgs/${orgId}/payments`, payload),
  allocatePayment: (
    orgId: string,
    docId: string,
    payload: {
      business_date: string;
      reason: string;
      allocations: { invoice_id: string; amount_minor: number }[];
    }
  ) => apiPost<DocumentRecord>(`/orgs/${orgId}/payments/${docId}/allocate`, payload),
  reversePayment: (
    orgId: string,
    docId: string,
    payload: { business_date: string; reason: string }
  ) => apiPost<DocumentRecord>(`/orgs/${orgId}/payments/${docId}/reverse`, payload),
  fiscalYears: (orgId: string) => apiGet<ItemsResponse<FiscalYear>>(`/orgs/${orgId}/fiscal-years`),
  createFiscalYear: (orgId: string, starts_on: string) =>
    apiPost<{ id: string; code: string }>(`/orgs/${orgId}/fiscal-years`, { starts_on }),
  periods: (orgId: string) => apiGet<ItemsResponse<AccountingPeriod>>(`/orgs/${orgId}/periods`),
  prepareClose: (
    orgId: string,
    targetType: 'periods' | 'fiscal-years' | 'tax-periods',
    action: 'close' | 'reopen',
    targetId: string,
    reason: string
  ) =>
    apiPost<DocumentRecord & { approval_required?: boolean }>(
      `/orgs/${orgId}/${targetType}/${targetId}/${action}`,
      { reason }
    ),
  importBankStatement: (
    orgId: string,
    payload: {
      bank_account_id: string;
      import_key: string;
      lines: { line_key: string; business_date: string; amount_minor: number; reference?: string }[];
    }
  ) => apiPost<{ statement_line_ids: string[]; count: number }>(`/orgs/${orgId}/bank-statements/import`, payload),
  matchBankStatement: (
    orgId: string,
    lineId: string,
    payload: { payment_document_id: string; reason: string }
  ) => apiPost<{ id: string; matched: boolean }>(`/orgs/${orgId}/bank-statements/${lineId}/match`, payload),
  importOpeningBalances: (
    orgId: string,
    payload: {
      batch_id: string;
      dry_run: boolean;
      entries: { kind: 'STOCK' | 'AR' | 'AP' | 'JOURNAL'; data: Record<string, unknown> }[];
    },
    idempotencyKey?: string
  ) =>
    apiPost<Record<string, unknown>>(`/orgs/${orgId}/imports/opening-balances`, payload, {
      idempotencyKey,
    }),
};

// Taxation
export const taxApi = {
  codes: (orgId: string) => apiGet<ItemsResponse<TaxCode>>(`/orgs/${orgId}/tax-codes`),
  createCode: (
    orgId: string,
    payload: { code: string; name: string; treatment: TaxCode['treatment'] }
  ) => apiPost<{ id: string; code: string }>(`/orgs/${orgId}/tax-codes`, payload),
  createRule: (
    orgId: string,
    codeId: string,
    payload: {
      effective_from: string;
      effective_to?: string | null;
      jurisdiction: string;
      authority_source: string;
      recoverable_fraction: string;
      components: { name: string; rate: string; compound?: boolean }[];
    }
  ) => apiPost<TaxRuleVersion>(`/orgs/${orgId}/tax-codes/${codeId}/rules`, payload),
  approveRule: (orgId: string, ruleId: string, reason: string) =>
    apiPost<TaxRuleVersion>(`/orgs/${orgId}/tax-rules/${ruleId}/approve`, { reason }),
  prepareNigeriaDefaults: (orgId: string, reason: string) =>
    apiPost<{
      rules: TaxRuleVersion[];
      approval_required: boolean;
      coverage: string;
      classification: string;
    }>(`/orgs/${orgId}/tax-defaults/nigeria`, { reason }),
  periods: (orgId: string) => apiGet<ItemsResponse<TaxPeriod>>(`/orgs/${orgId}/tax-periods`),
};

// Reports & Audit
export const reportsApi = {
  get: (orgId: string, kind: string, asOf: string, startsOn?: string) => {
    const q = new URLSearchParams({ as_of: asOf });
    if (startsOn) q.set('starts_on', startsOn);
    return apiGet<ReportEnvelope>(`/orgs/${orgId}/reports/${kind}?${q.toString()}`);
  },
  requestExport: (
    orgId: string,
    payload: { kind: string; as_of: string; starts_on?: string | null; format: 'csv' | 'pdf' | 'evidence' }
  ) => apiPost<{ id: string; status: string; expires_at: string }>(`/orgs/${orgId}/report-runs`, payload),
  exportStatus: (orgId: string, runId: string) =>
    apiGet<ReportRun>(`/orgs/${orgId}/report-runs/${runId}`),
  downloadExport: (orgId: string, runId: string, kind: string, format: string) =>
    downloadProtectedFile(
      `/orgs/${orgId}/report-runs/${runId}/download`,
      `${kind}-${runId}.${format === 'evidence' ? 'zip' : format}`
    ),
  auditEvents: (orgId: string, limit = 50, offset = 0) =>
    apiGet<PaginatedResponse<AuditEvent>>(
      `/orgs/${orgId}/audit-events?limit=${limit}&offset=${offset}`
    ),
};
