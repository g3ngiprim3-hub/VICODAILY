import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_PROVIDER_IDS,
  MAX_SLOTS_PER_PROVIDER,
  assignTestedKeysToConfig,
  createDefaultMultiApiConfig,
  detectApiKeyProviderHint,
  parseBatchApiKeys,
  runMultiApiCompletion,
  selectFusionExecutionOrder,
  sortLatestModelVersions,
  type KeyTestResult,
} from './multiApi';
import { runBrainAgentPrompt } from './brainAgent';
import type { MindMapDoc, SpreadsheetDoc } from '../types';

test('Multi-API defines exactly 7 providers including Mammouth AI with max 8 slots each', () => {
  assert.equal(AI_PROVIDER_IDS.length, 7);
  assert.ok(AI_PROVIDER_IDS.includes('gemini'));
  assert.ok(AI_PROVIDER_IDS.includes('openai'));
  assert.ok(AI_PROVIDER_IDS.includes('claude'));
  assert.ok(AI_PROVIDER_IDS.includes('deepseek'));
  assert.ok(AI_PROVIDER_IDS.includes('groq'));
  assert.ok(AI_PROVIDER_IDS.includes('openrouter'));
  assert.ok(AI_PROVIDER_IDS.includes('mammouth'));
  assert.equal(MAX_SLOTS_PER_PROVIDER, 8);
});

test('parseBatchApiKeys and detectApiKeyProviderHint identify key prefixes cleanly', () => {
  const keys = parseBatchApiKeys('AIzaSyTest12345\nsk-ant-Test67890, gsk_TestGroq999');
  assert.equal(keys.length, 3);
  assert.equal(detectApiKeyProviderHint(keys[0]), 'gemini');
  assert.equal(detectApiKeyProviderHint(keys[1]), 'claude');
  assert.equal(detectApiKeyProviderHint(keys[2]), 'groq');
  assert.equal(detectApiKeyProviderHint('sk-or-v1-123456789'), 'openrouter');
  assert.equal(detectApiKeyProviderHint('sk-proj-123456789'), 'openai');
});

test('assignTestedKeysToConfig fills cells sequentially up to 8 and skips duplicates', () => {
  const cfg = createDefaultMultiApiConfig();
  const mockResults: KeyTestResult[] = [
    { key: 'AIzaSyKeyOne1111', providerId: 'gemini', status: 'valid', detectedModel: 'gemini-2.5-pro', detectedVersion: 'gemini-2.5-pro' },
    { key: 'AIzaSyKeyTwo2222', providerId: 'gemini', status: 'valid', detectedModel: 'gemini-2.5-flash', detectedVersion: 'gemini-2.5-flash' },
    { key: 'AIzaSyKeyOne1111', providerId: 'gemini', status: 'valid', detectedModel: 'gemini-2.5-pro', detectedVersion: 'gemini-2.5-pro' },
    { key: 'sk-ant-InvalidKey', providerId: 'claude', status: 'invalid', errorReason: '401' },
  ];

  const { nextConfig, assignedCount, skippedDuplicates } = assignTestedKeysToConfig(cfg, mockResults);
  assert.equal(assignedCount, 2);
  assert.equal(skippedDuplicates, 1);
  assert.equal(nextConfig.providers.gemini.slots.length, 2);
  assert.equal(nextConfig.providers.gemini.slots[0].key, 'AIzaSyKeyOne1111');
  assert.equal(nextConfig.providers.gemini.slots[1].key, 'AIzaSyKeyTwo2222');
  assert.equal(nextConfig.providers.claude.slots[0].key, '');
});

test('sortLatestModelVersions prioritizes latest active versions first', () => {
  const sorted = sortLatestModelVersions(
    ['gemini-1.5-flash', 'gemini-2.0-flash', 'gemini-2.5-pro'],
    ['gemini-2.5-pro']
  );
  assert.equal(sorted[0], 'gemini-2.5-pro');
});

test('Fusión APIs routes tasks to healthy valid slots and Air-Gap mode safely stays local', async () => {
  const cfg = createDefaultMultiApiConfig();
  cfg.fusionEnabled = true;
  cfg.providers.claude.slots[0] = { id: 'c1', key: 'sk-ant-valid-test-key', status: 'valid', detectedVersion: 'claude-sonnet-4-20250514' };
  cfg.providers.gemini.slots[0] = { id: 'g1', key: 'AIzaSy-valid-test-key', status: 'valid', detectedVersion: 'gemini-2.5-pro' };

  const mindmapOrder = selectFusionExecutionOrder(cfg, 'mindmap');
  assert.equal(mindmapOrder[0].providerId, 'claude');

  const sheetOrder = selectFusionExecutionOrder(cfg, 'spreadsheet');
  assert.equal(sheetOrder[0].providerId, 'gemini');

  const blocked = await runMultiApiCompletion(cfg, 'sys', 'user', 'spreadsheet', true);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.failoverTrace[0].includes('Air-Gap'));
});

test('runBrainAgentPrompt builds accounting blocks & mind map branches with undo checkpoints', async () => {
  const sheetDoc: SpreadsheetDoc = {
    id: 'xls_1',
    title: 'Test Book',
    activeSheetId: 'sh_1',
    createdAt: 1,
    updatedAt: 1,
    sheets: [
      { id: 'sh_1', name: 'Hoja 1', rows: 101, cols: 8, cells: {}, styles: {} },
    ],
  };
  const mapDoc: MindMapDoc = {
    id: 'mm_1',
    title: 'Roadmap',
    templateId: 't1',
    branchStyle: 'bezier',
    nodes: [
      { id: 'r1', parentId: null, text: 'VICO', x: 300, y: 200, width: 140, height: 48, rotation: 0, color: '#0284c7', shape: 'pill' },
    ],
    createdAt: 1,
    updatedAt: 1,
  };

  const out = await runBrainAgentPrompt({
    prompt: 'Inserta un flujo de caja con gráfico en euros €',
    lang: 'es',
    multiApiConfig: createDefaultMultiApiConfig(),
    activeSpreadsheet: sheetDoc,
    activeMindMap: mapDoc,
    allSpreadsheets: [sheetDoc],
    allMindMaps: [mapDoc],
    airGap: true,
    preferredContext: 'spreadsheet',
  });

  assert.ok(out.checkpoint);
  assert.ok(out.updatedSpreadsheet);
  assert.ok((out.updatedSpreadsheet!.sheets[0].attachedCharts || []).length === 1);
  assert.ok((out.updatedSpreadsheet!.sheets[0].floatingBlocks || []).length === 1);
  assert.ok(out.assistantMessage.providerUsed);
  assert.ok(out.assistantMessage.modelVersionUsed);

  const mapOut = await runBrainAgentPrompt({
    prompt: 'Añade ramas "Marketing" y "Ventas" al mapa 4K',
    lang: 'es',
    multiApiConfig: createDefaultMultiApiConfig(),
    activeSpreadsheet: sheetDoc,
    activeMindMap: mapDoc,
    allSpreadsheets: [sheetDoc],
    allMindMaps: [mapDoc],
    airGap: true,
    preferredContext: 'mindmap',
  });
  assert.ok(mapOut.updatedMindMap);
  assert.equal(mapOut.updatedMindMap!.nodes.length, 3);
});
