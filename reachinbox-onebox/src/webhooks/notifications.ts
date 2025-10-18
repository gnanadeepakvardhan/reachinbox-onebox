import { EmailDocument } from '../types.js';

export async function triggerInterestedNotifications(email: EmailDocument): Promise<void> {
  try {
    // Send Slack notification
    await sendSlackNotification(email);
    
    // Send webhook notification
    await sendWebhookNotification(email);
    
    console.log(`Notifications sent for interested email: ${email.id}`);
  } catch (error) {
    console.error('Failed to send notifications:', error);
  }
}

async function sendSlackNotification(email: EmailDocument): Promise<void> {
  const slackWebhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!slackWebhookUrl) {
    console.warn('SLACK_WEBHOOK_URL not configured');
    return;
  }

  const payload = {
    text: '🎯 New Interested Lead!',
    blocks: [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*New Interested Lead Detected!*\n\n*From:* ${email.from}\n*Subject:* ${email.subject}\n*Account:* ${email.accountId}\n*Date:* ${new Date(email.date).toLocaleString()}`
        }
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*Email Preview:*\n${email.body.substring(0, 500)}${email.body.length > 500 ? '...' : ''}`
        }
      }
    ]
  };

  const response = await fetch(slackWebhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Slack notification failed: ${response.statusText}`);
  }
}

async function sendWebhookNotification(email: EmailDocument): Promise<void> {
  const webhookUrl = process.env.WEBHOOK_SITE_URL;
  if (!webhookUrl) {
    console.warn('WEBHOOK_SITE_URL not configured');
    return;
  }

  const payload = {
    event: 'InterestedLead',
    timestamp: new Date().toISOString(),
    email: {
      id: email.id,
      from: email.from,
      subject: email.subject,
      body: email.body,
      accountId: email.accountId,
      folder: email.folder,
      date: email.date,
      aiCategory: email.aiCategory
    }
  };

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Webhook notification failed: ${response.statusText}`);
  }
}
