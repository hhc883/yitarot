import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../', import.meta.url));
const nativeRequire = createRequire(import.meta.url);

function createLoader(stubs = {}) {
  const cache = new Map();

  return function load(file) {
    const filename = resolve(root, file);
    if (cache.has(filename)) return cache.get(filename).exports;

    const moduleRecord = { exports: {} };
    cache.set(filename, moduleRecord);
    const result = ts.transpileModule(readFileSync(filename, 'utf8'), {
      fileName: filename,
      reportDiagnostics: true,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    });
    assert.deepEqual(result.diagnostics, [], filename);

    const requireForTest = (id) => {
      if (Object.hasOwn(stubs, id)) return stubs[id];
      if (id.startsWith('@/') || id.startsWith('.')) {
        const target = id.startsWith('@/')
          ? resolve(root, 'src', id.slice(2))
          : resolve(dirname(filename), id);
        if (extname(target)) return load(target);
        if (existsSync(target + '.ts')) return load(target + '.ts');
        if (existsSync(resolve(target, 'index.ts'))) return load(resolve(target, 'index.ts'));
        return load(target + '.ts');
      }
      return nativeRequire(id);
    };
    Function('require', 'module', 'exports', result.outputText)(
      requireForTest, moduleRecord, moduleRecord.exports
    );
    return moduleRecord.exports;
  };
}

test('BaZi reports use evidence from the current chart and reject invented selections', () => {
  const load = createLoader();
  const { calculateBaZi } = load('src/lib/metaphysics/bazi.ts');
  const {
    buildBaziEvidenceBundle, buildBaziSelectionMessages,
    renderLocalBaziFallback, validateBaziEvidenceSelection,
  } = load('src/lib/metaphysics/bazi-evidence.ts');
  const first = calculateBaZi(1996, 8, 18, 12, 0, { gender: 'male', sect: 1 });
  const secondChart = calculateBaZi(1989, 11, 4, 5, 30);
  const { yun: _omittedYun, ...second } = secondChart;
  const bundle = buildBaziEvidenceBundle(first);
  const noDayun = buildBaziEvidenceBundle(second);

  assert.equal(first.sect, 1);
  assert.equal(second.sect, 2);
  assert.match(bundle.byId['chart-caliber'].factEn, /sect=1/);
  assert.match(noDayun.byId['chart-caliber'].factEn, /sect=2/);
  assert.doesNotMatch(bundle.byId['dayun-steps'].factZh, /小运/);
  assert.match(bundle.byId['surface-elements-count'].factEn, /8 visible stems and branches/);
  assert.notEqual(bundle.byId['day-master'].factZh, noDayun.byId['day-master'].factZh);
  assert.notEqual(renderLocalBaziFallback(first), renderLocalBaziFallback(second));
  assert.equal(noDayun.idSet.has('dayun-steps'), false);
  assert.ok(!buildBaziSelectionMessages(bundle).userPrompt.includes('1996-08-18'));

  for (const invalid of [
    '', 'extra text', '{"refs":[]}', '{"refs":["day-master"',
    '{"refs":["day-master","unverified-source"]}',
    '{"refs":["day-master","day-master"]}',
    '{"refs":["day-master"],"prose":"unverified"}',
  ]) {
    assert.equal(validateBaziEvidenceSelection(invalid, bundle.idSet).ok, false, invalid);
  }
  assert.equal(validateBaziEvidenceSelection('{"refs":["dayun-steps"]}', noDayun.idSet).ok, false);
  assert.equal(validateBaziEvidenceSelection(
    '{"refs":["day-master","pillar-month","ten-gods-distribution"]}', bundle.idSet
  ).ok, true);
});

test('BaZi API validates before checking the spend and never streams unverified model text', async () => {
  let spendChecks = 0;
  let spendApproved = false;
  let modelCalls = 0;
  let modelPieces = [];
  let interrupted = false;
  const load = createLoader({
    './skills/registry': {},
    '@/lib/kb/retriever': {},
    '@/lib/kb/context-builder': {},
    '@/lib/kb/concepts': {},
    '@/lib/kb/cezi': {},
    '@/lib/points/server': {
      verifyReadingSpend: async () => {
        spendChecks++;
        return spendApproved
          ? { ok: true, userId: 'test-user' }
          : { ok: false, status: 402 };
      },
      pointsErrorResponse: (status) => new Response(null, { status }),
    },
    '@/lib/llm/reading-usage': {
      createReadingUsageTracker: () => ({
        track: (iterable) => iterable,
        complete: () => {},
      }),
      discardReadingModelCompletion: () => {},
    },
    '@/lib/llm/adapter': {
      async *streamLLM() {
        modelCalls++;
        yield* modelPieces;
        if (interrupted) throw new Error('Test stream stopped');
      },
    },
  });
  const { POST } = load('src/app/api/east/bazi/route.ts');
  const input = {
    year: 1996, month: 8, day: 18, hour: 12, gender: 'male',
    sect: 1, lang: 'en', points_ref: 'test-ref',
  };
  const send = (body) => POST(new Request('http://localhost/api/east/bazi', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }));
  const report = async (response) => {
    assert.equal(response.status, 200);
    const events = (await response.text()).split('\n')
      .filter((line) => line.startsWith('data: ')).map((line) => line.slice(6));
    assert.equal(events.pop(), '[DONE]');
    return events.map((event) => JSON.parse(event).text).join('');
  };

  assert.equal((await send({ ...input, month: 2, day: 30 })).status, 400);
  assert.equal((await send('[')).status, 400);
  assert.equal(spendChecks, 0);
  assert.equal((await send(input)).status, 402);
  assert.equal(modelCalls, 0);

  spendApproved = true;
  modelPieces = ['{"refs":["day-master",', '"pillar-month","ten-gods-distribution"]}'];
  assert.match(await report(await send(input)), /Day Master/);
  modelPieces = ['{"refs":["unverified-source"]}'];
  const fallback = await report(await send(input));
  assert.match(fallback, /local fallback|local evidence/i);
  assert.doesNotMatch(fallback, /unverified-source/);
  modelPieces = ['{"refs":["day-master"'];
  interrupted = true;
  assert.equal(await report(await send(input)), fallback);
  interrupted = false;
  modelPieces = ['{"refs":["day-master"]}', ' '.repeat(2500) + 'trailing non-json'];
  assert.equal(await report(await send(input)), fallback);
});

test('BaZi follow-ups withhold unrelated model text and count only grounded answers', async () => {
  let pieces = [];
  let completions = 0;
  let modelCalls = 0;
  let systemInstruction = '';
  const load = createLoader({
    '@/lib/supabase/server': { getSupabaseUser: async () => ({ id: 'test-user' }) },
    '@/lib/llm/reading-usage': {
      createReadingUsageTracker: () => ({
        track: (iterable) => iterable,
        complete: () => completions++,
      }),
    },
    '@/lib/llm/adapter': {
      async *streamLLM(options) {
        modelCalls++;
        systemInstruction = options.systemInstruction;
        yield* pieces;
      },
    },
  });
  const { POST } = load('src/app/api/east/bazi/follow-up/route.ts');
  const birth = { year: 1996, month: 8, day: 18, hour: 12, minute: 0, gender: 'male', sect: 2 };
  const followUp = async (question, lang = 'zh') => {
    const result = await POST(new Request('http://localhost/api/east/bazi/follow-up', {
      method: 'POST',
      body: JSON.stringify({ birth, question, lang }),
    }));
    assert.equal(result.status, 200);
    const events = (await result.text()).split('\n')
      .filter((line) => line.startsWith('data: ')).map((line) => line.slice(6));
    assert.equal(events.pop(), '[DONE]');
    return events.map((event) => JSON.parse(event).text).join('');
  };

  pieces = ['HTML is HyperText Markup Language, the standard for webpages.'];
  for (const [question, lang] of [
    ['什么是ＨＴＭＬ？', 'zh'],
    ['What is CSS?', 'en'],
  ]) {
    const redirect = await followUp(question, lang);
    assert.match(redirect, /八字|命盘|BaZi|birth chart/i);
    assert.doesNotMatch(redirect, /HyperText|OUT_OF_SCOPE/);
  }
  assert.equal(modelCalls, 0);

  const invalid = await followUp('请讲讲怎么写网页。');
  assert.match(invalid, /八字|命盘/);
  assert.doesNotMatch(invalid, /HTML|HyperText/);
  assert.equal(completions, 0);

  pieces = ['OUT_OF_', 'SCOPE\r\n', 'Unrelated text must be withheld.'];
  const refused = await followUp('Explain football rules in detail.', 'en');
  assert.match(refused, /BaZi|birth chart/i);
  assert.doesNotMatch(refused, /Unrelated text|OUT_OF_SCOPE/);
  assert.equal(completions, 0);

  pieces = ['BAZI_ANS', 'WER\r', '\n从当前命盘看，', '先比较月柱与事业主题。'];
  assert.equal(await followUp('从我的八字看，我适合做前端开发吗？'), '从当前命盘看，先比较月柱与事业主题。');
  assert.match(systemInstruction, /BAZI_ANSWER/);
  assert.match(systemInstruction, /OUT_OF_SCOPE/);
  assert.equal(completions, 1);

  pieces = ['BAZI_ANSWER\n', '  '];
  assert.match(await followUp('那月柱呢？'), /八字|命盘/);
  assert.equal(completions, 1);
  assert.equal(modelCalls, 4);
});
