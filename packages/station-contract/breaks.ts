// Shared by the authenticated station and API. Times are UTC epoch milliseconds.
export interface BreakOrder {
  version: 1;
  id: string;
  revision: number;
  targetPlayId: string;
  title: string;
  approved: true;
  policy: "reviewed-v1";
  format: "pcm-s16le-mono-24000";
  validFrom: number;
  expiresAt: number;
  durationMs: number;
  sha256: string;
}
export type BreakState =
  | "accepted"
  | "started"
  | "completed"
  | "interrupted"
  | "skipped";
export interface BreakReceipt {
  id: string;
  revision: number;
  targetPlayId: string;
  state: BreakState;
  at: number;
  reason?: string;
}
export interface BreakStatus {
  /** The song now playing; a break for it airs in the gap right after it. */
  currentPlayId?: string | null;
  nextPlayId: string | null;
  busy: boolean;
  receipts: BreakReceipt[];
}
