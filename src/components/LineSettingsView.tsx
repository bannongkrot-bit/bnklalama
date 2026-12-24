import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Send,
  XCircle,
} from 'lucide-react';
import { LineConfig, LineLog } from '../types';

interface LineSettingsViewProps {
  config: LineConfig;
  logs: LineLog[];
  onSaveAndTest: (config: LineConfig) => Promise<{ ok: boolean; statusText: string }>;
}

type ConnectionMode = 'messaging_api' | 'webhook';

interface ServerLineStatus {
  hasServerWebhook: boolean;
  hasServerToken: boolean;
  hasServerTo: boolean;
}

const GAS_SNIPPET = `function doPost(e) {
  const data = JSON.parse(e.postData.contents || '{}');
  const TOKEN = 'ใส่_CHANNEL_ACCESS_TOKEN_ของคุณที่นี่';
  const TO = data.to || 'ใส่_USER_ID_หรือ_GROUP_ID_ที่นี่';
  const text = data.text || ('[' + (data.event || 'แจ้งเตือน') + ']\\n' + (data.message || ''));

  UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + TOKEN },
    payload: JSON.stringify({
      to: TO,
      messages: [{ type: 'text', text: text }]
    }),
    muteHttpExceptions: true
  });

  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export const LineSettingsView: React.FC<LineSettingsViewProps> = ({
  config,
  logs,
  onSaveAndTest,
}) => {
  const initialMode: ConnectionMode =
    config.webhookUrl && !(config.token && config.to) ? 'webhook' : 'messaging_api';
  const [mode, setMode] = useState<ConnectionMode>(initialMode);
  const [token, setToken] = useState(config.token || '');
  const [to, setTo] = useState(config.to || '');
  const [webhookUrl, setWebhookUrl] = useState(config.webhookUrl || '');
  const [submitting, setSubmitting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; statusText: string } | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [serverStatus, setServerStatus] = useState<ServerLineStatus | null>(null);

  useEffect(() => {
    let active = true;
    void fetch('/api/line/status')
      .then((res) => (res.ok ? (res.json() as Promise<ServerLineStatus>) : null))
      .then((data) => {
        if (active && data) setServerStatus(data);
      })
      .catch(() => {
        // Ignore if status check unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setTestResult(null);
    try {
      const payload: LineConfig =
        mode === 'webhook'
          ? { token: '', to: to.trim(), webhookUrl: webhookUrl.trim() }
          : { token: token.trim(), to: to.trim(), webhookUrl: '' };
      const res = await onSaveAndTest(payload);
      setTestResult(res);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(GAS_SNIPPET);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = GAS_SNIPPET;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } catch {
        // Ignore fallback failure
      }
      document.body.removeChild(textarea);
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  const hasServerDefault =
    serverStatus?.hasServerWebhook || (serverStatus?.hasServerToken && serverStatus?.hasServerTo);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#f2dae5] bg-white card-elevated p-6 sm:p-7 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#1d8f6e] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#3b2847]">
              เชื่อมต่อการแจ้งเตือนทาง LINE
            </h2>
            <p className="text-sm text-[#766181] mt-0.5">
              ส่งแจ้งเตือนอัตโนมัติผ่านเซิร์ฟเวอร์ของระบบเมื่อมีการยื่นใบลาใหม่ หัวหน้าบุคคลลงนามส่งต่อ ผอ. ส่งกลับแก้ไข หรือ ผอ. พิจารณาอนุมัติ
            </p>
          </div>
        </div>

        {hasServerDefault && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>ตรวจพบค่าการเชื่อมต่อ LINE ตั้งต้นบนเซิร์ฟเวอร์แล้ว (สามารถกดทดสอบส่งได้ทันที หรือระบุค่าใหม่ด้านล่าง)</span>
          </div>
        )}

        {testResult && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm flex items-start gap-2.5 ${
              testResult.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{testResult.statusText}</span>
          </div>
        )}

        {/* Mode Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setMode('messaging_api');
              setTestResult(null);
            }}
            className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
              mode === 'messaging_api'
                ? 'border-[#1d8f6e] bg-[#f4fbf8]'
                : 'border-[#edd5e0] bg-[#fff9fb] hover:bg-white'
            }`}
          >
            <div className="font-semibold text-sm text-[#3b2847]">
              LINE Official Account (แนะนำ)
            </div>
            <div className="text-xs text-[#766181] mt-1">
              ใช้ Channel Access Token และ User ID / Group ID ส่งตรงผ่านเซิร์ฟเวอร์
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('webhook');
              setTestResult(null);
            }}
            className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
              mode === 'webhook'
                ? 'border-[#1d8f6e] bg-[#f4fbf8]'
                : 'border-[#edd5e0] bg-[#fff9fb] hover:bg-white'
            }`}
          >
            <div className="font-semibold text-sm text-[#3b2847]">
              Webhook URL (Apps Script / Make / n8n)
            </div>
            <div className="text-xs text-[#766181] mt-1">
              วางลิงก์ https:// เพื่อให้เซิร์ฟเวอร์ส่งต่อข้อมูลให้โดยไม่ติด CORS
            </div>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'messaging_api' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-[#3b2847] mb-1.5">
                  LINE User ID / Group ID ผู้รับแจ้งเตือน
                </label>
                <input
                  type="text"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  placeholder="เช่น Cxxxxxxxx (กลุ่ม) หรือ Uxxxxxxxx (บุคคล)"
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#1d8f6e]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#3b2847] mb-1.5">
                  LINE Channel Access Token (Long-lived)
                </label>
                <input
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="วาง Channel Access Token..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#1d8f6e]"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-[#3b2847] mb-1.5">
                  LINE Webhook URL (ต้องขึ้นต้นด้วย https://)
                </label>
                <input
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#1d8f6e]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-[#3b2847] mb-1.5">
                  LINE User ID / Group ID (ไม่บังคับ หากตั้งค่าใน Webhook ไว้แล้ว)
                </label>
                <input
                  type="text"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  placeholder="เช่น Cxxxxxxxx หรือ Uxxxxxxxx"
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#1d8f6e]"
                />
              </div>
            </div>
          )}

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-[#1d8f6e] text-white hover:bg-[#15755a] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'กำลังส่งข้อความทดสอบ...' : 'บันทึกและทดสอบส่ง LINE'}
            </button>

            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#c73e73]" />
              วิธีตั้งค่าเชื่อมต่อ LINE
              {showGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </form>

        {showGuide && (
          <div className="rounded-xl border border-[#f2dae5] bg-[#fff9fb] p-4 sm:p-5 space-y-4 text-xs text-[#3b2847] leading-relaxed">
            <div className="space-y-1.5">
              <div className="font-semibold text-sm">วิธีเชื่อมต่อแบบ LINE Official Account (Messaging API)</div>
              <ol className="list-decimal list-inside space-y-1 text-[#766181]">
                <li>เข้า LINE Developers Console แล้วสร้าง Provider และ Channel ประเภท <strong>Messaging API</strong></li>
                <li>ไปที่แท็บ <strong>Messaging API</strong> กด <strong>Issue</strong> เพื่อคัดลอก <strong>Channel Access Token (long-lived)</strong></li>
                <li>เชิญบอทเข้ากลุ่มโรงเรียน (หรือแอดเพื่อนกับบอท) แล้วนำ <strong>Group ID (ขึ้นต้นด้วย C)</strong> หรือ <strong>User ID (ขึ้นต้นด้วย U)</strong> มาวางในช่องด้านบน</li>
                <li>กด <strong>บันทึกและทดสอบส่ง LINE</strong> เพื่อตรวจสอบข้อความเข้ากลุ่มทันที</li>
              </ol>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#f2dae5]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sm">โค้ดตัวอย่างสำหรับ Google Apps Script (โหมด Webhook)</span>
                <button
                  type="button"
                  onClick={() => void handleCopySnippet()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff0f6] font-medium cursor-pointer"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#1d8f6e]" />
                      คัดลอกแล้ว
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      คัดลอกโค้ด
                    </>
                  )}
                </button>
              </div>
              <pre className="rounded-xl bg-[#251933] text-[#fdf2f7] p-3.5 overflow-x-auto text-[11px] leading-relaxed font-mono">
                {GAS_SNIPPET}
              </pre>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-[#f2dae5] bg-white card-elevated p-6 sm:p-7">
        <h3 className="font-display text-lg font-bold text-[#3b2847] mb-4">
          ประวัติการส่งแจ้งเตือนล่าสุด ({logs.length})
        </h3>
        {logs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#edd5e0] bg-[#fff9fb] py-8 text-center text-sm text-[#766181]">
            ยังไม่มีประวัติการส่งแจ้งเตือน
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[#f2dae5] text-xs text-[#766181]">
                  <th className="py-3 pr-4 font-medium whitespace-nowrap">เวลา</th>
                  <th className="py-3 px-3 font-medium whitespace-nowrap">เหตุการณ์</th>
                  <th className="py-3 px-3 font-medium">ข้อความ</th>
                  <th className="py-3 pl-3 font-medium whitespace-nowrap">ผลการส่ง</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#fdebf3]">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#fff9fb] transition-colors">
                    <td className="py-3 pr-4 text-xs text-[#766181] tabular-nums whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    <td className="py-3 px-3 font-medium text-[#3b2847] whitespace-nowrap">
                      {log.event}
                    </td>
                    <td className="py-3 px-3 text-[#766181] max-w-md truncate">
                      {log.message}
                    </td>
                    <td className="py-3 pl-3 whitespace-nowrap">
                      {log.ok ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1d8f6e]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {log.status}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#766181]">
                          <XCircle className="w-3.5 h-3.5 text-amber-600" />
                          {log.status}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
