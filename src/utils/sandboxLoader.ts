/**
 * Pure-browser loader for HTML, HTML5, PWA (.webmanifest/manifest.json),
 * multi-file static bundles, and ZIP archives — zero external dependencies.
 */

export interface LoadedSandboxBundle {
  title: string;
  html: string;
  kind: 'html' | 'zip' | 'pwa' | 'bundle';
  fileCount: number;
}

const MIME_BY_EXT: Record<string, string> = {
  html: 'text/html;charset=utf-8',
  htm: 'text/html;charset=utf-8',
  xhtml: 'application/xhtml+xml;charset=utf-8',
  css: 'text/css;charset=utf-8',
  js: 'text/javascript;charset=utf-8',
  mjs: 'text/javascript;charset=utf-8',
  cjs: 'text/javascript;charset=utf-8',
  json: 'application/json;charset=utf-8',
  webmanifest: 'application/manifest+json;charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  ico: 'image/x-icon',
  bmp: 'image/bmp',
  avif: 'image/avif',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  mp4: 'video/mp4',
  webm: 'video/webm',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf',
  txt: 'text/plain;charset=utf-8',
  xml: 'application/xml;charset=utf-8',
  wasm: 'application/wasm',
};

function getExt(path: string): string {
  const clean = path.split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('.');
  return idx >= 0 ? clean.slice(idx + 1).toLowerCase() : '';
}

function getMimeType(path: string): string {
  return MIME_BY_EXT[getExt(path)] || 'application/octet-stream';
}

function normalizePath(raw: string): string {
  const cleaned = raw.split('?')[0].split('#')[0].replace(/\\/g, '/').trim();
  const parts: string[] = [];
  for (const seg of cleaned.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') {
      parts.pop();
    } else {
      parts.push(seg);
    }
  }
  return parts.join('/');
}

function resolveRelativePath(baseDir: string, target: string): string {
  if (/^(https?:|data:|blob:|mailto:|tel:|javascript:|#|\/\/)/i.test(target.trim())) {
    return '';
  }
  const trimmed = target.trim();
  if (trimmed.startsWith('/')) {
    return normalizePath(trimmed.slice(1));
  }
  return normalizePath(baseDir ? `${baseDir}/${trimmed}` : trimmed);
}

function getDir(path: string): string {
  const idx = path.lastIndexOf('/');
  return idx >= 0 ? path.slice(0, idx) : '';
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function bytesToDataUrl(bytes: Uint8Array, path: string): string {
  const mime = getMimeType(path);
  return `data:${mime};base64,${bytesToBase64(bytes)}`;
}

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

function stripBaseName(fileName: string): string {
  return fileName.replace(/\.(zip|html|htm|xhtml|webmanifest|json)$/i, '').trim() || 'Sandbox App';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeScriptClose(scriptContent: string): string {
  return scriptContent.replace(/<\/script/gi, '<\\/script');
}

async function decompressDeflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Tu navegador no soporta descompresión ZIP nativa (DecompressionStream).');
  }
  const stream = new DecompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  const payload = new Uint8Array(compressed.byteLength);
  payload.set(compressed);
  await writer.write(payload);
  await writer.close();

  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
    }
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * Extracts entries from a standard ZIP archive using only native browser APIs.
 */
async function extractZipEntries(buffer: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const decoder = new TextDecoder('utf-8');

  // Find End of Central Directory (EOCD) signature 0x06054b50
  const minPos = Math.max(0, bytes.length - 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minPos; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('El archivo ZIP no es válido o está dañado.');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  const entries = new Map<string, Uint8Array>();
  let pos = cdOffset;

  for (let i = 0; i < totalEntries; i++) {
    if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50) {
      break;
    }
    const method = view.getUint16(pos + 10, true);
    const compressedSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localHeaderOffset = view.getUint32(pos + 42, true);

    const rawName = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;

    const cleanName = normalizePath(rawName);
    if (
      !cleanName ||
      rawName.endsWith('/') ||
      cleanName.startsWith('__MACOSX/') ||
      cleanName.endsWith('/.DS_Store') ||
      cleanName === '.DS_Store'
    ) {
      continue;
    }

    if (localHeaderOffset + 30 > bytes.length || view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
      continue;
    }
    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = Math.min(bytes.length, dataStart + compressedSize);
    const rawSlice = bytes.subarray(dataStart, dataEnd);

    if (method === 0) {
      entries.set(cleanName, rawSlice.slice());
    } else if (method === 8) {
      const inflated = await decompressDeflateRaw(rawSlice);
      entries.set(cleanName, inflated);
    }
  }

  if (entries.size === 0) {
    throw new Error('El archivo ZIP no contiene archivos compatibles.');
  }

  return entries;
}

function stripCommonRootFolder(entries: Map<string, Uint8Array>): Map<string, Uint8Array> {
  const keys = Array.from(entries.keys());
  if (keys.length === 0) return entries;
  const firstParts = keys.map((k) => k.split('/'));
  if (firstParts.every((p) => p.length > 1 && p[0] === firstParts[0][0])) {
    const out = new Map<string, Uint8Array>();
    for (const [k, v] of entries.entries()) {
      out.set(k.slice(firstParts[0][0].length + 1), v);
    }
    return out;
  }
  return entries;
}

function findEntryBytes(entries: Map<string, Uint8Array>, resolvedPath: string): { path: string; bytes: Uint8Array } | null {
  if (!resolvedPath) return null;
  const exact = entries.get(resolvedPath);
  if (exact) return { path: resolvedPath, bytes: exact };

  const lower = resolvedPath.toLowerCase();
  for (const [k, v] of entries.entries()) {
    if (k.toLowerCase() === lower) {
      return { path: k, bytes: v };
    }
  }
  return null;
}

function inlineCssUrls(cssText: string, cssDir: string, entries: Map<string, Uint8Array>): string {
  return cssText.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (full, _quote: string, rawUrl: string) => {
    const resolved = resolveRelativePath(cssDir, rawUrl);
    const match = findEntryBytes(entries, resolved);
    if (!match) return full;
    return `url("${bytesToDataUrl(match.bytes, match.path)}")`;
  });
}

function buildPwaManifestPreview(rawJson: string, fileName: string): LoadedSandboxBundle {
  let manifest: Record<string, unknown> = {};
  try {
    manifest = JSON.parse(rawJson) as Record<string, unknown>;
  } catch {
    throw new Error('El manifiesto PWA JSON no es válido.');
  }
  const name = String(manifest.name || manifest.short_name || stripBaseName(fileName));
  const themeColor = String(manifest.theme_color || '#0284c7');
  const bgColor = String(manifest.background_color || '#0f172a');
  const desc = String(manifest.description || 'PWA Manifest cargado en el Sandbox.');
  const startUrl = String(manifest.start_url || '/');
  const display = String(manifest.display || 'standalone');

  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(name)}</title>
<style>
  body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:${escapeHtml(bgColor)}; color:#f8fafc; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:20px; box-sizing:border-box; }
  .card { width:100%; max-width:520px; background:rgba(15,23,42,.86); border:1px solid rgba(255,255,255,.14); border-radius:18px; padding:24px; box-shadow:0 20px 50px rgba(0,0,0,.45); }
  .badge { display:inline-block; background:${escapeHtml(themeColor)}; color:#fff; font-size:11px; font-weight:700; padding:4px 10px; border-radius:999px; margin-bottom:12px; }
  h1 { margin:0 0 8px; font-size:22px; }
  p { margin:0 0 14px; font-size:13px; color:#cbd5e1; line-height:1.5; }
  .meta { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:14px; font-size:12px; }
  .meta div { background:rgba(255,255,255,.06); padding:8px 10px; border-radius:10px; }
  pre { margin:0; background:#020617; color:#7dd3fc; padding:12px; border-radius:12px; overflow:auto; max-height:220px; font-size:11px; }
</style>
</head>
<body>
  <div class="card">
    <span class="badge">PWA Manifest</span>
    <h1>${escapeHtml(name)}</h1>
    <p>${escapeHtml(desc)}</p>
    <div class="meta">
      <div><strong>start_url:</strong> ${escapeHtml(startUrl)}</div>
      <div><strong>display:</strong> ${escapeHtml(display)}</div>
    </div>
    <pre>${escapeHtml(JSON.stringify(manifest, null, 2))}</pre>
  </div>
</body>
</html>`;

  return {
    title: name,
    html,
    kind: 'pwa',
    fileCount: 1,
  };
}

function bundleEntriesToHtml(
  rawEntries: Map<string, Uint8Array>,
  fallbackTitle: string,
  kind: LoadedSandboxBundle['kind']
): LoadedSandboxBundle {
  const entries = stripCommonRootFolder(rawEntries);
  const paths = Array.from(entries.keys());

  const htmlCandidates = paths
    .filter((p) => /\.(html?|xhtml)$/i.test(p))
    .sort((a, b) => {
      const aIndex = /(^|\/)index\.html?$/i.test(a) ? 0 : 1;
      const bIndex = /(^|\/)index\.html?$/i.test(b) ? 0 : 1;
      if (aIndex !== bIndex) return aIndex - bIndex;
      return a.split('/').length - b.split('/').length;
    });

  // Check for PWA manifest metadata
  const manifestPath = paths.find((p) => /(^|\/)(manifest\.json|.*\.webmanifest)$/i.test(p));
  let pwaTitle = '';
  if (manifestPath) {
    try {
      const parsed = JSON.parse(decodeUtf8(entries.get(manifestPath)!)) as Record<string, unknown>;
      if (typeof parsed.name === 'string' && parsed.name.trim()) pwaTitle = parsed.name.trim();
      else if (typeof parsed.short_name === 'string' && parsed.short_name.trim()) pwaTitle = parsed.short_name.trim();
    } catch {
      // ignore invalid manifest
    }
  }

  if (htmlCandidates.length === 0) {
    if (manifestPath) {
      return buildPwaManifestPreview(decodeUtf8(entries.get(manifestPath)!), fallbackTitle);
    }
    throw new Error('No se encontró ningún archivo HTML (ej. index.html) dentro del paquete.');
  }

  const entryPath = htmlCandidates[0];
  const entryDir = getDir(entryPath);
  let html = decodeUtf8(entries.get(entryPath)!);

  // Extract <title> if present
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const resolvedTitle = pwaTitle || titleMatch?.[1]?.trim() || stripBaseName(fallbackTitle);

  // Inline local <link rel="stylesheet" href="...">
  html = html.replace(/<link\b[^>]*>/gi, (tag) => {
    const relMatch = tag.match(/\brel\s*=\s*(['"])([^'"]+)\1/i);
    const hrefMatch = tag.match(/\bhref\s*=\s*(['"])([^'"]+)\1/i);
    if (!hrefMatch) return tag;
    const rel = relMatch?.[2]?.toLowerCase() || '';
    const resolved = resolveRelativePath(entryDir, hrefMatch[2]);
    const fileMatch = findEntryBytes(entries, resolved);
    if (!fileMatch) return tag;

    if (rel.includes('stylesheet')) {
      const css = inlineCssUrls(decodeUtf8(fileMatch.bytes), getDir(fileMatch.path), entries);
      return `<style data-inlined="${escapeHtml(fileMatch.path)}">\n${css}\n</style>`;
    }
    if (rel.includes('icon') || rel.includes('apple-touch-icon')) {
      const dataUrl = bytesToDataUrl(fileMatch.bytes, fileMatch.path);
      return tag.replace(hrefMatch[0], `href="${dataUrl}"`);
    }
    if (rel.includes('manifest')) {
      const dataUrl = bytesToDataUrl(fileMatch.bytes, fileMatch.path);
      return tag.replace(hrefMatch[0], `href="${dataUrl}"`);
    }
    return tag;
  });

  // Inline <style> url(...) references
  html = html.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_m, open: string, css: string, close: string) => {
    return `${open}${inlineCssUrls(css, entryDir, entries)}${close}`;
  });

  // Inline local <script src="..."></script>
  html = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (full, attrs: string) => {
    const srcMatch = attrs.match(/\bsrc\s*=\s*(['"])([^'"]+)\1/i);
    if (!srcMatch) return full;
    const resolved = resolveRelativePath(entryDir, srcMatch[2]);
    const fileMatch = findEntryBytes(entries, resolved);
    if (!fileMatch) return full;
    const cleanAttrs = attrs.replace(srcMatch[0], '').trim();
    const js = escapeScriptClose(decodeUtf8(fileMatch.bytes));
    return `<script${cleanAttrs ? ' ' + cleanAttrs : ''} data-inlined="${escapeHtml(fileMatch.path)}">\n${js}\n</script>`;
  });

  // Rewrite local src="..." and poster="..." attributes on media elements
  html = html.replace(/\b(src|poster)\s*=\s*(['"])([^'"]+)\2/gi, (full, attr: string, quote: string, val: string) => {
    const resolved = resolveRelativePath(entryDir, val);
    const fileMatch = findEntryBytes(entries, resolved);
    if (!fileMatch) return full;
    return `${attr}=${quote}${bytesToDataUrl(fileMatch.bytes, fileMatch.path)}${quote}`;
  });

  return {
    title: resolvedTitle,
    html,
    kind: manifestPath ? 'pwa' : kind,
    fileCount: entries.size,
  };
}

/**
 * Loads one or multiple user-selected files (HTML/HTML5, PWA manifest, ZIP, or static folder files)
 * into a self-contained HTML string ready to run inside a sandboxed iframe.
 */
export async function loadSandboxFiles(fileList: FileList | File[]): Promise<LoadedSandboxBundle> {
  const files = Array.from(fileList);
  if (files.length === 0) {
    throw new Error('No se seleccionó ningún archivo.');
  }

  if (files.length === 1) {
    const file = files[0];
    const ext = getExt(file.name);

    if (ext === 'zip') {
      const buf = await file.arrayBuffer();
      const entries = await extractZipEntries(buf);
      return bundleEntriesToHtml(entries, file.name, 'zip');
    }

    if (ext === 'webmanifest' || ext === 'json') {
      const text = await file.text();
      return buildPwaManifestPreview(text, file.name);
    }

    if (ext === 'html' || ext === 'htm' || ext === 'xhtml') {
      const text = await file.text();
      const titleMatch = text.match(/<title[^>]*>([^<]+)<\/title>/i);
      return {
        title: titleMatch?.[1]?.trim() || stripBaseName(file.name),
        html: text,
        kind: 'html',
        fileCount: 1,
      };
    }

    throw new Error('Formato no soportado. Usa .html, .htm, .zip o .webmanifest/.json.');
  }

  // Multiple files selected together (e.g. HTML + CSS + JS + assets + manifest)
  const entries = new Map<string, Uint8Array>();
  for (const file of files) {
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const buf = await file.arrayBuffer();
    entries.set(normalizePath(rel), new Uint8Array(buf));
  }
  return bundleEntriesToHtml(entries, files[0].name, 'bundle');
}
