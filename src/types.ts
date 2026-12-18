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

export type AttachmentKind = 'image' | 'pdf' | 'audio' | 'link';

export type AttachmentSyncStatus = 'local' | 'pending' | 'synced' | 'error';

export type AttachmentTargetType = 'note' | 'reminder' | 'alarm';

export interface NoteAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string; // Stored locally in IndexedDB as Base64 data URL (or URL for link)
  kind?: AttachmentKind;
  url?: string;
  durationSec?: number;
  width?: number;
  height?: number;
  compressed?: boolean;
  originalSize?: number;
  syncStatus?: AttachmentSyncStatus;
  syncedAt?: number;
  createdAt?: number;
  updatedAt?: number;
  errorMessage?: string;
  targetType?: AttachmentTargetType;
  targetId?: string;
}

export interface StoredAttachmentRecord extends NoteAttachment {
  targetType: AttachmentTargetType;
  targetId: string;
  createdAt: number;
  updatedAt: number;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  color: NoteColorId;
  emoji?: string;
  pinned: boolean;
  date?: string; // Optional YYYY-MM-DD to display on calendar
  time?: string; // Optional HH:mm
  textColor?: string; // Optional custom text color hex
  toneId?: string; // Optional alarm/notification sound tone id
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

export type AlarmRepeatType = 'once' | 'daily' | 'weekdays' | 'weekly' | 'custom';

export type AlarmSyncState =
  | 'idle'
  | 'loading'
  | 'synced'
  | 'offline'
  | 'guest'
  | 'airgap'
  | 'unauthenticated'
  | 'error';

export interface ReminderItem {
  id: string;
  title: string;
  description: string;
  dateTime: string; // ISO local 'YYYY-MM-DDTHH:mm'
  toneId: string;
  emoji?: string;
  completed: boolean;
  triggered?: boolean;
  repeat?: AlarmRepeatType;
  customDays?: number[]; // 0 (Sun) .. 6 (Sat)
  snoozedUntil?: number;
  attachments?: NoteAttachment[];
  createdAt: number;
  updatedAt?: number;
}

export interface AlarmItem {
  id: string;
  title: string;
  description: string;
  dateTime: string; // ISO local 'YYYY-MM-DDTHH:mm'
  toneId: string;
  emoji?: string;
  enabled: boolean;
  repeat: AlarmRepeatType;
  customDays?: number[]; // 0 (Sun) .. 6 (Sat) for 'custom' recurrence
  lastTriggeredKey?: string;
  snoozedUntil?: number;
  attachments?: NoteAttachment[];
  createdAt: number;
  updatedAt?: number;
}

export interface AlarmCloudRecord {
  id: string;
  ownerId: string;
  kind: 'alarm' | 'reminder';
  title: string;
  description: string;
  dateTime: string;
  toneId: string;
  enabled: boolean;
  completed: boolean;
  triggered: boolean;
  repeat: AlarmRepeatType;
  customDays?: number[];
  lastTriggeredKey?: string;
  snoozedUntil?: number;
  clientCreatedAt: number;
  clientUpdatedAt: number;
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
  customMindMapTemplates?: CustomMindMapTemplate[];
  multiApi?: MultiApiConfig;
  localAi?: LocalAiConfig;
  autoSyncMedia?: boolean;
  agentSkills?: BrainAgentSkill[];
  subscription?: SubscriptionState;
}

export interface BrainAgentSkill {
  id: string;
  name: string;
  description: string;
  fileName: string;
  format: 'md' | 'json' | 'skill';
  content: string;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

export type SubscriptionTier = 'community' | 'pro' | 'teams';

export interface SubscriptionState {
  tier: SubscriptionTier;
  billingCycle: 'monthly' | 'annual';
  licenseToken?: string;
  issuedAt?: number;
  expiresAt?: number;
  offlineGraceUntil?: number;
  customerEmail?: string;
  provider?: 'lemonsqueezy' | 'stripe' | 'offline_token';
}

export type LocalAiDeviceProfile = 'desktop' | 'mobile';
export type LocalAiPreferredProfile = 'auto' | 'desktop' | 'mobile';
export type LocalAiDownloadStatus =
  | 'idle'
  | 'downloading'
  | 'paused_user'
  | 'paused_network'
  | 'paused_background'
  | 'ready'
  | 'error';

export interface LocalAiModelState {
  modelId: string;
  status: LocalAiDownloadStatus;
  downloadedBytes: number;
  totalBytes: number;
  speedBytesPerSec: number;
  etaSeconds: number;
  updatedAt: number;
  errorMessage?: string;
}

export interface LocalAiConfig {
  preferredProfile: LocalAiPreferredProfile;
  activeModelId?: string;
  preferLocalOverApi: boolean;
  completionSoundMuted: boolean;
  completionSoundVolume: number; // 0..1
  models: Record<string, LocalAiModelState>;
}

export type AiProviderId =
  | 'gemini'
  | 'openai'
  | 'claude'
  | 'deepseek'
  | 'groq'
  | 'openrouter'
  | 'mammouth';

export type ApiKeyTestStatus =
  | 'untested'
  | 'valid'
  | 'invalid'
  | 'quota_exceeded'
  | 'duplicate';

export interface ApiKeySlot {
  id: string;
  key: string;
  status: ApiKeyTestStatus;
  detectedModel?: string;
  detectedVersion?: string;
  quotaDetail?: string;
  errorReason?: string;
  testedAt?: number;
}

export interface ProviderApiConfig {
  providerId: AiProviderId;
  selectedVersion: string;
  availableVersions: string[];
  autoDetectLatest: boolean;
  slots: ApiKeySlot[];
}

export interface MultiApiConfig {
  fusionEnabled: boolean;
  providers: Record<AiProviderId, ProviderApiConfig>;
}

export interface BrainAgentMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  providerUsed?: string;
  modelVersionUsed?: string;
  failoverTrace?: string[];
  actionsApplied?: string[];
  checkpointId?: string;
  createdAt: number;
}

export interface BrainAgentCheckpoint {
  id: string;
  label: string;
  target: 'spreadsheet' | 'mindmap' | 'both';
  spreadsheetsSnapshot?: SpreadsheetDoc[];
  mindmapsSnapshot?: MindMapDoc[];
  createdAt: number;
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
  accessPin?: string;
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

export type SpreadsheetNumberFormat =
  | 'general'
  | 'currency_usd'
  | 'currency_eur'
  | 'currency_cny'
  | 'currency_hkd'
  | 'percent'
  | 'date'
  | 'thousands';

export type SpreadsheetBorderStyle = 'none' | 'thin' | 'bottom' | 'all';

export interface SpreadsheetCellStyle {
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  bg?: string;
  color?: string;
  numberFormat?: SpreadsheetNumberFormat;
  border?: SpreadsheetBorderStyle;
}

export interface SpreadsheetMergedRange {
  id: string;
  startRow: number; // 0-indexed
  startCol: number; // 0-indexed
  endRow: number;
  endCol: number;
}

export interface SpreadsheetAttachedChart {
  id: string;
  templateId: string;
  title: string;
  dataRange?: string;
  useLiveCells?: boolean;
  placement?: 'canvas' | 'table';
  tableX?: number;
  tableY?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  zIndex?: number;
  createdAt: number;
}

export interface SpreadsheetAttachedMindMap {
  id: string;
  mindMapId: string;
  title: string;
  branchStyle: MindMapBranchStyle;
  nodes: MindMapNode[];
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  zIndex?: number;
  attachedAt: number;
}

export type QuickBlockKind =
  | 'cashflow'
  | 'budget'
  | 'invoice'
  | 'inventory'
  | 'amortization'
  | 'kpi';

export interface SpreadsheetFloatingBlock {
  id: string;
  kind: QuickBlockKind;
  title: string;
  startCell: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  createdAt: number;
}

export interface SpreadsheetSheet {
  id: string;
  name: string;
  rows: number;
  cols: number;
  cells: Record<string, string>;
  styles: Record<string, SpreadsheetCellStyle>;
  freezeTopRow?: boolean;
  filterText?: string;
  mergedRanges?: SpreadsheetMergedRange[];
  attachedMindMaps?: SpreadsheetAttachedMindMap[];
  attachedCharts?: SpreadsheetAttachedChart[];
  floatingBlocks?: SpreadsheetFloatingBlock[];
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

export interface CustomMindMapTemplate {
  id: string;
  name: string;
  category: string;
  accent: string;
  branchStyle: MindMapBranchStyle;
  nodes: MindMapNode[];
  createdAt: number;
}

export interface CalendarCellMediaImage {
  id: string;
  name: string;
  src: string;
}

export interface CalendarCellMediaLink {
  id: string;
  name: string;
  url: string;
}

export interface CalendarCellEntry {
  id: string;
  kind: 'note' | 'reminder' | 'alarm' | 'event';
  title: string;
  emoji?: string;
  time?: string;
  description?: string;
  dateKey: string; // YYYY-MM-DD
  colorClass: string;
  dotColor: string;
  images?: CalendarCellMediaImage[];
  links?: CalendarCellMediaLink[];
}

export interface ActiveAlarmPopupData {
  id: string;
  kind: 'alarm' | 'reminder';
  title: string;
  emoji?: string;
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
