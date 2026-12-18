import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  HardDrive,
  Image as ImageIcon,
  Link2,
  Loader2,
  Mic,
  Paperclip,
  RefreshCw,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AttachmentSyncStatus,
  AttachmentTargetType,
  LangCode,
  NoteAttachment,
} from '../types';
import type { Translations } from '../data/i18n';
import {
  MAX_ATTACHMENTS_PER_ITEM,
  MAX_ITEM_ATTACHMENTS_BYTES,
  MAX_VOICE_RECORDING_SEC,
  compressImageFile,
  createLinkAttachment,
  dataUrlToBlobUrl,
  estimateAttachmentsBytes,
  formatAttachmentBytes,
  formatDurationSec,
  inferAttachmentKind,
  isMediaAttachment,
  processAudioAttachment,
  processPdfFile,
} from '../utils/attachments';

interface AttachmentsPanelProps {
  t: Translations;
  lang: LangCode;
  targetType: AttachmentTargetType;
  attachments: NoteAttachment[];
  mode: 'edit' | 'view';
  compact?: boolean;
  iconOnlyToolbar?: boolean;
  canEdit?: boolean;
  isLoading?: boolean;
  defaultSyncStatus?: AttachmentSyncStatus;
  canSyncCloud?: boolean;
  autoSyncMedia?: boolean;
  afterImageSlot?: React.ReactNode;
  onChange?: (next: NoteAttachment[]) => void;
  onSyncAttachment?: (attId: string) => void;
  onRetrySync?: () => void;
  onNotify?: (msg: string) => void;
  onHaptic?: () => void;
}

export const AttachmentsPanel: React.FC<AttachmentsPanelProps> = ({
  t,
  lang,
  targetType,
  attachments,
  mode,
  compact = false,
  iconOnlyToolbar = false,
  canEdit = true,
  isLoading = false,
  defaultSyncStatus = 'local',
  canSyncCloud = false,
  autoSyncMedia = false,
  afterImageSlot,
  onChange,
  onSyncAttachment,
  onRetrySync,
  onNotify,
  onHaptic,
}) => {
  const [processingMsg, setProcessingMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmSyncAtt, setConfirmSyncAtt] = useState<NoteAttachment | null>(null);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);
  const recordCancelledRef = useRef<boolean>(false);

  const [previewItem, setPreviewItem] = useState<{
    att: NoteAttachment;
    blobUrl: string;
  } | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const latestAttachmentsRef = useRef<NoteAttachment[]>(attachments);
  latestAttachmentsRef.current = attachments;

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        recordCancelledRef.current = true;
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore cleanup error
        }
      }
      mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewItem?.blobUrl && previewItem.blobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewItem.blobUrl);
      }
    };
  }, [previewItem]);

  const initialStatus: AttachmentSyncStatus = canSyncCloud ? 'pending' : defaultSyncStatus;
  const mediaInitialStatus: AttachmentSyncStatus =
    autoSyncMedia && canSyncCloud ? 'pending' : 'local';

  const commitAttachments = (next: NoteAttachment[]) => {
    latestAttachmentsRef.current = next;
    onChange?.(next);
  };

  const handleImageFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setErrorMsg(null);
    setProcessingMsg(t.attachments.compressing);
    let current = [...latestAttachmentsRef.current];

    try {
      for (const file of files) {
        const processed = await compressImageFile(file, current, lang, mediaInitialStatus);
        current = [...current, processed];
        commitAttachments(current);
      }
      onHaptic?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.attachments.statusError;
      setErrorMsg(msg);
      onNotify?.(msg);
    } finally {
      setProcessingMsg(null);
    }
  };

  const handlePdfFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setErrorMsg(null);
    setProcessingMsg(t.attachments.loading);
    let current = [...latestAttachmentsRef.current];

    try {
      for (const file of files) {
        const processed = await processPdfFile(file, current, lang, mediaInitialStatus);
        current = [...current, processed];
        commitAttachments(current);
      }
      onHaptic?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.attachments.statusError;
      setErrorMsg(msg);
      onNotify?.(msg);
    } finally {
      setProcessingMsg(null);
    }
  };

  const handleAudioFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setErrorMsg(null);
    setProcessingMsg(t.attachments.loading);
    let current = [...latestAttachmentsRef.current];

    try {
      for (const file of files) {
        const processed = await processAudioAttachment(
          file,
          file.name,
          undefined,
          current,
          lang,
          mediaInitialStatus
        );
        current = [...current, processed];
        commitAttachments(current);
      }
      onHaptic?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.attachments.statusError;
      setErrorMsg(msg);
      onNotify?.(msg);
    } finally {
      setProcessingMsg(null);
    }
  };

  const handleAddLink = () => {
    setErrorMsg(null);
    try {
      const att = createLinkAttachment(
        linkUrl,
        linkTitle,
        latestAttachmentsRef.current,
        lang,
        initialStatus
      );
      commitAttachments([...latestAttachmentsRef.current, att]);
      setLinkUrl('');
      setLinkTitle('');
      setShowLinkInput(false);
      onHaptic?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.attachments.statusError;
      setErrorMsg(msg);
      onNotify?.(msg);
    }
  };

  const stopVoiceRecording = (cancel = false) => {
    recordCancelledRef.current = cancel;
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore stop failure
      }
    }
    setIsRecording(false);
  };

  const startVoiceRecording = async () => {
    setErrorMsg(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg(t.attachments.errMicUnavailable);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      recordChunksRef.current = [];
      recordCancelledRef.current = false;

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const supportedType = preferredTypes.find((mt) =>
        typeof MediaRecorder.isTypeSupported === 'function' ? MediaRecorder.isTypeSupported(mt) : false
      );
      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      recordStartRef.current = Date.now();
      setRecordSeconds(0);
      setIsRecording(true);
      onHaptic?.();

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        mediaStreamRef.current = null;
        if (recordTimerRef.current) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        setIsRecording(false);

        if (recordCancelledRef.current || recordChunksRef.current.length === 0) {
          return;
        }

        const durationSec = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
        const mime = recorder.mimeType || 'audio/webm';
        const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
        const blob = new Blob(recordChunksRef.current, { type: mime });
        const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const fileName = `${t.attachments.recordVoice} (${stamp}).${ext}`;

        setProcessingMsg(t.attachments.loading);
        try {
          const att = await processAudioAttachment(
            blob,
            fileName,
            durationSec,
            latestAttachmentsRef.current,
            lang,
            mediaInitialStatus
          );
          commitAttachments([...latestAttachmentsRef.current, att]);
          onHaptic?.();
        } catch (err) {
          const msg = err instanceof Error ? err.message : t.attachments.statusError;
          setErrorMsg(msg);
          onNotify?.(msg);
        } finally {
          setProcessingMsg(null);
        }
      };

      recorder.start(250);
      recordTimerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordStartRef.current) / 1000);
        setRecordSeconds(elapsed);
        if (elapsed >= MAX_VOICE_RECORDING_SEC) {
          stopVoiceRecording(false);
        }
      }, 400);
    } catch {
      setIsRecording(false);
      setErrorMsg(t.attachments.errMicDenied);
    }
  };

  const handleRemove = (id: string) => {
    onHaptic?.();
    setErrorMsg(null);
    commitAttachments(latestAttachmentsRef.current.filter((a) => a.id !== id));
  };

  const openModalPreview = (att: NoteAttachment) => {
    if (!att.dataUrl) return;
    onHaptic?.();
    const url = att.dataUrl.startsWith('data:') ? dataUrlToBlobUrl(att.dataUrl) : att.dataUrl;
    if (!url) return;
    setPreviewItem({ att, blobUrl: url });
  };

  const closeModalPreview = () => {
    if (previewItem?.blobUrl && previewItem.blobUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewItem.blobUrl);
    }
    setPreviewItem(null);
  };

  const renderStatusBadge = (att: NoteAttachment) => {
    const status = att.syncStatus || 'local';
    if (status === 'synced') {
      return (
        <span
          data-testid={`att-badge-${att.id}`}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shrink-0"
        >
          <CheckCircle2 className="w-3 h-3" />
          <span>{t.attachments.statusSynced}</span>
        </span>
      );
    }
    if (status === 'pending') {
      return (
        <span
          data-testid={`att-badge-${att.id}`}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 shrink-0"
        >
          <Clock className="w-3 h-3" />
          <span>{t.attachments.statusPending}</span>
        </span>
      );
    }
    if (status === 'error') {
      return (
        <span
          data-testid={`att-badge-${att.id}`}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 shrink-0"
        >
          <AlertTriangle className="w-3 h-3" />
          <span>{t.attachments.statusError}</span>
        </span>
      );
    }
    return (
      <span
        data-testid={`att-badge-${att.id}`}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border shrink-0"
        style={{
          background: 'var(--vico-surface-subtle)',
          borderColor: 'var(--vico-border)',
          color: 'var(--vico-text-muted)',
        }}
      >
        <HardDrive className="w-3 h-3" />
        <span>{t.attachments.statusLocal}</span>
      </span>
    );
  };

  const confirmSyncAction = () => {
    if (!confirmSyncAtt) return;
    const targetId = confirmSyncAtt.id;
    onHaptic?.();
    setConfirmSyncAtt(null);
    if (onSyncAttachment) {
      onSyncAttachment(targetId);
    } else if (onChange) {
      const next = latestAttachmentsRef.current.map((a) =>
        a.id === targetId ? { ...a, syncStatus: 'pending' as const, updatedAt: Date.now() } : a
      );
      commitAttachments(next);
      onNotify?.(t.attachments.syncMediaQueued);
    }
  };

  const renderSyncMediaBtn = (att: NoteAttachment) => {
    if (!isMediaAttachment(att)) return null;
    const status = att.syncStatus || 'local';
    if (status !== 'local' && status !== 'error') return null;
    if (!onSyncAttachment && !onChange) return null;
    return (
      <button
        type="button"
        data-testid={`att-sync-btn-${att.id}`}
        onClick={(e) => {
          e.stopPropagation();
          onHaptic?.();
          setConfirmSyncAtt(att);
        }}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-600 text-white hover:bg-sky-500 cursor-pointer shrink-0 transition-colors"
      >
        <RefreshCw className="w-2.5 h-2.5" />
        <span>{t.attachments.syncMediaBtn}</span>
      </button>
    );
  };

  const totalBytes = estimateAttachmentsBytes(attachments);
  const hasPending = attachments.some((a) => a.syncStatus === 'pending' || a.syncStatus === 'error');

  if (mode === 'view' && attachments.length === 0 && !isLoading) {
    return null;
  }

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'} data-testid={`attachments-panel-${targetType}`}>
      {/* Header + Quota in edit mode */}
      {mode === 'edit' && (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span
            className="inline-flex items-center gap-1.5 text-xs font-semibold"
            style={{ color: 'var(--vico-text-muted)' }}
          >
            <Paperclip className="w-3.5 h-3.5" />
            <span>{t.attachments.title}</span>
          </span>
          <span
            className="font-mono-code text-[11px] tabular-nums"
            style={{ color: 'var(--vico-text-muted)' }}
          >
            {attachments.length}/{MAX_ATTACHMENTS_PER_ITEM} · {formatAttachmentBytes(totalBytes)}/
            {Math.round(MAX_ITEM_ATTACHMENTS_BYTES / 1024)} KB
          </span>
        </div>
      )}

      {/* Selector Toolbar (edit mode) */}
      {mode === 'edit' && canEdit && (
        <div className="space-y-2">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => void handleImageFiles(e)}
            className="hidden"
          />
          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            onChange={(e) => void handlePdfFiles(e)}
            className="hidden"
          />
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*"
            onChange={(e) => void handleAudioFiles(e)}
            className="hidden"
          />

          <div className={`flex items-center flex-wrap ${iconOnlyToolbar ? 'gap-1' : 'gap-1.5'}`}>
            <button
              type="button"
              disabled={Boolean(processingMsg) || attachments.length >= MAX_ATTACHMENTS_PER_ITEM}
              onClick={() => imageInputRef.current?.click()}
              title={t.attachments.attachImage}
              aria-label={t.attachments.attachImage}
              data-testid="attach-image-btn"
              className={`inline-flex items-center justify-center border cursor-pointer disabled:opacity-45 hover:opacity-85 ${
                iconOnlyToolbar
                  ? 'w-7 h-7 rounded-lg p-0'
                  : 'gap-1.5 px-2.5 min-h-[34px] rounded-xl text-xs font-semibold'
              }`}
              style={{
                background: 'var(--vico-surface-subtle)',
                borderColor: 'var(--vico-border)',
              }}
            >
              <ImageIcon className="w-3.5 h-3.5 text-sky-500" />
              {!iconOnlyToolbar && <span>{t.attachments.attachImage}</span>}
            </button>

            {afterImageSlot}

            <button
              type="button"
              disabled={Boolean(processingMsg) || attachments.length >= MAX_ATTACHMENTS_PER_ITEM}
              onClick={() => pdfInputRef.current?.click()}
              title={t.attachments.attachPdf}
              aria-label={t.attachments.attachPdf}
              data-testid="attach-pdf-btn"
              className={`inline-flex items-center justify-center border cursor-pointer disabled:opacity-45 hover:opacity-85 ${
                iconOnlyToolbar
                  ? 'w-7 h-7 rounded-lg p-0'
                  : 'gap-1.5 px-2.5 min-h-[34px] rounded-xl text-xs font-semibold'
              }`}
              style={{
                background: 'var(--vico-surface-subtle)',
                borderColor: 'var(--vico-border)',
              }}
            >
              <FileText className="w-3.5 h-3.5 text-rose-500" />
              {!iconOnlyToolbar && <span>{t.attachments.attachPdf}</span>}
            </button>

            {isRecording ? (
              <button
                type="button"
                onClick={() => stopVoiceRecording(false)}
                title={t.attachments.stopRecording}
                aria-label={t.attachments.stopRecording}
                data-testid="stop-voice-record-btn"
                className={`inline-flex items-center justify-center gap-1 font-bold bg-rose-500 text-white cursor-pointer animate-pulse ${
                  iconOnlyToolbar
                    ? 'h-7 px-2 rounded-lg text-[10px]'
                    : 'px-2.5 min-h-[34px] rounded-xl text-xs'
                }`}
              >
                <Square className="w-3 h-3" />
                <span>
                  {iconOnlyToolbar
                    ? formatDurationSec(recordSeconds)
                    : `${t.attachments.stopRecording} · ${formatDurationSec(recordSeconds)}`}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={Boolean(processingMsg) || attachments.length >= MAX_ATTACHMENTS_PER_ITEM}
                onClick={() => void startVoiceRecording()}
                title={t.attachments.recordVoice}
                aria-label={t.attachments.recordVoice}
                data-testid="record-voice-btn"
                className={`inline-flex items-center justify-center border cursor-pointer disabled:opacity-45 hover:opacity-85 ${
                  iconOnlyToolbar
                    ? 'w-7 h-7 rounded-lg p-0'
                    : 'gap-1.5 px-2.5 min-h-[34px] rounded-xl text-xs font-semibold'
                }`}
                style={{
                  background: 'var(--vico-surface-subtle)',
                  borderColor: 'var(--vico-border)',
                }}
              >
                <Mic className="w-3.5 h-3.5 text-indigo-500" />
                {!iconOnlyToolbar && <span>{t.attachments.recordVoice}</span>}
              </button>
            )}

            <button
              type="button"
              disabled={Boolean(processingMsg) || attachments.length >= MAX_ATTACHMENTS_PER_ITEM}
              onClick={() => audioInputRef.current?.click()}
              title={t.attachments.uploadAudio}
              aria-label={t.attachments.uploadAudio}
              className={`inline-flex items-center justify-center border cursor-pointer disabled:opacity-45 hover:opacity-85 ${
                iconOnlyToolbar
                  ? 'w-7 h-7 rounded-lg p-0'
                  : 'gap-1 px-2.5 min-h-[34px] rounded-xl text-xs font-semibold'
              }`}
              style={{
                background: 'var(--vico-surface-subtle)',
                borderColor: 'var(--vico-border)',
              }}
            >
              <Upload className="w-3.5 h-3.5" />
              {!iconOnlyToolbar && <span className="hidden sm:inline">{t.attachments.uploadAudio}</span>}
            </button>

            <button
              type="button"
              disabled={Boolean(processingMsg) || attachments.length >= MAX_ATTACHMENTS_PER_ITEM}
              onClick={() => {
                onHaptic?.();
                setErrorMsg(null);
                setShowLinkInput((v) => !v);
              }}
              title={t.attachments.addLink}
              aria-label={t.attachments.addLink}
              data-testid="toggle-link-input-btn"
              className={`inline-flex items-center justify-center border cursor-pointer disabled:opacity-45 hover:opacity-85 ${
                iconOnlyToolbar
                  ? 'w-7 h-7 rounded-lg p-0'
                  : 'gap-1.5 px-2.5 min-h-[34px] rounded-xl text-xs font-semibold'
              }`}
              style={
                showLinkInput
                  ? {
                      background: 'var(--vico-accent-soft)',
                      borderColor: 'var(--vico-accent)',
                      color: 'var(--vico-accent)',
                    }
                  : {
                      background: 'var(--vico-surface-subtle)',
                      borderColor: 'var(--vico-border)',
                    }
              }
            >
              <Link2 className="w-3.5 h-3.5 text-emerald-500" />
              {!iconOnlyToolbar && <span>{t.attachments.addLink}</span>}
            </button>
          </div>

          {isRecording && (
            <div
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs"
              style={{
                background: 'rgba(244, 63, 94, 0.08)',
                borderColor: 'rgba(244, 63, 94, 0.35)',
              }}
            >
              <span className="font-medium text-rose-500">
                {t.attachments.recording} ({formatDurationSec(recordSeconds)} / {formatDurationSec(MAX_VOICE_RECORDING_SEC)})
              </span>
              <button
                type="button"
                onClick={() => stopVoiceRecording(true)}
                className="text-xs font-semibold underline cursor-pointer"
              >
                {t.cancel}
              </button>
            </div>
          )}

          {showLinkInput && (
            <div
              className="p-2.5 rounded-xl border space-y-2"
              style={{
                background: 'var(--vico-surface-subtle)',
                borderColor: 'var(--vico-border)',
              }}
              data-testid="link-attachment-box"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => {
                    setLinkUrl(e.target.value);
                    setErrorMsg(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddLink();
                    }
                  }}
                  placeholder={t.attachments.urlPlaceholder}
                  aria-label={t.attachments.urlPlaceholder}
                  className="w-full px-3 py-1.5 rounded-lg text-xs border"
                  style={{
                    background: 'var(--vico-surface)',
                    borderColor: 'var(--vico-border)',
                    color: 'var(--vico-text)',
                  }}
                />
                <input
                  type="text"
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddLink();
                    }
                  }}
                  placeholder={t.attachments.linkTitlePlaceholder}
                  aria-label={t.attachments.linkTitlePlaceholder}
                  className="w-full px-3 py-1.5 rounded-lg text-xs border"
                  style={{
                    background: 'var(--vico-surface)',
                    borderColor: 'var(--vico-border)',
                    color: 'var(--vico-text)',
                  }}
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowLinkInput(false)}
                  className="px-2.5 py-1 rounded-lg text-xs border cursor-pointer"
                  style={{ borderColor: 'var(--vico-border)' }}
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleAddLink}
                  data-testid="confirm-link-attachment-btn"
                  className="px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                  style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
                >
                  {t.attachments.confirmLink}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Loading State */}
      {(isLoading || processingMsg) && (
        <div
          data-testid="attachments-loading"
          className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs animate-pulse"
          style={{
            background: 'var(--vico-surface-subtle)',
            borderColor: 'var(--vico-border)',
            color: 'var(--vico-text-muted)',
          }}
        >
          <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-500 shrink-0" />
          <span>{processingMsg || t.attachments.loading}</span>
        </div>
      )}

      {/* Error State */}
      {errorMsg && (
        <div
          role="alert"
          data-testid="attachments-error"
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs"
          style={{
            background: 'rgba(244, 63, 94, 0.1)',
            borderColor: 'rgba(244, 63, 94, 0.35)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span className="font-medium break-words">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label={t.close}
            className="p-1 rounded-md hover:bg-rose-500/15 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Empty State (edit mode) */}
      {!isLoading && !processingMsg && attachments.length === 0 && mode === 'edit' && !iconOnlyToolbar && (
        <p
          data-testid="attachments-empty"
          className="text-xs px-3 py-2.5 rounded-xl border border-dashed"
          style={{
            borderColor: 'var(--vico-border)',
            color: 'var(--vico-text-muted)',
          }}
        >
          {t.attachments.empty}
        </p>
      )}

      {/* Attachments List & Clean Previews */}
      {attachments.length > 0 && (
        <div className="space-y-2">
          {attachments.map((att) => {
            const kind = inferAttachmentKind(att);
            const savedPct =
              att.compressed && att.originalSize && att.originalSize > att.size
                ? Math.round((1 - att.size / att.originalSize) * 100)
                : 0;

            if (kind === 'image') {
              return (
                <div
                  key={att.id}
                  data-testid={`attachment-item-${att.id}`}
                  className="rounded-xl overflow-hidden border"
                  style={{
                    borderColor: 'var(--vico-border)',
                    background: 'var(--vico-surface-subtle)',
                  }}
                >
                  <div className="relative group">
                    {att.dataUrl ? (
                      <img
                        src={att.dataUrl}
                        alt={att.name}
                        onClick={() => openModalPreview(att)}
                        className={`w-full object-cover cursor-pointer ${compact ? 'max-h-32' : 'max-h-44'}`}
                      />
                    ) : (
                      <div
                        className={`w-full flex items-center justify-center gap-2 px-3 text-xs ${compact ? 'h-20' : 'h-28'}`}
                        style={{ color: 'var(--vico-text-muted)' }}
                      >
                        <ImageIcon className="w-4 h-4 shrink-0 opacity-70" />
                        <span className="truncate">{att.name}</span>
                      </div>
                    )}
                    <div className="absolute top-2 left-2">{renderStatusBadge(att)}</div>
                    <div className="absolute bottom-2 right-2 flex items-center gap-1">
                      {att.dataUrl && (
                        <>
                          <button
                            type="button"
                            onClick={() => openModalPreview(att)}
                            aria-label={`${t.attachments.preview} ${att.name}`}
                            className="p-1.5 rounded-lg bg-black/65 text-white hover:bg-black/85 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <a
                            href={att.dataUrl}
                            download={att.name}
                            aria-label={`${t.attachments.download} ${att.name}`}
                            className="p-1.5 rounded-lg bg-black/65 text-white hover:bg-black/85"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                        </>
                      )}
                      {mode === 'edit' && canEdit && (
                        <button
                          type="button"
                          onClick={() => handleRemove(att.id)}
                          aria-label={`${t.attachments.remove} ${att.name}`}
                          className="p-1.5 rounded-lg bg-rose-600/85 text-white hover:bg-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-medium flex-1 min-w-0">{att.name}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {renderSyncMediaBtn(att)}
                      <span className="font-mono-code opacity-75 shrink-0 tabular-nums">
                        {formatAttachmentBytes(att.size)}
                        {savedPct > 0 ? ` · -${savedPct}%` : ''}
                      </span>
                    </div>
                  </div>
                </div>
              );
            }

            if (kind === 'audio') {
              return (
                <div
                  key={att.id}
                  data-testid={`attachment-item-${att.id}`}
                  className="rounded-xl p-2.5 border space-y-1.5"
                  style={{
                    borderColor: 'var(--vico-border)',
                    background: 'var(--vico-surface-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Mic className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span className="text-xs font-semibold truncate">{att.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {renderSyncMediaBtn(att)}
                      {renderStatusBadge(att)}
                      <a
                        href={att.dataUrl}
                        download={att.name}
                        aria-label={`${t.attachments.download} ${att.name}`}
                        className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                      {mode === 'edit' && canEdit && (
                        <button
                          type="button"
                          onClick={() => handleRemove(att.id)}
                          aria-label={`${t.attachments.remove} ${att.name}`}
                          className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {att.dataUrl && (
                    <audio controls preload="metadata" src={att.dataUrl} className="w-full h-8" />
                  )}
                  <div className="flex items-center justify-between text-[10px] opacity-70 font-mono-code tabular-nums">
                    <span>{att.durationSec ? formatDurationSec(att.durationSec) : t.attachments.recordVoice}</span>
                    <span>{formatAttachmentBytes(att.size)}</span>
                  </div>
                </div>
              );
            }

            if (kind === 'link') {
              const href = att.url || att.dataUrl;
              return (
                <div
                  key={att.id}
                  data-testid={`attachment-item-${att.id}`}
                  className="rounded-xl px-2.5 py-2 border flex items-center justify-between gap-2"
                  style={{
                    borderColor: 'var(--vico-border)',
                    background: 'var(--vico-surface-subtle)',
                  }}
                >
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 min-w-0 flex-1 hover:underline"
                  >
                    <Link2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{att.name}</p>
                      <p className="text-[10px] opacity-65 truncate font-mono-code">{href}</p>
                    </div>
                  </a>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {renderStatusBadge(att)}
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${t.attachments.openLink} ${att.name}`}
                      className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    {mode === 'edit' && canEdit && (
                      <button
                        type="button"
                        onClick={() => handleRemove(att.id)}
                        aria-label={`${t.attachments.remove} ${att.name}`}
                        className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            }

            // PDF / lightweight document
            return (
              <div
                key={att.id}
                data-testid={`attachment-item-${att.id}`}
                className="rounded-xl px-2.5 py-2 border flex items-center justify-between gap-2"
                style={{
                  borderColor: 'var(--vico-border)',
                  background: 'var(--vico-surface-subtle)',
                }}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{att.name}</p>
                    <p className="text-[10px] opacity-70 font-mono-code tabular-nums">
                      PDF · {formatAttachmentBytes(att.size)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {renderSyncMediaBtn(att)}
                  {renderStatusBadge(att)}
                  {att.dataUrl && (
                    <button
                      type="button"
                      onClick={() => openModalPreview(att)}
                      aria-label={`${t.attachments.preview} ${att.name}`}
                      className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {att.dataUrl && (
                    <a
                      href={att.dataUrl}
                      download={att.name}
                      aria-label={`${t.attachments.download} ${att.name}`}
                      className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {mode === 'edit' && canEdit && (
                    <button
                      type="button"
                      onClick={() => handleRemove(att.id)}
                      aria-label={`${t.attachments.remove} ${att.name}`}
                      className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {hasPending && canSyncCloud && onRetrySync && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onHaptic?.();
                  onRetrySync();
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer hover:opacity-85"
                style={{
                  background: 'var(--vico-surface)',
                  borderColor: 'var(--vico-border)',
                }}
              >
                <RefreshCw className="w-3 h-3" />
                <span>{t.attachments.retrySync}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Clean Lightbox / PDF Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label={previewItem.att.name}
          onClick={closeModalPreview}
        >
          <div
            className="vico-glass-strong w-full max-w-3xl max-h-[88vh] rounded-2xl overflow-hidden flex flex-col border"
            style={{ borderColor: 'var(--vico-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-4 py-3 border-b flex items-center justify-between gap-3"
              style={{ borderColor: 'var(--vico-border)' }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display font-bold text-sm truncate">
                  {previewItem.att.name}
                </span>
                {renderStatusBadge(previewItem.att)}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewItem.att.dataUrl}
                  download={previewItem.att.name}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border"
                  style={{ borderColor: 'var(--vico-border)' }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.attachments.download}</span>
                </a>
                <button
                  type="button"
                  onClick={closeModalPreview}
                  aria-label={t.close}
                  className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-3 flex items-center justify-center bg-black/20">
              {previewItem.blobUrl ? (
                inferAttachmentKind(previewItem.att) === 'image' ? (
                  <img
                    src={previewItem.blobUrl}
                    alt={previewItem.att.name}
                    className="max-w-full max-h-[72vh] object-contain rounded-lg"
                  />
                ) : (
                  <iframe
                    src={previewItem.blobUrl}
                    title={previewItem.att.name}
                    className="w-full h-[70vh] rounded-lg bg-white"
                  />
                )
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Manual Media Sync Confirmation Modal */}
      {confirmSyncAtt && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          role="alertdialog"
          aria-modal="true"
          aria-label={t.attachments.syncMediaConfirmTitle}
          data-testid="media-sync-confirm-dialog"
          onClick={() => setConfirmSyncAtt(null)}
        >
          <div
            className="vico-glass-strong w-full max-w-sm rounded-2xl p-5 border space-y-4 shadow-2xl"
            style={{ borderColor: 'var(--vico-border-strong)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5 text-center">
              <p className="font-display font-bold text-base">
                {t.attachments.syncMediaConfirmTitle}
              </p>
              <p className="text-xs truncate opacity-75 font-mono-code">
                {confirmSyncAtt.name}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="media-sync-confirm-yes"
                onClick={confirmSyncAction}
                className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer transition-colors"
              >
                {t.attachments.syncMediaYes}
              </button>
              <button
                type="button"
                data-testid="media-sync-confirm-no"
                onClick={() => {
                  onHaptic?.();
                  setConfirmSyncAtt(null);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer transition-colors"
              >
                {t.attachments.syncMediaNo}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
