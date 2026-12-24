import React, { useState } from 'react';
import { Bell, CheckCircle2, Send, XCircle } from 'lucide-react';
import { LineConfig, LineLog } from '../types';

interface LineSettingsViewProps {
  config: LineConfig;
  logs: LineLog[];
  onSaveAndTest: (config: LineConfig) => Promise<void>;
}

export const LineSettingsView: React.FC<LineSettingsViewProps> = ({
  config,
  logs,
  onSaveAndTest,
}) => {
  const [token, setToken] = useState(config.token || '');
  const [to, setTo] = useState(config.to || '');
  const [webhookUrl, setWebhookUrl] = useState(config.webhookUrl || '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSaveAndTest({
        token: token.trim(),
        to: to.trim(),
        webhookUrl: webhookUrl.trim(),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#f2dae5] bg-white card-elevated p-6 sm:p-7">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#1d8f6e] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#3b2847]">
              ตั้งค่าการแจ้งเตือนทาง LINE
            </h2>
            <p className="text-sm text-[#766181] mt-0.5">
              เมื่อมีการยื่นใบลาหรืออนุมัติใบลา ระบบจะบันทึกประวัติและส่งข้อความไปยัง LINE Webhook URL หรือ Messaging API ที่ตั้งค่าไว้
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#3b2847] mb-1.5">
                LINE Webhook URL (แนะนำสำหรับ Make / n8n / Google Apps Script)
              </label>
              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#1d8f6e]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#3b2847] mb-1.5">
                LINE User ID / Group ID ผู้รับแจ้งเตือน
              </label>
              <input
                type="text"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="เช่น Uxxxxxxxx หรือ Cxxxxxxxx"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#edd5e0] bg-[#fff9fb] text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#1d8f6e]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-[#3b2847] mb-1.5">
                LINE Channel Access Token (ไม่บังคับหากใช้ Webhook URL)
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

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-[#1d8f6e] text-white hover:bg-[#15755a] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'กำลังส่งข้อความทดสอบ...' : 'บันทึกและทดสอบส่ง LINE'}
            </button>
          </div>
        </form>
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
