import React, { useState } from 'react';
import { Check, ExternalLink, KeyRound, ShieldCheck, X } from 'lucide-react';
import type { LangCode, SubscriptionState, SubscriptionTier } from '../types';
import {
  BILLING_CHECKOUT_URLS,
  OFFLINE_GRACE_MS,
  VICO_PLANS,
  verifyOfflineLicenseToken,
} from '../utils/licensing';

interface ProUpgradeModalProps {
  open: boolean;
  lang: LangCode;
  currentTier: SubscriptionTier;
  featureContext?: string;
  onClose: () => void;
  onActivateLicense: (nextSub: SubscriptionState) => void;
  onNotify: (msg: string) => void;
  onHaptic: () => void;
}

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  open,
  lang,
  currentTier,
  featureContext,
  onClose,
  onActivateLicense,
  onNotify,
  onHaptic,
}) => {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [tokenInput, setTokenInput] = useState('');
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  if (!open) return null;

  const L = (es: string, en: string, zh: string) =>
    lang === 'zh' ? zh : lang === 'en' ? en : es;

  const handleVerifyToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setTokenError(null);
    setVerifying(true);
    try {
      const res = await verifyOfflineLicenseToken(tokenInput);
      if (!res.valid || !res.payload) {
        setTokenError(
          L(
            'Token JWT asimétrico inválido o expirado. Verifica la firma ECDSA/Ed25519.',
            'Invalid or expired asymmetric JWT license token.',
            '非对称签名许可证令牌无效或已过期。'
          )
        );
        return;
      }
      onHaptic();
      onActivateLicense({
        tier: res.tier,
        billingCycle: res.payload.billingCycle || billingCycle,
        licenseToken: tokenInput.trim(),
        issuedAt: res.payload.iat * 1000,
        expiresAt: res.payload.exp * 1000,
        offlineGraceUntil: Date.now() + OFFLINE_GRACE_MS,
        provider: res.payload.provider || 'offline_token',
      });
      onNotify(
        L(
          `Licencia ${res.tier.toUpperCase()} verificada offline (${res.daysRemainingOffline} días de gracia).`,
          `${res.tier.toUpperCase()} license verified offline (${res.daysRemainingOffline} days grace).`,
          `${res.tier.toUpperCase()} 离线许可证已激活（${res.daysRemainingOffline} 天离线宽限）。`
        )
      );
      setTokenInput('');
      onClose();
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-upgrade-title"
    >
      <div className="vico-glass-strong w-full max-w-4xl rounded-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium" style={{ color: 'var(--vico-accent)' }}>
              {L('Soberanía Local-First · Conveniencia Cloud Opcional', 'Local-First Sovereignty · Optional Cloud Convenience', '本地主权优先 · 可选云端便利')}
            </p>
            <h2 id="pro-upgrade-title" className="font-display font-bold text-xl sm:text-2xl">
              {L('Planes VICO DAILY', 'VICO DAILY Plans', 'VICO DAILY 订阅方案')}
            </h2>
            {featureContext && (
              <p className="text-xs" style={{ color: 'var(--vico-text-muted)' }}>
                {featureContext}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={L('Cerrar', 'Close', '关闭')}
            className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Billing Cycle Segmented Control */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div
            className="inline-flex items-center p-1 rounded-xl border"
            style={{ background: 'var(--vico-surface-subtle)', borderColor: 'var(--vico-border)' }}
          >
            <button
              type="button"
              onClick={() => {
                onHaptic();
                setBillingCycle('monthly');
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={
                billingCycle === 'monthly'
                  ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                  : { color: 'var(--vico-text-muted)' }
              }
            >
              {L('Mensual', 'Monthly', '按月计费')}
            </button>
            <button
              type="button"
              onClick={() => {
                onHaptic();
                setBillingCycle('annual');
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={
                billingCycle === 'annual'
                  ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                  : { color: 'var(--vico-text-muted)' }
              }
            >
              {L('Anual (Ahorra 25%)', 'Annual (Save 25%)', '按年计费（省 25%）')}
            </button>
          </div>
          <span className="text-xs font-mono-code opacity-75">
            Merchant of Record: LemonSqueezy / Stripe Billing
          </span>
        </div>

        {/* 3 Plans Matrix */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {VICO_PLANS.map((plan) => {
            const isCurrent = currentTier === plan.tier;
            const isHighlighted = plan.tier === 'pro';
            const price = billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
            return (
              <div
                key={plan.tier}
                className="p-4 rounded-xl border flex flex-col justify-between gap-4"
                style={{
                  background: 'var(--vico-surface-subtle)',
                  borderColor: isHighlighted ? 'var(--vico-accent)' : 'var(--vico-border)',
                }}
              >
                <div className="space-y-3">
                  <div>
                    <p className="text-xs" style={{ color: 'var(--vico-text-muted)' }}>
                      {plan.audience[lang]}
                    </p>
                    <h3 className="font-display font-bold text-lg mt-0.5">{plan.name}</h3>
                    <p className="font-mono-code text-xl font-bold tabular-nums mt-1">{price}</p>
                  </div>

                  <ul className="space-y-1.5 text-xs">
                    {plan.features[lang].map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span style={{ color: 'var(--vico-text-muted)' }}>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {plan.tier === 'community' ? (
                  <button
                    type="button"
                    disabled={isCurrent}
                    onClick={() => {
                      onHaptic();
                      onActivateLicense({ tier: 'community', billingCycle });
                      onClose();
                    }}
                    className="w-full py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-55"
                    style={{ borderColor: 'var(--vico-border)', background: 'var(--vico-surface)' }}
                  >
                    {isCurrent
                      ? L('Plan Activo', 'Active Plan', '当前方案')
                      : L('Continuar en Community', 'Stay on Community', '使用免费版')}
                  </button>
                ) : (
                  <a
                    href={`${BILLING_CHECKOUT_URLS.lemonsqueezy}?plan=${plan.tier}&cycle=${billingCycle}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onHaptic()}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer hover:opacity-90"
                    style={
                      isHighlighted
                        ? { background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }
                        : { border: '1px solid var(--vico-border)', background: 'var(--vico-surface)' }
                    }
                  >
                    <span>
                      {isCurrent
                        ? L('Gestionar en Portal', 'Manage in Portal', '管理订阅')
                        : L(`Checkout ${plan.name}`, `Checkout ${plan.name}`, `订阅 ${plan.name}`)}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            );
          })}
        </div>

        {/* Offline Cryptographic License Token Verifier (up to 30 days offline) */}
        <form
          onSubmit={handleVerifyToken}
          className="pt-4 border-t space-y-2.5"
          style={{ borderColor: 'var(--vico-border)' }}
        >
          <div className="flex items-center gap-2 text-xs font-semibold">
            <KeyRound className="w-4 h-4 text-sky-500 shrink-0" />
            <span>
              {L(
                'Validación Criptográfica Desconectada (Offline License Token JWT · hasta 30 días offline)',
                'Offline Cryptographic License Token (Signed JWT · up to 30 days offline)',
                '离线加密许可证令牌验证（支持最长 30 天完全离线）'
              )}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="eyJhbGciOiJFUzI1NiIsInR5cCI6IkpXVCJ9..."
              className="flex-1 px-3 py-2 rounded-xl text-xs font-mono-code border"
              style={{
                background: 'var(--vico-surface-subtle)',
                borderColor: 'var(--vico-border)',
                color: 'var(--vico-text)',
              }}
            />
            <button
              type="submit"
              disabled={!tokenInput.trim() || verifying}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
              style={{ background: 'var(--vico-accent)', color: 'var(--vico-accent-fg)' }}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{L('Verificar Offline', 'Verify Offline', '离线验证')}</span>
            </button>
          </div>
          {tokenError && (
            <p className="text-xs text-rose-500 font-medium">{tokenError}</p>
          )}
        </form>
      </div>
    </div>
  );
};
