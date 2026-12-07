import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import type {
  ActiveAlarmPopupData,
  AlarmItem,
  AppSection,
  AppSettings,
  AuthSession,
  Collaborator,
  DatabaseSnapshot,
  LinkItem,
  NoteItem,
  ReminderItem,
  RoleType,
  RssFeed,
  SandboxApp,
  SandboxCheckpoint,
  ShareTargetDraft,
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
  dbDelete,
  dbExportSnapshot,
  dbGet,
  dbGetAll,
  dbImportSnapshot,
  dbPut,
  dbWipeAllAndCaches,
} from './utils/db';
import { installAirGapInterceptors, setAirGapEnabled, subscribeAirGap } from './utils/airgap';
import { playHapticClick } from './utils/audio';
import { formatLocalDateKey, formatLocalDateTimeInput, generateId, isRoleAllowed } from './utils/core';
import { parseVoiceCommand, speakConfirmation, type ParsedVoiceCommand } from './utils/nlp';
import { installRealOfflinePack } from './utils/packs';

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

export function App() {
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

  const [newsBatchFlag, setNewsBatchFlag] = useState(false);
  const [readerArticle, setReaderArticle] = useState<ReadableArticle | null>(null);
  const [activeAlarmPopup, setActiveAlarmPopup] = useState<ActiveAlarmPopupData | null>(null);
  const [focusedNoteId, setFocusedNoteId] = useState<string | null>(null);
  const [lastVoiceResult, setLastVoiceResult] = useState<ParsedVoiceCommand | null>(null);
  const [shareDraft, setShareDraft] = useState<{ draft: ShareTargetDraft; external: boolean } | null>(null);
  const [blockedCount, setBlockedCount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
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
      // Pick a distinct dynamic sublema on every launch
      const nextIdx = pickNextSublemaIndex(storedSettings.lastSublemaIndex ?? 0);
      storedSettings = { ...DEFAULT_SETTINGS, ...storedSettings, lastSublemaIndex: nextIdx };
      await dbPut('settings', storedSettings);
    }

    const [n, r, a, l, f, cp, lib, vl, col] = await Promise.all([
      dbGetAll<NoteItem>('notes'),
      dbGetAll<ReminderItem>('reminders'),
      dbGetAll<AlarmItem>('alarms'),
      dbGetAll<LinkItem>('links'),
      dbGetAll<RssFeed>('rss_feeds'),
      dbGetAll<SandboxCheckpoint>('sandbox_checkpoints'),
      dbGetAll<SandboxApp>('sandbox_library'),
      dbGetAll<VoiceLog>('voice_logs'),
      dbGetAll<Collaborator>('collaborators'),
    ]);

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

    // Handle URL query flags: ?autostart=1, ?section=..., ?room=..., Web Share Target (?share_target=1)
    const params = new URLSearchParams(window.location.search);
    const paramSection = params.get('section') as AppSection | null;
    if (paramSection && VALID_SECTIONS.includes(paramSection)) {
      setSection(paramSection);
    }
    if (params.get('room')) {
      const room = params.get('room')!;
      const updated = { ...storedSettings, collabSessionId: room };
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
  }, [hydrateAll]);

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

  // Real-time background scheduler for Alarms & Reminders (checks every 2s)
  useEffect(() => {
    if (!ready) return;
    const id = window.setInterval(() => {
      if (activeAlarmPopup) return;
      const now = new Date();
      const nowMs = now.getTime();
      const nowKey = formatLocalDateTimeInput(now);

      for (const a of alarms) {
        if (!a.enabled) continue;
        const snoozeDue = a.snoozedUntil && nowMs >= a.snoozedUntil;
        const exactDue = a.dateTime === nowKey && a.lastTriggeredKey !== nowKey;
        if (snoozeDue || exactDue) {
          const updated: AlarmItem = { ...a, lastTriggeredKey: nowKey, snoozedUntil: undefined };
          setAlarms((prev) => prev.map((x) => (x.id === a.id ? updated : x)));
          dbPut('alarms', updated).catch(() => undefined);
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
        const snoozeDue = r.snoozedUntil && nowMs >= r.snoozedUntil;
        const exactDue = r.dateTime === nowKey && !r.triggered;
        if (snoozeDue || exactDue) {
          const updated: ReminderItem = { ...r, triggered: true, snoozedUntil: undefined };
          setReminders((prev) => prev.map((x) => (x.id === r.id ? updated : x)));
          dbPut('reminders', updated).catch(() => undefined);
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
    }, 2000);
    return () => window.clearInterval(id);
  }, [ready, alarms, reminders, activeAlarmPopup]);

  const t = I18N[settings.lang];
  const canEdit = isRoleAllowed(settings.activeRole, 'edit_workspace');
  const canEditSettings = isRoleAllowed(settings.activeRole, 'edit_settings');

  const haptic = useCallback(() => {
    playHapticClick(settings.hapticsEnabled, settings.activeHapticId, settings.customHaptics);
  }, [settings.hapticsEnabled, settings.activeHapticId, settings.customHaptics]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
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
      if (patch.airGap !== undefined) {
        setAirGapEnabled(patch.airGap);
      }
      dbPut('settings', next).catch(() => undefined);
      return next;
    });
  }, []);

  // Notes CRUD
  const saveNote = useCallback((note: NoteItem) => {
    setNotes((prev) => {
      const exists = prev.some((n) => n.id === note.id);
      return exists ? prev.map((n) => (n.id === note.id ? note : n)) : [note, ...prev];
    });
    dbPut('notes', note).catch(() => undefined);
    broadcastSync();
  }, []);

  const deleteNote = useCallback((id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    dbDelete('notes', id).catch(() => undefined);
    broadcastSync();
  }, []);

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
          };
          dbPut('notes', next).catch(() => undefined);
          return next;
        })
      );
      if (!settings.showAllFloatingNotes) {
        updateSettings({ showAllFloatingNotes: true });
      }
      broadcastSync();
    },
    [settings.showAllFloatingNotes, updateSettings]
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
  const saveAlarm = useCallback((alarm: AlarmItem) => {
    setAlarms((prev) =>
      prev.some((a) => a.id === alarm.id)
        ? prev.map((a) => (a.id === alarm.id ? alarm : a))
        : [alarm, ...prev]
    );
    dbPut('alarms', alarm).catch(() => undefined);
    broadcastSync();
  }, []);

  const deleteAlarm = useCallback((id: string) => {
    setAlarms((prev) => prev.filter((a) => a.id !== id));
    dbDelete('alarms', id).catch(() => undefined);
    broadcastSync();
  }, []);

  const saveReminder = useCallback((rem: ReminderItem) => {
    setReminders((prev) =>
      prev.some((r) => r.id === rem.id)
        ? prev.map((r) => (r.id === rem.id ? rem : r))
        : [rem, ...prev]
    );
    dbPut('reminders', rem).catch(() => undefined);
    broadcastSync();
  }, []);

  const deleteReminder = useCallback((id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
    dbDelete('reminders', id).catch(() => undefined);
    broadcastSync();
  }, []);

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
      setLastVoiceResult(parsed);
      speakConfirmation(parsed.spokenConfirmation, parsed.lang);
      notify(parsed.spokenConfirmation);
    },
    [notify, saveAlarm, saveNote, saveReminder, settings.lang]
  );

  // Links & RSS
  const saveLink = useCallback((link: LinkItem) => {
    setLinks((prev) =>
      prev.some((l) => l.id === link.id) ? prev.map((l) => (l.id === link.id ? link : l)) : [link, ...prev]
    );
    dbPut('links', link).catch(() => undefined);
  }, []);

  const deleteLink = useCallback((id: string) => {
    setLinks((prev) => prev.filter((l) => l.id !== id));
    dbDelete('links', id).catch(() => undefined);
  }, []);

  const saveFeed = useCallback((feed: RssFeed) => {
    setFeeds((prev) =>
      prev.some((f) => f.id === feed.id) ? prev.map((f) => (f.id === feed.id ? feed : f)) : [feed, ...prev]
    );
    dbPut('rss_feeds', feed).catch(() => undefined);
  }, []);

  const deleteFeed = useCallback((id: string) => {
    setFeeds((prev) => prev.filter((f) => f.id !== id));
    dbDelete('rss_feeds', id).catch(() => undefined);
  }, []);

  // Sandbox checkpoints & library
  const saveCheckpoint = useCallback((cp: SandboxCheckpoint) => {
    setCheckpoints((prev) =>
      prev.some((x) => x.id === cp.id) ? prev.map((x) => (x.id === cp.id ? cp : x)) : [cp, ...prev]
    );
    dbPut('sandbox_checkpoints', cp).catch(() => undefined);
  }, []);

  const deleteCheckpoint = useCallback((id: string) => {
    setCheckpoints((prev) => prev.filter((x) => x.id !== id));
    dbDelete('sandbox_checkpoints', id).catch(() => undefined);
  }, []);

  const saveSandboxApp = useCallback((app: SandboxApp) => {
    setSandboxLibrary((prev) =>
      prev.some((x) => x.id === app.id) ? prev.map((x) => (x.id === app.id ? app : x)) : [app, ...prev]
    );
    dbPut('sandbox_library', app).catch(() => undefined);
  }, []);

  const deleteSandboxApp = useCallback((id: string) => {
    setSandboxLibrary((prev) => prev.filter((x) => x.id !== id));
    dbDelete('sandbox_library', id).catch(() => undefined);
  }, []);

  // Collaborators
  const saveCollaborator = useCallback((col: Collaborator) => {
    setCollaborators((prev) =>
      prev.some((x) => x.id === col.id) ? prev.map((x) => (x.id === col.id ? col : x)) : [...prev, col]
    );
    dbPut('collaborators', col).catch(() => undefined);
  }, []);

  const deleteCollaborator = useCallback((id: string) => {
    setCollaborators((prev) => prev.filter((x) => x.id !== id));
    dbDelete('collaborators', id).catch(() => undefined);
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
        sublemaIndex={sublemaIndex}
        onShuffleSublema={() => {
          const next = pickNextSublemaIndex(sublemaIndex);
          setSublemaIndex(next);
          updateSettings({ lastSublemaIndex: next });
        }}
        onChangeLang={(lang) => updateSettings({ lang })}
        onEnter={handleEnterApp}
        onHaptic={haptic}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <TopNavBar
        t={t}
        lang={settings.lang}
        theme={settings.theme}
        airGap={settings.airGap}
        blockedCount={blockedCount}
        news={news}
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
            logs={voiceLogs}
            floatingDiamond={settings.floatingDiamond}
            canEdit={canEdit}
            lastResult={lastVoiceResult}
            onExecuteTranscript={executeVoiceTranscript}
            onToggleFloatingDiamond={() =>
              updateSettings({ floatingDiamond: !settings.floatingDiamond })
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
            sessionId={settings.collabSessionId}
            activeRole={settings.activeRole}
            collaborators={collaborators}
            canEdit={canEdit}
            onChangeSessionId={(collabSessionId) => updateSettings({ collabSessionId })}
            onChangeActiveRole={(activeRole: RoleType) => updateSettings({ activeRole })}
            onSaveCollaborator={saveCollaborator}
            onDeleteCollaborator={deleteCollaborator}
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
            canEditSettings={canEditSettings}
            onUpdateSettings={updateSettings}
            onDownloadPack={handleDownloadPack}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onWipeAll={handleWipeAll}
            onReturnWelcome={() => {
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
