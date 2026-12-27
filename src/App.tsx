import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  Calendar,
  CheckSquare,
  ClipboardCheck,
  Download,
  Edit2,
  FilePlus2,
  FileSpreadsheet,
  ImagePlus,
  LogOut,
  PieChart,
  Printer,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCog,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AppState,
  AppTab,
  LeaveRecord,
  LeaveStatus,
  LineConfig,
  SCHOOL_INFO,
  SignatureStore,
  StaffUser,
} from './types';
import {
  formatShortThaiDate,
  getCurrentFiscalYearBE,
  getTodayIsoDate,
  getUserRoleLabel,
  isAdminUser,
  isDirectorRole,
  isHrReviewerUser,
  isPendingLeaveStatus,
  needsHrVerification,
  playChime,
} from './utils/dateAndStats';
import {
  generateNextLeaveId,
  loadAppState,
  loadSheetConfig,
  loadSignatureStore,
  saveAppState,
  saveSheetConfig,
  saveSignatureStore,
  StoredSheetConfig,
} from './utils/storage';
import { LoginView } from './components/LoginView';
import { UserFormModal } from './components/UserModals';
import { ManageStaffModal } from './components/ManageStaffModal';
import { LeaveFormView } from './components/LeaveFormView';
import { CalendarView } from './components/CalendarView';
import { DashboardView } from './components/DashboardView';
import { HrReviewView } from './components/HrReviewView';
import { ApprovalView } from './components/ApprovalView';
import { SummaryByPersonView, SummaryByTypeView } from './components/SummaryViews';
import { LineSettingsView } from './components/LineSettingsView';
import { GoogleSheetsView } from './components/GoogleSheetsView';
import { OfficialPrintModal } from './components/OfficialPrintModal';
import { SchoolBanner } from './components/SchoolBanner';
import { SchoolEmblem } from './components/SchoolEmblem';
import { UserAvatar } from './components/UserAvatar';
import { compressImageToDataUrl } from './utils/image';

const NAV_TABS: {
  key: AppTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
  hrOnly?: boolean;
}[] = [
  { key: 'leaveForm', label: 'ยื่นใบลา & รายการของฉัน', shortLabel: 'ยื่นใบลา', icon: FilePlus2 },
  { key: 'calendarTab', label: 'ปฏิทินวันลาและทีม', shortLabel: 'ปฏิทิน', icon: Calendar },
  { key: 'dashboardTab', label: 'แดชบอร์ดสรุป', shortLabel: 'แดชบอร์ด', icon: PieChart },
  { key: 'hrReviewTab', label: 'ตรวจสอบคำขอลา', shortLabel: 'ตรวจสอบ', icon: ClipboardCheck, hrOnly: true },
  { key: 'approvalTab', label: 'พิจารณาอนุมัติ', shortLabel: 'อนุมัติใบลา', icon: CheckSquare, adminOnly: true },
  { key: 'summaryType', label: 'สรุปตามประเภท', shortLabel: 'สรุปประเภท', icon: BarChart3 },
  { key: 'summaryPerson', label: 'สรุปรายบุคคล', shortLabel: 'รายบุคคล', icon: Users, adminOnly: true },
  { key: 'lineTab', label: 'แจ้งเตือน LINE', shortLabel: 'LINE', icon: Bell, adminOnly: true },
  { key: 'sheetsTab', label: 'Google Sheets', shortLabel: 'ชีต', icon: FileSpreadsheet, adminOnly: true },
];

export default function App() {
  const [appState, setAppState] = useState<AppState>(() => loadAppState());
  const [signatures, setSignatures] = useState<SignatureStore>(() => loadSignatureStore());
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('leaveForm');
  const [prefillDate, setPrefillDate] = useState<string | null>(null);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [cheerfulMode, setCheerfulMode] = useState(false);

  const [userModal, setUserModal] = useState<{ mode: 'add' | 'edit'; user?: StaffUser | null } | null>(null);
  const [manageStaffOpen, setManageStaffOpen] = useState(false);
  const [printModal, setPrintModal] = useState<{ mode: 'single' | 'summary'; record?: LeaveRecord | null } | null>(null);
  const [selectedFiscalYear, setSelectedFiscalYear] = useState<number>(() => getCurrentFiscalYearBE());
  const [sheetConfig, setSheetConfig] = useState<StoredSheetConfig | null>(() => loadSheetConfig());
  const [dirtySinceSync, setDirtySinceSync] = useState(false);
  const skipNextDirtyRef = useRef(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const schoolLogoInputRef = useRef<HTMLInputElement | null>(null);

  const currentUser = currentUserId
    ? appState.users.find((u) => u.id === currentUserId) ?? null
    : null;
  const isDirector = isDirectorRole(currentUser?.role);
  const isHrStaff = isHrReviewerUser(currentUser, appState.users);
  const isAdmin = isAdminUser(currentUser);
  const visibleTabs = NAV_TABS.filter((tab) => {
    if (tab.hrOnly) return isHrStaff;
    if (tab.adminOnly) return isAdmin;
    return true;
  });

  useEffect(() => {
    saveAppState(appState);
  }, [appState]);

  useEffect(() => {
    saveSheetConfig(sheetConfig);
  }, [sheetConfig]);

  useEffect(() => {
    if (skipNextDirtyRef.current) {
      skipNextDirtyRef.current = false;
      return;
    }
    if (sheetConfig?.spreadsheetId) {
      setDirtySinceSync(true);
    }
  }, [appState.users, appState.leaves, appState.lineLogs, sheetConfig?.spreadsheetId]);

  useEffect(() => {
    saveSignatureStore(signatures);
  }, [signatures]);

  useEffect(() => {
    document.body.classList.toggle('cheerful-mode', cheerfulMode);
  }, [cheerfulMode]);

  useEffect(() => {
    if (!currentUser) return;
    if (activeTab === 'hrReviewTab' && !isHrStaff) {
      setActiveTab(isDirector ? 'approvalTab' : 'leaveForm');
      return;
    }
    if (
      !isAdmin &&
      (activeTab === 'approvalTab' ||
        activeTab === 'summaryPerson' ||
        activeTab === 'lineTab' ||
        activeTab === 'sheetsTab')
    ) {
      setActiveTab('leaveForm');
    }
  }, [currentUser, isAdmin, isDirector, isHrStaff, activeTab]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const handleChangeSchoolBanner = (dataUrl: string) => {
    if (!isAdmin) return;
    setAppState((prev) => ({ ...prev, schoolBannerUrl: dataUrl }));
    playChime(soundEnabled, 780);
    showToast('เปลี่ยนรูปโรงเรียนเรียบร้อยแล้ว');
  };

  const handleResetSchoolBanner = () => {
    if (!isAdmin) return;
    setAppState((prev) => ({ ...prev, schoolBannerUrl: '' }));
    playChime(soundEnabled, 600);
    showToast('คืนค่ารูปโรงเรียนเริ่มต้นแล้ว');
  };

  const handleChangeSchoolLogo = (dataUrl: string) => {
    if (!isAdmin) return;
    setAppState((prev) => ({ ...prev, schoolLogoUrl: dataUrl }));
    playChime(soundEnabled, 800);
    showToast('เปลี่ยนตราโรงเรียนเรียบร้อยแล้ว');
  };

  const handleResetSchoolLogo = () => {
    if (!isAdmin) return;
    setAppState((prev) => ({ ...prev, schoolLogoUrl: '' }));
    playChime(soundEnabled, 600);
    showToast('คืนค่าตราโรงเรียนเริ่มต้นแล้ว');
  };

  const handleWorkspaceLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) return;
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxWidth: 400,
        maxHeight: 400,
        quality: 0.9,
        squareCrop: false,
      });
      handleChangeSchoolLogo(dataUrl);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'อัปโหลดตราโรงเรียนไม่สำเร็จ');
    }
  };

  const dispatchLineNotification = async (
    eventName: string,
    messageText: string,
    configOverride?: LineConfig
  ): Promise<{ ok: boolean; statusText: string }> => {
    const cfg = configOverride ?? appState.lineConfig;
    const nowText = new Date().toLocaleString('th-TH');

    let ok = false;
    let statusText = 'บันทึกประวัติแล้ว (ยังไม่ได้ตั้งค่าการเชื่อมต่อ LINE)';

    if (!cfg.webhookUrl && !(cfg.token && cfg.to)) {
      statusText = 'บันทึกประวัติแล้ว (ยังไม่ได้ตั้งค่าการเชื่อมต่อ LINE)';
      setAppState((prev) => ({
        ...prev,
        lineLogs: [
          {
            id: `LOG-${Date.now()}`,
            timestamp: nowText,
            event: eventName,
            message: messageText,
            status: statusText,
            ok,
          },
          ...prev.lineLogs,
        ].slice(0, 50),
      }));
      return { ok, statusText };
    }

    try {
      const res = await fetch('/api/line/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: eventName,
          message: messageText,
          school: SCHOOL_INFO.name,
          timestamp: nowText,
          webhookUrl: cfg.webhookUrl || undefined,
          token: cfg.token || undefined,
          to: cfg.to || undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; statusText?: string };
      ok = Boolean(data?.ok);
      statusText = data?.statusText || (res.ok ? 'ส่งแจ้งเตือนแล้ว' : `ส่งไม่สำเร็จ (HTTP ${res.status})`);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      // Fallback: if proxy fetch fails and webhookUrl is provided, try direct fetch if CORS allows (e.g. webhook.site)
      if (cfg.webhookUrl) {
        try {
          const directRes = await fetch(cfg.webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              event: eventName,
              message: messageText,
              school: SCHOOL_INFO.name,
              timestamp: nowText,
              text: `[${eventName}]\n${SCHOOL_INFO.name}\n${messageText}\nเวลา: ${nowText}`,
            }),
            signal: AbortSignal.timeout(8000),
          });
          if (directRes.ok || directRes.status === 200 || directRes.status === 201) {
            ok = true;
            statusText = 'ส่งแจ้งเตือนผ่าน Webhook สำเร็จ (โหมดสำรอง)';
          } else {
            statusText = `ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์แจ้งเตือน LINE ได้ (${errMsg}) และ Webhook ตอบกลับ HTTP ${directRes.status}`;
          }
        } catch (directErr: unknown) {
          const directErrMsg = directErr instanceof Error ? directErr.message : String(directErr);
          statusText = `ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์แจ้งเตือน LINE ได้ (${errMsg}) และ Webhook สำรองล้มเหลว (${directErrMsg})`;
        }
      } else {
        statusText = `ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์แจ้งเตือน LINE ได้ (${errMsg})`;
      }
    }

    setAppState((prev) => ({
      ...prev,
      lineLogs: [
        {
          id: `LOG-${Date.now()}`,
          timestamp: nowText,
          event: eventName,
          message: messageText,
          status: statusText,
          ok,
        },
        ...prev.lineLogs,
      ].slice(0, 50),
    }));

    return { ok, statusText };
  };

  const handleLoginSuccess = (user: StaffUser) => {
    playChime(soundEnabled, 660);
    setCurrentUserId(user.id);
    if (isHrReviewerUser(user, appState.users)) {
      setActiveTab('hrReviewTab');
    } else if (user.role === 'director') {
      setActiveTab('approvalTab');
    } else {
      setActiveTab('leaveForm');
    }
    showToast(`ยินดีต้อนรับ ${user.name}`);
  };

  const handleLogout = () => {
    playChime(soundEnabled, 500);
    setCurrentUserId(null);
  };

  const handleUserModalSubmit = (payload: Omit<StaffUser, 'id'> & { id?: string }) => {
    if (payload.id) {
      setAppState((prev) => ({
        ...prev,
        users: prev.users.map((u) => {
          if (u.id !== payload.id) return u;
          if (!isAdmin) {
            if (u.id !== currentUserId) return u;
            // Non-admin teachers can only update their personal profile fields & photo
            return {
              ...u,
              name: payload.name,
              position: payload.position,
              pin: payload.pin,
              avatarUrl: payload.avatarUrl,
            };
          }
          return { ...payload, id: payload.id! };
        }),
      }));
      playChime(soundEnabled, 780);
      showToast('แก้ไขข้อมูลบุคลากรเรียบร้อยแล้ว');
    } else {
      if (!isAdmin) {
        showToast('เฉพาะแอดมิน (ธุรการ) หรือผู้อำนวยการเท่านั้นที่เพิ่มบุคลากรได้');
        setUserModal(null);
        return;
      }
      const maxNum = appState.users.reduce((m, u) => {
        const match = /(\d+)$/.exec(u.id);
        return match ? Math.max(m, Number(match[1])) : m;
      }, 0);
      const newId = `U${String(maxNum + 1).padStart(3, '0')}`;
      setAppState((prev) => ({
        ...prev,
        users: [...prev.users, { ...payload, id: newId }],
      }));
      playChime(soundEnabled, 760);
      showToast('เพิ่มบุคลากรใหม่เรียบร้อยแล้ว');
    }
    setUserModal(null);
  };

  const handleDeleteUser = (userId: string) => {
    if (!isAdmin) {
      showToast('เฉพาะแอดมิน (ธุรการ) หรือผู้อำนวยการเท่านั้นที่ลบบัญชีได้');
      return;
    }
    setAppState((prev) => ({
      ...prev,
      users: prev.users.filter((u) => u.id !== userId),
    }));
    if (currentUserId === userId) {
      setCurrentUserId(null);
    }
    setUserModal(null);
    showToast('ลบบัญชีบุคลากรแล้ว');
  };

  const handleSaveRequesterSig = (dataUrl: string) => {
    if (!currentUser) return;
    if (!dataUrl) {
      showToast('กรุณาวาดลายเซ็นก่อนบันทึก');
      return;
    }
    setSignatures((prev) => ({
      ...prev,
      users: { ...prev.users, [currentUser.id]: dataUrl },
    }));
    playChime(soundEnabled, 780);
    showToast('บันทึกลายเซ็นประจำตัวแล้ว');
  };

  const handleSaveHrReviewerSig = (dataUrl: string) => {
    if (!isHrStaff) {
      showToast('เฉพาะหัวหน้าบริหารงานบุคคลเท่านั้นที่บันทึกลายเซ็นผู้ตรวจสอบได้');
      return;
    }
    if (!dataUrl) {
      showToast('กรุณาวาดลายเซ็นผู้ตรวจสอบก่อนบันทึก');
      return;
    }
    setSignatures((prev) => ({ ...prev, hrReviewer: dataUrl }));
    playChime(soundEnabled, 790);
    showToast('บันทึกลายเซ็นผู้ตรวจสอบแล้ว');
  };

  const handleSaveApproverSig = (dataUrl: string) => {
    if (!isDirector) {
      showToast('เฉพาะผู้อำนวยการเท่านั้นที่บันทึกลายเซ็นผู้อนุมัติได้');
      return;
    }
    if (!dataUrl) {
      showToast('กรุณาวาดลายเซ็นผู้อำนวยการก่อนบันทึก');
      return;
    }
    setSignatures((prev) => ({ ...prev, approver: dataUrl }));
    playChime(soundEnabled, 800);
    showToast('บันทึกลายเซ็นผู้อำนวยการแล้ว');
  };

  const handleSubmitLeave = (payload: Omit<LeaveRecord, 'id' | 'status' | 'submittedDate'>) => {
    const newId = generateNextLeaveId(
      appState.leaves.map((l) => l.id),
      payload.startDate
    );
    const newRecord: LeaveRecord = {
      ...payload,
      id: newId,
      submittedDate: getTodayIsoDate(),
      status: 'รอตรวจสอบ',
    };

    setAppState((prev) => ({
      ...prev,
      leaves: [newRecord, ...prev.leaves],
    }));

    if (payload.requesterSignature) {
      setSignatures((prev) => ({
        ...prev,
        leaves: {
          ...prev.leaves,
          [newId]: {
            ...prev.leaves[newId],
            requesterSignature: payload.requesterSignature,
          },
        },
      }));
    }

    playChime(soundEnabled, 860);
    showToast(`ยื่นใบลาเลขที่ ${newId} เรียบร้อยแล้ว`);

    void dispatchLineNotification(
      'ยื่นใบลาใหม่',
      `[${newId}] ${newRecord.userName} ขอ${newRecord.leaveType} (${formatShortThaiDate(
        newRecord.startDate
      )} - ${formatShortThaiDate(newRecord.endDate)}, ${newRecord.days} วัน) เหตุผล: ${
        newRecord.reason
      }`
    );
  };

  const handleDeletePendingLeave = (leaveId: string) => {
    setAppState((prev) => ({
      ...prev,
      leaves: prev.leaves.filter((l) => l.id !== leaveId),
    }));
    playChime(soundEnabled, 460);
    showToast(`ยกเลิกใบลาเลขที่ ${leaveId} แล้ว`);
  };

  const handleVerifyLeave = (
    leaveId: string,
    outcome: 'verified' | 'returned',
    hrSig: string,
    comment?: string,
    saveAsDefault?: boolean
  ) => {
    if (!isHrStaff) {
      showToast('เฉพาะหัวหน้าบริหารงานบุคคลเท่านั้นที่ตรวจสอบคำขอลาได้');
      return;
    }
    const target = appState.leaves.find((l) => l.id === leaveId);
    if (!target) return;

    const nextStatus: LeaveStatus = outcome === 'verified' ? 'รออนุมัติ' : 'ส่งกลับแก้ไข';
    const reviewedAt = new Date().toISOString();

    setAppState((prev) => ({
      ...prev,
      leaves: prev.leaves.map((l) =>
        l.id === leaveId
          ? {
              ...l,
              status: nextStatus,
              hrReviewerSignature: hrSig || l.hrReviewerSignature,
              hrReviewerName: currentUser?.name || SCHOOL_INFO.hrReviewerName,
              hrReviewerComment: comment ?? l.hrReviewerComment,
              hrReviewedAt: reviewedAt,
            }
          : l
      ),
    }));

    if (hrSig) {
      setSignatures((prev) => ({
        ...prev,
        hrReviewer: saveAsDefault ? hrSig : prev.hrReviewer,
        leaves: {
          ...prev.leaves,
          [leaveId]: {
            ...prev.leaves[leaveId],
            hrReviewerSignature: hrSig,
          },
        },
      }));
    }

    playChime(soundEnabled, outcome === 'verified' ? 800 : 480);
    showToast(
      outcome === 'verified'
        ? `ลงนามตรวจสอบใบลา ${leaveId} และส่งต่อผู้อำนวยการแล้ว`
        : `ส่งกลับแก้ไขใบลา ${leaveId} แล้ว`
    );

    void dispatchLineNotification(
      outcome === 'verified'
        ? 'หัวหน้าบุคคลลงนามแล้ว (ส่งต่อ ผอ.)'
        : 'ส่งกลับแก้ไขใบลา',
      outcome === 'verified'
        ? `[${leaveId}] ${target.userName} (${target.leaveType}) · หัวหน้าบริหารงานบุคคลลงนามตรวจสอบแล้ว ส่งต่อผู้อำนวยการพิจารณาอนุมัติ${
            comment ? ` · หมายเหตุ: ${comment}` : ''
          }`
        : `[${leaveId}] ${target.userName} (${target.leaveType}) สถานะ: ${nextStatus}${
            comment ? ` · หมายเหตุ: ${comment}` : ''
          }`
    );
  };

  const handleChangeLeaveStatus = (
    leaveId: string,
    newStatus: LeaveStatus,
    approverSig: string,
    comment?: string
  ) => {
    if (!isDirector) {
      showToast('เฉพาะผู้อำนวยการเท่านั้นที่พิจารณาอนุมัติใบลาได้');
      return;
    }
    const target = appState.leaves.find((l) => l.id === leaveId);
    if (!target) return;

    setAppState((prev) => ({
      ...prev,
      leaves: prev.leaves.map((l) =>
        l.id === leaveId
          ? {
              ...l,
              status: newStatus,
              approverSignature: approverSig || l.approverSignature,
              approverName: currentUser?.name || SCHOOL_INFO.directorName,
              approverComment: comment ?? l.approverComment,
              decidedAt: new Date().toISOString(),
            }
          : l
      ),
    }));

    if (approverSig) {
      setSignatures((prev) => ({
        ...prev,
        leaves: {
          ...prev.leaves,
          [leaveId]: {
            ...prev.leaves[leaveId],
            approverSignature: approverSig,
          },
        },
      }));
    }

    playChime(soundEnabled, newStatus === 'อนุมัติแล้ว' ? 820 : 440);
    showToast(`อัปเดตสถานะ ${leaveId} เป็น "${newStatus}" แล้ว`);

    void dispatchLineNotification(
      `พิจารณาใบลา (${newStatus})`,
      `[${leaveId}] ${target.userName} (${target.leaveType}) สถานะ: ${newStatus}`
    );
  };

  const handleSaveLineConfig = async (
    cfg: LineConfig
  ): Promise<{ ok: boolean; statusText: string }> => {
    if (!isAdmin) return { ok: false, statusText: 'ไม่มีสิทธิ์แก้ไขการตั้งค่า LINE' };
    setAppState((prev) => ({ ...prev, lineConfig: cfg }));
    const res = await dispatchLineNotification(
      'ทดสอบการเชื่อมต่อ',
      `ทดสอบแจ้งเตือนจากระบบการลางานราชการฯ ${SCHOOL_INFO.name}`,
      cfg
    );
    playChime(soundEnabled, res.ok ? 780 : 520);
    showToast(res.statusText);
    return res;
  };

  const handleExportJsonBackup = () => {
    if (!isAdmin) return;
    const payload = JSON.stringify({ appState, signatures }, null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nongkrot_leave_backup_${getTodayIsoDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('สำรองข้อมูลเป็นไฟล์ JSON แล้ว');
  };

  const handleImportJsonBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as {
          appState?: AppState;
          signatures?: SignatureStore;
        };
        if (parsed.appState && Array.isArray(parsed.appState.users)) {
          setAppState(parsed.appState);
          if (parsed.signatures) setSignatures(parsed.signatures);
          showToast('นำเข้าข้อมูลสำรองสำเร็จ');
        } else {
          showToast('ไฟล์สำรองไม่ถูกต้อง');
        }
      } catch {
        showToast('ไม่สามารถอ่านไฟล์ JSON ได้');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const hrReviewPendingCount = appState.leaves.filter((l) => needsHrVerification(l)).length;
  const directorPendingCount = appState.leaves.filter((l) => l.status === 'รออนุมัติ').length;
  const pendingCount = appState.leaves.filter((l) => isPendingLeaveStatus(l.status)).length;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar (Clean 3-zone contract) */}
      <header className="no-print sticky top-0 z-30 border-b border-[#f2dae5] bg-white/92 backdrop-blur-md">
        <div className="school-ribbon w-full" aria-hidden="true" />
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: School crest + single-line brand wordmark */}
          <button
            type="button"
            onClick={() => {
              if (currentUser) setActiveTab('leaveForm');
            }}
            className="flex items-center gap-2.5 font-display text-[19px] font-bold text-[#3b2847] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SchoolEmblem logoUrl={appState.schoolLogoUrl} className="w-9 h-9" />
            <span>{SCHOOL_INFO.name}</span>
          </button>

          {/* Zone 2: Primary navigation links (desktop when logged in) */}
          {currentUser ? (
            <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-[#766181]">
              {visibleTabs.slice(0, isAdmin ? 6 : 5).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    playChime(soundEnabled, 620);
                    setActiveTab(tab.key);
                  }}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    activeTab === tab.key
                      ? 'text-[#c73e73] border-[#c73e73]'
                      : 'border-transparent hover:text-[#3b2847]'
                  }`}
                >
                  {tab.shortLabel}
                </button>
              ))}
            </nav>
          ) : (
            <div className="hidden md:flex items-center gap-6 text-sm font-medium text-[#766181]">
              <span className="whitespace-nowrap shrink-0">{SCHOOL_INFO.district}</span>
            </div>
          )}

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-[#3b2847] text-white hover:bg-[#49385d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                ออกจากระบบ
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  document.getElementById('login-accounts')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-[#c73e73] text-white hover:bg-[#a82f5e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                เข้าสู่ระบบ
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="no-print flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {!currentUser ? (
          <LoginView
            users={appState.users}
            totalLeaves={appState.leaves.length}
            pendingLeaves={pendingCount}
            schoolBannerUrl={appState.schoolBannerUrl}
            schoolLogoUrl={appState.schoolLogoUrl}
            onLoginSuccess={handleLoginSuccess}
          />
        ) : (
          <div className="space-y-5">
            {/* Compact Full-Width School Banner */}
            <SchoolBanner
              bannerUrl={appState.schoolBannerUrl}
              logoUrl={appState.schoolLogoUrl}
              variant="compact"
              canEdit={isAdmin}
              onChangeBanner={handleChangeSchoolBanner}
              onResetBanner={handleResetSchoolBanner}
              onNotify={showToast}
            />

            {/* Active User Workspace Bar */}
            <section className="rounded-2xl border border-[#f2dae5] bg-white card-elevated p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setUserModal({ mode: 'edit', user: currentUser })}
                  className="relative group shrink-0 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c73e73] cursor-pointer"
                  title="คลิกเพื่อเปลี่ยนรูปประจำตัว"
                >
                  <UserAvatar
                    name={currentUser.name}
                    avatarUrl={currentUser.avatarUrl}
                    role={currentUser.role}
                    size="md"
                  />
                </button>
                <div className="min-w-0">
                  <div className="font-display font-bold text-[#3b2847] text-base truncate">
                    {currentUser.name}
                  </div>
                  <div className="text-xs text-[#766181] flex items-center gap-1.5 truncate">
                    <span className="truncate">{currentUser.position}</span>
                    <span>·</span>
                    <span className={`inline-flex items-center gap-1 shrink-0 ${isAdmin ? 'text-[#c73e73] font-medium' : ''}`}>
                      {isAdmin && <ShieldCheck className="w-3.5 h-3.5" />}
                      {getUserRoleLabel(currentUser)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUserModal({ mode: 'edit', user: currentUser })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  แก้ไขข้อมูลฉัน
                </button>
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => setManageStaffOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#eab8ce] bg-[#fff0f6] text-[#c73e73] hover:bg-[#fde2ed] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <UserCog className="w-3.5 h-3.5" />
                      จัดการบุคลากร
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playChime(soundEnabled, 660);
                        setActiveTab('sheetsTab');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        dirtySinceSync
                          ? 'border-[#e8c083] bg-[#fff9ec] text-[#a5610a] hover:bg-[#fff2d6]'
                          : 'border-[#c6ebd9] bg-[#f4fbf8] text-[#1d8f6e] hover:bg-[#e5f6ee]'
                      }`}
                      title="จัดการและซิงก์ข้อมูลบน Google Sheets"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      {dirtySinceSync ? 'Google Sheets *' : 'Google Sheets'}
                    </button>
                    <button
                      type="button"
                      onClick={() => schoolLogoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-[#c73e73]" />
                      เปลี่ยนตราโรงเรียน
                    </button>
                    {appState.schoolLogoUrl && (
                      <button
                        type="button"
                        onClick={handleResetSchoolLogo}
                        className="inline-flex items-center justify-center p-1.5 rounded-xl border border-[#edd5e0] bg-white text-[#766181] hover:text-[#3b2847] hover:bg-[#fff3f8] transition-colors cursor-pointer"
                        title="คืนค่าตราโรงเรียนเริ่มต้น"
                        aria-label="คืนค่าตราโรงเรียนเริ่มต้น"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <input
                      ref={schoolLogoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleWorkspaceLogoUpload}
                    />
                  </>
                )}
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => setPrintModal({ mode: 'summary' })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      สรุป PDF
                    </button>
                    <button
                      type="button"
                      onClick={handleExportJsonBackup}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      title="สำรองข้อมูลทั้งหมดเป็นไฟล์ JSON"
                    >
                      <Download className="w-3.5 h-3.5" />
                      สำรองข้อมูล
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#edd5e0] bg-white text-[#3b2847] hover:bg-[#fff3f8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      title="นำเข้าไฟล์สำรอง JSON"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      นำเข้า
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={handleImportJsonBackup}
                    />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setCheerfulMode((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cheerfulMode
                      ? 'border-[#f0a6c5] bg-[#fff0f6] text-[#c73e73]'
                      : 'border-[#edd5e0] bg-white text-[#766181] hover:text-[#3b2847]'
                  }`}
                  title="สลับโทนสีพื้นหลังสดใส"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  สดใส
                </button>
                <button
                  type="button"
                  onClick={() => setSoundEnabled((v) => !v)}
                  className="inline-flex items-center justify-center p-1.5 rounded-lg border border-[#edd5e0] bg-white text-[#766181] hover:text-[#3b2847] transition-colors cursor-pointer"
                  title={soundEnabled ? 'ปิดเสียงเอฟเฟกต์' : 'เปิดเสียงเอฟเฟกต์'}
                  aria-label={soundEnabled ? 'ปิดเสียงเอฟเฟกต์' : 'เปิดเสียงเอฟเฟกต์'}
                >
                  {soundEnabled ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </section>

            {/* Full Tab Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {visibleTabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      playChime(soundEnabled, 620);
                      setActiveTab(tab.key);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#c73e73] text-white shadow-[0_4px_14px_-4px_rgba(199,62,115,0.42)]'
                        : 'bg-white border border-[#f2dae5] text-[#766181] hover:text-[#3b2847] hover:bg-[#fff9fb] hover:border-[#eab8ce]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                    {tab.key === 'hrReviewTab' && hrReviewPendingCount > 0 && (
                      <span
                        className={`ml-0.5 min-w-[18px] h-[18px] px-1 inline-flex items-center justify-center rounded-full text-[11px] font-bold tabular-nums leading-none ${
                          active ? 'bg-white text-[#c73e73]' : 'bg-[#fef3c7] text-[#b45309]'
                        }`}
                      >
                        {hrReviewPendingCount}
                      </span>
                    )}
                    {tab.key === 'approvalTab' && directorPendingCount > 0 && (
                      <span
                        className={`ml-0.5 min-w-[18px] h-[18px] px-1 inline-flex items-center justify-center rounded-full text-[11px] font-bold tabular-nums leading-none ${
                          active ? 'bg-white text-[#c73e73]' : 'bg-[#ede9fe] text-[#6b5ec2]'
                        }`}
                      >
                        {directorPendingCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Tab Views */}
            {activeTab === 'leaveForm' && (
              <LeaveFormView
                currentUser={currentUser}
                leaves={appState.leaves}
                prefillDate={prefillDate}
                onClearPrefillDate={() => setPrefillDate(null)}
                savedRequesterSig={signatures.users[currentUser.id] || ''}
                onSaveRequesterSig={handleSaveRequesterSig}
                onSubmitLeave={handleSubmitLeave}
                onDeletePendingLeave={handleDeletePendingLeave}
                onPreviewDraftPdf={(draft) => setPrintModal({ mode: 'single', record: draft })}
                onOpenLeavePdf={(leave) => setPrintModal({ mode: 'single', record: leave })}
              />
            )}

            {activeTab === 'calendarTab' && (
              <CalendarView
                currentUser={currentUser}
                users={appState.users}
                leaves={appState.leaves}
                onRequestLeaveFromDate={(iso) => {
                  setPrefillDate(iso);
                  setActiveTab('leaveForm');
                }}
              />
            )}

            {activeTab === 'dashboardTab' && (
              <DashboardView
                users={appState.users}
                leaves={appState.leaves}
                fiscalYearBE={selectedFiscalYear}
                onChangeFiscalYear={setSelectedFiscalYear}
                onExportSummaryPdf={isAdmin ? () => setPrintModal({ mode: 'summary' }) : undefined}
              />
            )}

            {isHrStaff && activeTab === 'hrReviewTab' && (
              <HrReviewView
                users={appState.users}
                leaves={appState.leaves}
                signatures={signatures}
                savedHrSig={signatures.hrReviewer || ''}
                onSaveHrSig={handleSaveHrReviewerSig}
                onVerifyLeave={handleVerifyLeave}
                onOpenLeavePdf={(leave) => setPrintModal({ mode: 'single', record: leave })}
                onGoToApproval={() => setActiveTab('approvalTab')}
              />
            )}

            {isAdmin && activeTab === 'approvalTab' && (
              <ApprovalView
                users={appState.users}
                leaves={appState.leaves}
                signatures={signatures}
                canApprove={isDirector}
                savedApproverSig={signatures.approver || ''}
                onSaveApproverSig={handleSaveApproverSig}
                onChangeStatus={handleChangeLeaveStatus}
                onOpenLeavePdf={(leave) => setPrintModal({ mode: 'single', record: leave })}
              />
            )}

            {activeTab === 'summaryType' && (
              <SummaryByTypeView
                leaves={appState.leaves}
                fiscalYearBE={selectedFiscalYear}
                onChangeFiscalYear={setSelectedFiscalYear}
                onExportSummaryPdf={isAdmin ? () => setPrintModal({ mode: 'summary' }) : undefined}
              />
            )}

            {isAdmin && activeTab === 'summaryPerson' && (
              <SummaryByPersonView
                users={appState.users}
                leaves={appState.leaves}
                fiscalYearBE={selectedFiscalYear}
                onChangeFiscalYear={setSelectedFiscalYear}
                onExportSummaryPdf={() => setPrintModal({ mode: 'summary' })}
              />
            )}

            {isAdmin && activeTab === 'lineTab' && (
              <LineSettingsView
                config={appState.lineConfig}
                logs={appState.lineLogs}
                onSaveAndTest={handleSaveLineConfig}
              />
            )}

            {isAdmin && activeTab === 'sheetsTab' && (
              <GoogleSheetsView
                users={appState.users}
                leaves={appState.leaves}
                lineLogs={appState.lineLogs}
                sheetConfig={sheetConfig}
                dirtySinceSync={dirtySinceSync}
                onUpdateSheetConfig={(cfg) => {
                  setSheetConfig(cfg);
                  if (!cfg) setDirtySinceSync(false);
                }}
                onMarkSynced={(syncedAt, title, spreadsheetId) => {
                  skipNextDirtyRef.current = true;
                  setDirtySinceSync(false);
                  setSheetConfig({
                    spreadsheetId,
                    spreadsheetTitle: title,
                    lastSyncedAt: syncedAt,
                  });
                }}
                onApplyLoadedData={(loaded) => {
                  skipNextDirtyRef.current = true;
                  setDirtySinceSync(false);
                  setAppState((prev) => {
                    const prevUserMap = new Map(prev.users.map((u) => [u.id, u]));
                    const prevLeaveMap = new Map(prev.leaves.map((l) => [l.id, l]));
                    const mergedUsers =
                      loaded.users.length > 0
                        ? loaded.users.map((u) => ({
                            ...u,
                            avatarUrl: u.avatarUrl || prevUserMap.get(u.id)?.avatarUrl,
                          }))
                        : prev.users;
                    const mergedLeaves = loaded.leaves.map((l) => {
                      const existing = prevLeaveMap.get(l.id);
                      return {
                        ...l,
                        requesterSignature:
                          existing?.requesterSignature || signatures.leaves[l.id]?.requesterSignature,
                        hrReviewerSignature:
                          existing?.hrReviewerSignature || signatures.leaves[l.id]?.hrReviewerSignature,
                        approverSignature:
                          existing?.approverSignature || signatures.leaves[l.id]?.approverSignature,
                      };
                    });
                    return {
                      ...prev,
                      users: mergedUsers,
                      leaves: mergedLeaves,
                      lineLogs: loaded.lineLogs.length > 0 ? loaded.lineLogs : prev.lineLogs,
                    };
                  });
                  setSheetConfig((prev) =>
                    prev
                      ? {
                          ...prev,
                          spreadsheetTitle: loaded.spreadsheetTitle,
                          lastSyncedAt: loaded.loadedAt,
                        }
                      : prev
                  );
                  playChime(soundEnabled, 780);
                  showToast('อัปเดตข้อมูลจาก Google Sheets แล้ว');
                }}
                onApplyLoadedUsers={(loaded) => {
                  skipNextDirtyRef.current = true;
                  if (currentUser && !loaded.users.some((u) => u.id === currentUser.id)) {
                    const matchedByName = loaded.users.find(
                      (u) => u.name.trim() === currentUser.name.trim()
                    );
                    if (matchedByName) {
                      setCurrentUserId(matchedByName.id);
                    }
                  }
                  setAppState((prev) => {
                    const prevUserById = new Map(prev.users.map((u) => [u.id, u]));
                    const prevUserByName = new Map(
                      prev.users.map((u) => [u.name.trim(), u])
                    );
                    const mergedUsers = loaded.users.map((u) => ({
                      ...u,
                      avatarUrl:
                        u.avatarUrl ||
                        prevUserById.get(u.id)?.avatarUrl ||
                        prevUserByName.get(u.name.trim())?.avatarUrl,
                    }));
                    return {
                      ...prev,
                      users: mergedUsers,
                    };
                  });
                  setSheetConfig((prev) =>
                    prev
                      ? {
                          ...prev,
                          spreadsheetTitle: loaded.spreadsheetTitle,
                        }
                      : prev
                  );
                  playChime(soundEnabled, 780);
                  showToast(`ดึงข้อมูลผู้ใช้ ${loaded.users.length} คนจากแท็บ "${loaded.matchedTab}" แล้ว`);
                }}
                onNotify={showToast}
              />
            )}
          </div>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="no-print border-t border-[#f2dae5] bg-white/70 py-5 px-4 text-center text-xs text-[#766181]">
        {SCHOOL_INFO.name} · {SCHOOL_INFO.district} · พัฒนาระบบโดย {SCHOOL_INFO.developerCredit} · รองรับการสำรองและซิงก์ข้อมูลบน Google Sheets
      </footer>

      {/* Modals */}
      {manageStaffOpen && isAdmin && currentUser && (
        <ManageStaffModal
          users={appState.users}
          currentUserId={currentUser.id}
          onClose={() => setManageStaffOpen(false)}
          onAddUser={() => {
            setManageStaffOpen(false);
            setUserModal({ mode: 'add' });
          }}
          onEditUser={(user) => {
            setManageStaffOpen(false);
            setUserModal({ mode: 'edit', user });
          }}
        />
      )}

      {userModal && (
        <UserFormModal
          mode={userModal.mode}
          initialUser={userModal.user}
          isAdminEditor={isAdmin}
          canDelete={isAdmin && userModal.mode === 'edit' && appState.users.length > 1}
          onClose={() => setUserModal(null)}
          onSubmit={handleUserModalSubmit}
          onDelete={handleDeleteUser}
        />
      )}

      {printModal && (printModal.mode === 'single' || isAdmin) && (
        <OfficialPrintModal
          mode={printModal.mode}
          record={printModal.record}
          users={appState.users}
          leaves={appState.leaves}
          signatures={signatures}
          schoolLogoUrl={appState.schoolLogoUrl}
          fiscalYearBE={selectedFiscalYear}
          onClose={() => setPrintModal(null)}
        />
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-xl bg-[#3b2847] text-white text-sm font-medium shadow-lg whitespace-nowrap"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
