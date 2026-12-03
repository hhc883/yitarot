import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const OUT_DIR = path.resolve(process.cwd(), 'scratch/bazi-v2-benchmark');
fs.mkdirSync(OUT_DIR, { recursive: true });

function transpileFile(srcRelative) {
  const fullPath = path.resolve(process.cwd(), srcRelative);
  let code = fs.readFileSync(fullPath, 'utf8');

  code = code.replace(/from\s+['"]@\/lib\/([^'"]+)['"]/g, (_, p1) => {
    const candidateDir = path.resolve(process.cwd(), 'src/lib', p1);
    if (fs.existsSync(candidateDir) && fs.statSync(candidateDir).isDirectory()) {
      return `from '${pathToFileURL(path.join(OUT_DIR, p1, 'index.js')).href}'`;
    }
    return `from '${pathToFileURL(path.join(OUT_DIR, p1 + '.js')).href}'`;
  });

  code = code.replace(/from\s+['"](\.[^'"]+)['"]/g, (_, p1) => {
    return `from '${p1}.js'`;
  });

  const transpiled = ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  });

  const sub = path.relative(path.resolve(process.cwd(), 'src/lib'), fullPath);
  const outPath = path.join(OUT_DIR, sub.replace(/\.tsx?$/, '.js'));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, transpiled.outputText);
}

const files = [
  'src/lib/metaphysics/true-solar-time.ts',
  'src/lib/metaphysics/bazi-input.ts',
  'src/lib/metaphysics/bazi.ts',
  'src/lib/kb-v2/bazi/types.ts',
  'src/lib/kb-v2/bazi/overrides.ts',
  'src/lib/kb-v2/bazi/ontology.ts',
  'src/lib/kb-v2/bazi/facts.ts',
  'src/lib/kb-v2/bazi/rules.ts',
  'src/lib/kb-v2/bazi/past-events.ts',
  'src/lib/kb-v2/bazi/cases.ts',
  'src/lib/kb-v2/bazi/adjudicator.ts',
  'src/lib/kb-v2/bazi/guard.ts',
  'src/lib/kb-v2/bazi/prompt.ts',
  'src/lib/kb-v2/bazi/index.ts',
];

for (const f of files) {
  transpileFile(f);
}

const { calculateBaZi } = await import(pathToFileURL(path.join(OUT_DIR, 'metaphysics/bazi.js')).href);
const { analyzeBaziV2, buildBaziV2System } = await import(
  pathToFileURL(path.join(OUT_DIR, 'kb-v2/bazi/index.js')).href
);

const benchmarkPath = path.resolve(process.cwd(), 'scripts/eval/bazi-benchmark.json');
const cases = JSON.parse(fs.readFileSync(benchmarkPath, 'utf8'));

const FORBIDDEN_MINOR_ADULT_WORDS = ['跳槽', '离婚', '创业', '买房', '职场', '婚恋'];

let passed = 0;
let failed = 0;

console.log('=== BaZi V2 Benchmark Suite ===');
for (const item of cases) {
  try {
    const b = item.birth;
    const chart = calculateBaZi(b.year, b.month, b.day, b.hour, b.minute, {
      gender: b.gender,
      sect: b.sect,
      longitude: b.longitude,
      timezoneOffset: b.timezoneOffset,
      useTrueSolarTime: b.useTrueSolarTime,
    });
    const lang = item.lang === 'en' ? 'en' : 'zh';
    const bundle = analyzeBaziV2(chart, {
      focusArea: item.focusArea,
      referenceYear: item.referenceYear,
      lang,
    });
    const systemPrompt = buildBaziV2System({ lang, bundle });
    const exp = item.expected ?? {};

    if (exp.mustHaveTiaoHouElement) {
      assert.equal(
        bundle.facts.usefulGods.tiaoHouElement,
        exp.mustHaveTiaoHouElement,
        `expected tiaoHouElement=${exp.mustHaveTiaoHouElement}, got ${bundle.facts.usefulGods.tiaoHouElement}`
      );
    }
    if (Array.isArray(exp.mustHaveFlags)) {
      for (const flag of exp.mustHaveFlags) {
        assert.ok(bundle.facts.flags.includes(flag), `missing flag: ${flag}`);
      }
    }
    if (exp.expectTrueSolarTime) {
      assert.ok(chart.trueSolarTime, 'expected trueSolarTime to be computed');
    }
    if (typeof exp.expectDstOffset === 'number') {
      assert.equal(
        chart.trueSolarTime?.dstOffsetMinutes,
        exp.expectDstOffset,
        `expected dstOffset=${exp.expectDstOffset}, got ${chart.trueSolarTime?.dstOffsetMinutes}`
      );
    }
    if (typeof exp.minPastEvents === 'number') {
      assert.ok(
        bundle.pastEvents.length >= exp.minPastEvents,
        `expected >= ${exp.minPastEvents} pastEvents, got ${bundle.pastEvents.length}`
      );
    }
    if (typeof exp.minAllowedRefs === 'number') {
      assert.ok(
        bundle.allowedRefs.length >= exp.minAllowedRefs,
        `expected >= ${exp.minAllowedRefs} allowedRefs, got ${bundle.allowedRefs.length}`
      );
    }
    if (typeof exp.maxPromptChars === 'number') {
      assert.ok(
        bundle.adjudicationPromptBlock.length <= exp.maxPromptChars,
        `prompt block ${bundle.adjudicationPromptBlock.length} exceeds ${exp.maxPromptChars}`
      );
    }
    if (exp.forbidMinorAdultWords) {
      for (const ev of bundle.pastEvents) {
        if (ev.age <= 17) {
          for (const w of FORBIDDEN_MINOR_ADULT_WORDS) {
            assert.ok(
              !ev.verifiableHintsZh.includes(w),
              `minor year ${ev.year} (${ev.age}) contains forbidden word "${w}"`
            );
          }
        }
      }
    }
    assert.ok(systemPrompt.length > 500, 'systemPrompt should be non-empty');

    passed += 1;
    console.log(
      `[PASS] ${item.id} | pattern=${bundle.facts.pattern.mainPatternZh} | fav=${bundle.facts.usefulGods.favorableElements.join(',')} | past=${bundle.pastEvents.length} | blockLen=${bundle.adjudicationPromptBlock.length}`
    );
  } catch (err) {
    failed += 1;
    console.error(`[FAIL] ${item.id}:`, err instanceof Error ? err.message : err);
  }
}

console.log(`\nSummary: ${passed}/${cases.length} passed, ${failed} failed.`);
if (failed > 0) {
  process.exit(1);
}
