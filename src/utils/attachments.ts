import type {
  AlarmItem,
  AttachmentKind,
  AttachmentSyncStatus,
  AttachmentTargetType,
  AuthSession,
  LangCode,
  NoteAttachment,
  NoteItem,
  ReminderItem,
  StoreName,
  StoredAttachmentRecord,
} from '../types';
import { getAirGapState } from './airgap';
import { generateId } from './core';
import {
  dbBulkPutAttachments,
  dbDeleteAttachmentsByTarget,
  dbGetAllAttachments,
  dbReplaceTargetAttachments,
} from './db';
import { auth, deleteCloudWorkspaceItem, upsertCloudWorkspaceItem } from './firebase';

export const MAX_ATTACHMENTS_PER_ITEM = 6;
export const MAX_IMAGE_INPUT_BYTES = 15 * 1024 * 1024; // 15 MB raw input ceiling
export const MAX_IMAGE_COMPRESSED_BYTES = 280 * 1024; // 280 KB target after compression
export const MAX_IMAGE_DIMENSION = 1280;
export const MAX_PDF_BYTES = 450 * 1024; // 450 KB lightweight PDF limit
export const MAX_AUDIO_BYTES = 450 * 1024; // 450 KB voice note limit
export const MAX_ITEM_ATTACHMENTS_BYTES = 650 * 1024; // 650 KB combined per note/task/alarm
export const MAX_VOICE_RECORDING_SEC = 60;

export const ATTACHMENTS_PENDING_QUEUE_KEY = 'vico_attachments_pending_v1';

export interface PendingAttachmentTarget {
  targetType: AttachmentTargetType;
  targetId: string;
  op: 'upsert' | 'delete';
  updatedAt: number;
}

export interface AttachmentSyncEligibility {
  canSync: boolean;
  defaultStatus: AttachmentSyncStatus;
  reason: 'ok' | 'airgap' | 'guest' | 'offline' | 'unauthenticated';
}

export class AttachmentValidationError extends Error {
  code:
    | 'INVALID_IMAGE'
    | 'IMAGE_TOO_LARGE'
    | 'INVALID_PDF'
    | 'PDF_TOO_LARGE'
    | 'INVALID_AUDIO'
    | 'AUDIO_TOO_LARGE'
    | 'INVALID_URL'
    | 'MAX_COUNT'
    | 'ITEM_QUOTA'
    | 'STORAGE_QUOTA';

  constructor(
    code: AttachmentValidationError['code'],
    message: string
  ) {
    super(message);
    this.name = 'AttachmentValidationError';
    this.code = code;
  }
}

function msgByLang(lang: LangCode, es: string, en: string, zh: string): string {
  return lang === 'zh' ? zh : lang === 'en' ? en : es;
}

export function inferAttachmentKind(
  att: Pick<NoteAttachment, 'kind' | 'mimeType' | 'name' | 'url'>
): AttachmentKind {
  if (
    att.kind === 'image' ||
    att.kind === 'pdf' ||
    att.kind === 'audio' ||
    att.kind === 'link'
  ) {
    return att.kind;
  }
  const mime = (att.mimeType || '').toLowerCase();
  const name = (att.name || '').toLowerCase();
  if (mime === 'text/uri-list' || Boolean(att.url)) return 'link';
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(name)) {
    return 'image';
  }
  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return 'pdf';
  }
  if (mime.startsWith('audio/') || /\.(webm|mp3|m4a|ogg|wav|aac|opus)$/i.test(name)) {
    return 'audio';
  }
  return 'pdf';
}

export function isMediaAttachment(
  att: Pick<NoteAttachment, 'kind' | 'mimeType' | 'name' | 'url'>
): boolean {
  const kind = inferAttachmentKind(att);
  return kind === 'image' || kind === 'pdf' || kind === 'audio';
}

export function prepareAttachmentsForCloudPayload(
  attachments: NoteAttachment[] | undefined,
  autoSyncMedia: boolean
): NoteAttachment[] {
  if (!Array.isArray(attachments)) return [];
  if (autoSyncMedia) return attachments;
  return attachments.map((att) => {
    if (!isMediaAttachment(att)) return att;
    const status = att.syncStatus || 'local';
    if (status === 'synced' || status === 'pending') return att;
    return { ...att, dataUrl: '', syncStatus: 'local' as const };
  });
}

export function formatAttachmentBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDurationSec(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function estimateAttachmentBytes(att: Pick<NoteAttachment, 'size' | 'dataUrl' | 'url'>): number {
  if (att.dataUrl && att.dataUrl.startsWith('data:')) {
    const commaIdx = att.dataUrl.indexOf(',');
    if (commaIdx > -1) {
      const b64Len = att.dataUrl.length - commaIdx - 1;
      return Math.ceil((b64Len * 3) / 4);
    }
  }
  if (typeof att.size === 'number' && Number.isFinite(att.size) && att.size > 0) {
    return att.size;
  }
  return (att.url || att.dataUrl || '').length;
}

export function estimateAttachmentsBytes(list: NoteAttachment[]): number {
  return list.reduce((sum, item) => sum + estimateAttachmentBytes(item), 0);
}

export function normalizeAttachmentList(
  list: NoteAttachment[] | undefined,
  fallbackStatus: AttachmentSyncStatus = 'local'
): NoteAttachment[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item.id === 'string')
    .map((item) => ({
      ...item,
      kind: inferAttachmentKind(item),
      syncStatus: item.syncStatus || fallbackStatus,
      size: typeof item.size === 'number' && Number.isFinite(item.size) ? item.size : estimateAttachmentBytes(item),
    }));
}

export async function validateStorageQuota(additionalBytes: number, lang: LangCode): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return;
  try {
    const estimate = await navigator.storage.estimate();
    if (
      typeof estimate.quota === 'number' &&
      typeof estimate.usage === 'number' &&
      estimate.quota > 0
    ) {
      const remaining = estimate.quota - estimate.usage;
      const requiredWithMargin = Math.max(additionalBytes * 2, 128 * 1024);
      if (remaining < requiredWithMargin) {
        throw new AttachmentValidationError(
          'STORAGE_QUOTA',
          msgByLang(
            lang,
            'Espacio local insuficiente en el navegador para guardar este adjunto.',
            'Insufficient browser storage quota available for this attachment.',
            '浏览器本地存储空间不足，无法保存此附件。'
          )
        );
      }
    }
  } catch (err) {
    if (err instanceof AttachmentValidationError) throw err;
  }
}

export function assertCanAddAttachment(
  existing: NoteAttachment[],
  nextBytes: number,
  lang: LangCode
): void {
  if (existing.length >= MAX_ATTACHMENTS_PER_ITEM) {
    throw new AttachmentValidationError(
      'MAX_COUNT',
      msgByLang(
        lang,
        `Máximo ${MAX_ATTACHMENTS_PER_ITEM} adjuntos por elemento.`,
        `Maximum ${MAX_ATTACHMENTS_PER_ITEM} attachments per item.`,
        `每个条目最多添加 ${MAX_ATTACHMENTS_PER_ITEM} 个附件。`
      )
    );
  }
  const currentTotal = estimateAttachmentsBytes(existing);
  if (currentTotal + nextBytes > MAX_ITEM_ATTACHMENTS_BYTES) {
    throw new AttachmentValidationError(
      'ITEM_QUOTA',
      msgByLang(
        lang,
        `Límite total de ${Math.round(MAX_ITEM_ATTACHMENTS_BYTES / 1024)} KB por elemento superado para evitar errores de cuota.`,
        `Total per-item limit of ${Math.round(MAX_ITEM_ATTACHMENTS_BYTES / 1024)} KB exceeded to prevent quota errors.`,
        `已超出单个条目 ${Math.round(MAX_ITEM_ATTACHMENTS_BYTES / 1024)} KB 总上限，以防超出存储配额。`
      )
    );
  }
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('READ_FAILED'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('READ_FAILED'));
    reader.readAsDataURL(blob);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('IMAGE_DECODE_FAILED'));
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export async function compressImageFile(
  file: File,
  existing: NoteAttachment[],
  lang: LangCode,
  syncStatus: AttachmentSyncStatus
): Promise<NoteAttachment> {
  const isImageMime = file.type.startsWith('image/');
  const isImageExt = /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name);
  if (!isImageMime && !isImageExt) {
    throw new AttachmentValidationError(
      'INVALID_IMAGE',
      msgByLang(
        lang,
        'Formato de imagen no válido. Usa PNG, JPG o WebP.',
        'Invalid image format. Please use PNG, JPG, or WebP.',
        '无效的图片格式，请使用 PNG、JPG 或 WebP。'
      )
    );
  }

  if (file.size > MAX_IMAGE_INPUT_BYTES) {
    throw new AttachmentValidationError(
      'IMAGE_TOO_LARGE',
      msgByLang(
        lang,
        `La imagen supera el máximo de entrada de ${Math.round(MAX_IMAGE_INPUT_BYTES / (1024 * 1024))} MB.`,
        `Image exceeds the ${Math.round(MAX_IMAGE_INPUT_BYTES / (1024 * 1024))} MB input limit.`,
        `图片超过了 ${Math.round(MAX_IMAGE_INPUT_BYTES / (1024 * 1024))} MB 的输入上限。`
      )
    );
  }

  const rawDataUrl = await readBlobAsDataUrl(file);
  let width = 0;
  let height = 0;
  let finalBlob: Blob | null = null;
  let finalMime = file.type || 'image/jpeg';

  try {
    const img = await loadImageElement(rawDataUrl);
    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;

    const tryCompress = async (maxDim: number, qualities: number[]) => {
      const scale = Math.min(1, maxDim / Math.max(origW, origH, 1));
      const targetW = Math.max(1, Math.round(origW * scale));
      const targetH = Math.max(1, Math.round(origH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, targetW, targetH);

      for (const mime of ['image/webp', 'image/jpeg']) {
        for (const q of qualities) {
          const blob = await canvasToBlob(canvas, mime, q);
          if (blob && blob.size <= MAX_IMAGE_COMPRESSED_BYTES) {
            return { blob, mime: blob.type || mime, w: targetW, h: targetH };
          }
        }
      }
      const fallbackBlob = await canvasToBlob(canvas, 'image/jpeg', qualities[qualities.length - 1]);
      return fallbackBlob
        ? { blob: fallbackBlob, mime: fallbackBlob.type || 'image/jpeg', w: targetW, h: targetH }
        : null;
    };

    const firstPass = await tryCompress(MAX_IMAGE_DIMENSION, [0.78, 0.64, 0.5, 0.38]);
    let chosen = firstPass;
    if (chosen && chosen.blob.size > MAX_IMAGE_COMPRESSED_BYTES) {
      const secondPass = await tryCompress(860, [0.55, 0.4, 0.28]);
      if (secondPass && secondPass.blob.size < chosen.blob.size) {
        chosen = secondPass;
      }
    }

    if (chosen && (chosen.blob.size < file.size || file.size > MAX_IMAGE_COMPRESSED_BYTES)) {
      finalBlob = chosen.blob;
      finalMime = chosen.mime;
      width = chosen.w;
      height = chosen.h;
    } else {
      width = origW;
      height = origH;
    }
  } catch {
    // Fallback if canvas decoding fails (e.g. non-raster SVG or restricted browser)
    if (file.size > MAX_IMAGE_COMPRESSED_BYTES) {
      throw new AttachmentValidationError(
        'INVALID_IMAGE',
        msgByLang(
          lang,
          'No se pudo procesar ni comprimir esta imagen.',
          'Could not decode or compress this image.',
          '无法解码或压缩此图片。'
        )
      );
    }
  }

  const finalDataUrl = finalBlob ? await readBlobAsDataUrl(finalBlob) : rawDataUrl;
  const finalSize = finalBlob ? finalBlob.size : file.size;

  if (finalSize > MAX_IMAGE_COMPRESSED_BYTES) {
    throw new AttachmentValidationError(
      'IMAGE_TOO_LARGE',
      msgByLang(
        lang,
        `Incluso comprimida, la imagen supera ${Math.round(MAX_IMAGE_COMPRESSED_BYTES / 1024)} KB.`,
        `Even after compression, the image exceeds ${Math.round(MAX_IMAGE_COMPRESSED_BYTES / 1024)} KB.`,
        `即使压缩后，图片仍超过 ${Math.round(MAX_IMAGE_COMPRESSED_BYTES / 1024)} KB。`
      )
    );
  }

  assertCanAddAttachment(existing, finalSize, lang);
  await validateStorageQuota(finalSize, lang);

  const now = Date.now();
  return {
    id: generateId('att'),
    name: file.name,
    mimeType: finalMime,
    size: finalSize,
    originalSize: file.size,
    compressed: Boolean(finalBlob && finalSize < file.size),
    ...(width > 0 ? { width } : {}),
    ...(height > 0 ? { height } : {}),
    dataUrl: finalDataUrl,
    kind: 'image',
    syncStatus,
    createdAt: now,
    updatedAt: now,
  };
}

export async function processPdfFile(
  file: File,
  existing: NoteAttachment[],
  lang: LangCode,
  syncStatus: AttachmentSyncStatus
): Promise<NoteAttachment> {
  const isPdfMime = file.type === 'application/pdf';
  const isPdfExt = file.name.toLowerCase().endsWith('.pdf');
  if (!isPdfMime && !isPdfExt) {
    throw new AttachmentValidationError(
      'INVALID_PDF',
      msgByLang(
        lang,
        'Solo se permiten archivos PDF (.pdf).',
        'Only PDF (.pdf) files are allowed.',
        '仅支持 PDF (.pdf) 文件。'
      )
    );
  }

  if (file.size > MAX_PDF_BYTES) {
    throw new AttachmentValidationError(
      'PDF_TOO_LARGE',
      msgByLang(
        lang,
        `El PDF pesa ${formatAttachmentBytes(file.size)} y supera el límite ligero de ${Math.round(MAX_PDF_BYTES / 1024)} KB.`,
        `PDF is ${formatAttachmentBytes(file.size)} and exceeds the ${Math.round(MAX_PDF_BYTES / 1024)} KB lightweight limit.`,
        `PDF 大小为 ${formatAttachmentBytes(file.size)}，超过了 ${Math.round(MAX_PDF_BYTES / 1024)} KB 轻量上限。`
      )
    );
  }

  // Verify %PDF- magic header when readable
  if (typeof file.slice === 'function' && file.size >= 5) {
    const headerBuf = await file.slice(0, 5).arrayBuffer();
    const headerText = new TextDecoder().decode(headerBuf);
    if (!headerText.startsWith('%PDF-')) {
      throw new AttachmentValidationError(
        'INVALID_PDF',
        msgByLang(
          lang,
          'El archivo no tiene una cabecera PDF válida.',
          'File does not have a valid PDF header.',
          '该文件缺少有效的 PDF 文件头。'
        )
      );
    }
  }

  assertCanAddAttachment(existing, file.size, lang);
  await validateStorageQuota(file.size, lang);

  const dataUrl = await readBlobAsDataUrl(file);
  const now = Date.now();
  return {
    id: generateId('att'),
    name: file.name,
    mimeType: 'application/pdf',
    size: file.size,
    dataUrl,
    kind: 'pdf',
    syncStatus,
    createdAt: now,
    updatedAt: now,
  };
}

export async function processAudioAttachment(
  blobOrFile: Blob,
  name: string,
  durationSec: number | undefined,
  existing: NoteAttachment[],
  lang: LangCode,
  syncStatus: AttachmentSyncStatus
): Promise<NoteAttachment> {
  const mime = blobOrFile.type || 'audio/webm';
  const isAudioMime = mime.startsWith('audio/') || mime.startsWith('video/webm');
  const isAudioExt = /\.(webm|mp3|m4a|ogg|wav|aac|opus)$/i.test(name);
  if (!isAudioMime && !isAudioExt) {
    throw new AttachmentValidationError(
      'INVALID_AUDIO',
      msgByLang(
        lang,
        'Formato de audio no válido.',
        'Invalid audio format.',
        '无效的音频格式。'
      )
    );
  }

  if (blobOrFile.size > MAX_AUDIO_BYTES) {
    throw new AttachmentValidationError(
      'AUDIO_TOO_LARGE',
      msgByLang(
        lang,
        `La nota de voz (${formatAttachmentBytes(blobOrFile.size)}) supera el límite de ${Math.round(MAX_AUDIO_BYTES / 1024)} KB.`,
        `Voice note (${formatAttachmentBytes(blobOrFile.size)}) exceeds the ${Math.round(MAX_AUDIO_BYTES / 1024)} KB limit.`,
        `语音笔记 (${formatAttachmentBytes(blobOrFile.size)}) 超过了 ${Math.round(MAX_AUDIO_BYTES / 1024)} KB 上限。`
      )
    );
  }

  assertCanAddAttachment(existing, blobOrFile.size, lang);
  await validateStorageQuota(blobOrFile.size, lang);

  const dataUrl = await readBlobAsDataUrl(blobOrFile);
  const now = Date.now();
  return {
    id: generateId('att'),
    name,
    mimeType: mime.startsWith('video/webm') ? 'audio/webm' : mime,
    size: blobOrFile.size,
    ...(typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0
      ? { durationSec: Math.round(durationSec) }
      : {}),
    dataUrl,
    kind: 'audio',
    syncStatus,
    createdAt: now,
    updatedAt: now,
  };
}

export function createLinkAttachment(
  rawUrl: string,
  customTitle: string | undefined,
  existing: NoteAttachment[],
  lang: LangCode,
  syncStatus: AttachmentSyncStatus
): NoteAttachment {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new AttachmentValidationError(
      'INVALID_URL',
      msgByLang(lang, 'Ingresa un enlace válido.', 'Enter a valid URL.', '请输入有效的链接。')
    );
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    throw new AttachmentValidationError(
      'INVALID_URL',
      msgByLang(
        lang,
        'Esquema de URL no permitido.',
        'URL scheme is not allowed.',
        '不允许该链接协议。'
      )
    );
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new AttachmentValidationError(
      'INVALID_URL',
      msgByLang(lang, 'Formato de enlace inválido.', 'Invalid link format.', '链接格式无效。')
    );
  }

  if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname.includes('.')) {
    throw new AttachmentValidationError(
      'INVALID_URL',
      msgByLang(
        lang,
        'Usa una URL completa (ej. https://ejemplo.com).',
        'Use a valid web URL (e.g. https://example.com).',
        '请使用完整的网址（例如 https://example.com）。'
      )
    );
  }

  const normalizedUrl = parsed.toString();
  const title = (customTitle || '').trim() || parsed.hostname.replace(/^www\./, '');
  assertCanAddAttachment(existing, normalizedUrl.length, lang);

  const now = Date.now();
  return {
    id: generateId('att'),
    name: title,
    mimeType: 'text/uri-list',
    size: normalizedUrl.length,
    dataUrl: normalizedUrl,
    url: normalizedUrl,
    kind: 'link',
    syncStatus,
    createdAt: now,
    updatedAt: now,
  };
}

export function dataUrlToBlobUrl(dataUrl: string): string {
  if (!dataUrl.startsWith('data:')) return dataUrl;
  const [header, data] = dataUrl.split(',');
  if (!data) return dataUrl;
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mime });
  return URL.createObjectURL(blob);
}

// ---------- Sync Eligibility & Offline Queue ----------

export function evaluateAttachmentSyncEligibility(params: {
  uid?: string | null;
  authMode: AuthSession['mode'];
  airGap: boolean;
  online?: boolean;
  currentUser?: { uid: string; emailVerified?: boolean } | null;
}): AttachmentSyncEligibility {
  if (params.airGap || getAirGapState().enabled) {
    return { canSync: false, defaultStatus: 'pending', reason: 'airgap' };
  }
  if (params.authMode !== 'google') {
    return { canSync: false, defaultStatus: 'local', reason: 'guest' };
  }
  const isOnline =
    typeof params.online === 'boolean'
      ? params.online
      : typeof navigator !== 'undefined'
        ? navigator.onLine
        : true;
  if (!isOnline) {
    return { canSync: false, defaultStatus: 'pending', reason: 'offline' };
  }
  const currentUser = params.currentUser !== undefined ? params.currentUser : auth.currentUser;
  if (!params.uid || !currentUser || currentUser.uid !== params.uid) {
    return { canSync: false, defaultStatus: 'pending', reason: 'unauthenticated' };
  }
  return { canSync: true, defaultStatus: 'synced', reason: 'ok' };
}

export function loadPendingAttachmentTargets(): PendingAttachmentTarget[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ATTACHMENTS_PENDING_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingAttachmentTarget[]) : [];
  } catch {
    return [];
  }
}

function savePendingAttachmentTargets(items: PendingAttachmentTarget[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (items.length === 0) {
      localStorage.removeItem(ATTACHMENTS_PENDING_QUEUE_KEY);
    } else {
      localStorage.setItem(ATTACHMENTS_PENDING_QUEUE_KEY, JSON.stringify(items.slice(-200)));
    }
  } catch {
    // ignore storage restriction
  }
}

export function enqueuePendingAttachmentTarget(entry: PendingAttachmentTarget): void {
  const next = loadPendingAttachmentTargets().filter(
    (x) => !(x.targetType === entry.targetType && x.targetId === entry.targetId)
  );
  next.push(entry);
  savePendingAttachmentTargets(next);
}

export function removePendingAttachmentTarget(
  targetType: AttachmentTargetType,
  targetId: string
): void {
  const next = loadPendingAttachmentTargets().filter(
    (x) => !(x.targetType === targetType && x.targetId === targetId)
  );
  savePendingAttachmentTargets(next);
}

export function applySyncStatusToAttachments(
  attachments: NoteAttachment[],
  status: AttachmentSyncStatus,
  syncedAt?: number
): NoteAttachment[] {
  return attachments.map((att) => ({
    ...att,
    kind: inferAttachmentKind(att),
    syncStatus: status,
    ...(status === 'synced' && syncedAt ? { syncedAt } : {}),
  }));
}

export async function persistTargetAttachmentsLocal(
  targetType: AttachmentTargetType,
  targetId: string,
  attachments: NoteAttachment[],
  lang: LangCode
): Promise<NoteAttachment[]> {
  const now = Date.now();
  const records: StoredAttachmentRecord[] = attachments.map((att) => ({
    ...att,
    kind: inferAttachmentKind(att),
    targetType,
    targetId,
    createdAt: att.createdAt || now,
    updatedAt: att.updatedAt || now,
  }));
  try {
    await dbReplaceTargetAttachments(targetType, targetId, records);
    return records;
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'QuotaExceededError') {
      throw new AttachmentValidationError(
        'STORAGE_QUOTA',
        msgByLang(
          lang,
          'Se alcanzó la cuota de IndexedDB al guardar el adjunto.',
          'IndexedDB storage quota exceeded while saving attachment.',
          '保存附件时超出 IndexedDB 存储配额。'
        )
      );
    }
    throw err;
  }
}

export async function deleteTargetAttachmentsLocal(
  targetType: AttachmentTargetType,
  targetId: string
): Promise<void> {
  removePendingAttachmentTarget(targetType, targetId);
  await dbDeleteAttachmentsByTarget(targetType, targetId).catch(() => undefined);
}

export function targetTypeToStore(targetType: AttachmentTargetType): StoreName {
  if (targetType === 'note') return 'notes';
  if (targetType === 'reminder') return 'reminders';
  return 'alarms';
}

export async function syncTargetAttachmentsCloud(params: {
  uid: string;
  targetType: AttachmentTargetType;
  targetId: string;
  attachments: NoteAttachment[];
  knownCloudDocIds: Set<string>;
  autoSyncMedia?: boolean;
}): Promise<NoteAttachment[]> {
  const { uid, targetType, targetId, attachments, knownCloudDocIds, autoSyncMedia = false } = params;
  const store = targetTypeToStore(targetType);
  const now = Date.now();

  const canPushAtt = (att: NoteAttachment) => {
    if (!isMediaAttachment(att)) return true;
    if (autoSyncMedia) return true;
    const st = att.syncStatus || 'local';
    return st === 'pending' || st === 'synced' || st === 'error';
  };

  if (targetType === 'note') {
    const syncedList = attachments.map((att) =>
      canPushAtt(att)
        ? { ...att, kind: inferAttachmentKind(att), syncStatus: 'synced' as const, syncedAt: now }
        : { ...att, kind: inferAttachmentKind(att), syncStatus: 'local' as const }
    );
    removePendingAttachmentTarget(targetType, targetId);
    return syncedList;
  }

  const bundleId = `att_${targetId}`;
  const syncableAttachments = attachments.filter(canPushAtt);
  if (attachments.length === 0 || syncableAttachments.length === 0) {
    if (attachments.length === 0) {
      await deleteCloudWorkspaceItem(uid, store, bundleId, knownCloudDocIds);
    }
    removePendingAttachmentTarget(targetType, targetId);
    return attachments;
  }

  const syncedBundle = applySyncStatusToAttachments(syncableAttachments, 'synced', now);
  const { trimmedBinary } = await upsertCloudWorkspaceItem(
    uid,
    store,
    {
      id: bundleId,
      targetType,
      targetId,
      attachments: syncedBundle,
      updatedAt: now,
    },
    knownCloudDocIds
  );

  removePendingAttachmentTarget(targetType, targetId);

  const syncedMap = new Map(
    (trimmedBinary
      ? syncedBundle.map((att) =>
          att.dataUrl && att.dataUrl.length > 65_000
            ? { ...att, syncStatus: 'local' as const, syncedAt: undefined }
            : att
        )
      : syncedBundle
    ).map((a) => [a.id, a])
  );

  return attachments.map((att) => syncedMap.get(att.id) || att);
}

export async function reconcileAttachmentsWithEntities(params: {
  notes: NoteItem[];
  reminders: ReminderItem[];
  alarms: AlarmItem[];
  defaultStatus: AttachmentSyncStatus;
}): Promise<{
  notes: NoteItem[];
  reminders: ReminderItem[];
  alarms: AlarmItem[];
  changed: boolean;
}> {
  const stored = await dbGetAllAttachments().catch(() => [] as StoredAttachmentRecord[]);
  const byTarget = new Map<string, StoredAttachmentRecord[]>();
  for (const rec of stored) {
    const key = `${rec.targetType}:${rec.targetId}`;
    const list = byTarget.get(key) || [];
    list.push(rec);
    byTarget.set(key, list);
  }

  const toSyncBack: StoredAttachmentRecord[] = [];
  let changed = false;

  const mergeList = (
    targetType: AttachmentTargetType,
    targetId: string,
    inlineAtts: NoteAttachment[] | undefined
  ): NoteAttachment[] => {
    const storedList = byTarget.get(`${targetType}:${targetId}`) || [];
    const inline = normalizeAttachmentList(inlineAtts, params.defaultStatus);

    if (storedList.length === 0 && inline.length === 0) return [];

    const map = new Map<string, NoteAttachment>();
    for (const s of storedList) {
      map.set(s.id, normalizeAttachmentList([s], params.defaultStatus)[0]);
    }
    for (const item of inline) {
      const prev = map.get(item.id);
      if (!prev || (item.updatedAt || 0) > (prev.updatedAt || 0) || (!prev.dataUrl && item.dataUrl)) {
        map.set(item.id, item);
        toSyncBack.push({
          ...item,
          targetType,
          targetId,
          createdAt: item.createdAt || Date.now(),
          updatedAt: item.updatedAt || Date.now(),
        });
      }
    }
    const merged = Array.from(map.values());
    if (merged.length !== (inlineAtts?.length || 0)) {
      changed = true;
    }
    return merged;
  };

  const nextNotes = params.notes.map((n) => {
    const merged = mergeList('note', n.id, n.attachments);
    return merged.length === (n.attachments?.length || 0) &&
      merged.every((m, idx) => m.syncStatus === n.attachments?.[idx]?.syncStatus && m.kind === n.attachments?.[idx]?.kind)
      ? n
      : { ...n, attachments: merged };
  });

  const nextReminders = params.reminders.map((r) => {
    const merged = mergeList('reminder', r.id, r.attachments);
    return merged.length === 0 && !r.attachments
      ? r
      : { ...r, attachments: merged };
  });

  const nextAlarms = params.alarms.map((a) => {
    const merged = mergeList('alarm', a.id, a.attachments);
    return merged.length === 0 && !a.attachments
      ? a
      : { ...a, attachments: merged };
  });

  if (toSyncBack.length > 0) {
    await dbBulkPutAttachments(toSyncBack).catch(() => undefined);
  }

  return {
    notes: nextNotes,
    reminders: nextReminders,
    alarms: nextAlarms,
    changed,
  };
}
