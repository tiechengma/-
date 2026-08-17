export type Kind = 'expense' | 'income';

export interface Attachment {
  name: string; // original filename
  mime: string; // media type, e.g. image/jpeg or application/pdf
  data: string; // raw base64 (no "data:" prefix)
}

export interface Location {
  lat: number;
  lng: number;
  address: string;
}

export interface Transaction {
  id: string; // crypto.randomUUID()
  kind: Kind;
  amount: number; // positive; sign implied by kind
  date: string; // ISO 'YYYY-MM-DD'
  merchant: string;
  categoryId: string;
  notes: string;
  createdAt: number; // Date.now()
  source: 'manual' | 'receipt';
  attachment?: Attachment;
  location?: Location;
  rating?: number; // 0.5–5.0, 0.5 steps; absent = unrated
  photos?: Attachment[]; // up to 3 compressed images
}

export interface Category {
  id: string;
  kind: Kind;
  emoji: string;
  name: string; // Chinese label
  nameEn: string; // English label
  isDefault: boolean;
}

export interface ReceiptResult {
  kind: Kind;
  amount: number;
  date: string;
  merchant: string;
  categoryId: string;
  notes: string;
}

/** Pre-fill values handed from the receipt flow to the manual form. */
export interface TransactionDraft {
  kind?: Kind;
  amount?: number;
  date?: string;
  merchant?: string;
  categoryId?: string;
  notes?: string;
  attachment?: Attachment;
  location?: Location;
  rating?: number;
  photos?: Attachment[];
}
