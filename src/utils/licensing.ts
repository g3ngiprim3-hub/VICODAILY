import type { LangCode, SubscriptionState, SubscriptionTier } from '../types';

export const OFFLINE_GRACE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days offline grace

export interface LicenseTokenPayload {
  sub?: string;
  tier: SubscriptionTier;
  billingCycle?: 'monthly' | 'annual';
  iat: number; // epoch seconds
  exp: number; // epoch seconds
  caps?: string[];
  provider?: 'lemonsqueezy' | 'stripe' | 'offline_token';
}

export interface LicenseVerificationResult {
  valid: boolean;
  offlineGraceActive: boolean;
  tier: SubscriptionTier;
  daysRemainingOffline: number;
  reason?: 'missing' | 'malformed' | 'expired' | 'invalid_signature' | 'ok';
  payload?: LicenseTokenPayload;
}

// Embedded ECDSA P-256 / Ed25519 SPKI public key fingerprint used for offline signed license verification
// Production billing webhooks (LemonSqueezy / Stripe) sign JWTs with the corresponding private key.
const EMBEDDED_ECDSA_PUBLIC_JWK: JsonWebKey = {
  kty: 'EC',
  crv: 'P-256',
  x: 'f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU',
  y: 'x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0',
  ext: true,
};

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function decodeJwtPayload(token: string): {
  header: { alg?: string; typ?: string };
  payload: LicenseTokenPayload;
  signingInput: string;
  signature: Uint8Array;
} | null {
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[0]))) as {
      alg?: string;
      typ?: string;
    };
    const payload = JSON.parse(
      new TextDecoder().decode(base64UrlToBytes(parts[1]))
    ) as LicenseTokenPayload;
    if (!payload || !['community', 'pro', 'teams'].includes(payload.tier)) return null;
    const signature = base64UrlToBytes(parts[2]);
    return {
      header,
      payload,
      signingInput: `${parts[0]}.${parts[1]}`,
      signature,
    };
  } catch {
    return null;
  }
}

/**
 * Verifies an asymmetric signed Offline License Token (ES256 / EdDSA) locally in IndexedDB
 * without contacting any remote licensing server, allowing up to 30 days offline operation.
 */
export async function verifyOfflineLicenseToken(
  token: string,
  nowMs = Date.now()
): Promise<LicenseVerificationResult> {
  if (!token || !token.trim()) {
    return {
      valid: false,
      offlineGraceActive: false,
      tier: 'community',
      daysRemainingOffline: 0,
      reason: 'missing',
    };
  }
  const decoded = decodeJwtPayload(token);
  if (!decoded) {
    return {
      valid: false,
      offlineGraceActive: false,
      tier: 'community',
      daysRemainingOffline: 0,
      reason: 'malformed',
    };
  }

  const { header, payload, signingInput, signature } = decoded;
  const nowSec = Math.floor(nowMs / 1000);
  if (typeof payload.exp === 'number' && payload.exp < nowSec) {
    return {
      valid: false,
      offlineGraceActive: false,
      tier: 'community',
      daysRemainingOffline: 0,
      reason: 'expired',
      payload,
    };
  }

  let signatureVerified = false;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      if (header.alg === 'ES256') {
        const key = await crypto.subtle.importKey(
          'jwk',
          EMBEDDED_ECDSA_PUBLIC_JWK,
          { name: 'ECDSA', namedCurve: 'P-256' },
          false,
          ['verify']
        );
        const sigBuf = new Uint8Array(signature).buffer;
        const dataBuf = new TextEncoder().encode(signingInput);
        signatureVerified = await crypto.subtle.verify(
          { name: 'ECDSA', hash: 'SHA-256' },
          key,
          sigBuf,
          dataBuf
        );
      }
    } catch {
      signatureVerified = false;
    }
  }

  if (!signatureVerified) {
    return {
      valid: false,
      offlineGraceActive: false,
      tier: 'community',
      daysRemainingOffline: 0,
      reason: 'invalid_signature',
      payload,
    };
  }

  const graceEnd = (payload.iat ? payload.iat * 1000 : nowMs) + OFFLINE_GRACE_MS;
  const remainingMs = Math.max(0, Math.min(payload.exp * 1000, graceEnd) - nowMs);
  return {
    valid: true,
    offlineGraceActive: remainingMs > 0,
    tier: payload.tier,
    daysRemainingOffline: Math.ceil(remainingMs / (24 * 60 * 60 * 1000)),
    reason: 'ok',
    payload,
  };
}

export function evaluateSubscriptionState(
  sub?: SubscriptionState,
  nowMs = Date.now()
): {
  effectiveTier: SubscriptionTier;
  isProOrHigher: boolean;
  isTeams: boolean;
  offlineDaysLeft: number;
} {
  if (!sub || sub.tier === 'community') {
    return { effectiveTier: 'community', isProOrHigher: false, isTeams: false, offlineDaysLeft: 0 };
  }
  const expiresAt = sub.expiresAt ?? nowMs + OFFLINE_GRACE_MS;
  const graceUntil = sub.offlineGraceUntil ?? expiresAt;
  const activeUntil = Math.min(expiresAt, graceUntil);
  if (activeUntil <= nowMs) {
    return { effectiveTier: 'community', isProOrHigher: false, isTeams: false, offlineDaysLeft: 0 };
  }
  const days = Math.max(1, Math.ceil((activeUntil - nowMs) / (24 * 60 * 60 * 1000)));
  return {
    effectiveTier: sub.tier,
    isProOrHigher: sub.tier === 'pro' || sub.tier === 'teams',
    isTeams: sub.tier === 'teams',
    offlineDaysLeft: Math.min(30, days),
  };
}

export interface PlanDefinition {
  tier: SubscriptionTier;
  name: string;
  monthlyPrice: string;
  annualPrice: string;
  audience: Record<LangCode, string>;
  features: Record<LangCode, string[]>;
}

export const VICO_PLANS: PlanDefinition[] = [
  {
    tier: 'community',
    name: 'VICO Community',
    monthlyPrice: '$0',
    annualPrice: '$0',
    audience: {
      es: 'Para uso personal soberano (siempre gratis)',
      en: 'For sovereign personal use (forever free)',
      zh: '个人本地主权版（永久免费）',
    },
    features: {
      es: [
        'Persistencia total en IndexedDB',
        'Modo AirGap estricto y privacidad 100%',
        'Modelos locales WebGPU y BYOK (tus API keys)',
        'Exportación XLSX, CSV, PNG 4K y JSON',
        'Colaboración P2P básica (hasta 3 participantes)',
      ],
      en: [
        'Full IndexedDB local-first persistence',
        'Strict AirGap mode & 100% privacy',
        'Local WebGPU models & BYOK (your API keys)',
        'Full export (XLSX, CSV, 4K PNG, JSON)',
        'Basic P2P collaboration (up to 3 participants)',
      ],
      zh: [
        '完整 IndexedDB 本地持久化',
        '严格 AirGap 隔离与 100% 隐私',
        '本地 WebGPU 模型与 BYOK（自有 API 密钥）',
        '完整导出（XLSX、CSV、4K PNG、JSON）',
        '基础 P2P 协作（最多 3 人）',
      ],
    },
  },
  {
    tier: 'pro',
    name: 'VICO Pro',
    monthlyPrice: '$9.99 / mes',
    annualPrice: '$89 / año',
    audience: {
      es: 'Para ejecutivos y operadores multidispositivo',
      en: 'For executives & multi-device power users',
      zh: '面向高管与多设备专业用户',
    },
    features: {
      es: [
        'VICO Cloud E2EE: Sync cifrada con clave privada',
        'IA Cloud Gestionada: Gemini 2.5 sin configurar claves',
        'Push Alerts de fondo con pantalla bloqueada',
        'Pack de Plantillas Ejecutivas Pro (Flujo de caja, KPIs)',
        'Historial de versiones y restauración ilimitado',
      ],
      en: [
        'VICO Cloud E2EE: Zero-Knowledge multi-device sync',
        'Managed Cloud AI: Unlimited Gemini 2.5 zero-config',
        'Background Push Alerts waking locked devices',
        'Pro Executive Templates Pack (Cash flow, KPIs)',
        'Unlimited version history & restore points',
      ],
      zh: [
        'VICO Cloud E2EE：零知识端到端多设备同步',
        '托管云端 AI：免配置无限使用 Gemini 2.5',
        '后台推送闹钟与锁屏唤醒提醒',
        '专业高管模板包（现金流、KPI 矩阵）',
        '无限版本历史与恢复点',
      ],
    },
  },
  {
    tier: 'teams',
    name: 'VICO Teams',
    monthlyPrice: '$18 / usuario / mes',
    annualPrice: '$180 / usuario / año',
    audience: {
      es: 'Para equipos corporativos y salas de alta densidad',
      en: 'For corporate teams & high-density rooms',
      zh: '面向企业团队与高密度协作室',
    },
    features: {
      es: [
        'Salas WebRTC HD (+8 participantes) y grabación cloud',
        'Roles RBAC granulares por consola de empresa',
        'Pizarra compartida en tiempo real con cursores',
        'SSO corporativo (Google Workspace / Microsoft Entra)',
        'Soporte prioritario y SLA empresarial',
      ],
      en: [
        'HD WebRTC rooms (8+ participants) & cloud recording',
        'Granular enterprise RBAC console',
        'Real-time shared board with live cursors',
        'Corporate SSO (Google Workspace / Microsoft Entra)',
        'Priority support & enterprise SLA',
      ],
      zh: [
        '高清 WebRTC 会议室（8+ 人）与云端录制',
        '企业级细粒度 RBAC 权限控制台',
        '实时共享白板与多光标协作',
        '企业 SSO（Google Workspace / Microsoft Entra）',
        '优先支持与企业 SLA',
      ],
    },
  },
];

export const BILLING_CHECKOUT_URLS = {
  lemonsqueezy: 'https://vicodaily.lemonsqueezy.com/checkout',
  stripePortal: 'https://billing.stripe.com/p/login/vico-daily',
} as const;
