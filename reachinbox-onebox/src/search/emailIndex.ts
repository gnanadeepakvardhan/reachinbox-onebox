import { esClient } from './esClient.js';
import { EmailDocument, Paginated } from '../types.js';

export const EMAIL_INDEX = 'emails';

export async function ensureEmailIndex(): Promise<void> {
  const exists = await esClient.indices.exists({ index: EMAIL_INDEX });
  if (!exists) {
    await esClient.indices.create({
      index: EMAIL_INDEX,
      mappings: {
        properties: {
          subject: { type: 'text' },
          body: { type: 'text' },
          accountId: { type: 'keyword' },
          folder: { type: 'keyword' },
          date: { type: 'date' },
          aiCategory: { type: 'keyword' },
          indexedAt: { type: 'date' }
        }
      }
    });
  }
}

export async function indexEmail(doc: EmailDocument): Promise<void> {
  await esClient.index({ index: EMAIL_INDEX, id: doc.id, document: doc, refresh: 'wait_for' });
}

export async function updateEmailCategory(id: string, aiCategory: EmailDocument['aiCategory']): Promise<void> {
  await esClient.update({
    index: EMAIL_INDEX,
    id,
    doc: { aiCategory }
  } as any);
}

export async function searchEmailIndex(params: {
  q: string;
  accountId?: string;
  folder?: string;
  page: number;
  size: number;
}): Promise<Paginated<EmailDocument>> {
  const from = (params.page - 1) * params.size;
  const must: any[] = [];
  if (params.q) {
    must.push({ multi_match: { query: params.q, fields: ['subject', 'body'] } });
  }
  const filter: any[] = [];
  if (params.accountId) filter.push({ term: { accountId: params.accountId } });
  if (params.folder) filter.push({ term: { folder: params.folder } });

  const result = await esClient.search<EmailDocument>({
    index: EMAIL_INDEX,
    from,
    size: params.size,
    query: { bool: { must, filter } }
  });

  const items = result.hits.hits.map((h) => ({ id: h._id, ...(h._source as EmailDocument) }));
  const total = typeof result.hits.total === 'number' ? result.hits.total : (result.hits.total as any)?.value ?? 0;

  return { items, page: params.page, size: params.size, total };
}

export async function listAllEmails(page: number, size: number): Promise<Paginated<EmailDocument>> {
  return searchEmailIndex({ q: '', page, size });
}
