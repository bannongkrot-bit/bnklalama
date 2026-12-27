import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface LineSendBody {
  event?: unknown;
  message?: unknown;
  school?: unknown;
  timestamp?: unknown;
  webhookUrl?: unknown;
  token?: unknown;
  to?: unknown;
}

function asTrimmedString(value: unknown, maxLen = 4000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:')) {
    return true;
  }
  return false;
}

function validateHttpsWebhookUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (isBlockedHostname(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/line/status', (_req: Request, res: Response) => {
    res.json({
      hasServerWebhook: Boolean(process.env.LINE_WEBHOOK_URL?.trim()),
      hasServerToken: Boolean(process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim()),
      hasServerTo: Boolean(process.env.LINE_TO?.trim()),
    });
  });

  app.post('/api/line/send', async (req: Request, res: Response) => {
    const body = (req.body || {}) as LineSendBody;
    const eventName = asTrimmedString(body.event, 200) || 'แจ้งเตือนการลางาน';
    const message = asTrimmedString(body.message, 3500);
    const school = asTrimmedString(body.school, 200) || 'โรงเรียนบ้านหนองกรด';
    const timestamp = asTrimmedString(body.timestamp, 120) || new Date().toLocaleString('th-TH');

    const webhookUrl =
      asTrimmedString(body.webhookUrl, 1000) ||
      (process.env.LINE_WEBHOOK_URL?.trim() ?? '');
    const token =
      asTrimmedString(body.token, 1000) ||
      (process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim() ?? '');
    const to =
      asTrimmedString(body.to, 200) ||
      (process.env.LINE_TO?.trim() ?? '');

    if (!message) {
      res.status(400).json({ ok: false, statusText: 'ข้อความแจ้งเตือนต้องไม่ว่าง' });
      return;
    }

    const formattedText = [
      `[${eventName}]`,
      school,
      message,
      `เวลา: ${timestamp}`,
    ]
      .join('\n')
      .slice(0, 4800);

    // Mode 1: Webhook URL (Google Apps Script / Make / n8n)
    if (webhookUrl) {
      const safeUrl = validateHttpsWebhookUrl(webhookUrl);
      if (!safeUrl) {
        res.status(400).json({
          ok: false,
          statusText: 'Webhook URL ไม่ถูกต้อง (ต้องเป็น https:// และไม่ใช่ที่อยู่ภายใน)',
        });
        return;
      }

      try {
        const upstream = await fetch(safeUrl.toString(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: eventName,
            message,
            to: to || undefined,
            school,
            timestamp,
            text: formattedText,
          }),
          redirect: 'follow',
          signal: AbortSignal.timeout(12000),
        });

        let responseText = '';
        try {
          responseText = await upstream.text();
        } catch {
          // Ignore text read error
        }

        const lowerText = responseText.toLowerCase();
        if (
          lowerText.includes('accounts.google.com') ||
          lowerText.includes('sign in') ||
          lowerText.includes('เข้าสู่ระบบ')
        ) {
          res.json({
            ok: false,
            mode: 'webhook',
            statusText: 'Google Apps Script ติดหน้าล็อกอิน: กรุณาตั้งค่า Deploy เป็น "Who has access: Anyone (ทุกคน)" และ Deploy ใหม่เป็นเวอร์ชันใหม่',
          });
          return;
        }

        if (upstream.ok || upstream.status === 200 || upstream.status === 302) {
          res.json({
            ok: true,
            mode: 'webhook',
            statusText: 'ส่งแจ้งเตือนผ่าน Webhook สำเร็จ',
          });
          return;
        }

        let specificErr = '';
        if (upstream.status === 404) {
          specificErr = 'ไม่พบ Webhook URL ปลายทาง (HTTP 404): กรุณาตรวจสอบลิงก์ URL ว่าถูกต้องหรือเปิดใช้งานอยู่หรือไม่';
        } else if (upstream.status === 401 || upstream.status === 403) {
          specificErr = `สิทธิ์เข้าถึง Webhook ปลายทางถูกปฏิเสธ (HTTP ${upstream.status})`;
        } else if (upstream.status >= 500) {
          specificErr = `เซิร์ฟเวอร์ปลายทาง (Webhook) เกิดข้อผิดพลาดภายใน (HTTP ${upstream.status})`;
        } else {
          specificErr = `Webhook ตอบกลับไม่สำเร็จ (HTTP ${upstream.status})${responseText ? `: ${responseText.slice(0, 100)}` : ''}`;
        }

        res.json({
          ok: false,
          mode: 'webhook',
          statusText: specificErr,
        });
        return;
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        res.json({
          ok: false,
          mode: 'webhook',
          statusText: `ไม่สามารถเชื่อมต่อ Webhook URL ได้ (${errMsg.includes('timeout') ? 'หมดเวลาเชื่อมต่อ' : 'ตรวจสอบลิงก์'})`,
        });
        return;
      }
    }

    // Mode 2: LINE Messaging API (Official Account)
    if (token && to) {
      try {
        const lineRes = await fetch('https://api.line.me/v2/bot/message/push', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            to,
            messages: [
              {
                type: 'text',
                text: formattedText,
              },
            ],
          }),
          signal: AbortSignal.timeout(10000),
        });

        if (lineRes.ok) {
          res.json({
            ok: true,
            mode: 'messaging_api',
            statusText: 'ส่งแจ้งเตือนเข้า LINE สำเร็จ',
          });
          return;
        }

        let errDetail = '';
        try {
          const errJson = (await lineRes.json()) as { message?: string };
          errDetail = typeof errJson?.message === 'string' ? errJson.message : '';
        } catch {
          // Keep status code message
        }

        if (lineRes.status === 401) {
          res.json({
            ok: false,
            mode: 'messaging_api',
            statusText: 'Channel Access Token ไม่ถูกต้องหรือหมดอายุ',
          });
          return;
        }

        if (lineRes.status === 400) {
          res.json({
            ok: false,
            mode: 'messaging_api',
            statusText: `ข้อมูลผู้รับไม่ถูกต้อง (ตรวจสอบ User ID / Group ID)${errDetail ? `: ${errDetail}` : ''}`,
          });
          return;
        }

        if (lineRes.status === 429) {
          res.json({
            ok: false,
            mode: 'messaging_api',
            statusText: 'โควตาข้อความ LINE ประจำเดือนเต็มแล้ว',
          });
          return;
        }

        res.json({
          ok: false,
          mode: 'messaging_api',
          statusText: `ส่ง LINE ไม่สำเร็จ (HTTP ${lineRes.status})${errDetail ? `: ${errDetail}` : ''}`,
        });
        return;
      } catch {
        res.json({
          ok: false,
          mode: 'messaging_api',
          statusText: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ LINE API ได้ในขณะนี้',
        });
        return;
      }
    }

    if (token && !to) {
      res.json({
        ok: false,
        configured: false,
        statusText: 'กรุณากรอก LINE User ID หรือ Group ID ผู้รับแจ้งเตือน',
      });
      return;
    }

    if (!token && to) {
      res.json({
        ok: false,
        configured: false,
        statusText: 'กรุณากรอก LINE Channel Access Token หรือใช้ Webhook URL',
      });
      return;
    }

    res.json({
      ok: false,
      configured: false,
      statusText: 'บันทึกประวัติแล้ว (ยังไม่ได้ตั้งค่าการเชื่อมต่อ LINE)',
    });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
