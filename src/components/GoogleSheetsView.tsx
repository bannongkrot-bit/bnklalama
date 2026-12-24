import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Unlink,
  Users,
  X,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import { LeaveRecord, LineLog, SCHOOL_INFO, StaffUser } from '../types';
import {
  clearCachedToken,
  googleSignIn,
  initGoogleAuth,
  logoutGoogle,
} from '../services/googleAuth';
import {
  buildSpreadsheetUrl,
  createSchoolSpreadsheet,
  getSpreadsheetMeta,
  loadAllFromSheet,
  loadUsersFromSheet,
  parseSpreadsheetId,
  SHEET_TABS,
  SheetsApiError,
  SpreadsheetMeta,
  syncAllToSheet,
} from '../services/googleSheets';
import { StoredSheetConfig } from '../utils/storage';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GoogleSheetsViewProps {
  users: StaffUser[];
  leaves: LeaveRecord[];
  lineLogs: LineLog[];
  sheetConfig: StoredSheetConfig | null;
  dirtySinceSync: boolean;
  onUpdateSheetConfig: (config: StoredSheetConfig | null) => void;
  onApplyLoadedData: (data: {
    users: StaffUser[];
    leaves: LeaveRecord[];
    lineLogs: LineLog[];
    spreadsheetTitle: string;
    loadedAt: string;
  }) => void;
  onApplyLoadedUsers: (data: {
    users: StaffUser[];
    spreadsheetTitle: string;
    loadedAt: string;
    matchedTab: string;
  }) => void;
  onMarkSynced: (syncedAt: string, title: string, spreadsheetId: string) => void;
  onNotify: (msg: string) => void;
}

type ConfirmAction =
  | { type: 'create'; title: string }
  | { type: 'push'; spreadsheetId: string; title: string }
  | { type: 'pull'; spreadsheetId: string; title: string }
  | { type: 'pullUsers'; spreadsheetId: string; title: string }
  | { type: 'unlink'; spreadsheetId: string; title: string };

export const GoogleSheetsView: React.FC<GoogleSheetsViewProps> = ({
  users,
  leaves,
  lineLogs,
  sheetConfig,
  dirtySinceSync,
  onUpdateSheetConfig,
  onApplyLoadedData,
  onApplyLoadedUsers,
  onMarkSynced,
  onNotify,
}) => {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [linkInput, setLinkInput] = useState('');
  const [newSheetTitle, setNewSheetTitle] = useState(`ข้อมูลการลางาน_${SCHOOL_INFO.name}`);
  const [liveMeta, setLiveMeta] = useState<SpreadsheetMeta | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [busyAction, setBusyAction] = useState<null | 'create' | 'link' | 'push' | 'pull' | 'pullUsers'>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [unauthorizedDomain, setUnauthorizedDomain] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  const firebaseAuthSettingsUrl = `https://console.firebase.google.com/project/${encodeURIComponent(
    firebaseConfig.projectId
  )}/authentication/settings`;

  const handleCopyDomain = async (domain: string) => {
    try {
      await navigator.clipboard.writeText(domain);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = domain;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } catch {
        // Ignore clipboard fallback errors
      }
      document.body.removeChild(textarea);
    }
    setCopiedDomain(true);
    onNotify(`คัดลอกโดเมน ${domain} แล้ว`);
    window.setTimeout(() => setCopiedDomain(false), 2000);
  };

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user, token) => {
        setGoogleUser(user);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleApiError = (err: unknown) => {
    if (err instanceof SheetsApiError) {
      const lowerMsg = err.message.toLowerCase();
      const reason = (err.reason || '').toLowerCase();

      if (err.status === 401) {
        clearCachedToken();
        setAccessToken(null);
        setNeedsAuth(true);
        setErrorMsg('สิทธิ์การเชื่อมต่อ Google Sheets หมดอายุแล้ว กรุณากด "Sign in with Google" เพื่อเชื่อมต่อใหม่');
        return;
      }

      if (
        err.status === 403 &&
        (reason.includes('insufficient') ||
          reason.includes('scope') ||
          lowerMsg.includes('insufficient authentication scopes') ||
          lowerMsg.includes('insufficient permission'))
      ) {
        clearCachedToken();
        setAccessToken(null);
        setNeedsAuth(true);
        setErrorMsg(
          'บัญชียังไม่ได้ให้สิทธิ์เข้าถึง Google Sheets กรุณากด "Sign in with Google" ใหม่ แล้วติ๊กถูกเลือกอนุญาตสิทธิ์ Google Sheets ในหน้าต่างขอสิทธิ์'
        );
        return;
      }

      if (
        err.status === 403 &&
        (reason.includes('service_disabled') ||
          reason.includes('accessnotconfigured') ||
          lowerMsg.includes('has not been used') ||
          lowerMsg.includes('disabled'))
      ) {
        setErrorMsg(
          'Google Sheets API ยังไม่ได้เปิดใช้งานในโปรเจกต์ Google Cloud ของระบบ กรุณาเปิดใช้งาน Google Sheets API แล้วลองใหม่อีกครั้ง'
        );
        return;
      }

      if (err.status === 403) {
        setErrorMsg(
          'บัญชี Google นี้ไม่มีสิทธิ์เปิดหรือแก้ไขไฟล์สเปรดชีตนี้ กรุณาตรวจสอบการแชร์ไฟล์ใน Google Drive หรือกด "ออก" เพื่อเข้าสู่ระบบด้วยบัญชีที่มีสิทธิ์'
        );
        return;
      }

      if (err.status === 404) {
        setErrorMsg(
          'ไม่พบไฟล์สเปรดชีตนี้ กรุณาตรวจสอบลิงก์หรือรหัส Spreadsheet ID อีกครั้ง (ไฟล์อาจถูกลบหรือย้าย)'
        );
        return;
      }
    }

    if (err instanceof TypeError && err.message.toLowerCase().includes('fetch')) {
      setErrorMsg('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ Google Sheets ได้ กรุณาตรวจสอบอินเทอร์เน็ตหรือส่วนขยายเบราว์เซอร์ที่บล็อกการเชื่อมต่อ');
      return;
    }

    const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อ Google Sheets';
    setErrorMsg(msg);
  };

  const fetchMeta = async (token: string, spreadsheetId: string) => {
    setLoadingMeta(true);
    setErrorMsg(null);
    try {
      const meta = await getSpreadsheetMeta(token, spreadsheetId);
      setLiveMeta(meta);
      if (meta.title && sheetConfig && meta.title !== sheetConfig.spreadsheetTitle) {
        onUpdateSheetConfig({ ...sheetConfig, spreadsheetTitle: meta.title });
      }
    } catch (err) {
      setLiveMeta(null);
      handleApiError(err);
    } finally {
      setLoadingMeta(false);
    }
  };

  useEffect(() => {
    if (!needsAuth && accessToken && sheetConfig?.spreadsheetId) {
      void fetchMeta(accessToken, sheetConfig.spreadsheetId);
    } else if (!sheetConfig?.spreadsheetId) {
      setLiveMeta(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsAuth, accessToken, sheetConfig?.spreadsheetId]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setErrorMsg(null);
    setUnauthorizedDomain(null);
    setSuccessMsg(null);
    try {
      const res = await googleSignIn();
      setGoogleUser(res.user);
      setAccessToken(res.accessToken);
      setNeedsAuth(false);
      onNotify('เชื่อมต่อบัญชี Google Sheets เรียบร้อยแล้ว');
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/popup-blocked') {
        setErrorMsg('เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัปสำหรับเว็บนี้แล้วลองใหม่อีกครั้ง');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('ยกเลิกการเข้าสู่ระบบด้วย Google แล้ว กรุณากดลองใหม่อีกครั้ง');
      } else if (code === 'auth/unauthorized-domain') {
        const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
        setUnauthorizedDomain(currentHost);
        setErrorMsg('โดเมนนี้ยังไม่ได้รับอนุญาตใน Firebase Auth กรุณาเพิ่มโดเมนด้านล่างในหน้าตั้งค่า Firebase แล้วลองกดเข้าสู่ระบบใหม่อีกครั้ง');
      } else if (err instanceof Error && err.message) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('การเข้าสู่ระบบด้วย Google ถูกยกเลิกหรือถูกบล็อก กรุณาอนุญาตป๊อปอัปแล้วลองใหม่อีกครั้ง');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logoutGoogle();
    setGoogleUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    setLiveMeta(null);
    setSuccessMsg(null);
    setErrorMsg(null);
    setUnauthorizedDomain(null);
    onNotify('ออกจากบัญชี Google Sheets แล้ว');
  };

  const handleLinkExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    const parsedId = parseSpreadsheetId(linkInput);
    if (!parsedId) {
      setErrorMsg('กรุณาวางลิงก์ Google Sheets หรือรหัสสเปรดชีต (Spreadsheet ID) ที่ถูกต้อง');
      return;
    }
    setBusyAction('link');
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const meta = await getSpreadsheetMeta(accessToken, parsedId);
      setLiveMeta(meta);
      onUpdateSheetConfig({
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.title,
        lastSyncedAt: '',
      });
      setLinkInput('');
      setSuccessMsg(`เชื่อมต่อสเปรดชีต "${meta.title}" สำเร็จแล้ว กรุณากด "บันทึกข้อมูลทั้งหมดลงชีต" หรือ "ดึงข้อมูลจากชีต"`);
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    const action = confirmAction;
    setConfirmAction(null);
    setErrorMsg(null);
    setSuccessMsg(null);

    if (action.type === 'unlink') {
      onUpdateSheetConfig(null);
      setLiveMeta(null);
      setSuccessMsg('ยกเลิกการเชื่อมต่อชีตในแอปนี้แล้ว (ไฟล์บน Google Drive ไม่ถูกลบ)');
      return;
    }

    if (!accessToken) {
      setNeedsAuth(true);
      setErrorMsg('กรุณาเข้าสู่ระบบด้วย Google ก่อนดำเนินการ');
      return;
    }

    if (action.type === 'create') {
      setBusyAction('create');
      try {
        const meta = await createSchoolSpreadsheet(accessToken, action.title);
        const synced = await syncAllToSheet(accessToken, meta.spreadsheetId, {
          users,
          leaves,
          lineLogs,
        });
        setLiveMeta(meta);
        onMarkSynced(synced.syncedAt, meta.title, meta.spreadsheetId);
        setSuccessMsg(
          `สร้างสเปรดชีต "${meta.title}" และบันทึกข้อมูลบุคลากร ${synced.userCount} คน, ใบลา ${synced.leaveCount} รายการเรียบร้อยแล้ว`
        );
        onNotify('สร้างและบันทึกข้อมูลลง Google Sheets แล้ว');
      } catch (err) {
        handleApiError(err);
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (action.type === 'push') {
      setBusyAction('push');
      try {
        const synced = await syncAllToSheet(accessToken, action.spreadsheetId, {
          users,
          leaves,
          lineLogs,
        });
        onMarkSynced(synced.syncedAt, synced.title, synced.spreadsheetId);
        setSuccessMsg(
          `บันทึกข้อมูลลงชีต "${synced.title}" สำเร็จ (บุคลากร ${synced.userCount} คน, ใบลา ${synced.leaveCount} รายการ, ประวัติ LINE ${synced.logCount} รายการ)`
        );
        onNotify('บันทึกข้อมูลลง Google Sheets แล้ว');
      } catch (err) {
        handleApiError(err);
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (action.type === 'pullUsers') {
      setBusyAction('pullUsers');
      try {
        const loaded = await loadUsersFromSheet(accessToken, action.spreadsheetId);
        if (!loaded.matchedTab) {
          const tabsFound =
            loaded.availableTabs.length > 0
              ? ` (แท็บที่พบในไฟล์: ${loaded.availableTabs.join(', ')})`
              : '';
          setErrorMsg(
            `ไม่พบแท็บ "${SHEET_TABS.users}" ในสเปรดชีตนี้${tabsFound} กรุณากด "บันทึกข้อมูลทั้งหมดลงชีต" ก่อน หรือตรวจสอบชื่อแท็บ`
          );
          return;
        }
        if (loaded.users.length === 0) {
          setErrorMsg(
            `พบแท็บ "${loaded.matchedTab}" แต่ยังไม่มีรายชื่อบุคลากร (ตรวจสอบว่ามีหัวตารางแถวที่ 1 และมีข้อมูลรหัสกับชื่อ-นามสกุลตั้งแต่แถวที่ 2)`
          );
          return;
        }
        onApplyLoadedUsers({
          users: loaded.users,
          spreadsheetTitle: loaded.title,
          loadedAt: loaded.loadedAt,
          matchedTab: loaded.matchedTab,
        });
        setSuccessMsg(
          `ดึงข้อมูลผู้ใช้จากแท็บ "${loaded.matchedTab}" สำเร็จ จำนวน ${loaded.users.length} คน (รายการใบลาและประวัติ LINE ยังคงเดิม)`
        );
      } catch (err) {
        handleApiError(err);
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (action.type === 'pull') {
      setBusyAction('pull');
      try {
        const loaded = await loadAllFromSheet(accessToken, action.spreadsheetId);
        if (loaded.users.length === 0 && loaded.leaves.length === 0) {
          const tabsFound =
            loaded.availableTabs.length > 0
              ? ` (แท็บที่พบในไฟล์: ${loaded.availableTabs.join(', ')})`
              : '';
          setErrorMsg(
            `ไม่พบข้อมูลในแท็บ "${SHEET_TABS.users}" หรือ "${SHEET_TABS.leaves}" ของชีตนี้${tabsFound} กรุณากด "บันทึกข้อมูลทั้งหมดลงชีต" ก่อน หรือตรวจสอบว่าเชื่อมต่อถูกไฟล์`
          );
          return;
        }
        onApplyLoadedData({
          users: loaded.users,
          leaves: loaded.leaves,
          lineLogs: loaded.lineLogs,
          spreadsheetTitle: loaded.title,
          loadedAt: loaded.loadedAt,
        });
        setSuccessMsg(
          `ดึงข้อมูลจากชีต "${loaded.title}" สำเร็จ (บุคลากร ${loaded.users.length} คน, ใบลา ${loaded.leaves.length} รายการ)`
        );
      } catch (err) {
        handleApiError(err);
      } finally {
        setBusyAction(null);
      }
    }
  };

  const formatThaiTimestamp = (iso: string) => {
    if (!iso) return 'ยังไม่เคยซิงก์';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('th-TH', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  if (isCheckingAuth) {
    return (
      <section className="rounded-3xl border border-[#f2dae5] bg-white card-elevated p-8 flex items-center justify-center gap-3 text-sm text-[#766181]">
        <Loader2 className="w-5 h-5 animate-spin text-[#c73e73]" />
        <span>กำลังตรวจสอบการเชื่อมต่อ Google Sheets...</span>
      </section>
    );
  }

  return (
    <section className="rounded-3xl border border-[#f2dae5] bg-white card-elevated p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#eaf7f2] border border-[#c6ebd9] flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5 text-[#1d8f6e]" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#3b2847]">
              เก็บข้อมูลบน Google Sheets
            </h2>
            <p className="text-sm text-[#766181] mt-0.5">
              สร้าง เชื่อมต่อ บันทึก และดึงข้อมูลรายชื่อบุคลากร รายการใบลา และประวัติ LINE โดยตรงกับสเปรดชีตของโรงเรียน
            </p>
          </div>
        </div>

        {!needsAuth && googleUser && (
          <div className="flex items-center gap-3 rounded-2xl border border-[#f2dae5] bg-[#fff9fb] px-3.5 py-2">
            <div className="text-right min-w-0">
              <div className="text-xs font-semibold text-[#3b2847] truncate max-w-[180px]">
                {googleUser.displayName || 'บัญชี Google'}
              </div>
              <div className="text-[11px] text-[#766181] truncate max-w-[180px]">
                {googleUser.email}
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-xl border border-[#edd5e0] bg-white text-[#766181] hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
              title="ออกจากบัญชี Google"
            >
              <LogOut className="w-3.5 h-3.5" />
              ออก
            </button>
          </div>
        )}
      </div>

      {/* Inline Feedback */}
      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 space-y-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">{errorMsg}</div>
          </div>
          {unauthorizedDomain && (
            <div className="pl-6 space-y-2.5 text-xs text-rose-900">
              <div className="flex flex-wrap items-center gap-2">
                <code className="px-2.5 py-1.5 rounded-lg bg-white border border-rose-200 font-mono text-[11px] sm:text-xs text-[#3b2847] break-all">
                  {unauthorizedDomain}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyDomain(unauthorizedDomain)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white text-rose-800 hover:bg-rose-100 font-medium transition-colors cursor-pointer shrink-0"
                >
                  {copiedDomain ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      คัดลอกแล้ว
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      คัดลอกโดเมน
                    </>
                  )}
                </button>
                <a
                  href={firebaseAuthSettingsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700 font-medium transition-colors shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  เปิดตั้งค่า Firebase
                </a>
              </div>
              <p className="text-rose-700 leading-relaxed">
                ไปที่ <strong>Authentication → Settings → Authorized domains → Add domain</strong> แล้ววางโดเมนด้านบน จากนั้นกด <strong>Save</strong> และกลับมาลองกด <strong>Sign in with Google</strong> อีกครั้ง
              </p>
            </div>
          )}
        </div>
      )}
      {successMsg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1">{successMsg}</div>
        </div>
      )}

      {/* Signed-Out Connect Screen */}
      {needsAuth ? (
        <div className="rounded-3xl border border-dashed border-[#eab8ce] bg-[#fff9fb] p-8 sm:p-10 text-center space-y-5">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-white border border-[#f2dae5] shadow-sm flex items-center justify-center">
            <FileSpreadsheet className="w-7 h-7 text-[#1d8f6e]" />
          </div>
          <div className="max-w-lg mx-auto space-y-1.5">
            <h3 className="font-display text-lg font-bold text-[#3b2847]">
              เข้าสู่ระบบด้วย Google เพื่อเชื่อมต่อชีต
            </h3>
            <p className="text-sm text-[#766181] leading-relaxed">
              ระบบจะขอสิทธิ์เข้าถึง <strong>Google Sheets</strong> เฉพาะเมื่อคุณกดเข้าสู่ระบบ เพื่อใช้สร้างไฟล์สเปรดชีต บันทึก และดึงข้อมูลการลาของ{SCHOOL_INFO.name}
            </p>
          </div>
          <div className="flex justify-center pt-1">
            <GoogleSignInButton
              onClick={handleSignIn}
              disabled={isSigningIn}
              label={isSigningIn ? 'กำลังเข้าสู่ระบบ...' : 'Sign in with Google'}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Active Spreadsheet Summary */}
          {sheetConfig?.spreadsheetId ? (
            <div className="rounded-2xl border border-[#c6ebd9] bg-[#f4fbf8] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-medium text-[#1d8f6e]">
                    สเปรดชีตที่เชื่อมต่ออยู่
                  </div>
                  {loadingMeta ? (
                    <div className="h-6 w-52 rounded-lg bg-[#d9f0e5] animate-pulse" />
                  ) : (
                    <h3 className="font-display text-lg font-bold text-[#3b2847] break-words">
                      {liveMeta?.title || sheetConfig.spreadsheetTitle}
                    </h3>
                  )}
                  <div className="text-xs text-[#766181] font-mono break-all">
                    ID: {sheetConfig.spreadsheetId}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#766181] pt-1">
                    <span>ซิงก์ล่าสุด: {formatThaiTimestamp(sheetConfig.lastSyncedAt)}</span>
                    {dirtySinceSync && (
                      <span className="font-medium text-[#c07414]">
                        มีการแก้ไขใหม่ที่ยังไม่ได้บันทึกลงชีต
                      </span>
                    )}
                    {liveMeta && (
                      <span>
                        แท็บในไฟล์: {liveMeta.sheetTitles.join(', ')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={buildSpreadsheetUrl(sheetConfig.spreadsheetId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#c6ebd9] bg-white text-[#1d8f6e] hover:bg-[#eaf7f2] transition-colors whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    เปิดชีต
                  </a>
                  <button
                    type="button"
                    disabled={loadingMeta || busyAction !== null}
                    onClick={() => accessToken && fetchMeta(accessToken, sheetConfig.spreadsheetId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingMeta ? 'animate-spin' : ''}`} />
                    ตรวจสอบ
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      setConfirmAction({
                        type: 'unlink',
                        spreadsheetId: sheetConfig.spreadsheetId,
                        title: liveMeta?.title || sheetConfig.spreadsheetTitle,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-xl border border-[#edd5e0] bg-white text-[#766181] hover:text-rose-700 hover:bg-rose-50 disabled:opacity-60 transition-colors cursor-pointer"
                    title="ยกเลิกการเชื่อมต่อชีตนี้"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    ยกเลิก
                  </button>
                </div>
              </div>

              {/* Primary Sync Actions */}
              <div className="pt-3 border-t border-[#d8f0e4] flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    setConfirmAction({
                      type: 'push',
                      spreadsheetId: sheetConfig.spreadsheetId,
                      title: liveMeta?.title || sheetConfig.spreadsheetTitle,
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-2xl bg-[#1d8f6e] text-white hover:bg-[#15755a] shadow-sm disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {busyAction === 'push' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CloudUpload className="w-4 h-4" />
                  )}
                  บันทึกข้อมูลทั้งหมดลงชีต
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    setConfirmAction({
                      type: 'pullUsers',
                      spreadsheetId: sheetConfig.spreadsheetId,
                      title: liveMeta?.title || sheetConfig.spreadsheetTitle,
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-2xl border border-[#eab8ce] bg-[#fff0f6] text-[#c73e73] hover:bg-[#fde2ed] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {busyAction === 'pullUsers' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Users className="w-4 h-4" />
                  )}
                  ดึงข้อมูลผู้ใช้จากชีต
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    setConfirmAction({
                      type: 'pull',
                      spreadsheetId: sheetConfig.spreadsheetId,
                      title: liveMeta?.title || sheetConfig.spreadsheetTitle,
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-2xl border border-[#1d8f6e] bg-white text-[#1d8f6e] hover:bg-[#eaf7f2] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {busyAction === 'pull' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CloudDownload className="w-4 h-4" />
                  )}
                  ดึงข้อมูลล่าสุดจากชีต
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#edd5e0] bg-[#fff9fb] p-5 text-sm text-[#766181]">
              ยังไม่ได้เชื่อมต่อสเปรดชีต คุณสามารถสร้างชีตใหม่หรือเชื่อมต่อชีตที่มีอยู่ได้จากด้านล่างค่ะ
            </div>
          )}

          {/* Create / Link Forms */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-[#f2dae5] bg-[#fff9fb] p-5 space-y-3.5">
              <div>
                <h3 className="font-display text-base font-bold text-[#3b2847]">
                  สร้างสเปรดชีตใหม่
                </h3>
                <p className="text-xs text-[#766181] mt-0.5">
                  ระบบจะสร้างแท็บ "{SHEET_TABS.users}", "{SHEET_TABS.leaves}" และ "{SHEET_TABS.lineLogs}" พร้อมบันทึกข้อมูลปัจจุบันให้ทันที
                </p>
              </div>
              <input
                type="text"
                value={newSheetTitle}
                onChange={(e) => setNewSheetTitle(e.target.value)}
                placeholder="ชื่อไฟล์ Google Sheets"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#1d8f6e]"
              />
              <button
                type="button"
                disabled={busyAction !== null || !newSheetTitle.trim()}
                onClick={() =>
                  setConfirmAction({
                    type: 'create',
                    title: newSheetTitle.trim(),
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl bg-[#c73e73] text-white hover:bg-[#a82f5e] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {busyAction === 'create' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                สร้างชีตใหม่และบันทึกข้อมูล
              </button>
            </div>

            <form
              onSubmit={handleLinkExisting}
              className="rounded-2xl border border-[#f2dae5] bg-[#fff9fb] p-5 space-y-3.5"
            >
              <div>
                <h3 className="font-display text-base font-bold text-[#3b2847]">
                  เชื่อมต่อชีตที่มีอยู่แล้ว
                </h3>
                <p className="text-xs text-[#766181] mt-0.5">
                  วางลิงก์ Google Sheets หรือรหัส Spreadsheet ID ของไฟล์ที่คุณมีสิทธิ์แก้ไข
                </p>
              </div>
              <input
                type="text"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] focus:outline-none focus:ring-2 focus:ring-[#1d8f6e]"
              />
              <button
                type="submit"
                disabled={busyAction !== null || !linkInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff0f6] hover:border-[#eab8ce] hover:text-[#c73e73] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {busyAction === 'link' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Link2 className="w-4 h-4" />
                )}
                เชื่อมต่อสเปรดชีตนี้
              </button>
            </form>
          </div>

          <p className="text-xs text-[#766181] leading-relaxed">
            หมายเหตุ: ข้อมูลข้อความและตัวเลขทั้งหมด (บุคลากร {users.length} คน, ใบลา {leaves.length} รายการ, ประวัติ LINE {lineLogs.length} รายการ) จะถูกบันทึกไว้ในชีต ส่วนไฟล์รูปภาพประจำตัว รูป/ตราโรงเรียน และลายเซ็นจะยังคงเก็บไว้ในเบราว์เซอร์นี้เพื่อไม่ให้เกินขีดจำกัดขนาดเซลล์ของ Google Sheets
          </p>
        </div>
      )}

      {/* Custom Confirmation Modal (Mandatory for all mutating Workspace calls) */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#251933]/45 backdrop-blur-[2px]"
          onClick={() => setConfirmAction(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#f2dae5] bg-white card-elevated p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-[#3b2847]">
                {confirmAction.type === 'create' && 'ยืนยันการสร้างสเปรดชีตใหม่'}
                {confirmAction.type === 'push' && 'ยืนยันการบันทึกลง Google Sheets'}
                {confirmAction.type === 'pullUsers' && 'ยืนยันการดึงข้อมูลผู้ใช้จากชีต'}
                {confirmAction.type === 'pull' && 'ยืนยันการดึงข้อมูลจากชีต'}
                {confirmAction.type === 'unlink' && 'ยืนยันการยกเลิกการเชื่อมต่อ'}
              </h3>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="p-1 rounded-lg text-[#766181] hover:bg-[#fdebf3] cursor-pointer"
                aria-label="ปิด"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-sm text-[#766181] leading-relaxed space-y-2">
              {confirmAction.type === 'create' && (
                <>
                  <p>
                    ระบบจะสร้างไฟล์สเปรดชีตใหม่ชื่อ <strong className="text-[#3b2847]">"{confirmAction.title}"</strong> บนบัญชี Google ของคุณ และบันทึกข้อมูลต่อไปนี้:
                  </p>
                  <p className="text-xs bg-[#fff9fb] border border-[#f2dae5] rounded-xl p-3 text-[#3b2847] tabular-nums">
                    บุคลากร {users.length} คน · รายการใบลา {leaves.length} รายการ · ประวัติ LINE {lineLogs.length} รายการ
                  </p>
                </>
              )}
              {confirmAction.type === 'push' && (
                <>
                  <p>
                    การดำเนินการนี้จะ<strong className="text-[#3b2847]">อัปเดตและเขียนทับข้อมูล</strong>ในแท็บ "{SHEET_TABS.users}", "{SHEET_TABS.leaves}" และ "{SHEET_TABS.lineLogs}" ของไฟล์ <strong className="text-[#3b2847]">"{confirmAction.title}"</strong> ด้วยข้อมูลปัจจุบันในแอป:
                  </p>
                  <p className="text-xs bg-[#fff9fb] border border-[#f2dae5] rounded-xl p-3 text-[#3b2847] tabular-nums">
                    บุคลากร {users.length} คน · รายการใบลา {leaves.length} รายการ · ประวัติ LINE {lineLogs.length} รายการ
                  </p>
                </>
              )}
              {confirmAction.type === 'pullUsers' && (
                <p>
                  ระบบจะอ่านเฉพาะข้อมูลรายชื่อผู้ใช้/บุคลากรจากไฟล์ <strong className="text-[#3b2847]">"{confirmAction.title}"</strong> และอัปเดตรายชื่อบุคลากรในแอปนี้ (รายการใบลา ประวัติ LINE รูปประจำตัว และลายเซ็นเดิมจะยังคงอยู่ครบ)
                </p>
              )}
              {confirmAction.type === 'pull' && (
                <p>
                  ระบบจะอ่านข้อมูลจาก <strong className="text-[#3b2847]">"{confirmAction.title}"</strong> และแทนที่รายชื่อบุคลากร รายการใบลา และประวัติ LINE ในเบราว์เซอร์นี้ (รูปภาพประจำตัว รูป/ตราโรงเรียน และลายเซ็นเดิมจะยังคงอยู่)
                </p>
              )}
              {confirmAction.type === 'unlink' && (
                <p>
                  ต้องการยกเลิกการเชื่อมต่อกับไฟล์ <strong className="text-[#3b2847]">"{confirmAction.title}"</strong> ในแอปนี้หรือไม่? (ไฟล์จริงบน Google Drive จะไม่ถูกลบ)
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 text-sm font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={executeConfirmedAction}
                className={`px-5 py-2 text-sm font-medium rounded-xl text-white transition-colors cursor-pointer ${
                  confirmAction.type === 'unlink'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-[#1d8f6e] hover:bg-[#15755a]'
                }`}
              >
                {confirmAction.type === 'unlink' ? 'ยืนยันยกเลิก' : 'ยืนยันดำเนินการ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
