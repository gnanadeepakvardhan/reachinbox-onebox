import { ImapFlow, ImapFlowOptions } from 'imapflow';
import pino from 'pino';
import { indexEmail } from '../search/emailIndex.js';
import { EmailDocument } from '../types.js';
import { categorizeEmail } from '../ai/categorization.js';
import { triggerInterestedNotifications } from '../webhooks/notifications.js';

type AccountCfg = {
  id: string;
  host: string;
  port: number;
  secure: boolean;
  auth: { user: string; pass: string };
};

function parseAccounts(): AccountCfg[] {
  try {
    const raw = process.env.IMAP_ACCOUNTS_JSON || '[]';
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function syncMailbox(client: ImapFlow, account: AccountCfg, logger: pino.Logger) {
  await client.mailboxOpen('INBOX');

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  for await (const msg of client.fetch({ since }, { envelope: true, bodyStructure: true, source: true })) {
    const body = extractTextFromMessage(msg.source);
    const doc: EmailDocument = {
      id: `${account.id}:${msg.uid}`,
      accountId: account.id,
      folder: 'INBOX',
      subject: msg.envelope?.subject || '',
      body,
      from: msg.envelope?.from?.map((a: any) => a.address).join(',') || '',
      to: (msg.envelope?.to || []).map((a: any) => a.address),
      date: (msg.envelope?.date || new Date()).toISOString(),
      aiCategory: 'Uncategorized',
      indexedAt: new Date().toISOString()
    };
    
    // Index email first
    await indexEmail(doc);
    
    // Then categorize with AI
    try {
      const category = await categorizeEmail(doc.subject, doc.body);
      doc.aiCategory = category;
      
      // Update the document with AI category
      await indexEmail(doc);
      
      // Trigger notifications if interested
      if (category === 'Interested') {
        await triggerInterestedNotifications(doc);
      }
      
      logger.info({ uid: msg.uid, account: account.id, category }, 'Email categorized');
    } catch (error) {
      logger.error({ error, uid: msg.uid, account: account.id }, 'AI categorization failed');
    }
  }

  client.on('exists', async () => {
    // new mail arrived
    const lock = await client.getMailboxLock('INBOX');
    try {
      const uid = client.mailbox.exists; // latest UID
      for await (const msg of client.fetch({ uid }, { envelope: true, source: true })) {
        const body = extractTextFromMessage(msg.source);
        const doc: EmailDocument = {
          id: `${account.id}:${msg.uid}`,
          accountId: account.id,
          folder: 'INBOX',
          subject: msg.envelope?.subject || '',
          body,
          from: msg.envelope?.from?.map((a: any) => a.address).join(',') || '',
          to: (msg.envelope?.to || []).map((a: any) => a.address),
          date: (msg.envelope?.date || new Date()).toISOString(),
          aiCategory: 'Uncategorized',
          indexedAt: new Date().toISOString()
        };
        
        // Index email first
        await indexEmail(doc);
        
        // Then categorize with AI
        try {
          const category = await categorizeEmail(doc.subject, doc.body);
          doc.aiCategory = category;
          
          // Update the document with AI category
          await indexEmail(doc);
          
          // Trigger notifications if interested
          if (category === 'Interested') {
            await triggerInterestedNotifications(doc);
          }
          
          logger.info({ uid, account: account.id, category }, 'New email categorized');
        } catch (error) {
          logger.error({ error, uid, account: account.id }, 'AI categorization failed');
        }
      }
    } finally {
      lock.release();
    }
  });
}

export async function startImapSync(logger: pino.Logger) {
  const accounts = parseAccounts();
  if (!accounts.length) {
    logger.warn('No IMAP accounts configured');
    return;
  }

  await Promise.all(
    accounts.map(async (account) => {
      const opts: ImapFlowOptions = {
        host: account.host,
        port: account.port,
        secure: account.secure,
        auth: account.auth,
        logger: false
      };
      const client = new ImapFlow(opts);

      client.on('error', (err: any) => logger.error({ err, account: account.id }, 'IMAP error'));
      client.on('close', () => logger.warn({ account: account.id }, 'IMAP connection closed'));

      await client.connect();
      logger.info({ account: account.id }, 'IMAP connected');
      await syncMailbox(client, account, logger);

      // keepalive: IDLE re-issue every 29 minutes
      setInterval(async () => {
        try {
          await client.idle();
        } catch (e) {
          logger.warn({ e, account: account.id }, 'Idle refresh failed');
        }
      }, 29 * 60 * 1000);

      // enter idle immediately
      try { await client.idle(); } catch {}
    })
  );
}

function extractTextFromMessage(source: Buffer | Uint8Array): string {
  try {
    const message = source.toString();
    
    // Simple email parsing - look for plain text content
    const lines = message.split('\n');
    let inBody = false;
    let body = '';
    
    for (const line of lines) {
      if (line.trim() === '') {
        inBody = true;
        continue;
      }
      
      if (inBody) {
        // Skip quoted content and signatures
        if (line.startsWith('>') || line.startsWith('--') || line.startsWith('__')) {
          continue;
        }
        body += line + '\n';
      }
    }
    
    // Clean up the body text
    return body.trim().replace(/\n+/g, ' ').substring(0, 5000); // Limit to 5000 chars
  } catch (error) {
    return 'Error extracting email content';
  }
}
