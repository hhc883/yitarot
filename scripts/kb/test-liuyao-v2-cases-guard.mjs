import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const OUT_DIR = path.resolve(process.cwd(), 'scratch/kb-v2-cases-guard-test');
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

const { buildReadingFromLines } = await import(
  pathToFileURL(path.join(OUT_DIR, 'metaphysics/iching.js')).href
);
const { analyzeLiuYaoV2, auditLiuYaoV2Report } = await import(
  pathToFileURL(path.join(OUT_DIR, 'kb-v2/liuyao/index.js')).href
);

function makeLines(binary, movingIndices = []) {
  return Array.from({ length: 6 }, (_, i) => {
    const lineIndex = i + 1;
    const isYang = binary[i] === '1';
    const isChanging = movingIndices.includes(lineIndex);
    const sum = isYang ? (isChanging ? 9 : 7) : isChanging ? 6 : 8;
    return {
      lineIndex,
      coins: isYang ? [3, 3, 2] : [2, 2, 3],
      sum,
      isYang,
      isChanging,
      changedYang: isChanging ? !isYang : isYang,
    };
  });
}

function makeTimeInfo({ monthZhi, dayGan = '甲', dayZhi, xunKong }) {
  return {
    solarDate: '2026-03-15 10:00',
    lunarDate: '丙午年二月',
    yearGanzhi: '丙午',
    monthGanzhi: `辛${monthZhi}`,
    dayGanzhi: `${dayGan}${dayZhi}`,
    timeGanzhi: '己巳',
    monthZhi,
    dayZhi,
    dayGan,
    xunKong,
  };
}

// ---------------------------------------------------------------------------
// 测试 1：考试场景准确召回 ly.case.exam.* 并分配 [LY-C01]、[LY-C02]
// ---------------------------------------------------------------------------
const examReading = buildReadingFromLines(
  makeLines('111111', []),
  makeTimeInfo({ monthZhi: '辰', dayGan: '甲', dayZhi: '午', xunKong: '辰巳' })
);
const examBundle = analyzeLiuYaoV2('这次考研复试能不能过？', examReading);

assert.ok(examBundle.matchedCases.length >= 1, '考试场景应召回至少 1 条黄金案例');
assert.ok(
  examBundle.matchedCases.every((c) => c.id.startsWith('ly.case.exam.')),
  '考试场景应召回 ly.case.exam.* 案例'
);
assert.equal(examBundle.matchedCases[0].ref, 'LY-C01');
assert.ok(examBundle.allowedRefs.includes('LY-C01'), 'allowedRefs 应包含 LY-C01');
assert.ok(
  examBundle.adjudicationPromptBlock.includes('【五、同类黄金实战案例示范'),
  'adjudicationPromptBlock 应包含第五节黄金案例示范'
);
console.log('✓ 测试 1：考试场景案例精准召回与编号注入通过');

// ---------------------------------------------------------------------------
// 测试 2：越界引用 [LY-99] 被拦截
// ---------------------------------------------------------------------------
{
  const badCitationText = '根据盘面分析，父母旺相[LY-01]，且参考[LY-99]可断大吉。';
  const report = auditLiuYaoV2Report(badCitationText, examBundle, 'zh');
  assert.equal(report.ok, false, '越界引用 [LY-99] 应导致 ok === false');
  assert.ok(
    report.issues.some((i) => i.type === 'unknown_citation' && i.severity === 'error'),
    '应包含 unknown_citation error'
  );
  console.log('✓ 测试 2：越界引用 [LY-99] 拦截通过');
}

// ---------------------------------------------------------------------------
// 测试 3：禁用空话与自造爻辞被拦截
// ---------------------------------------------------------------------------
{
  const badText =
    '初九：潜龙勿用，目前宜守不宜攻，建议放平心态、顺其自然即可。[LY-01]';
  const report = auditLiuYaoV2Report(badText, examBundle, 'zh');
  assert.equal(report.ok, false, '禁用空话与自造爻辞应导致 ok === false');
  assert.ok(report.issues.some((i) => i.type === 'banned_phrase'), '应拦截禁用空话');
  assert.ok(
    report.issues.some((i) => i.type === 'fabricated_line_text'),
    '应拦截自造爻辞'
  );
  console.log('✓ 测试 3：禁用空话与自造爻辞拦截通过');
}

// ---------------------------------------------------------------------------
// 测试 4：命中特例覆写（健康六冲 ly.ov.01）却未引用该特例编号时触发 override_contradiction
// ---------------------------------------------------------------------------
{
  const healthReading = buildReadingFromLines(
    makeLines('111111', []),
    makeTimeInfo({ monthZhi: '寅', dayGan: '丙', dayZhi: '午', xunKong: '寅卯' })
  );
  const healthBundle = analyzeLiuYaoV2('最近突发感冒发烧，多久能好？', healthReading);
  assert.equal(healthBundle.matchedOverrides[0].id, 'ly.ov.01');

  // 故意只引用普通规则（如果存在）而不引用 LY-01
  const nonOverrideRef = healthBundle.matchedRules[0]?.ref ?? 'LY-C01';
  const missingOverrideText = `本局子孙持世得月生，按常规生克推进[${nonOverrideRef}]。`;
  const report = auditLiuYaoV2Report(missingOverrideText, healthBundle, 'zh');
  assert.ok(
    report.issues.some((i) => i.type === 'override_contradiction' && i.severity === 'warn'),
    '未引用命中特例编号应触发 override_contradiction warn'
  );
  console.log('✓ 测试 4：特例覆写一致性审计警告通过');
}

// ---------------------------------------------------------------------------
// 测试 5：合规五段式报告审计通过 (ok === true)
// ---------------------------------------------------------------------------
{
  const validText = `
## 一、直接结论
本次考研复试整体具备过线基础，但须注意细节把关 [LY-01]。

## 二、盘面核心依据
1. 主用神父母临辰月旺相且得日生扶 [LY-01]。
2. 结合同类考试实战范式 [LY-C01]，考前冲刺宜聚焦真题复盘。

## 三、关键转折与避坑建议
保持节奏，稳步推进即可。
  `.trim();

  const report = auditLiuYaoV2Report(validText, examBundle, 'zh');
  assert.equal(report.ok, true, `合规报告审计应通过，实际 issues: ${JSON.stringify(report.issues)}`);
  assert.equal(report.metrics.bannedHits, 0);
  assert.ok(report.metrics.citationCount >= 2);
  console.log('✓ 测试 5：合规报告审计通过');
}

console.log('\n全部 5 组六爻 v2 案例召回与审计测试通过！');
