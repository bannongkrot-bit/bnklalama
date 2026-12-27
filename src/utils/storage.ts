import { AppState, DEFAULT_QUOTAS, SCHOOL_INFO, SignatureStore, StaffUser } from '../types';
import { getFiscalYearBE, getTodayIsoDate } from './dateAndStats';

const STATE_STORAGE_KEY = 'nongkrot_leave_app_state_v1';
const SIG_STORAGE_KEY = 'nongkrot_leave_signatures_v1';

export const SEED_USERS: StaffUser[] = [
  {
    id: 'U001',
    name: SCHOOL_INFO.directorName,
    role: 'director',
    position: SCHOOL_INFO.directorTitle,
    pin: '1234',
    quotas: { ...DEFAULT_QUOTAS },
  },
  {
    id: 'U002',
    name: SCHOOL_INFO.hrReviewerName,
    role: 'staff',
    position: SCHOOL_INFO.hrReviewerTitle,
    pin: '1234',
    quotas: { ...DEFAULT_QUOTAS },
  },
  {
    id: 'U003',
    name: SCHOOL_INFO.developerCredit,
    role: 'teacher',
    position: 'ครูผู้สอน',
    pin: '1234',
    quotas: { ...DEFAULT_QUOTAS },
  },
];

export function createInitialAppState(): AppState {
  return {
    users: SEED_USERS,
    leaves: [],
    lineConfig: {
      token: '',
      to: '',
      webhookUrl: 'https://webhook.site/771dae3b-e5bc-419b-9d0d-5dafff088c1c',
    },
    lineLogs: [],
    schoolBannerUrl: '',
    schoolLogoUrl: '',
  };
}

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) return createInitialAppState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      users: Array.isArray(parsed.users) && parsed.users.length > 0 ? parsed.users : SEED_USERS,
      leaves: Array.isArray(parsed.leaves) ? parsed.leaves : [],
      lineConfig: parsed.lineConfig?.webhookUrl || parsed.lineConfig?.token
        ? parsed.lineConfig
        : { token: '', to: '', webhookUrl: 'https://webhook.site/771dae3b-e5bc-419b-9d0d-5dafff088c1c' },
      lineLogs: Array.isArray(parsed.lineLogs) ? parsed.lineLogs : [],
      schoolBannerUrl: typeof parsed.schoolBannerUrl === 'string' ? parsed.schoolBannerUrl : '',
      schoolLogoUrl: typeof parsed.schoolLogoUrl === 'string' ? parsed.schoolLogoUrl : '',
    };
  } catch {
    return createInitialAppState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadSignatureStore(): SignatureStore {
  try {
    const raw = localStorage.getItem(SIG_STORAGE_KEY);
    if (!raw) return { users: {}, hrReviewer: '', approver: '', leaves: {} };
    const parsed = JSON.parse(raw) as Partial<SignatureStore>;
    return {
      users: parsed.users || {},
      hrReviewer: parsed.hrReviewer || '',
      approver: parsed.approver || '',
      leaves: parsed.leaves || {},
    };
  } catch {
    return { users: {}, hrReviewer: '', approver: '', leaves: {} };
  }
}

export function saveSignatureStore(store: SignatureStore): void {
  try {
    localStorage.setItem(SIG_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function generateNextLeaveId(
  existingIds: string[],
  referenceDateIso?: string
): string {
  const fyBE = getFiscalYearBE(referenceDateIso || getTodayIsoDate());
  const prefix = `LV-${fyBE}-`;
  let maxNum = 0;
  for (const id of existingIds) {
    if (!id.startsWith(prefix)) continue;
    const n = Number(id.slice(prefix.length));
    if (Number.isFinite(n) && n > maxNum) maxNum = n;
  }
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

const SHEET_CONFIG_KEY = 'nongkrot_google_sheet_config_v1';

export interface StoredSheetConfig {
  spreadsheetId: string;
  spreadsheetTitle: string;
  lastSyncedAt: string;
}

export function loadSheetConfig(): StoredSheetConfig | null {
  try {
    const raw = localStorage.getItem(SHEET_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSheetConfig>;
    if (!parsed.spreadsheetId) return null;
    return {
      spreadsheetId: String(parsed.spreadsheetId),
      spreadsheetTitle: String(parsed.spreadsheetTitle || 'สเปรดชีตโรงเรียน'),
      lastSyncedAt: String(parsed.lastSyncedAt || ''),
    };
  } catch {
    return null;
  }
}

export function saveSheetConfig(config: StoredSheetConfig | null): void {
  try {
    if (!config) {
      localStorage.removeItem(SHEET_CONFIG_KEY);
    } else {
      localStorage.setItem(SHEET_CONFIG_KEY, JSON.stringify(config));
    }
  } catch {
    // Ignore storage errors cleanly
  }
}
