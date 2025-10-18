import { listAllEmails, searchEmailIndex } from '../search/emailIndex.js';

export async function listAccounts() {
  try {
    const json = process.env.IMAP_ACCOUNTS_JSON ? JSON.parse(process.env.IMAP_ACCOUNTS_JSON) : [];
    return json.map((a: any) => ({ id: a.id, user: a.auth?.user }));
  } catch {
    return [];
  }
}

export async function listEmails(params: { page: number; size: number }) {
  return listAllEmails(params.page, params.size);
}

export async function searchEmails(params: { q: string; accountId?: string; folder?: string; page: number; size: number }) {
  return searchEmailIndex(params);
}
