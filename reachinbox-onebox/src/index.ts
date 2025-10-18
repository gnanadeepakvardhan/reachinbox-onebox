import 'dotenv/config';
import express, { Request, Response } from 'express';
import pino from 'pino';
import { ensureEmailIndex } from './search/emailIndex.js';
import { searchEmails, listEmails, listAccounts } from './routes/emailRoutes.js';
import { startImapSync } from './imap/imapService.js';
import { initializeVectorStore } from './ai/ragService.js';
import { suggestReply } from './ai/ragService.js';

const logger = pino({ level: process.env.NODE_ENV === 'production' ? 'info' : 'debug' });
const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static('public'));

app.get('/api/accounts', async (_req: Request, res: Response) => {
  const accounts = await listAccounts();
  res.json({ accounts });
});

app.get('/api/emails', async (req: Request, res: Response) => {
  const page = parseInt(String(req.query.page ?? '1'), 10);
  const size = parseInt(String(req.query.size ?? '20'), 10);
  const result = await listEmails({ page, size });
  res.json(result);
});

app.get('/api/emails/search', async (req: Request, res: Response) => {
  const q = String(req.query.q ?? '');
  const accountId = req.query.account ? String(req.query.account) : undefined;
  const folder = req.query.folder ? String(req.query.folder) : undefined;
  const page = parseInt(String(req.query.page ?? '1'), 10);
  const size = parseInt(String(req.query.size ?? '20'), 10);
  const result = await searchEmails({ q, accountId, folder, page, size });
  res.json(result);
});

app.post('/api/emails/:id/suggest-reply', async (req: Request, res: Response) => {
  try {
    const emailId = req.params.id;
    const { subject, body } = req.body;
    
    if (!subject || !body) {
      return res.status(400).json({ error: 'Subject and body are required' });
    }
    
    const suggestion = await suggestReply(subject, body);
    res.json({ suggestion, emailId });
  } catch (error) {
    logger.error({ error }, 'Failed to generate reply suggestion');
    res.status(500).json({ error: 'Failed to generate reply suggestion' });
  }
});

const port = parseInt(process.env.PORT || '4000', 10);

async function boot() {
  await ensureEmailIndex();
  await initializeVectorStore();
  await startImapSync(logger);
  app.listen(port, () => logger.info({ port }, 'API listening'));
}

boot().catch((err) => {
  logger.error({ err }, 'Fatal boot error');
  process.exit(1);
});
