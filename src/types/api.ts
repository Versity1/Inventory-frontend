export interface APIErrorPayload {
  code: string;
  message: string;
  field_errors: Record<string, unknown>;
  request_id: string;
}

export interface AuthUser {
  id: string;
  username: string;
  mfa_enrolled: boolean;
  mfa_verified: boolean;
}

export interface LoginResponse {
  id: string;
  username: string;
  csrf_token: string;
  mfa_verified: boolean;
}

export interface Organization {
  id: string;
  name: string;
  currency: string;
  currency_places: number;
  timezone: string;
  jurisdiction: string;
  tax_registration: string;
}

export interface OrganizationCreateInput {
  name: string;
  currency: string;
  currency_places: number;
  timezone: string;
  jurisdiction: string;
  fiscal_year_start: string;
  allow_self_approval: boolean;
  tax_registration: string;
  address: string;
}

export interface Role {
  id: string;
  name: string;
  permissions: string[];
}

export interface Membership {
  id: string;
  user_id: string;
  username: string;
  role_id: string;
  role: string;
  active: boolean;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  active: boolean;
}

export type PartyKind = 'CUSTOMER' | 'SUPPLIER' | 'BOTH';

export interface Party {
  id: string;
  name: string;
  kind: PartyKind;
  email: string;
  payment_terms_days: number;
  credit_limit_minor: number;
}

export interface Unit {
  id: string;
  code: string;
  name: string;
  dimension: string;
  precision: number;
}

export type ItemType = 'STOCKED' | 'NON_STOCK' | 'SERVICE';

export interface Product {
  id: string;
  sku: string;
  name: string;
  item_type: ItemType;
  base_unit_id: string;
  requires_lot: boolean;
  requires_expiry: boolean;
  reorder_level: string;
  active: boolean;
}

export interface PriceList {
  id: string;
  name: string;
  items: { product_id: string; unit_price: string }[];
}

export type DocumentStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'POSTED' | 'CANCELLED';

export type Disposition = 'SELLABLE' | 'QUARANTINE' | 'DAMAGED';

export interface DocumentLine {
  id: string;
  position: number;
  product_id: string | null;
  description: string;
  quantity: string;
  base_quantity: string;
  unit_price: string;
  unit_id: string | null;
  unit_factor: string;
  account_id: string | null;
  bucket_id: string | null;
  origin_line_id: string | null;
  related_return_id: string | null;
  lot_code: string;
  expiry_date: string | null;
  disposition: Disposition;
  tax_code_id: string | null;
  net_minor: number;
  tax_minor: number;
  gross_minor: number;
  discount_minor: number;
  stock_value_minor: number;
  original_cost_minor: number;
  snapshot: Record<string, unknown>;
}

export interface DocumentRecord {
  id: string;
  kind: string;
  status: DocumentStatus;
  version: number;
  creator_id: string;
  approved_by_id: string | null;
  posted_by_id: string | null;
  draft_reference: string;
  number: string | null;
  business_date: string;
  due_date: string | null;
  occurred_on: string;
  tax_date: string;
  party_id: string | null;
  warehouse_id: string | null;
  destination_id: string | null;
  source_id: string | null;
  reference: string;
  reason: string;
  currency: string;
  currency_places: number;
  price_includes_tax: boolean;
  discount_minor: number;
  net_minor: number;
  tax_minor: number;
  gross_minor: number;
  posted_at: string | null;
  snapshot: Record<string, unknown>;
  lines: DocumentLine[];
}

export interface DocumentLineInput {
  product_id?: string | null;
  description?: string;
  quantity: string;
  unit_price?: string;
  unit_id?: string | null;
  tax_code_id?: string | null;
  account_id?: string | null;
  origin_line_id?: string | null;
  related_return_id?: string | null;
  bucket_id?: string | null;
  lot_code?: string;
  expiry_date?: string | null;
  disposition?: Disposition;
}

export interface DocumentInput {
  business_date: string;
  occurred_on?: string | null;
  tax_date?: string | null;
  due_date?: string | null;
  party_id?: string | null;
  warehouse_id?: string | null;
  destination_id?: string | null;
  source_id?: string | null;
  reference?: string;
  reason?: string;
  price_includes_tax?: boolean;
  discount_minor?: number;
  lines: DocumentLineInput[];
}

export type AccountKind = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';

export interface Account {
  id: string;
  code: string;
  name: string;
  kind: AccountKind;
  control: boolean;
  is_bank: boolean;
  active: boolean;
}

export interface JournalEntryLine {
  account_id: string;
  debit_minor: number;
  credit_minor: number;
  party_id: string | null;
}

export interface JournalEntry {
  id: string;
  source_id: string;
  event_key: string;
  business_date: string;
  closing: boolean;
  lines: JournalEntryLine[];
}

export interface FiscalYear {
  id: string;
  code: string;
  starts_on: string;
  ends_on: string;
  status: string;
}

export interface AccountingPeriod {
  id: string;
  code: string;
  fiscal_year_id: string;
  starts_on: string;
  ends_on: string;
  status: string;
  adjustment: boolean;
}

export interface TaxPeriod {
  id: string;
  code: string;
  starts_on: string;
  ends_on: string;
  status: string;
}

export interface TaxComponent {
  id: string;
  name: string;
  rate: string;
  compound: boolean;
}

export interface TaxRuleVersion {
  id: string;
  tax_code_id: string;
  effective_from: string;
  effective_to: string | null;
  jurisdiction: string;
  authority_source: string;
  recoverable_fraction: string;
  approved: boolean;
  components: TaxComponent[];
}

export interface TaxCode {
  id: string;
  code: string;
  name: string;
  treatment: 'TAXABLE' | 'ZERO' | 'EXEMPT' | 'OUT_OF_SCOPE';
  versions: TaxRuleVersion[];
}

export interface StockBalanceRow {
  bucket_id: string;
  sku: string;
  product_id: string;
  warehouse: string;
  lot: string;
  expires_on: string | null;
  status: string;
  quantity: string;
  reserved: string;
  available: string;
}

export interface ReportEnvelope<T = Record<string, unknown>> {
  organization_id: string;
  currency: string;
  currency_places: number;
  timezone: string;
  as_of: string;
  starts_on?: string;
  date_basis: string;
  posted_only: boolean;
  generated_at: string;
  calculation_version: string;
  historical?: boolean;
  requested_as_of?: string;
  rows: T[];
  [key: string]: unknown;
}

export interface ReportRun {
  id: string;
  kind: string;
  status: string;
  checksum: string;
  error: string;
  expires_at: string;
}

export interface AttachmentStatus {
  id: string;
  status: string;
  checksum: string;
  scan_evidence: Record<string, unknown>;
}

export interface AuditEvent {
  id: string;
  action: string;
  object_id: string;
  actor_id: string | null;
  created_at: string;
  reason: string;
  request_id: string;
  data: Record<string, unknown>;
}

export interface PaginatedResponse<T> {
  total: number;
  items: T[];
}

export interface ItemsResponse<T> {
  items: T[];
}
