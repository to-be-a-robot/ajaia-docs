// API types shared with the client. The client imports from here (or mirrors exactly).
// Dates are ISO strings because that's what JSON carries.

export type Role = 'owner' | 'editor' | 'viewer';
export type ShareRole = Exclude<Role, 'owner'>;

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VERSION_CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_FILE_TYPE'
  | 'FILE_TOO_LARGE'
  | 'IMPORT_FAILED'
  | 'INTERNAL';

export interface ApiError {
  error: { code: ErrorCode; message: string };
}

export interface HealthResponse {
  ok: true;
}

export interface UserDto {
  id: string;
  email: string;
  name: string;
}

/** A row in the doc list. `role` is the caller's role on that doc. */
export interface DocumentSummary {
  id: string;
  title: string;
  updatedAt: string;
  owner: UserDto;
  role: Role;
}

export interface DocumentDto extends DocumentSummary {
  contentHtml: string;
  /** Tracks contentHtml only. Title renames don't change it. */
  version: number;
  createdAt: string;
}

export interface ShareDto {
  user: UserDto;
  role: ShareRole;
  createdAt: string;
}

// Request bodies
export interface LoginRequest {
  email: string;
}
export interface CreateDocumentRequest {
  title?: string;
}
/** `version` is required whenever `contentHtml` is present. */
export interface UpdateDocumentRequest {
  title?: string;
  contentHtml?: string;
  version?: number;
}
export interface UpsertShareRequest {
  email: string;
  role: ShareRole;
}

// Responses
export interface UserResponse {
  user: UserDto;
}
export interface UsersResponse {
  users: UserDto[];
}
export interface DocumentResponse {
  document: DocumentDto;
}
export interface DocumentListResponse {
  owned: DocumentSummary[];
  shared: DocumentSummary[];
}
export interface ShareResponse {
  share: ShareDto;
}
export interface SharesResponse {
  shares: ShareDto[];
}
