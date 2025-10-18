export type AICategory =
  | 'Interested'
  | 'Meeting Booked'
  | 'Not Interested'
  | 'Spam'
  | 'Out of Office'
  | 'Uncategorized';

export interface EmailDocument {
  id: string;
  accountId: string;
  folder: string;
  subject: string;
  body: string;
  from: string;
  to: string[];
  date: string; // ISO string for ES
  aiCategory: AICategory;
  indexedAt: string; // ISO
}

export interface Paginated<T> {
  items: T[];
  page: number;
  size: number;
  total: number;
}
