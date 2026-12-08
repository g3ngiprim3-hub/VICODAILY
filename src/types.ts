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
  mode: 'guest' | 'google';
  displayName: string;
  email: string;
  uid?: string;
  photoURL?: string;
  syncedAt?: number;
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
  phone?: string;
  channel?: 'email' | 'whatsapp' | 'google';
  role: RoleType;
  status: 'online' | 'invited' | 'pending' | 'offline';
  joinedAt: number;
  color: string;
  verifyCode?: string;
  uid?: string;
  updatedAt?: number;
}

export interface SavedContact {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  preferredRole: RoleType;
  channel: 'email' | 'whatsapp' | 'google';
  createdAt: number;
  updatedAt: number;
}

export interface CollabRoom {
  id: string;
  name: string;
  topic?: string;
  ownerUid: string;
  ownerEmail: string;
  ownerName: string;
  maxParticipants: number;
  requireLogin: boolean;
  defaultRole: RoleType;
  createdAt: number;
  updatedAt: number;
}

export interface RoomLiveScreenState {
  roomId: string;
  adminUid: string;
  adminName: string;
  activeSection: AppSection;
  activeSummary: string;
  pointerX?: number;
  pointerY?: number;
  boardCards: Array<{ id: string; author: string; text: string; time: string }>;
  updatedAt: number;
}

export type TeamChatAttachmentKind = 'image' | 'code' | 'document';

export interface TeamChatAttachmentMeta {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: TeamChatAttachmentKind;
  inlinePreview?: string; // optional tiny thumbnail or metadata
}

export interface TeamChatMessage {
  id: string;
  roomId: string;
  senderUid: string;
  senderName: string;
  senderEmail?: string;
  senderRole: RoleType;
  text: string;
  attachments?: TeamChatAttachmentMeta[];
  createdAt: number;
  updatedAt: number;
}

export interface TeamChatCheckpoint {
  id: string;
  roomId: string;
  label: string;
  messageCount: number;
  messages: TeamChatMessage[];
  createdAt: number;
}

export interface SpreadsheetCellStyle {
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  bg?: string;
  color?: string;
}

export interface SpreadsheetSheet {
  id: string;
  name: string;
  rows: number;
  cols: number;
  cells: Record<string, string>;
  styles: Record<string, SpreadsheetCellStyle>;
}

export interface SpreadsheetDoc {
  id: string;
  title: string;
  sheets: SpreadsheetSheet[];
  activeSheetId: string;
  createdAt: number;
  updatedAt: number;
}

export type MindMapNodeShape = 'pill' | 'card' | 'diamond' | 'hexagon';
export type MindMapBranchStyle = 'bezier' | 'orthogonal' | 'straight';

export interface MindMapNode {
  id: string;
  parentId: string | null;
  text: string;
  note?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  color: string;
  shape: MindMapNodeShape;
  fontSize?: number;
  collapsed?: boolean;
}

export interface MindMapDoc {
  id: string;
  title: string;
  templateId: string;
  branchStyle: MindMapBranchStyle;
  nodes: MindMapNode[];
  createdAt: number;
  updatedAt: number;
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
    spreadsheets: SpreadsheetDoc[];
    mindmaps: MindMapDoc[];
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
  'spreadsheets',
  'mindmaps',
] as const;

export type StoreName = (typeof STORE_NAMES)[number];
