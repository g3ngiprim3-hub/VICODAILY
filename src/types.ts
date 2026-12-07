export type LangCode = 'es' | 'en' | 'zh';

export type ThemeId = 'crystal' | 'oled' | 'gamer-pink' | 'gamer-blue';

export type AppSection =
  | 'dashboard'
  | 'notes'
  | 'alarms'
  | 'voice'
  | 'links'
  | 'sandbox'
  | 'collab'
  | 'guide'
  | 'settings';

export type RoleType = 'viewer' | 'editor' | 'guest_admin';

export type NoteColorId = 'sky' | 'indigo' | 'emerald' | 'amber' | 'rose';

export interface NoteAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string; // Stored locally in IndexedDB as Base64 data URL
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  color: NoteColorId;
  pinned: boolean;
  date?: string; // Optional YYYY-MM-DD to display on calendar
  attachments: NoteAttachment[];
  floating?: boolean;
  floatX?: number;
  floatY?: number;
  floatW?: number;
  floatH?: number;
  floatMinimized?: boolean;
  floatLocked?: boolean;
  floatExpanded?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ReminderItem {
  id: string;
  title: string;
  description: string;
  dateTime: string; // ISO local 'YYYY-MM-DDTHH:mm'
  toneId: string;
  completed: boolean;
  triggered?: boolean;
  snoozedUntil?: number;
  createdAt: number;
  updatedAt?: number;
}

export interface AlarmItem {
  id: string;
  title: string;
  description: string;
  dateTime: string; // ISO local 'YYYY-MM-DDTHH:mm'
  toneId: string;
  enabled: boolean;
  repeat: 'once' | 'daily' | 'weekdays' | 'weekly';
  lastTriggeredKey?: string;
  snoozedUntil?: number;
  createdAt: number;
  updatedAt?: number;
}

export interface LinkItem {
  id: string;
  url: string;
  title: string;
  description: string;
  tags: string[];
  favicon: string;
  savedAt: number;
  updatedAt?: number;
}

export interface RssArticle {
  id: string;
  feedId: string;
  feedTitle: string;
  title: string;
  url: string;
  summary: string;
  content: string;
  publishedAt: string;
  category: 'Technology' | 'Science' | 'Medicine' | 'General';
  faviconColor: string;
  faviconLetter: string;
}

export interface RssFeed {
  id: string;
  title: string;
  url: string;
  category: 'Technology' | 'Science' | 'Medicine' | 'General';
  lastFetched: number;
  articles: RssArticle[];
  updatedAt?: number;
}

export interface SandboxCheckpoint {
  id: string;
  title: string;
  code: string;
  createdAt: number;
}

export interface SandboxApp {
  id: string;
  title: string;
  description: string;
  category: 'web' | 'tool' | 'game';
  code: string;
  createdAt: number;
  updatedAt: number;
}

export interface VoiceLog {
  id: string;
  transcript: string;
  lang: LangCode;
  intent: 'note' | 'reminder' | 'alarm' | 'unknown';
  extractedTitle: string;
  extractedDateTime?: string;
  createdItemId?: string;
  timestamp: number;
}

export interface CustomHapticSound {
  id: string;
  name: string;
  dataUrl: string;
  isCustom: boolean;
}

export interface AuthSession {
  mode: 'guest' | 'google' | 'microsoft';
  displayName: string;
  email: string;
  uid?: string;
  photoURL?: string;
  passwordDigest?: string;
  syncedAt?: number;
  googleClientId?: string;
  microsoftClientId?: string;
}

export interface PreSyncRestorePoint {
  id: string;
  createdAt: number;
  reason: 'pre_google_sync' | 'pre_cloud_merge' | 'manual';
  accountEmail?: string;
  counts: {
    notes: number;
    reminders: number;
    alarms: number;
    links: number;
  };
  snapshot: DatabaseSnapshot;
}

export interface AppSettings {
  id: 'app_settings';
  lang: LangCode;
  theme: ThemeId;
  airGap: boolean;
  hapticsEnabled: boolean;
  activeHapticId: string;
  customHaptics: CustomHapticSound[];
  bannerPreset: 'crystal' | 'oled' | 'console' | 'custom';
  customBannerDataUrl?: string;
  showAllFloatingNotes: boolean;
  floatingDiamond: boolean;
  downloadedPacks: string[];
  packSizes?: Record<string, number>;
  lastSublemaIndex: number;
  auth: AuthSession;
  activeRole: RoleType;
  collabSessionId: string;
}

export interface Collaborator {
  id: string;
  name: string;
  email: string;
  role: RoleType;
  status: 'online' | 'invited' | 'offline';
  joinedAt: number;
  color: string;
  updatedAt?: number;
}

export interface CalendarCellEntry {
  id: string;
  kind: 'note' | 'reminder' | 'alarm' | 'event';
  title: string;
  time?: string;
  description?: string;
  dateKey: string; // YYYY-MM-DD
  colorClass: string;
  dotColor: string;
}

export interface ActiveAlarmPopupData {
  id: string;
  kind: 'alarm' | 'reminder';
  title: string;
  description: string;
  dateTime: string;
  toneId: string;
}

export interface ShareTargetDraft {
  url: string;
  title: string;
  text: string;
}

export interface DatabaseSnapshot {
  version: number;
  exportedAt: string;
  stores: {
    notes: NoteItem[];
    reminders: ReminderItem[];
    alarms: AlarmItem[];
    links: LinkItem[];
    rss_feeds: RssFeed[];
    sandbox_checkpoints: SandboxCheckpoint[];
    sandbox_library: SandboxApp[];
    voice_logs: VoiceLog[];
    settings: AppSettings[];
    collaborators: Collaborator[];
  };
}

export const STORE_NAMES = [
  'notes',
  'reminders',
  'alarms',
  'links',
  'rss_feeds',
  'sandbox_checkpoints',
  'sandbox_library',
  'voice_logs',
  'settings',
  'collaborators',
] as const;

export type StoreName = (typeof STORE_NAMES)[number];
