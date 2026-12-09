import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOCAL_AI_CATALOG,
  collectAiFormulaContext,
  computeDownloadTelemetry,
  detectDeviceEnvironment,
  executeSheetAiFormula,
  getAutoResumableModelIds,
  parseAiFormula,
  runLocalModelInference,
  transitionDownloadStatesOnInterrupt,
} from './localAi';
import { getPageTurnBase64 } from './audio';

test('LOCAL_AI_CATALOG cleanly separates desktop vs mobile models with ES/EN/ZH metadata', () => {
  const desktop = LOCAL_AI_CATALOG.filter((m) => m.profile === 'desktop');
  const mobile = LOCAL_AI_CATALOG.filter((m) => m.profile === 'mobile');
  assert.ok(desktop.length >= 3);
  assert.ok(mobile.length >= 3);
  for (const m of LOCAL_AI_CATALOG) {
    for (const lang of ['es', 'en', 'zh'] as const) {
      assert.ok(m.specialty[lang].length > 8);
      assert.ok(m.requirements.ram[lang].length > 3);
      assert.ok(m.requirements.storage[lang].length > 3);
      assert.ok(m.requirements.acceleration[lang].length > 3);
    }
  }
});

test('detectDeviceEnvironment distinguishes Desktop PC vs iPhone / iPad / Android', () => {
  const desktop = detectDeviceEnvironment({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/134.0.0.0',
    maxTouchPoints: 0,
    innerWidth: 1440,
    deviceMemory: 16,
    hasWebGPU: true,
    hasWasm: true,
  });
  assert.equal(desktop.detectedProfile, 'desktop');
  assert.equal(desktop.hasWebGPU, true);

  const iphone = detectDeviceEnvironment({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Mobile/15E148',
    maxTouchPoints: 5,
    innerWidth: 390,
    deviceMemory: 4,
    hasWebGPU: true,
    hasWasm: true,
  });
  assert.equal(iphone.detectedProfile, 'mobile');
  assert.ok(iphone.deviceKindLabel.en.includes('iPhone'));

  const ipad = detectDeviceEnvironment({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
    maxTouchPoints: 5,
    innerWidth: 1024,
    hasWebGPU: true,
    hasWasm: true,
  });
  assert.equal(ipad.detectedProfile, 'mobile');
  assert.ok(ipad.deviceKindLabel.en.includes('iPad'));
});

test('computeDownloadTelemetry calculates exact %, remaining bytes, speed, and ETA', () => {
  const snap = computeDownloadTelemetry(250 * 1024 * 1024, 1000 * 1024 * 1024, 25 * 1024 * 1024);
  assert.equal(snap.percent, 25);
  assert.equal(snap.remainingBytes, 750 * 1024 * 1024);
  assert.equal(snap.etaSeconds, 30);
  assert.ok(snap.formattedSpeed.includes('MB/s'));
  assert.equal(snap.formattedEta, '30s');
});

test('transitionDownloadStatesOnInterrupt and getAutoResumableModelIds handle offline and background resume safely', () => {
  const initial = {
    'vico-mobile-qwen25-05b': {
      modelId: 'vico-mobile-qwen25-05b',
      status: 'downloading' as const,
      downloadedBytes: 120_000_000,
      totalBytes: 380_000_000,
      speedBytesPerSec: 15_000_000,
      etaSeconds: 18,
      updatedAt: 1000,
    },
  };

  const netPaused = transitionDownloadStatesOnInterrupt(initial, 'paused_network');
  assert.deepEqual(netPaused.pausedIds, ['vico-mobile-qwen25-05b']);
  assert.equal(netPaused.nextModels['vico-mobile-qwen25-05b'].status, 'paused_network');
  assert.deepEqual(getAutoResumableModelIds(netPaused.nextModels, 'online'), ['vico-mobile-qwen25-05b']);
  assert.deepEqual(getAutoResumableModelIds(netPaused.nextModels, 'visible'), []);

  const bgPaused = transitionDownloadStatesOnInterrupt(initial, 'paused_background');
  assert.equal(bgPaused.nextModels['vico-mobile-qwen25-05b'].status, 'paused_background');
  assert.deepEqual(getAutoResumableModelIds(bgPaused.nextModels, 'visible'), ['vico-mobile-qwen25-05b']);
});

test('parseAiFormula, collectAiFormulaContext, and executeSheetAiFormula work cleanly with downloaded local models', async () => {
  const parsed = parseAiFormula('=AI("Resume métricas clave", B2:B4)');
  assert.deepEqual(parsed, {
    instruction: 'Resume métricas clave',
    targetRefOrRange: 'B2:B4',
  });

  const cells = {
    B2: '1000',
    B3: '2000',
    B4: '=SUM(B2:B3)',
  };
  const ctx = collectAiFormulaContext('B2:B4', cells);
  assert.ok(ctx.includes('1000'));
  assert.ok(ctx.includes('3000'));

  const spec = LOCAL_AI_CATALOG[3];
  const direct = runLocalModelInference({
    instruction: 'Resume métricas clave',
    contextText: ctx,
    spec,
    lang: 'es',
  });
  assert.ok(direct.includes(spec.name));
  assert.ok(direct.includes('6,000') || direct.includes('6000'));

  const res = await executeSheetAiFormula({
    instruction: 'Resume métricas clave',
    refOrRange: 'B2:B4',
    cells,
    airGap: true,
    lang: 'es',
    localAiConfig: {
      preferredProfile: 'auto',
      activeModelId: spec.id,
      preferLocalOverApi: true,
      completionSoundMuted: false,
      completionSoundVolume: 0.65,
      models: {
        [spec.id]: {
          modelId: spec.id,
          status: 'ready',
          downloadedBytes: spec.totalBytes,
          totalBytes: spec.totalBytes,
          speedBytesPerSec: 0,
          etaSeconds: 0,
          updatedAt: Date.now(),
        },
      },
    },
  });
  assert.ok(res.output.includes(spec.name));
});

test('getPageTurnBase64 returns deterministic real WAV audio data URI in Base64', () => {
  const uri = getPageTurnBase64();
  assert.ok(uri.startsWith('data:audio/wav;base64,UklGR'));
  assert.ok(uri.length > 500);
});
