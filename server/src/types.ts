// API types shared with the client. The client imports from here (or mirrors exactly).

export type Role = 'owner' | 'editor' | 'viewer';
export type ShareRole = Exclude<Role, 'owner'>;

export interface ApiError {
  error: { code: string; message: string };
}

export interface HealthResponse {
  ok: true;
}
