import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const OUT_DIR = path.resolve(process.cwd(), 'scratch/liuyao-eval');
fs.mkdirSync(OUT_DIR, { recursive: true });

function transpileFile(srcRelative) {
  const fullPath = path.resolve(process.cwd(), srcRelative);
  let code = fs.readFileSync(fullPath, 'utf8');

  code = code.replace(/from\s+['"]@\/lib\/([^'"]+)['"]/g, (_match, p1) => {
    const candidateDir = path.resolve(process.cwd(), 'src/lib', p1);
    if (fs.existsSync(candidateDir) && fs.statSync(candidateDir).isDirectory()) {
      return `from '${pathToFileURL(path.join(OUT_DIR, p1, 'index.js')).href}'`;
    }
    return `from '${pathToFileURL(path.join(OUT_DIR, p1 + '.js')).href}'`;
  });

  code = code.replace(/from\s+['"](\.[^'"]+)['"]/g, (_match, p1) => {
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
  fs.writeFileSync(outPath, transpiled.outputText, 'utf8');
  return outPath;
}

const files = [
  'src/lib/metaphysics/hexagrams64.ts',
  'src/lib/metaphysics/najia.ts',
  'src/lib/metaphysics/iching.ts',
  'src/lib/kb/types.ts',
  'src/lib/kb/wuxing.ts',
  'src/lib/kb-v2/liuyao/types.ts',
  'src/lib/kb-v2/liuyao/ontology.ts',
  'src/lib/kb-v2/liuyao/overrides.ts',
  'src/lib/kb-v2/liuyao/rules.ts',
  'src/lib/kb-v2/liuyao/cases.ts',
  'src/lib/kb-v2/liuyao/facts.ts',
  'src/lib/kb-v2/liuyao/router.ts',
  'src/lib/kb-v2/liuyao/adjudicator.ts',
  'src/lib/kb-v2/liuyao/guard.ts',
  'src/lib/kb-v2/liuyao/prompt.ts',
  'src/lib/kb-v2/liuyao/index.ts',
];

for (const f of files) {
  transpileFile(f);
}

const { getCurrentLiuYaoTimeInfo } = await import(
  pathToFileURL(path.join(OUT_DIR, 'metaphysics/najia.js')).href
);
const { buildReadingFromLines } = await import(
  pathToFileURL(path.join(OUT_DIR, 'metaphysics/iching.js')).href
);
const { analyzeLiuYaoV2 } = await import(
  pathToFileURL(path.join(OUT_DIR, 'kb-v2/liuyao/index.js')).href
);

function linesFromNums(nums) {
  return nums.map((sum, idx) => {
    const isYang = sum === 7 || sum === 9;
    const isChanging = sum === 6 || sum === 9;
    const changedYang = sum === 6 ? true : sum === 9 ? false : isYang;
    const coins =
      sum === 6 ? [2, 2, 2] : sum === 7 ? [3, 2, 2] : sum === 8 ? [2, 3, 3] : [3, 3, 3];
    return {
      lineIndex: idx + 1,
      coins,
      sum,
      isYang,
      isChanging,
      changedYang,
    };
  });
}

const benchmarkPath = path.resolve(process.cwd(), 'scripts/eval/liuyao-benchmark.json');
const benchmark = JSON.parse(fs.readFileSync(benchmarkPath, 'utf8'));

let passed = 0;
const rows = [];

for (const item of benchmark) {
  const timeInfo = getCurrentLiuYaoTimeInfo(new Date(item.castDateIso));
  const reading = buildReadingFromLines(linesFromNums(item.lines), timeInfo);
  const bundle = analyzeLiuYaoV2(item.question, reading);
  const exp = item.expected;

  assert.equal(bundle.facts.route.topic, exp.topic, `[${item.id}] topic mismatch`);

  if (exp.primaryYongShen) {
    assert.deepEqual(
      bundle.facts.route.primaryYongShen,
      exp.primaryYongShen,
      `[${item.id}] primaryYongShen mismatch`
    );
  }

  if (exp.mustHavePatterns) {
    for (const p of exp.mustHavePatterns) {
      assert.ok(
        bundle.facts.patterns.includes(p),
        `[${item.id}] missing pattern "${p}", got [${bundle.facts.patterns.join(', ')}]`
      );
    }
  }

  if (exp.expectFuShen) {
    assert.ok(
      bundle.facts.yongShenAssessment.hiddenFuShen,
      `[${item.id}] expected hiddenFuShen`
    );
  }

  if (exp.mustHitOverrideIds) {
    for (const ovId of exp.mustHitOverrideIds) {
      assert.ok(
        bundle.matchedOverrides.some((ov) => ov.id === ovId),
        `[${item.id}] expected override "${ovId}"`
      );
    }
  }

  if (exp.mustHitCasePrefix) {
    assert.ok(
      bundle.matchedCases.some((c) => c.id.startsWith(exp.mustHitCasePrefix)),
      `[${item.id}] expected case prefix "${exp.mustHitCasePrefix}"`
    );
  }

  assert.ok(
    bundle.adjudicationPromptBlock.length < 12000,
    `[${item.id}] prompt block too long: ${bundle.adjudicationPromptBlock.length}`
  );

  passed += 1;
  rows.push({
    id: item.id,
    topic: bundle.facts.route.topic,
    overrides: bundle.matchedOverrides.map((o) => `${o.ref}:${o.id}`).join(',') || '-',
    rules: bundle.matchedRules.map((r) => r.ref).join(',') || '-',
    cases: bundle.matchedCases.map((c) => `${c.ref}:${c.id}`).join(',') || '-',
    chars: bundle.adjudicationPromptBlock.length,
  });
}

console.log('=== 六爻 v2 基准评测汇总 ===');
for (const r of rows) {
  console.log(
    `✓ ${r.id} | topic=${r.topic} | ov=[${r.overrides}] | rules=[${r.rules}] | cases=[${r.cases}] | prompt=${r.chars}c`
  );
}
console.log(`\n总题数: ${benchmark.length}, 通过数: ${passed}, 通过率: ${((passed / benchmark.length) * 100).toFixed(1)}%`);
