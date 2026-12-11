import React, { Component, useCallback, useEffect, useMemo, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { Eye, RefreshCw } from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  ActiveAlarmPopupData,
  AlarmItem,
  AppSection,
  AppSettings,
  AuthSession,
  BrainAgentCheckpoint,
  CollabRoom,
  Collaborator,
  DatabaseSnapshot,
  LinkItem,
  MindMapDoc,
  NoteItem,
  PreSyncRestorePoint,
  ReminderItem,
  RoleType,
  RoomLiveScreenState,
  RssFeed,
  SandboxApp,
  SandboxCheckpoint,
  SavedContact,
  ShareTargetDraft,
  SpreadsheetDoc,
  StoreName,
  TeamChatCheckpoint,
  TeamChatMessage,
  VoiceLog,
} from './types';
import { I18N } from './data/i18n';
import {
  buildSeedData,
  DEFAULT_SETTINGS,
  ENTERPRISE_TEMPLATE_NOTES,
  NEWS_BATCH_A,
  NEWS_BATCH_B,
  type NewsArticleItem,
} from './data/seedData';
import { pickNextSublemaIndex } from './data/sublemas';
import {
  dbBulkPut,
  dbClearStore,
  dbCreateRestorePoint,
  dbDelete,
  dbDeleteRestorePoint,
  dbExportSnapshot,
  dbGet,
  dbGetAll,
  dbGetRestorePoints,
  dbGetTeamCheckpoints,
  dbImportSnapshot,
  dbPut,
  dbRestoreFromPoint,
  dbSaveTeamCheckpoint,
  dbWipeAllAndCaches,
} from './utils/db';
import { installAirGapInterceptors, setAirGapEnabled, subscribeAirGap } from './utils/airgap';
import { playHapticClick } from './utils/audio';
import { formatLocalDateKey, formatLocalDateTimeInput, generateId, isRoleAllowed } from './utils/core';
import {
  canDeleteTeamChatMessage,
  clearStaleCachedRoomId,
  generateSecureRoomId,
  readCachedRoomId,
  writeCachedRoomId,
} from './utils/collabSecurity';
import { parseVoiceCommand, speakConfirmation, type ParsedVoiceCommand } from './utils/nlp';
import { installRealOfflinePack } from './utils/packs';
import {
  dispatchLockScreenNotification,
  parseLocalDateTimeMs,
  syncAlarmsToServiceWorker,
} from './utils/notifications';
import {
  checkGoogleRedirectResult,
  deleteCloudWorkspaceItem,
  deleteCollabRoomCloud,
  deleteRoomMemberCloud,
  deleteSavedContactCloud,
  deleteTeamChatMessageCloud,
  ensureUserProfile,
  fetchOwnedRoomsOnceCloud,
  publishRoomLiveStateCloud,
  pullCloudWorkspace,
  saveOwnedRoomWithMemberCloud,
  saveTeamChatCheckpointCloud,
  sendTeamChatMessageCloud,
  signOutFirebase,
  subscribeCloudWorkspace,
  subscribeFirebaseAuth,
  subscribeOwnedRoomsCloud,
  subscribeRoomDocCloud,
  subscribeRoomLiveStateCloud,
  subscribeRoomMembersCloud,
  subscribeSavedContactsCloud,
  subscribeTeamChatCheckpointsCloud,
  subscribeTeamChatCloud,
  testConnection,
  upsertCloudWorkspaceItem,
  upsertRoomMemberCloud,
  upsertSavedContactCloud,
  verifyAndPrepareRoomSubscriptionCloud,
  type RemoteWorkspaceChange,
} from './utils/firebase';
import {
  getRecordTimestamp,
  mergeLocalAndCloudSnapshots,
  pickSyncableSettings,
  toSafeFirestoreDocId,
} from './utils/sync';

import { WelcomeScreen } from './components/WelcomeScreen';
import { TopNavBar } from './components/TopNavBar';
import { SwitchDock } from './components/SwitchDock';
import { DashboardView } from './components/DashboardView';
import { NotesView } from './components/NotesView';
import { FloatingNotesLayer } from './components/FloatingNotesLayer';
import { AlarmsView } from './components/AlarmsView';
import { HolographicAlarmModal } from './components/HolographicAlarmModal';
import { FloatingDiamondWidget, VoiceDiamondView } from './components/VoiceDiamondView';
import { LinksRssView, PocketShareModal } from './components/LinksRssView';
import { SandboxView } from './components/SandboxView';
import { CollaborationView } from './components/CollaborationView';
import { GuideView } from './components/GuideView';
import { SettingsView } from './components/SettingsView';
import { NewsReaderModal, type ReadableArticle } from './components/NewsReaderModal';
import { createStarterSpreadsheet } from './components/BrainSpreadsheets';
import { createStarterMindMap } from './components/BrainMindMap';
import { FloatingVideoCallOverlay } from './components/TeamChatFloatingWidget';

const VALID_SECTIONS: AppSection[] = [
  'dashboard',
  'notes',
  'alarms',
  'voice',
  'links',
  'sandbox',
  'collab',
  'guide',
  'settings',
];

interface ErrorBoundaryState {
  hasError: boolean;
}

class VicoErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('VICO DAILY UI boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl p-6 vico-glass-strong text-center space-y-3">
            <h2 className="font-display font-bold text-lg">VICO DAILY</h2>
            <p className="text-sm opacity-75">
              Something interrupted the view. Your local IndexedDB data remains safe.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-sky-500 text-white text-sm font-semibold hover:bg-sky-600 transition"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  return (
    <VicoErrorBoundary>
      <AppWorkspace />
    </VicoErrorBoundary>
  );
}

function AppWorkspace() {
  const [ready, setReady] = useState(false);
  const [entered, setEntered] = useState(false);
  const [section, setSection] = useState<AppSection>('dashboard');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [sublemaIndex, setSublemaIndex] = useState<number>(() => Math.floor(Math.random() * 100));

  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [alarms, setAlarms] = useState<AlarmItem[]>([]);
  const [links, setLinks] = useState<LinkItem[]>([]);
  const [feeds, setFeeds] = useState<RssFeed[]>([]);
  const [checkpoints, setCheckpoints] = useState<SandboxCheckpoint[]>([]);
  const [sandboxLibrary, setSandboxLibrary] = useState<SandboxApp[]>([]);
  const [voiceLogs, setVoiceLogs] = useState<VoiceLog[]>([]);
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [spreadsheets, setSpreadsheets] = useState<SpreadsheetDoc[]>([]);
  const [mindmaps, setMindmaps] = useState<MindMapDoc[]>([]);
  const [collabRooms, setCollabRooms] = useState<CollabRoom[]>([]);
  const [savedContacts, setSavedContacts] = useState<SavedContact[]>([]);
  const [teamMessages, setTeamMessages] = useState<TeamChatMessage[]>([]);
  const [teamCheckpoints, setTeamCheckpoints] = useState<TeamChatCheckpoint[]>([]);
  const [roomLiveState, setRoomLiveState] = useState<RoomLiveScreenState | null>(null);
  const [joinedViaLink, setJoinedViaLink] = useState(false);
  const [teamCallOpen, setTeamCallOpen] = useState(false);
  const [isManualSyncing, setIsManualSyncing] = useState(false);
  const [pullOffset, setPullOffset] = useState(0);
  const pullStartYRef = useRef<number | null>(null);
  const [restorePoints, setRestorePoints] = useState<PreSyncRestorePoint[]>([]);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [redirectErrorCode, setRedirectErrorCode] = useState<string | undefined>(undefined);

  const [newsBatchFlag, setNewsBatchFlag] = useState(false);
  const [readerArticle, setReaderArticle] = useState<ReadableArticle | null>(null);
  const [activeAlarmPopup, setActiveAlarmPopup] = useState<ActiveAlarmPopupData | null>(null);
  const [focusedNoteId, setFocusedNoteId] = useState<string | null>(null);
  const [lastVoiceResult, setLastVoiceResult] = useState<ParsedVoiceCommand | null>(null);
  const [shareDraft, setShareDraft] = useState<{ draft: ShareTargetDraft; external: boolean } | null>(null);
  const [blockedCount, setBlockedCount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const settingsRef = useRef<AppSettings>(settings);
  settingsRef.current = settings;
  const firebaseUserRef = useRef<User | null>(firebaseUser);
  firebaseUserRef.current = firebaseUser;
  const knownCloudDocIdsRef = useRef<Set<string>>(new Set());
  const cloudSyncInProgressRef = useRef(false);
  const initialCloudSyncedUidRef = useRef<string | null>(null);
  const pendingSyncTimersRef = useRef<Map<string, number>>(new Map());
  const [verifiedCloudRoomId, setVerifiedCloudRoomId] = useState<string | null>(null);
  const verifiedCloudRoomIdRef = useRef<string | null>(null);
  verifiedCloudRoomIdRef.current = verifiedCloudRoomId;
  const roomBootstrapPromisesRef = useRef<Map<string, Promise<void>>>(new Map());
  const connectionTestedRef = useRef(false);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const cancelAllPendingCloudTimers = useCallback(() => {
    pendingSyncTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
    pendingSyncTimersRef.current.clear();
  }, []);

  const scheduleCloudUpsert = useCallback(
    (store: StoreName, item: Record<string, unknown> & { id: string }, delayMs = 250) => {
      const user = firebaseUserRef.current;
      const cur = settingsRef.current;
      if (!user || cur.airGap || cur.auth.mode !== 'google') return;

      const docKey = toSafeFirestoreDocId(store, item.id);
      const existingTimer = pendingSyncTimersRef.current.get(docKey);
      if (existingTimer) window.clearTimeout(existingTimer);

      const timer = window.setTimeout(() => {
        pendingSyncTimersRef.current.delete(docKey);
        const latestUser = firebaseUserRef.current;
        const latestSettings = settingsRef.current;
        if (!latestUser || latestUser.uid !== user.uid || latestSettings.airGap || latestSettings.auth.mode !== 'google') {
          return;
        }
        upsertCloudWorkspaceItem(latestUser.uid, store, item, knownCloudDocIdsRef.current).catch((err) => {
          console.warn('VICO cloud upsert deferred:', err);
        });
      }, delayMs);

      pendingSyncTimersRef.current.set(docKey, timer);
    },
    []
  );

  const scheduleCloudDelete = useCallback((store: StoreName, itemId: string) => {
    const user = firebaseUserRef.current;
    const cur = settingsRef.current;
    if (!user || cur.airGap || cur.auth.mode !== 'google') return;

    const docKey = toSafeFirestoreDocId(store, itemId);
    const existingTimer = pendingSyncTimersRef.current.get(docKey);
    if (existingTimer) {
      window.clearTimeout(existingTimer);
      pendingSyncTimersRef.current.delete(docKey);
    }

    deleteCloudWorkspaceItem(user.uid, store, itemId, knownCloudDocIdsRef.current).catch((err) => {
      console.warn('VICO cloud delete deferred:', err);
    });
  }, []);

  const applySnapshotCollections = useCallback((snap: DatabaseSnapshot, preservedSettings?: AppSettings) => {
    setNotes(snap.stores.notes || []);
    setReminders(snap.stores.reminders || []);
    setAlarms(snap.stores.alarms || []);
    setLinks(snap.stores.links || []);
    setFeeds(snap.stores.rss_feeds || []);
    setCheckpoints(snap.stores.sandbox_checkpoints || []);
    setSandboxLibrary(snap.stores.sandbox_library || []);
    setVoiceLogs([...(snap.stores.voice_logs || [])].sort((x, y) => y.timestamp - x.timestamp));
    setCollaborators(snap.stores.collaborators || []);
    if (snap.stores.spreadsheets?.length) setSpreadsheets(snap.stores.spreadsheets);
    if (snap.stores.mindmaps?.length) setMindmaps(snap.stores.mindmaps);

    const nextSettings = preservedSettings || snap.stores.settings?.[0];
    if (nextSettings) {
      setSettings(nextSettings);
      setAirGapEnabled(nextSettings.airGap);
    }
  }, []);

  const hydrateAll = useCallback(async () => {
    installAirGapInterceptors();
    let storedSettings = await dbGet<AppSettings>('settings', 'app_settings');
    const existingNotes = await dbGetAll<NoteItem>('notes');

    if (!storedSettings && existingNotes.length === 0) {
      const seed = buildSeedData(new Date());
      storedSettings = {
        ...DEFAULT_SETTINGS,
        lastSublemaIndex: pickNextSublemaIndex(0),
      };
      await Promise.all([
        dbPut('settings', storedSettings),
        dbBulkPut('notes', seed.notes),
        dbBulkPut('reminders', seed.reminders),
        dbBulkPut('alarms', seed.alarms),
        dbBulkPut('links', seed.links),
        dbBulkPut('rss_feeds', seed.rss_feeds),
        dbBulkPut('sandbox_checkpoints', seed.sandbox_checkpoints),
        dbBulkPut('sandbox_library', seed.sandbox_library),
        dbBulkPut('collaborators', seed.collaborators),
      ]);
    } else if (!storedSettings) {
      storedSettings = { ...DEFAULT_SETTINGS };
      await dbPut('settings', storedSettings);
    } else {
      // Pick a distinct dynamic sublema on every launch & normalize legacy auth modes
      const nextIdx = pickNextSublemaIndex(storedSettings.lastSublemaIndex ?? 0);
      const rawAuth = storedSettings.auth as { mode?: string } | undefined;
      const safeAuth: AuthSession =
        rawAuth && rawAuth.mode === 'google'
          ? {
              mode: 'google',
              displayName: storedSettings.auth.displayName,
              email: storedSettings.auth.email,
              uid: storedSettings.auth.uid,
              photoURL: storedSettings.auth.photoURL,
              syncedAt: storedSettings.auth.syncedAt,
            }
          : { ...DEFAULT_SETTINGS.auth };
      storedSettings = {
        ...DEFAULT_SETTINGS,
        ...storedSettings,
        auth: safeAuth,
        lastSublemaIndex: nextIdx,
      };
      await dbPut('settings', storedSettings);
    }

    const [n, r, a, l, f, cp, lib, vl, col, rp, xls, mmaps, chatCps] = await Promise.all([
      dbGetAll<NoteItem>('notes'),
      dbGetAll<ReminderItem>('reminders'),
      dbGetAll<AlarmItem>('alarms'),
      dbGetAll<LinkItem>('links'),
      dbGetAll<RssFeed>('rss_feeds'),
      dbGetAll<SandboxCheckpoint>('sandbox_checkpoints'),
      dbGetAll<SandboxApp>('sandbox_library'),
      dbGetAll<VoiceLog>('voice_logs'),
      dbGetAll<Collaborator>('collaborators'),
      dbGetRestorePoints(),
      dbGetAll<SpreadsheetDoc>('spreadsheets'),
      dbGetAll<MindMapDoc>('mindmaps'),
      dbGetTeamCheckpoints(),
    ]);

    let finalSheets = xls;
    if (finalSheets.length === 0) {
      const starterSheet = createStarterSpreadsheet(storedSettings.lang);
      starterSheet.activeSheetId = starterSheet.sheets[0].id;
      finalSheets = [starterSheet];
      await dbPut('spreadsheets', starterSheet).catch(() => undefined);
    }
    let finalMaps = mmaps;
    if (finalMaps.length === 0) {
      const starterMap = createStarterMindMap(storedSettings.lang);
      finalMaps = [starterMap];
      await dbPut('mindmaps', starterMap).catch(() => undefined);
    }

    setSettings(storedSettings);
    setSublemaIndex(storedSettings.lastSublemaIndex);
    setAirGapEnabled(storedSettings.airGap);
    setNotes(n);
    setReminders(r);
    setAlarms(a);
    setLinks(l);
    setFeeds(f);
    setCheckpoints(cp);
    setSandboxLibrary(lib);
    setVoiceLogs(vl.sort((x, y) => y.timestamp - x.timestamp));
    setCollaborators(col);
    setSpreadsheets(finalSheets);
    setMindmaps(finalMaps);
    setTeamCheckpoints(chatCps);
    setRestorePoints(rp);

    if (!storedSettings.airGap && !connectionTestedRef.current) {
      connectionTestedRef.current = true;
      void testConnection();
    }

    // Handle URL query flags: ?autostart=1, ?section=..., ?room=..., Web Share Target (?share_target=1)
    const params = new URLSearchParams(window.location.search);
    const paramSection = params.get('section') as AppSection | null;
    if (paramSection && VALID_SECTIONS.includes(paramSection)) {
      setSection(paramSection);
    }
    if (params.get('room')) {
      const room = params.get('room')!;
      setJoinedViaLink(true);
      const updated: AppSettings = {
        ...storedSettings,
        collabSessionId: room,
        activeRole: 'viewer',
      };
      setSettings(updated);
      await dbPut('settings', updated);
    }
    const shareUrl = params.get('share_url') || '';
    const shareTitle = params.get('share_title') || '';
    const shareText = params.get('share_text') || '';
    if (params.get('share_target') === '1' || shareUrl) {
      setEntered(true);
      setSection('links');
      setShareDraft({
        draft: {
          url: shareUrl || (shareText.match(/https?:\/\/\S+/)?.[0] ?? ''),
          title: shareTitle,
          text: shareText,
        },
        external: true,
      });
    } else if (params.get('autostart') === '1' || sessionStorage.getItem('vico_entered') === '1') {
      setEntered(true);
    }

    setReady(true);
  }, []);

  useEffect(() => {
    hydrateAll().catch(() => setReady(true));
    return () => cancelAllPendingCloudTimers();
  }, [cancelAllPendingCloudTimers, hydrateAll]);

  // Subscribe to Firebase Auth state & complete redirect login if returning from OAuth redirect
  useEffect(() => {
    return subscribeFirebaseAuth((user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready || entered) return;
    let active = true;
    checkGoogleRedirectResult()
      .then(({ session, errorCode }) => {
        if (!active) return;
        if (session) {
          setRedirectErrorCode(undefined);
          updateSettings({ auth: session });
          sessionStorage.setItem('vico_entered', '1');
          setEntered(true);
        } else if (errorCode) {
          setRedirectErrorCode(errorCode);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [entered, ready]);

  const applyRemoteWorkspaceChanges = useCallback(async (changes: RemoteWorkspaceChange[]) => {
    for (const ch of changes) {
      const { type, docId, record } = ch;
      if (type === 'upsert') {
        knownCloudDocIdsRef.current.add(docId);
      } else {
        knownCloudDocIdsRef.current.delete(docId);
      }

      if (record.store === 'settings') {
        if (type === 'upsert' && record.itemId === 'app_settings') {
          const p = record.payload as Partial<AppSettings>;
          setSettings((prev) => {
            const next: AppSettings = {
              ...prev,
              lang: p.lang ?? prev.lang,
              theme: p.theme ?? prev.theme,
              hapticsEnabled: p.hapticsEnabled ?? prev.hapticsEnabled,
              activeHapticId: p.activeHapticId ?? prev.activeHapticId,
              showAllFloatingNotes: p.showAllFloatingNotes ?? prev.showAllFloatingNotes,
              floatingDiamond: p.floatingDiamond ?? prev.floatingDiamond,
            };
            dbPut('settings', next).catch(() => undefined);
            return next;
          });
        }
        continue;
      }

      if (type === 'remove') {
        dbDelete(record.store, record.itemId).catch(() => undefined);
        switch (record.store) {
          case 'notes':
            setNotes((prev) => prev.filter((x) => x.id !== record.itemId));
            break;
          case 'reminders':
            setReminders((prev) => prev.filter((x) => x.id !== record.itemId));
            break;
          case 'alarms':
            setAlarms((prev) => prev.filter((x) => x.id !== record.itemId));
            break;
          case 'links':
            setLinks((prev) => prev.filter((x) => x.id !== record.itemId));
            break;
          case 'rss_feeds':
            setFeeds((prev) => prev.filter((x) => x.id !== record.itemId));
            break;
          case 'sandbox_checkpoints':
            setCheckpoints((prev) => prev.filter((x) => x.id !== record.itemId));
            break;
          case 'sandbox_library':
            setSandboxLibrary((prev) => prev.filter((x) => x.id !== record.itemId));
            break;
          case 'voice_logs':
            setVoiceLogs((prev) => prev.filter((x) => x.id !== record.itemId));
            break;
          case 'collaborators':
            setCollaborators((prev) => prev.filter((x) => x.id !== record.itemId));
            break;
          case 'spreadsheets':
            setSpreadsheets((prev) => prev.filter((x) => x.id !== record.itemId));
            break;
          case 'mindmaps':
            setMindmaps((prev) => prev.filter((x) => x.id !== record.itemId));
            break;
        }
        continue;
      }

      const incoming = {
        ...(record.payload || {}),
        id: record.itemId,
      } as Record<string, unknown> & { id: string };

      const upsertByNewerTs = <T extends { id: string }>(
        list: T[],
        candidate: T
      ): { nextList: T[]; changed: boolean; mergedItem?: T } => {
        const idx = list.findIndex((x) => x.id === candidate.id);
        if (idx < 0) {
          return { nextList: [candidate, ...list], changed: true, mergedItem: candidate };
        }
        const existing = list[idx] as unknown as Record<string, unknown>;
        const localTs = getRecordTimestamp(existing);
        const remoteTs = record.clientUpdatedAt || getRecordTimestamp(candidate as unknown as Record<string, unknown>);
        if (remoteTs <= localTs) {
          return { nextList: list, changed: false };
        }
        const merged = { ...existing, ...candidate, id: candidate.id } as T;
        return {
          nextList: list.map((x) => (x.id === candidate.id ? merged : x)),
          changed: true,
          mergedItem: merged,
        };
      };

      switch (record.store) {
        case 'notes':
          setNotes((prev) => {
            const res = upsertByNewerTs(prev, incoming as unknown as NoteItem);
            if (res.changed && res.mergedItem) dbPut('notes', res.mergedItem).catch(() => undefined);
            return res.nextList;
          });
          break;
        case 'reminders':
          setReminders((prev) => {
            const res = upsertByNewerTs(prev, incoming as unknown as ReminderItem);
            if (res.changed && res.mergedItem) dbPut('reminders', res.mergedItem).catch(() => undefined);
            return res.nextList;
          });
          break;
        case 'alarms':
          setAlarms((prev) => {
            const res = upsertByNewerTs(prev, incoming as unknown as AlarmItem);
            if (res.changed && res.mergedItem) dbPut('alarms', res.mergedItem).catch(() => undefined);
            return res.nextList;
          });
          break;
        case 'links':
          setLinks((prev) => {
            const res = upsertByNewerTs(prev, incoming as unknown as LinkItem);
            if (res.changed && res.mergedItem) dbPut('links', res.mergedItem).catch(() => undefined);
            return res.nextList;
          });
          break;
        case 'rss_feeds':
          setFeeds((prev) => {
            const res = upsertByNewerTs(prev, incoming as unknown as RssFeed);
            if (res.changed && res.mergedItem) dbPut('rss_feeds', res.mergedItem).catch(() => undefined);
            return res.nextList;
          });
          break;
        case 'sandbox_checkpoints':
          setCheckpoints((prev) => {
            const res = upsertByNewerTs(prev, incoming as unknown as SandboxCheckpoint);
            if (res.changed && res.mergedItem) dbPut('sandbox_checkpoints', res.mergedItem).catch(() => undefined);
            return res.nextList;
          });
          break;
        case 'sandbox_library':
          setSandboxLibrary((prev) => {
            const res = upsertByNewerTs(prev, incoming as unknown as SandboxApp);
            if (res.changed && res.mergedItem) dbPut('sandbox_library', res.mergedItem).catch(() => undefined);
            return res.nextList;
          });
          break;
        case 'voice_logs':
          setVoiceLogs((prev) => {
            const res = upsertByNewerTs(prev, incoming as unknown as VoiceLog);
            if (res.changed && res.mergedItem) dbPut('voice_logs', res.mergedItem).catch(() => undefined);
            return res.nextList.sort((x, y) => y.timestamp - x.timestamp);
          });
          break;
        case 'collaborators':
          setCollaborators((prev) => {
            const res = upsertByNewerTs(prev, incoming as unknown as Collaborator);
            if (res.changed && res.mergedItem) dbPut('collaborators', res.mergedItem).catch(() => undefined);
            return res.nextList;
          });
          break;
        case 'spreadsheets':
          setSpreadsheets((prev) => {
            const res = upsertByNewerTs(prev, incoming as unknown as SpreadsheetDoc);
            if (res.changed && res.mergedItem) dbPut('spreadsheets', res.mergedItem).catch(() => undefined);
            return res.nextList;
          });
          break;
        case 'mindmaps':
          setMindmaps((prev) => {
            const res = upsertByNewerTs(prev, incoming as unknown as MindMapDoc);
            if (res.changed && res.mergedItem) dbPut('mindmaps', res.mergedItem).catch(() => undefined);
            return res.nextList;
          });
          break;
      }
    }
  }, []);

  const executeBidirectionalCloudSync = useCallback(
    async (user: User, silent = false) => {
      if (cloudSyncInProgressRef.current) return;
      cloudSyncInProgressRef.current = true;
      setIsManualSyncing(true);
      try {
        await dbCreateRestorePoint('pre_google_sync', user.email || settingsRef.current.auth.email);
        const freshPoints = await dbGetRestorePoints();
        setRestorePoints(freshPoints);

        await ensureUserProfile(user);
        const { records, existingDocIds } = await pullCloudWorkspace(user.uid);
        knownCloudDocIdsRef.current = existingDocIds;

        const localSnap = await dbExportSnapshot();
        const { mergedSnapshot, itemsToPush } = mergeLocalAndCloudSnapshots(
          localSnap,
          records,
          settingsRef.current.auth.syncedAt || 0
        );

        const baseSettings = mergedSnapshot.stores.settings[0] || settingsRef.current;
        const syncedNow = Date.now();
        const finalSettings: AppSettings = {
          ...baseSettings,
          airGap: settingsRef.current.airGap,
          auth: {
            ...baseSettings.auth,
            mode: 'google',
            uid: user.uid,
            email: user.email || baseSettings.auth.email,
            displayName: user.displayName || baseSettings.auth.displayName,
            photoURL: user.photoURL || baseSettings.auth.photoURL,
            syncedAt: syncedNow,
          },
        };
        mergedSnapshot.stores.settings = [finalSettings];

        await dbImportSnapshot(mergedSnapshot, 'replace');
        applySnapshotCollections(mergedSnapshot, finalSettings);

        for (const entry of itemsToPush) {
          if (settingsRef.current.airGap) break;
          await upsertCloudWorkspaceItem(
            user.uid,
            entry.store,
            entry.item,
            knownCloudDocIdsRef.current
          );
        }

        initialCloudSyncedUidRef.current = user.uid;
        if (!silent) {
          const l = finalSettings.lang;
          notify(
            l === 'zh'
              ? 'Google 云端已同步，同步前恢复点已保存。'
              : l === 'es'
              ? 'Sincronización con Google completada · Punto de restauración guardado.'
              : 'Google cloud sync complete · Pre-sync restore point saved.'
          );
        }
      } catch (err) {
        console.warn('Google Cloud sync deferred cleanly:', err);
      } finally {
        cloudSyncInProgressRef.current = false;
        setIsManualSyncing(false);
      }
    },
    [applySnapshotCollections, notify]
  );

  const handleManualSync = useCallback(() => {
    const curSettings = settingsRef.current;
    const curUser = firebaseUserRef.current;
    const curT = I18N[curSettings.lang];
    if (curSettings.airGap) {
      notify(curT.newsBlockedByAirGap);
      return;
    }
    if (!curUser || curSettings.auth.mode !== 'google') {
      notify(curT.sincRequiresGoogle);
      return;
    }
    void executeBidirectionalCloudSync(curUser, false);
  }, [executeBidirectionalCloudSync, notify]);

  // Automatic Google Cloud Sync (creates Pre-Sync Restore Point first) + Live Multi-Device Subscription
  useEffect(() => {
    if (!ready || !authReady || !firebaseUser || settings.auth.mode !== 'google' || settings.airGap) {
      return;
    }

    let cancelled = false;
    let unsubscribeLive: (() => void) | null = null;

    const runSyncAndListen = async () => {
      if (initialCloudSyncedUidRef.current !== firebaseUser.uid) {
        await executeBidirectionalCloudSync(firebaseUser, false);
      }
      if (cancelled || settingsRef.current.airGap) return;

      unsubscribeLive = subscribeCloudWorkspace(
        firebaseUser.uid,
        (changes, hasPendingWrites) => {
          if (hasPendingWrites || cancelled) return;
          void applyRemoteWorkspaceChanges(changes);
        },
        (err) => {
          console.warn('Cloud realtime listener paused:', err);
        }
      );
    };

    void runSyncAndListen();

    return () => {
      cancelled = true;
      unsubscribeLive?.();
    };
  }, [
    ready,
    authReady,
    firebaseUser,
    settings.auth.mode,
    settings.airGap,
    executeBidirectionalCloudSync,
    applyRemoteWorkspaceChanges,
  ]);

  // Subscribe to Owned Rooms, Saved Contacts, Active Room Members, Team Chat, Checkpoints & Live Mirror when Google connected
  useEffect(() => {
    if (!ready || !authReady || !firebaseUser || settings.auth.mode !== 'google' || settings.airGap) {
      setVerifiedCloudRoomId(null);
      return;
    }

    const cachedRoomId = readCachedRoomId();
    const roomId = (settings.collabSessionId || cachedRoomId || '').trim();
    let cancelled = false;
    const unsubs: Array<() => void> = [];
    const subcollectionUnsubs: Array<() => void> = [];

    const teardownSubcollections = () => {
      while (subcollectionUnsubs.length > 0) {
        const u = subcollectionUnsubs.pop();
        try {
          u?.();
        } catch {
          // ignore
        }
      }
      setVerifiedCloudRoomId((prev) => (prev === roomId ? null : prev));
    };

    const handleSubcollectionError = (err: unknown) => {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : String(err);
      if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions')) {
        teardownSubcollections();
        clearStaleCachedRoomId(roomId);
      }
    };

    unsubs.push(subscribeOwnedRoomsCloud(firebaseUser.uid, setCollabRooms));
    unsubs.push(subscribeSavedContactsCloud(firebaseUser.uid, setSavedContacts));

    if (!roomId) {
      setVerifiedCloudRoomId(null);
      return () => {
        cancelled = true;
        unsubs.forEach((u) => u());
      };
    }

    setVerifiedCloudRoomId(null);

    const verifyAndAttachRoom = async () => {
      const pendingCreate = roomBootstrapPromisesRef.current.get(roomId);
      if (pendingCreate) {
        try {
          await pendingCreate;
        } catch {
          // handled below by verification
        }
      }
      if (cancelled) return;

      let checkResult;
      try {
        checkResult = await verifyAndPrepareRoomSubscriptionCloud(roomId, firebaseUser, joinedViaLink);
      } catch {
        if (!cancelled) {
          clearStaleCachedRoomId(roomId);
          setVerifiedCloudRoomId(null);
        }
        return;
      }
      if (cancelled) return;

      const { eligibility, room } = checkResult;
      if (!eligibility.allowed) {
        if (eligibility.shouldClearCache) {
          clearStaleCachedRoomId(roomId);
        }
        if (joinedViaLink) {
          setJoinedViaLink(false);
        }
        const ownedRooms = await fetchOwnedRoomsOnceCloud(firebaseUser.uid).catch(() => []);
        if (cancelled) return;

        if (ownedRooms.length > 0 && ownedRooms[0].id !== roomId) {
          writeCachedRoomId(ownedRooms[0].id);
          setSettings((prev) => {
            const next = { ...prev, collabSessionId: ownedRooms[0].id };
            dbPut('settings', next).catch(() => undefined);
            return next;
          });
        } else if (eligibility.reason === 'not_owner_or_member' || joinedViaLink) {
          const freshLocalRoomId = generateSecureRoomId();
          setSettings((prev) => {
            const next = { ...prev, collabSessionId: freshLocalRoomId };
            dbPut('settings', next).catch(() => undefined);
            return next;
          });
        }
        return;
      }

      writeCachedRoomId(roomId);
      if (room) {
        setCollabRooms((prev) =>
          prev.some((x) => x.id === room.id) ? prev.map((x) => (x.id === room.id ? room : x)) : [room, ...prev]
        );
      }
      if (eligibility.isOwner && joinedViaLink) {
        setJoinedViaLink(false);
      } else if (!eligibility.isOwner && eligibility.effectiveRole && eligibility.effectiveRole !== settingsRef.current.activeRole) {
        setSettings((prev) => {
          const next = { ...prev, activeRole: eligibility.effectiveRole! };
          dbPut('settings', next).catch(() => undefined);
          return next;
        });
      }

      setVerifiedCloudRoomId(roomId);

      subcollectionUnsubs.push(
        subscribeRoomDocCloud(
          roomId,
          (updatedRoom) => {
            if (!updatedRoom) {
              teardownSubcollections();
              clearStaleCachedRoomId(roomId);
              return;
            }
            setCollabRooms((prev) =>
              prev.some((x) => x.id === updatedRoom.id)
                ? prev.map((x) => (x.id === updatedRoom.id ? updatedRoom : x))
                : [updatedRoom, ...prev]
            );
          },
          handleSubcollectionError
        )
      );

      subcollectionUnsubs.push(
        subscribeRoomMembersCloud(
          roomId,
          (members) => {
            if (members.length > 0) {
              setCollaborators(members);
              const me = members.find((m) => m.uid === firebaseUser.uid);
              if (me && joinedViaLink && me.role !== settingsRef.current.activeRole) {
                setSettings((prev) => ({ ...prev, activeRole: me.role }));
              }
            }
          },
          handleSubcollectionError
        )
      );

      subcollectionUnsubs.push(
        subscribeTeamChatCloud(
          roomId,
          (msgs) => {
            setTeamMessages(msgs);
          },
          handleSubcollectionError
        )
      );

      subcollectionUnsubs.push(
        subscribeTeamChatCheckpointsCloud(
          roomId,
          (cloudCps) => {
            if (cloudCps.length === 0) return;
            setTeamCheckpoints((prev) => {
              const byId = new Map<string, TeamChatCheckpoint>();
              prev.forEach((c) => byId.set(c.id, c));
              cloudCps.forEach((c) => {
                byId.set(c.id, c);
                void dbSaveTeamCheckpoint(c).catch(() => undefined);
              });
              return Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
            });
          },
          handleSubcollectionError
        )
      );

      subcollectionUnsubs.push(
        subscribeRoomLiveStateCloud(roomId, setRoomLiveState, handleSubcollectionError)
      );
    };

    void verifyAndAttachRoom();

    return () => {
      cancelled = true;
      teardownSubcollections();
      unsubs.forEach((u) => u());
    };
  }, [authReady, firebaseUser, joinedViaLink, ready, settings.airGap, settings.auth.mode, settings.collabSessionId]);

  // Broadcast live Admin screen state when active room owner moves around
  useEffect(() => {
    if (!firebaseUser || settings.auth.mode !== 'google' || settings.airGap) return;
    if (settings.activeRole !== 'guest_admin' || joinedViaLink) return;
    if (!verifiedCloudRoomId || verifiedCloudRoomId !== settings.collabSessionId) return;
    const timer = window.setTimeout(() => {
      void publishRoomLiveStateCloud({
        roomId: verifiedCloudRoomId,
        adminUid: firebaseUser.uid,
        adminName: firebaseUser.displayName || settings.auth.displayName || 'Admin',
        activeSection: section,
        activeSummary: I18N[settings.lang].nav[section],
        boardCards: roomLiveState?.boardCards || [],
        updatedAt: Date.now(),
      }).catch(() => undefined);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [firebaseUser, joinedViaLink, roomLiveState?.boardCards, section, settings.activeRole, settings.airGap, settings.auth.displayName, settings.auth.mode, settings.collabSessionId, settings.lang, verifiedCloudRoomId]);

  // Sync theme + dark class + html lang attribute cleanly (no split-brain contrast)
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    root.setAttribute('lang', settings.lang);
    if (settings.theme === 'crystal') {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
  }, [settings.theme, settings.lang]);

  // Subscribe to Air-Gap blocked external request count
  useEffect(() => {
    return subscribeAirGap((st) => {
      setBlockedCount(st.blockedCount);
    });
  }, []);

  // Listen to Service Worker lock-screen notification action clicks
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMsg = (ev: MessageEvent) => {
      if (ev.data?.type === 'ALARM_NOTIFICATION_ACTION') {
        const { action } = ev.data;
        if (action === 'snooze-5') {
          setActiveAlarmPopup(null);
          notify(settings.lang === 'zh' ? '已延后 5 分钟。' : settings.lang === 'en' ? 'Alarm snoozed 5 min.' : 'Alarma pospuesta 5 minutos.');
        } else if (action === 'snooze-10') {
          setActiveAlarmPopup(null);
          notify(settings.lang === 'zh' ? '已延后 10 分钟。' : settings.lang === 'en' ? 'Alarm snoozed 10 min.' : 'Alarma pospuesta 10 minutos.');
        } else if (action === 'dismiss') {
          setActiveAlarmPopup(null);
        }
      }
    };
    navigator.serviceWorker.addEventListener('message', onMsg);
    return () => navigator.serviceWorker.removeEventListener('message', onMsg);
  }, [notify, settings.lang]);

  // Cross-tab BroadcastChannel sync so 2 tabs stay live in sync
  const syncChannelRef = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('vico-daily-db-sync');
    syncChannelRef.current = ch;
    ch.onmessage = (ev) => {
      if (ev.data?.type === 'REFRESH_STORE') {
        dbGetAll<NoteItem>('notes').then(setNotes).catch(() => undefined);
        dbGetAll<ReminderItem>('reminders').then(setReminders).catch(() => undefined);
        dbGetAll<AlarmItem>('alarms').then(setAlarms).catch(() => undefined);
      }
    };
    return () => ch.close();
  }, []);

  const broadcastSync = () => {
    syncChannelRef.current?.postMessage({ type: 'REFRESH_STORE' });
  };

  // Sync upcoming Alarms & Reminders with Service Worker & OS triggers for mobile lock-screen delivery
  useEffect(() => {
    if (!ready) return;
    void syncAlarmsToServiceWorker(alarms, reminders, settings.lang);
  }, [ready, alarms, reminders, settings.lang]);

  // Real-time background scheduler + wake/visibility catch-up for Alarms & Reminders
  useEffect(() => {
    if (!ready) return;
    const checkDueAlerts = () => {
      if (activeAlarmPopup) return;
      const now = new Date();
      const nowMs = now.getTime();
      const nowKey = formatLocalDateTimeInput(now);
      const wakeGraceMs = 5 * 60 * 1000;

      for (const a of alarms) {
        if (!a.enabled) continue;
        const snoozeDue = Boolean(a.snoozedUntil && nowMs >= a.snoozedUntil);
        const exactDue = a.dateTime === nowKey && a.lastTriggeredKey !== nowKey;
        const targetMs = parseLocalDateTimeMs(a.dateTime);
        const missedWhileLocked =
          Boolean(
            targetMs &&
              nowMs >= targetMs &&
              nowMs - targetMs <= wakeGraceMs &&
              !a.lastTriggeredKey
          );

        if (snoozeDue || exactDue || missedWhileLocked) {
          const updated: AlarmItem = { ...a, lastTriggeredKey: nowKey, snoozedUntil: undefined };
          setAlarms((prev) => prev.map((x) => (x.id === a.id ? updated : x)));
          dbPut('alarms', updated).catch(() => undefined);
          void dispatchLockScreenNotification({
            id: a.id,
            kind: 'alarm',
            title: a.title,
            body: `${nowKey.replace('T', ' ')} — ${a.description || a.title}`,
            tag: `vico-alarm-${a.id}`,
            turnOffLabel: I18N[settings.lang].alarms.turnOff,
          });
          setActiveAlarmPopup({
            id: a.id,
            kind: 'alarm',
            title: a.title,
            description: a.description,
            dateTime: nowKey,
            toneId: a.toneId,
          });
          return;
        }
      }

      for (const r of reminders) {
        if (r.completed) continue;
        const snoozeDue = Boolean(r.snoozedUntil && nowMs >= r.snoozedUntil);
        const exactDue = r.dateTime === nowKey && !r.triggered;
        const targetMs = parseLocalDateTimeMs(r.dateTime);
        const missedWhileLocked =
          Boolean(targetMs && nowMs >= targetMs && nowMs - targetMs <= wakeGraceMs && !r.triggered);

        if (snoozeDue || exactDue || missedWhileLocked) {
          const updated: ReminderItem = { ...r, triggered: true, snoozedUntil: undefined };
          setReminders((prev) => prev.map((x) => (x.id === r.id ? updated : x)));
          dbPut('reminders', updated).catch(() => undefined);
          void dispatchLockScreenNotification({
            id: r.id,
            kind: 'reminder',
            title: r.title,
            body: `${nowKey.replace('T', ' ')} — ${r.description || r.title}`,
            tag: `vico-reminder-${r.id}`,
            turnOffLabel: I18N[settings.lang].alarms.turnOff,
          });
          setActiveAlarmPopup({
            id: r.id,
            kind: 'reminder',
            title: r.title,
            description: r.description,
            dateTime: nowKey,
            toneId: r.toneId,
          });
          return;
        }
      }
    };

    checkDueAlerts();
    const id = window.setInterval(checkDueAlerts, 2000);
    const onWake = () => {
      if (document.visibilityState === 'visible') checkDueAlerts();
    };
    window.addEventListener('focus', checkDueAlerts);
    document.addEventListener('visibilitychange', onWake);

    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', checkDueAlerts);
      document.removeEventListener('visibilitychange', onWake);
    };
  }, [ready, alarms, reminders, activeAlarmPopup, settings.lang]);

  const t = I18N[settings.lang];
  const canEdit = isRoleAllowed(settings.activeRole, 'edit_workspace');
  const canEditSettings = isRoleAllowed(settings.activeRole, 'edit_settings');

  const haptic = useCallback(() => {
    playHapticClick(settings.hapticsEnabled, settings.activeHapticId, settings.customHaptics);
  }, [settings.hapticsEnabled, settings.activeHapticId, settings.customHaptics]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      if (patch.airGap !== undefined) {
        setAirGapEnabled(patch.airGap);
        if (patch.airGap) {
          cancelAllPendingCloudTimers();
        }
      }
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        if (patch.theme && !patch.bannerPreset && prev.bannerPreset !== 'custom') {
          next.bannerPreset =
            patch.theme === 'crystal'
              ? 'crystal'
              : patch.theme === 'oled'
              ? 'oled'
              : 'console';
        }
        dbPut('settings', next).catch(() => undefined);
        const hasSyncableChange =
          patch.lang !== undefined ||
          patch.theme !== undefined ||
          patch.hapticsEnabled !== undefined ||
          patch.activeHapticId !== undefined ||
          patch.showAllFloatingNotes !== undefined ||
          patch.floatingDiamond !== undefined;
        if (hasSyncableChange && !next.airGap && next.auth.mode === 'google') {
          scheduleCloudUpsert(
            'settings',
            { ...pickSyncableSettings(next), updatedAt: Date.now() } as Record<string, unknown> & { id: string },
            1200
          );
        }
        return next;
      });
    },
    [cancelAllPendingCloudTimers, scheduleCloudUpsert]
  );

  // Notes CRUD
  const saveNote = useCallback(
    (note: NoteItem) => {
      setNotes((prev) => {
        const exists = prev.some((n) => n.id === note.id);
        return exists ? prev.map((n) => (n.id === note.id ? note : n)) : [note, ...prev];
      });
      dbPut('notes', note).catch(() => undefined);
      broadcastSync();
      scheduleCloudUpsert('notes', note as unknown as Record<string, unknown> & { id: string }, 1200);
    },
    [scheduleCloudUpsert]
  );

  const deleteNote = useCallback(
    (id: string) => {
      setNotes((prev) => prev.filter((n) => n.id !== id));
      dbDelete('notes', id).catch(() => undefined);
      broadcastSync();
      scheduleCloudDelete('notes', id);
    },
    [scheduleCloudDelete]
  );

  const toggleFloatNote = useCallback(
    (id: string) => {
      setNotes((prev) =>
        prev.map((n) => {
          if (n.id !== id) return n;
          const activeCount = prev.filter((x) => x.floating).length;
          const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
          const defaultW = Math.min(320, Math.max(260, vw - 24));
          const defaultX = Math.max(12, vw - defaultW - 28 - (activeCount % 4) * 28);
          const defaultY = 176 + (activeCount % 4) * 28;
          const next: NoteItem = {
            ...n,
            floating: !n.floating,
            floatMinimized: false,
            floatExpanded: false,
            floatX: n.floatX ?? defaultX,
            floatY: n.floatY ?? defaultY,
            floatW: n.floatW ?? defaultW,
            floatH: n.floatH ?? 265,
            updatedAt: Date.now(),
          };
          dbPut('notes', next).catch(() => undefined);
          scheduleCloudUpsert('notes', next as unknown as Record<string, unknown> & { id: string }, 800);
          return next;
        })
      );
      if (!settings.showAllFloatingNotes) {
        updateSettings({ showAllFloatingNotes: true });
      }
      broadcastSync();
    },
    [scheduleCloudUpsert, settings.showAllFloatingNotes, updateSettings]
  );

  const createFloatingNote = useCallback(() => {
    const count = notes.filter((n) => n.floating).length;
    const now = Date.now();
    const note: NoteItem = {
      id: generateId('note'),
      title: settings.lang === 'zh' ? '新悬浮便签' : settings.lang === 'en' ? 'Quick Sticky' : 'Nota Flotante',
      content: '',
      category: 'Ideas',
      tags: ['flotante'],
      color: 'amber',
      pinned: false,
      attachments: [],
      floating: true,
      floatX: Math.max(
        12,
        (typeof window !== 'undefined' ? window.innerWidth : 1280) - 340 - (count % 5) * 26
      ),
      floatY: 184 + (count % 5) * 26,
      floatW: 310,
      floatH: 250,
      floatMinimized: false,
      floatLocked: false,
      createdAt: now,
      updatedAt: now,
    };
    saveNote(note);
  }, [notes, saveNote, settings.lang]);

  // Alarms & Reminders CRUD
  const saveAlarm = useCallback(
    (alarm: AlarmItem) => {
      const normalized: AlarmItem = { ...alarm, updatedAt: Date.now() };
      setAlarms((prev) =>
        prev.some((a) => a.id === normalized.id)
          ? prev.map((a) => (a.id === normalized.id ? normalized : a))
          : [normalized, ...prev]
      );
      dbPut('alarms', normalized).catch(() => undefined);
      broadcastSync();
      scheduleCloudUpsert('alarms', normalized as unknown as Record<string, unknown> & { id: string });
    },
    [scheduleCloudUpsert]
  );

  const deleteAlarm = useCallback(
    (id: string) => {
      setAlarms((prev) => prev.filter((a) => a.id !== id));
      dbDelete('alarms', id).catch(() => undefined);
      broadcastSync();
      scheduleCloudDelete('alarms', id);
    },
    [scheduleCloudDelete]
  );

  const saveReminder = useCallback(
    (rem: ReminderItem) => {
      const normalized: ReminderItem = { ...rem, updatedAt: Date.now() };
      setReminders((prev) =>
        prev.some((r) => r.id === normalized.id)
          ? prev.map((r) => (r.id === normalized.id ? normalized : r))
          : [normalized, ...prev]
      );
      dbPut('reminders', normalized).catch(() => undefined);
      broadcastSync();
      scheduleCloudUpsert('reminders', normalized as unknown as Record<string, unknown> & { id: string });
    },
    [scheduleCloudUpsert]
  );

  const deleteReminder = useCallback(
    (id: string) => {
      setReminders((prev) => prev.filter((r) => r.id !== id));
      dbDelete('reminders', id).catch(() => undefined);
      broadcastSync();
      scheduleCloudDelete('reminders', id);
    },
    [scheduleCloudDelete]
  );

  // Execute Offline NLP Voice Command (ES / EN / ZH)
  const executeVoiceTranscript = useCallback(
    (transcript: string) => {
      const parsed = parseVoiceCommand(transcript, settings.lang, new Date());
      let createdId = '';

      if (parsed.intent === 'alarm') {
        const alm: AlarmItem = {
          id: generateId('alm'),
          title: parsed.title,
          description: `Voz (${parsed.lang.toUpperCase()}): "${parsed.raw}"`,
          dateTime: parsed.dateTime || formatLocalDateTimeInput(new Date(Date.now() + 3600000)),
          toneId: 'crystal_chime',
          enabled: true,
          repeat: 'once',
          createdAt: Date.now(),
        };
        createdId = alm.id;
        saveAlarm(alm);
      } else if (parsed.intent === 'reminder') {
        const rem: ReminderItem = {
          id: generateId('rem'),
          title: parsed.title,
          description: `Voz (${parsed.lang.toUpperCase()}): "${parsed.raw}"`,
          dateTime: parsed.dateTime || formatLocalDateTimeInput(new Date(Date.now() + 3600000)),
          toneId: 'ambient_harp',
          completed: false,
          createdAt: Date.now(),
        };
        createdId = rem.id;
        saveReminder(rem);
      } else {
        const note: NoteItem = {
          id: generateId('note'),
          title: parsed.title,
          content: parsed.raw,
          category: 'Ideas',
          tags: ['voz', parsed.lang],
          color: 'sky',
          pinned: false,
          date: formatLocalDateKey(new Date()),
          attachments: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        createdId = note.id;
        saveNote(note);
      }

      const log: VoiceLog = {
        id: generateId('vlog'),
        transcript: parsed.raw,
        lang: parsed.lang,
        intent: parsed.intent,
        extractedTitle: parsed.title,
        extractedDateTime: parsed.dateTime,
        createdItemId: createdId,
        timestamp: Date.now(),
      };
      setVoiceLogs((prev) => [log, ...prev]);
      dbPut('voice_logs', log).catch(() => undefined);
      scheduleCloudUpsert('voice_logs', log as unknown as Record<string, unknown> & { id: string });
      setLastVoiceResult(parsed);
      speakConfirmation(parsed.spokenConfirmation, parsed.lang);
      notify(parsed.spokenConfirmation);
    },
    [notify, saveAlarm, saveNote, saveReminder, scheduleCloudUpsert, settings.lang]
  );

  // Links & RSS
  const saveLink = useCallback(
    (link: LinkItem) => {
      const normalized: LinkItem = { ...link, updatedAt: Date.now() };
      setLinks((prev) =>
        prev.some((l) => l.id === normalized.id)
          ? prev.map((l) => (l.id === normalized.id ? normalized : l))
          : [normalized, ...prev]
      );
      dbPut('links', normalized).catch(() => undefined);
      scheduleCloudUpsert('links', normalized as unknown as Record<string, unknown> & { id: string });
    },
    [scheduleCloudUpsert]
  );

  const deleteLink = useCallback(
    (id: string) => {
      setLinks((prev) => prev.filter((l) => l.id !== id));
      dbDelete('links', id).catch(() => undefined);
      scheduleCloudDelete('links', id);
    },
    [scheduleCloudDelete]
  );

  const saveFeed = useCallback(
    (feed: RssFeed) => {
      const normalized: RssFeed = { ...feed, updatedAt: Date.now() };
      setFeeds((prev) =>
        prev.some((f) => f.id === normalized.id)
          ? prev.map((f) => (f.id === normalized.id ? normalized : f))
          : [normalized, ...prev]
      );
      dbPut('rss_feeds', normalized).catch(() => undefined);
      scheduleCloudUpsert('rss_feeds', normalized as unknown as Record<string, unknown> & { id: string });
    },
    [scheduleCloudUpsert]
  );

  const deleteFeed = useCallback(
    (id: string) => {
      setFeeds((prev) => prev.filter((f) => f.id !== id));
      dbDelete('rss_feeds', id).catch(() => undefined);
      scheduleCloudDelete('rss_feeds', id);
    },
    [scheduleCloudDelete]
  );

  // Sandbox checkpoints & library
  const saveCheckpoint = useCallback(
    (cp: SandboxCheckpoint) => {
      setCheckpoints((prev) =>
        prev.some((x) => x.id === cp.id) ? prev.map((x) => (x.id === cp.id ? cp : x)) : [cp, ...prev]
      );
      dbPut('sandbox_checkpoints', cp).catch(() => undefined);
      scheduleCloudUpsert('sandbox_checkpoints', cp as unknown as Record<string, unknown> & { id: string });
    },
    [scheduleCloudUpsert]
  );

  const deleteCheckpoint = useCallback(
    (id: string) => {
      setCheckpoints((prev) => prev.filter((x) => x.id !== id));
      dbDelete('sandbox_checkpoints', id).catch(() => undefined);
      scheduleCloudDelete('sandbox_checkpoints', id);
    },
    [scheduleCloudDelete]
  );

  const saveSandboxApp = useCallback(
    (app: SandboxApp) => {
      setSandboxLibrary((prev) =>
        prev.some((x) => x.id === app.id) ? prev.map((x) => (x.id === app.id ? app : x)) : [app, ...prev]
      );
      dbPut('sandbox_library', app).catch(() => undefined);
      scheduleCloudUpsert('sandbox_library', app as unknown as Record<string, unknown> & { id: string });
    },
    [scheduleCloudUpsert]
  );

  const deleteSandboxApp = useCallback(
    (id: string) => {
      setSandboxLibrary((prev) => prev.filter((x) => x.id !== id));
      dbDelete('sandbox_library', id).catch(() => undefined);
      scheduleCloudDelete('sandbox_library', id);
    },
    [scheduleCloudDelete]
  );

  // Collaborators
  const saveCollaborator = useCallback(
    (col: Collaborator) => {
      const normalized: Collaborator = { ...col, updatedAt: Date.now() };
      setCollaborators((prev) =>
        prev.some((x) => x.id === normalized.id)
          ? prev.map((x) => (x.id === normalized.id ? normalized : x))
          : [...prev, normalized]
      );
      dbPut('collaborators', normalized).catch(() => undefined);
      scheduleCloudUpsert('collaborators', normalized as unknown as Record<string, unknown> & { id: string });
      const activeRoomId = settingsRef.current.collabSessionId;
      if (
        firebaseUserRef.current &&
        !settingsRef.current.airGap &&
        verifiedCloudRoomIdRef.current === activeRoomId
      ) {
        void upsertRoomMemberCloud(activeRoomId, normalized).catch(() => undefined);
      }
    },
    [scheduleCloudUpsert]
  );

  const deleteCollaborator = useCallback(
    (id: string) => {
      setCollaborators((prev) => prev.filter((x) => x.id !== id));
      dbDelete('collaborators', id).catch(() => undefined);
      scheduleCloudDelete('collaborators', id);
      const activeRoomId = settingsRef.current.collabSessionId;
      if (
        firebaseUserRef.current &&
        !settingsRef.current.airGap &&
        verifiedCloudRoomIdRef.current === activeRoomId
      ) {
        void deleteRoomMemberCloud(activeRoomId, id).catch(() => undefined);
      }
    },
    [scheduleCloudDelete]
  );

  // Spreadsheets & 4K Mind Maps CRUD
  const saveSpreadsheet = useCallback(
    (doc: SpreadsheetDoc) => {
      const normalized = { ...doc, updatedAt: Date.now() };
      setSpreadsheets((prev) =>
        prev.some((x) => x.id === normalized.id)
          ? prev.map((x) => (x.id === normalized.id ? normalized : x))
          : [normalized, ...prev]
      );
      dbPut('spreadsheets', normalized).catch(() => undefined);
      scheduleCloudUpsert('spreadsheets', normalized as unknown as Record<string, unknown> & { id: string }, 1200);
    },
    [scheduleCloudUpsert]
  );

  const deleteSpreadsheet = useCallback(
    (id: string) => {
      setSpreadsheets((prev) => prev.filter((x) => x.id !== id));
      dbDelete('spreadsheets', id).catch(() => undefined);
      scheduleCloudDelete('spreadsheets', id);
    },
    [scheduleCloudDelete]
  );

  const saveMindMap = useCallback(
    (doc: MindMapDoc) => {
      const normalized = { ...doc, updatedAt: Date.now() };
      setMindmaps((prev) =>
        prev.some((x) => x.id === normalized.id)
          ? prev.map((x) => (x.id === normalized.id ? normalized : x))
          : [normalized, ...prev]
      );
      dbPut('mindmaps', normalized).catch(() => undefined);
      scheduleCloudUpsert('mindmaps', normalized as unknown as Record<string, unknown> & { id: string }, 1200);
    },
    [scheduleCloudUpsert]
  );

  const deleteMindMap = useCallback(
    (id: string) => {
      setMindmaps((prev) => prev.filter((x) => x.id !== id));
      dbDelete('mindmaps', id).catch(() => undefined);
      scheduleCloudDelete('mindmaps', id);
    },
    [scheduleCloudDelete]
  );

  const restoreBrainCheckpoint = useCallback(
    (cp: BrainAgentCheckpoint) => {
      if (cp.spreadsheetsSnapshot) {
        setSpreadsheets(cp.spreadsheetsSnapshot);
        void dbClearStore('spreadsheets')
          .then(() => dbBulkPut('spreadsheets', cp.spreadsheetsSnapshot!))
          .catch(() => undefined);
        cp.spreadsheetsSnapshot.forEach((doc) =>
          scheduleCloudUpsert('spreadsheets', doc as unknown as Record<string, unknown> & { id: string }, 1200)
        );
      }
      if (cp.mindmapsSnapshot) {
        setMindmaps(cp.mindmapsSnapshot);
        void dbClearStore('mindmaps')
          .then(() => dbBulkPut('mindmaps', cp.mindmapsSnapshot!))
          .catch(() => undefined);
        cp.mindmapsSnapshot.forEach((doc) =>
          scheduleCloudUpsert('mindmaps', doc as unknown as Record<string, unknown> & { id: string }, 1200)
        );
      }
    },
    [scheduleCloudUpsert]
  );

  // Rooms, Saved Contacts, & Team Chat
  const saveRoom = useCallback((room: CollabRoom) => {
    setCollabRooms((prev) =>
      prev.some((r) => r.id === room.id) ? prev.map((r) => (r.id === room.id ? room : r)) : [room, ...prev]
    );
    const curUser = firebaseUserRef.current;
    if (curUser && !settingsRef.current.airGap && settingsRef.current.auth.mode === 'google') {
      const bootstrapPromise = saveOwnedRoomWithMemberCloud(room, curUser)
        .then(() => {
          writeCachedRoomId(room.id);
        })
        .catch(() => undefined)
        .finally(() => {
          if (roomBootstrapPromisesRef.current.get(room.id) === bootstrapPromise) {
            roomBootstrapPromisesRef.current.delete(room.id);
          }
        });
      roomBootstrapPromisesRef.current.set(room.id, bootstrapPromise);
    }
  }, []);

  const deleteRoom = useCallback(
    (roomId: string) => {
      setCollabRooms((prev) => prev.filter((r) => r.id !== roomId));
      if (firebaseUserRef.current && !settingsRef.current.airGap) {
        void deleteCollabRoomCloud(roomId).catch(() => undefined);
      }
      if (settingsRef.current.collabSessionId === roomId) {
        clearStaleCachedRoomId(roomId);
        setVerifiedCloudRoomId(null);
        const nextCode = generateSecureRoomId();
        updateSettings({ collabSessionId: nextCode });
      }
    },
    [updateSettings]
  );

  const saveContact = useCallback((ct: SavedContact) => {
    setSavedContacts((prev) =>
      prev.some((x) => x.id === ct.id) ? prev.map((x) => (x.id === ct.id ? ct : x)) : [ct, ...prev]
    );
    if (firebaseUserRef.current && !settingsRef.current.airGap) {
      void upsertSavedContactCloud(firebaseUserRef.current.uid, ct).catch(() => undefined);
    }
  }, []);

  const deleteContact = useCallback((id: string) => {
    setSavedContacts((prev) => prev.filter((x) => x.id !== id));
    if (firebaseUserRef.current && !settingsRef.current.airGap) {
      void deleteSavedContactCloud(firebaseUserRef.current.uid, id).catch(() => undefined);
    }
  }, []);

  const sendTeamMessage = useCallback((msg: TeamChatMessage) => {
    setTeamMessages((prev) => [...prev, msg]);
    if (
      firebaseUserRef.current &&
      !settingsRef.current.airGap &&
      verifiedCloudRoomIdRef.current === msg.roomId
    ) {
      void sendTeamChatMessageCloud(msg.roomId, msg).catch(() => undefined);
    }
  }, []);

  const deleteTeamMessage = useCallback(
    (id: string) => {
      const targetMsg = teamMessages.find((m) => m.id === id);
      const roomId = targetMsg?.roomId || settingsRef.current.collabSessionId || '';
      const activeRoomDoc = collabRooms.find((r) => r.id === roomId);
      const currentUid = firebaseUserRef.current?.uid || settingsRef.current.auth.uid || 'local_host';
      const isOwner = activeRoomDoc
        ? activeRoomDoc.ownerUid === currentUid || (settingsRef.current.activeRole === 'guest_admin' && !joinedViaLink)
        : settingsRef.current.activeRole === 'guest_admin' && !joinedViaLink;

      if (targetMsg && !canDeleteTeamChatMessage({ message: targetMsg, currentUserUid: currentUid, isRoomOwner: isOwner })) {
        return;
      }

      setTeamMessages((prev) => prev.filter((m) => m.id !== id));
      if (
        roomId &&
        firebaseUserRef.current &&
        !settingsRef.current.airGap &&
        verifiedCloudRoomIdRef.current === roomId
      ) {
        void deleteTeamChatMessageCloud(roomId, id).catch(() => undefined);
      }
    },
    [collabRooms, joinedViaLink, teamMessages]
  );

  const saveTeamCheckpoint = useCallback((cp: TeamChatCheckpoint) => {
    setTeamCheckpoints((prev) => [cp, ...prev.filter((x) => x.id !== cp.id)]);
    void dbSaveTeamCheckpoint(cp).catch(() => undefined);
    if (
      firebaseUserRef.current &&
      !settingsRef.current.airGap &&
      verifiedCloudRoomIdRef.current === cp.roomId
    ) {
      void saveTeamChatCheckpointCloud(cp.roomId, cp, firebaseUserRef.current.uid).catch(() => undefined);
    }
  }, []);

  // Real Offline Resource Packs installer (stores serialized JSON / binary assets in Cache Storage)
  const handleDownloadPack = useCallback(
    async (packId: string) => {
      if (settings.downloadedPacks.includes(packId)) return;
      if (packId === 'res_templates') {
        const now = Date.now();
        for (const tpl of ENTERPRISE_TEMPLATE_NOTES) {
          saveNote({
            id: generateId('note'),
            title: tpl.title,
            content: tpl.content,
            category: tpl.category,
            tags: tpl.tags,
            color: 'indigo',
            pinned: false,
            attachments: [],
            createdAt: now,
            updatedAt: now,
          });
        }
      }
      const { bytes } = await installRealOfflinePack(packId);
      const nextPacks = settings.downloadedPacks.includes(packId)
        ? settings.downloadedPacks
        : [...settings.downloadedPacks, packId];
      const nextSizes = { ...(settings.packSizes || {}), [packId]: bytes };
      updateSettings({ downloadedPacks: nextPacks, packSizes: nextSizes });
      const kb = (bytes / 1024).toFixed(1);
      notify(
        settings.lang === 'zh'
          ? `离线包已写入本地缓存 (${kb} KB)`
          : settings.lang === 'en'
          ? `${t.settings.packCached} (${kb} KB)`
          : `${t.settings.packCached} (${kb} KB)`
      );
    },
    [notify, saveNote, settings.downloadedPacks, settings.lang, settings.packSizes, t.settings.packCached, updateSettings]
  );

  // Pre-Sync Restore Points (Max 5 retained in IndexedDB)
  const handleCreateRestorePoint = useCallback(async () => {
    await dbCreateRestorePoint('manual', settingsRef.current.auth.email);
    const rp = await dbGetRestorePoints();
    setRestorePoints(rp);
    notify(t.settings.restoreCreated);
  }, [notify, t.settings.restoreCreated]);

  const handleRestorePoint = useCallback(
    async (pointId: string) => {
      await dbRestoreFromPoint(pointId);
      const snap = await dbExportSnapshot();
      const restoredSettings = snap.stores.settings[0];
      if (restoredSettings) {
        const merged: AppSettings = {
          ...restoredSettings,
          auth: settingsRef.current.auth,
          airGap: settingsRef.current.airGap,
        };
        await dbPut('settings', merged);
        applySnapshotCollections(snap, merged);
      } else {
        applySnapshotCollections(snap);
      }
      const rp = await dbGetRestorePoints();
      setRestorePoints(rp);
      broadcastSync();
      notify(t.settings.restoreSuccess);
    },
    [applySnapshotCollections, notify, t.settings.restoreSuccess]
  );

  const handleDeleteRestorePoint = useCallback(
    async (pointId: string) => {
      await dbDeleteRestorePoint(pointId);
      const rp = await dbGetRestorePoints();
      setRestorePoints(rp);
      const langNow = settingsRef.current.lang;
      notify(
        langNow === 'zh'
          ? '恢复点已删除。'
          : langNow === 'es'
          ? 'Punto de restauración eliminado.'
          : 'Restore point removed.'
      );
    },
    [notify]
  );

  // JSON Export / Import / Wipe
  const handleExportJson = async () => {
    const snap = await dbExportSnapshot();
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vico-daily-backup-${formatLocalDateKey(new Date())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(
      settings.lang === 'zh'
        ? 'JSON 备份已导出。'
        : settings.lang === 'en'
        ? 'JSON backup exported.'
        : 'Copia de seguridad JSON exportada.'
    );
  };

  const handleImportJson = async (file: File, mode: 'merge' | 'replace') => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as DatabaseSnapshot;
      await dbImportSnapshot(parsed, mode);
      await hydrateAll();
      notify(
        settings.lang === 'zh'
          ? `数据已导入（${mode === 'merge' ? '合并' : '替换'}）。`
          : settings.lang === 'en'
          ? `Data imported (${mode === 'merge' ? 'merged' : 'replaced'}).`
          : `Datos importados (${mode === 'merge' ? 'fusión' : 'reemplazo'}).`
      );
    } catch {
      notify(
        settings.lang === 'zh'
          ? '无效的 JSON 文件。'
          : settings.lang === 'en'
          ? 'Invalid JSON file.'
          : 'Archivo JSON inválido.'
      );
    }
  };

  const handleWipeAll = async () => {
    cancelAllPendingCloudTimers();
    initialCloudSyncedUidRef.current = null;
    await dbWipeAllAndCaches();
    sessionStorage.removeItem('vico_entered');
    await hydrateAll();
    notify(
      settings.lang === 'zh'
        ? '缓存和本地数据库已重置。'
        : settings.lang === 'en'
        ? 'Cache and local database reset.'
        : 'Caché y base de datos local reiniciadas.'
    );
  };

  const news: NewsArticleItem[] = useMemo(
    () => (newsBatchFlag ? NEWS_BATCH_B : NEWS_BATCH_A),
    [newsBatchFlag]
  );

  const handleRefreshNews = () => {
    if (settings.airGap) {
      notify(t.newsBlockedByAirGap);
      return;
    }
    setNewsBatchFlag((f) => !f);
    notify(t.newsUpdated);
  };

  const handleEnterApp = (auth: AuthSession) => {
    cancelAllPendingCloudTimers();
    initialCloudSyncedUidRef.current = null;
    if (auth.mode !== 'google' && firebaseUserRef.current) {
      void signOutFirebase().catch(() => undefined);
    }
    updateSettings({ auth });
    sessionStorage.setItem('vico_entered', '1');
    setEntered(true);
  };

  const handleAlarmSnooze = (mins: 5 | 10 | 15) => {
    if (!activeAlarmPopup) return;
    const until = Date.now() + mins * 60 * 1000;
    const targetIso = formatLocalDateTimeInput(new Date(until));
    if (activeAlarmPopup.kind === 'alarm') {
      const found = alarms.find((a) => a.id === activeAlarmPopup.id);
      if (found) saveAlarm({ ...found, snoozedUntil: until, dateTime: targetIso });
    } else {
      const found = reminders.find((r) => r.id === activeAlarmPopup.id);
      if (found) saveReminder({ ...found, snoozedUntil: until, dateTime: targetIso, triggered: false });
    }
    setActiveAlarmPopup(null);
    notify(
      settings.lang === 'zh'
        ? `已延后 ${mins} 分钟 (${targetIso.split('T')[1]})。`
        : settings.lang === 'en'
        ? `Snoozed ${mins} min (${targetIso.split('T')[1]}).`
        : `Pospuesto ${mins} min (${targetIso.split('T')[1]}).`
    );
  };

  const handleAlarmTurnOff = () => {
    if (!activeAlarmPopup) return;
    if (activeAlarmPopup.kind === 'alarm') {
      const found = alarms.find((a) => a.id === activeAlarmPopup.id);
      if (found && found.repeat === 'once') {
        saveAlarm({ ...found, enabled: false, snoozedUntil: undefined });
      }
    } else {
      const found = reminders.find((r) => r.id === activeAlarmPopup.id);
      if (found) {
        saveReminder({ ...found, completed: true, snoozedUntil: undefined });
      }
    }
    setActiveAlarmPopup(null);
  };

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="font-display font-bold text-lg tracking-tight opacity-70">VICO DAILY…</div>
      </div>
    );
  }

  if (!entered) {
    return (
      <WelcomeScreen
        t={t}
        lang={settings.lang}
        airGap={settings.airGap}
        sublemaIndex={sublemaIndex}
        redirectErrorCode={redirectErrorCode}
        onShuffleSublema={() => {
          const next = pickNextSublemaIndex(sublemaIndex);
          setSublemaIndex(next);
          updateSettings({ lastSublemaIndex: next });
        }}
        onChangeLang={(lang) => updateSettings({ lang })}
        onEnter={handleEnterApp}
        onDisableAirGapForAuth={() => updateSettings({ airGap: false })}
        onHaptic={haptic}
      />
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col"
      onTouchStart={(e) => {
        if (window.scrollY <= 2 && e.touches.length === 1) {
          pullStartYRef.current = e.touches[0].clientY;
        }
      }}
      onTouchMove={(e) => {
        if (pullStartYRef.current === null || window.scrollY > 2) {
          pullStartYRef.current = null;
          setPullOffset(0);
          return;
        }
        const delta = e.touches[0].clientY - pullStartYRef.current;
        if (delta > 12) {
          setPullOffset(Math.min(96, delta * 0.65));
        }
      }}
      onTouchEnd={() => {
        if (pullOffset >= 52) {
          haptic();
          handleManualSync();
        }
        pullStartYRef.current = null;
        setPullOffset(0);
      }}
    >
      {pullOffset > 16 && (
        <div className="pull-refresh-indicator fixed top-16 left-1/2 -translate-x-1/2 z-[96] px-4 py-1.5 rounded-full vico-glass-strong text-xs font-semibold flex items-center gap-2 shadow-xl border" style={{ borderColor: 'var(--vico-border-strong)' }}>
          <RefreshCw className={`w-3.5 h-3.5 text-sky-500 ${pullOffset >= 52 ? 'animate-spin' : ''}`} />
          <span>{t.pullToRefreshHint}</span>
        </div>
      )}

      <TopNavBar
        t={t}
        lang={settings.lang}
        theme={settings.theme}
        airGap={settings.airGap}
        blockedCount={blockedCount}
        news={news}
        isGoogleSignedIn={settings.auth.mode === 'google'}
        isSyncing={isManualSyncing}
        onSyncNow={handleManualSync}
        onToggleAirGap={() => {
          const next = !settings.airGap;
          updateSettings({ airGap: next });
          notify(
            next
              ? t.airGapOn
              : settings.lang === 'zh'
              ? '已恢复正常网络连接。'
              : settings.lang === 'en'
              ? 'Normal connection restored.'
              : 'Conexión normal restaurada.'
          );
        }}
        onToggleDarkOled={() =>
          updateSettings({ theme: settings.theme === 'crystal' ? 'oled' : 'crystal' })
        }
        onChangeLang={(lang) => updateSettings({ lang })}
        onRefreshNews={handleRefreshNews}
        onSelectNews={(item) =>
          setReaderArticle({
            title: item.title,
            source: item.source,
            category: item.category,
            url: item.url,
            publishedAt: item.publishedAt,
            summary: item.summary,
            paragraphs: item.paragraphs,
            faviconBg: item.faviconBg,
            faviconGlyph: item.faviconGlyph,
          })
        }
        onHaptic={haptic}
        onGoHome={() => setSection('dashboard')}
      />

      {/* Main Content Container (padded bottom for Switch 2 floating dock) */}
      <main className="flex-1 w-full max-w-[1380px] mx-auto px-3 sm:px-6 pt-5 pb-28">
        {settings.activeRole === 'viewer' && (
          <div className="mb-4 px-4 py-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 text-xs font-semibold flex items-center gap-2">
            <Eye className="w-4 h-4 text-sky-500 shrink-0" />
            <span>{t.viewerReadOnlyBanner}</span>
          </div>
        )}

        {section === 'dashboard' && (
          <DashboardView
            t={t}
            settings={settings}
            notes={notes}
            reminders={reminders}
            alarms={alarms}
            canEdit={canEdit}
            onUpdateBanner={(bannerPreset, customBannerDataUrl) =>
              updateSettings({
                bannerPreset,
                ...(customBannerDataUrl ? { customBannerDataUrl } : {}),
              })
            }
            onQuickCreateNote={(dateKey, title) =>
              saveNote({
                id: generateId('note'),
                title,
                content: '',
                category: 'Trabajo',
                tags: ['agenda'],
                color: 'sky',
                pinned: true,
                date: dateKey,
                attachments: [],
                createdAt: Date.now(),
                updatedAt: Date.now(),
              })
            }
            onQuickCreateReminder={(dateKey, title, time) =>
              saveReminder({
                id: generateId('rem'),
                title,
                description: '',
                dateTime: `${dateKey}T${time}`,
                toneId: 'crystal_chime',
                completed: false,
                createdAt: Date.now(),
              })
            }
            onOpenNotes={() => setSection('notes')}
            onOpenAlarms={() => setSection('alarms')}
            onHaptic={haptic}
          />
        )}

        {section === 'notes' && (
          <NotesView
            t={t}
            theme={settings.theme}
            notes={notes}
            showAllFloating={settings.showAllFloatingNotes}
            canEdit={canEdit}
            focusedNoteId={focusedNoteId}
            onClearFocus={() => setFocusedNoteId(null)}
            onSaveNote={saveNote}
            onDeleteNote={deleteNote}
            onToggleFloat={toggleFloatNote}
            onToggleAllFloating={() =>
              updateSettings({ showAllFloatingNotes: !settings.showAllFloatingNotes })
            }
            onNotify={notify}
            onHaptic={haptic}
          />
        )}

        {section === 'alarms' && (
          <AlarmsView
            t={t}
            lang={settings.lang}
            alarms={alarms}
            reminders={reminders}
            canEdit={canEdit}
            onSaveAlarm={saveAlarm}
            onDeleteAlarm={deleteAlarm}
            onSaveReminder={saveReminder}
            onDeleteReminder={deleteReminder}
            onTriggerPopup={setActiveAlarmPopup}
            onHaptic={haptic}
            onNotify={notify}
          />
        )}

        {section === 'voice' && (
          <VoiceDiamondView
            t={t}
            lang={settings.lang}
            airGap={settings.airGap}
            multiApiConfig={settings.multiApi}
            localAiConfig={settings.localAi}
            logs={voiceLogs}
            floatingDiamond={settings.floatingDiamond}
            canEdit={canEdit}
            lastResult={lastVoiceResult}
            roomId={settings.collabSessionId}
            userUid={firebaseUser?.uid || settings.auth.uid || 'local_host'}
            userName={firebaseUser?.displayName || settings.auth.displayName || 'Anfitrión'}
            userEmail={firebaseUser?.email || settings.auth.email || 'host@vico.local'}
            activeRole={settings.activeRole}
            isRoomAdmin={settings.activeRole === 'guest_admin' && !joinedViaLink}
            teamMessages={teamMessages}
            teamCheckpoints={teamCheckpoints.filter((cp) => cp.roomId === settings.collabSessionId)}
            callActive={teamCallOpen}
            spreadsheets={spreadsheets}
            mindmaps={mindmaps}
            customMindMapTemplates={settings.customMindMapTemplates || []}
            onExecuteTranscript={executeVoiceTranscript}
            onToggleFloatingDiamond={() =>
              updateSettings({ floatingDiamond: !settings.floatingDiamond })
            }
            onSendTeamMessage={sendTeamMessage}
            onDeleteTeamMessage={deleteTeamMessage}
            onClearLocalTeamMessages={() => setTeamMessages([])}
            onSaveTeamCheckpoint={saveTeamCheckpoint}
            onRestoreTeamCheckpoint={(cp) => setTeamMessages(cp.messages)}
            onOpenVideoCall={() => setTeamCallOpen(true)}
            onSaveSpreadsheet={saveSpreadsheet}
            onDeleteSpreadsheet={deleteSpreadsheet}
            onSaveMindMap={saveMindMap}
            onDeleteMindMap={deleteMindMap}
            onUpdateMultiApi={(multiApi) => updateSettings({ multiApi })}
            onUpdateLocalAi={(localAi) => updateSettings({ localAi })}
            onRestoreBrainCheckpoint={restoreBrainCheckpoint}
            onSaveCustomMindMapTemplate={(tpl) =>
              updateSettings({
                customMindMapTemplates: [
                  tpl,
                  ...(settings.customMindMapTemplates || []).filter((x) => x.id !== tpl.id),
                ],
              })
            }
            onDeleteCustomMindMapTemplate={(id) =>
              updateSettings({
                customMindMapTemplates: (settings.customMindMapTemplates || []).filter((x) => x.id !== id),
              })
            }
            onHaptic={haptic}
            onNotify={notify}
          />
        )}

        {section === 'links' && (
          <LinksRssView
            t={t}
            lang={settings.lang}
            links={links}
            feeds={feeds}
            airGap={settings.airGap}
            canEdit={canEdit}
            onSaveLink={saveLink}
            onDeleteLink={deleteLink}
            onSaveFeed={saveFeed}
            onDeleteFeed={deleteFeed}
            onOpenReader={setReaderArticle}
            onSimulateShareTarget={() =>
              setShareDraft({
                draft: {
                  url: 'https://nature.com/articles/quantum-medicine-ai-2026',
                  title: 'Quantum AI Breakthrough in Personalized mRNA Medicine Research',
                  text:
                    settings.lang === 'zh'
                      ? '通过浏览器 Web Share Target API 分享。'
                      : settings.lang === 'en'
                      ? 'Shared from browser via Web Share Target API.'
                      : 'Compartido desde el navegador mediante Web Share Target API.',
                },
                external: false,
              })
            }
            onNotify={notify}
            onHaptic={haptic}
          />
        )}

        {section === 'sandbox' && (
          <SandboxView
            t={t}
            lang={settings.lang}
            airGap={settings.airGap}
            canEdit={canEdit}
            checkpoints={checkpoints}
            library={sandboxLibrary}
            onSaveCheckpoint={saveCheckpoint}
            onDeleteCheckpoint={deleteCheckpoint}
            onSaveApp={saveSandboxApp}
            onDeleteApp={deleteSandboxApp}
            onNotify={notify}
            onHaptic={haptic}
          />
        )}

        {section === 'collab' && (
          <CollaborationView
            t={t}
            lang={settings.lang}
            auth={settings.auth}
            airGap={settings.airGap}
            sessionId={settings.collabSessionId}
            activeRole={settings.activeRole}
            collaborators={collaborators}
            rooms={collabRooms}
            savedContacts={savedContacts}
            liveState={roomLiveState}
            joinedViaLink={joinedViaLink}
            canEdit={canEdit}
            onChangeSessionId={(collabSessionId) => updateSettings({ collabSessionId })}
            onChangeActiveRole={(activeRole: RoleType) => updateSettings({ activeRole })}
            onSaveRoom={saveRoom}
            onDeleteRoom={deleteRoom}
            onSaveCollaborator={saveCollaborator}
            onDeleteCollaborator={deleteCollaborator}
            onSaveContact={saveContact}
            onDeleteContact={deleteContact}
            onPublishBoardCards={(boardCards) => {
              const activeRoomId = settings.collabSessionId;
              if (!firebaseUser || settings.airGap || verifiedCloudRoomId !== activeRoomId) return;
              void publishRoomLiveStateCloud({
                roomId: activeRoomId,
                adminUid: firebaseUser.uid,
                adminName: firebaseUser.displayName || settings.auth.displayName || 'Admin',
                activeSection: section,
                activeSummary: I18N[settings.lang].nav[section],
                boardCards,
                updatedAt: Date.now(),
              }).catch(() => undefined);
            }}
            onUpgradeToGoogle={(session) => updateSettings({ auth: session })}
            onNotify={notify}
            onHaptic={haptic}
          />
        )}

        {section === 'guide' && (
          <GuideView
            t={t}
            lang={settings.lang}
            onNavigate={setSection}
            onHaptic={haptic}
          />
        )}

        {section === 'settings' && (
          <SettingsView
            t={t}
            settings={settings}
            restorePoints={restorePoints}
            canEditSettings={canEditSettings}
            onUpdateSettings={updateSettings}
            onDownloadPack={handleDownloadPack}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onCreateRestorePoint={handleCreateRestorePoint}
            onRestorePoint={handleRestorePoint}
            onDeleteRestorePoint={handleDeleteRestorePoint}
            onWipeAll={handleWipeAll}
            onReturnWelcome={() => {
              cancelAllPendingCloudTimers();
              initialCloudSyncedUidRef.current = null;
              sessionStorage.removeItem('vico_entered');
              const next = pickNextSublemaIndex(sublemaIndex);
              setSublemaIndex(next);
              updateSettings({ lastSublemaIndex: next });
              setEntered(false);
            }}
            onNotify={notify}
            onHaptic={haptic}
          />
        )}
      </main>

      {/* Nintendo Switch 2 Floating Bottom Dock */}
      <SwitchDock
        active={section}
        t={t}
        onSelect={setSection}
        onHaptic={haptic}
      />

      {/* Persistent Over-App Floating Sticky Notes Layer */}
      <FloatingNotesLayer
        t={t}
        lang={settings.lang}
        theme={settings.theme}
        notes={notes}
        visible={settings.showAllFloatingNotes}
        canEdit={canEdit}
        onUpdateNote={saveNote}
        onCreateFloatingNote={createFloatingNote}
        onEnterAppWithNote={(noteId) => {
          setSection('notes');
          setFocusedNoteId(noteId);
        }}
        onNotify={notify}
        onHaptic={haptic}
      />

      {/* Optional Persistent Floating Diamond Voice Button overlapping everything */}
      <FloatingDiamondWidget
        visible={settings.floatingDiamond}
        lang={settings.lang}
        canEdit={canEdit}
        onExecuteTranscript={executeVoiceTranscript}
        onOpenVoiceSection={() => setSection('voice')}
        onNotify={notify}
        onClose={() => updateSettings({ floatingDiamond: false })}
        onHaptic={haptic}
      />

      {/* Floating Over-Everything Team Video Call + Chat Overlay */}
      <FloatingVideoCallOverlay
        visible={teamCallOpen}
        cloudEnabled={Boolean(
          firebaseUser &&
            settings.auth.mode === 'google' &&
            !settings.airGap &&
            verifiedCloudRoomId === settings.collabSessionId
        )}
        lang={settings.lang}
        roomId={settings.collabSessionId}
        userUid={firebaseUser?.uid || settings.auth.uid || 'local_host'}
        userName={firebaseUser?.displayName || settings.auth.displayName || 'Anfitrión'}
        userEmail={firebaseUser?.email || settings.auth.email || 'host@vico.local'}
        activeRole={settings.activeRole}
        canSendChat={settings.activeRole !== 'viewer'}
        messages={teamMessages}
        onSendMessage={sendTeamMessage}
        onClose={() => setTeamCallOpen(false)}
        onNotify={notify}
        onHaptic={haptic}
      />

      {/* Internal News & RSS Reader Modal */}
      <NewsReaderModal
        article={readerArticle}
        t={t}
        lang={settings.lang}
        onClose={() => setReaderArticle(null)}
        onHaptic={haptic}
      />

      {/* 3D Holographic Active Alarm / Reminder Pop-Up */}
      <HolographicAlarmModal
        alarm={activeAlarmPopup}
        t={t}
        lang={settings.lang}
        onSnooze={handleAlarmSnooze}
        onTurnOff={handleAlarmTurnOff}
        onClose={() => setActiveAlarmPopup(null)}
      />

      {/* Pocket-style Web Share Target Quick Capture Modal */}
      {shareDraft && (
        <PocketShareModal
          draft={shareDraft.draft}
          isExternalShare={shareDraft.external}
          t={t}
          lang={settings.lang}
          onSave={(lnk, returnToBrowser) => {
            saveLink(lnk);
            setShareDraft(null);
            notify(t.links.pocketSaved);
            if (returnToBrowser) {
              const cleanUrl = window.location.pathname + '?autostart=1&section=links';
              window.history.replaceState({}, '', cleanUrl);
              if (window.history.length > 1) {
                setTimeout(() => {
                  try {
                    window.history.back();
                  } catch {
                    // ignore
                  }
                }, 400);
              }
            }
          }}
          onClose={() => {
            setShareDraft(null);
            if (shareDraft.external) {
              window.history.replaceState({}, '', window.location.pathname + '?autostart=1&section=links');
            }
          }}
          onHaptic={haptic}
        />
      )}

      {/* Subtle Floating Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[calc(env(safe-area-inset-top,0px)+6.5rem)] right-4 z-[95] px-4 py-2.5 rounded-xl vico-glass-strong text-xs sm:text-sm font-semibold shadow-2xl max-w-sm animate-blur-reveal"
          style={{ borderColor: 'var(--vico-border-strong)' }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
