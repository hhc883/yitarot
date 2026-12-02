import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const OUT_DIR = path.resolve(process.cwd(), 'scratch/bazi-v2-cases-guard-test');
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
const { analyzeBaziV2, auditBaziV2Report } = await import(
  pathToFileURL(path.join(OUT_DIR, 'kb-v2/bazi/index.js')).href
);

function buildColdWoodChart() {
  const base = calculateBaZi(1996, 12, 18, 12, 0, { gender: 'male', sect: 2 });
  return {
    ...base,
    dayMaster: { ...base.dayMaster, stem: '甲', element: 'Wood' },
    pillars: {
      ...base.pillars,
      year: { ...base.pillars.year, gan: '壬', zhi: '申', hideGan: ['庚', '壬', '戊'] },
      month: { ...base.pillars.month, gan: '壬', zhi: '子', hideGan: ['癸'] },
      day: { ...base.pillars.day, gan: '甲', zhi: '辰', hideGan: ['戊', '乙', '癸'] },
      hour: { ...base.pillars.hour, gan: '癸', zhi: '酉', hideGan: ['辛'] },
    },
  };
}

const coldWoodBundle = analyzeBaziV2(buildColdWoodChart(), { referenceYear: 2026 });

// 1. 冬木调候精准召回案例
{
  const c01 = coldWoodBundle.matchedCases.find((c) => c.id === 'bz.case.01');
  assert.ok(c01, '冬生甲木缺火应精准召回 bz.case.01');
  assert.equal(c01.ref, 'BZ-C01', '案例编号应为 BZ-C01');
  assert.ok(coldWoodBundle.allowedRefs.includes('BZ-C01'), 'allowedRefs 应包含 BZ-C01');
  assert.ok(
    coldWoodBundle.adjudicationPromptBlock.includes('【六、同类黄金实战命例示范（供推理对齐，严禁照抄原案例四柱）】'),
    'Prompt Block 应包含第六节黄金案例示范'
  );
  console.log('[PASS] 1. 冬木调候精准召回案例 (BZ-C01 -> bz.case.01)');
}

// 2. 越界引用拦截
{
  const badReport = `## 一、命局定性与核心格局
甲木生子月，参考 [BZ-01] 与伪造编号 [BZ-99]。`;
  const guard = auditBaziV2Report(badReport, coldWoodBundle, 'zh');
  assert.equal(guard.ok, false, '含 [BZ-99] 应审计失败');
  assert.ok(guard.issues.some((i) => i.type === 'unknown_citation'), '应报 unknown_citation');
  console.log('[PASS] 2. 越界引用拦截 ([BZ-99])');
}

// 3. 空话套话拦截
{
  const badReport = `## 一、命局定性与核心格局
甲木生子月 [BZ-01]。
## 二、前事验盘
流年起伏宜顺其自然。
## 三、性格底色与天赋赛道
宜守不宜攻，稳步推进。`;
  const guard = auditBaziV2Report(badReport, coldWoodBundle, 'zh');
  assert.equal(guard.ok, false, '含禁用套话应审计失败');
  assert.ok(guard.issues.filter((i) => i.type === 'banned_phrase').length >= 2, '应检出至少 2 处 banned_phrase');
  console.log('[PASS] 3. 空话套话拦截');
}

// 4. 喜用神自相矛盾拦截
{
  const fireFavBundle = {
    ...coldWoodBundle,
    facts: {
      ...coldWoodBundle.facts,
      usefulGods: {
        ...coldWoodBundle.facts.usefulGods,
        favorableElements: ['火', '土'],
        unfavorableElements: ['水', '金'],
      },
    },
  };
  const badReport1 = `## 一、命局定性与核心格局
本局喜用神为水，需补水生木 [BZ-01]。`;
  const g1 = auditBaziV2Report(badReport1, fireFavBundle, 'zh');
  assert.equal(g1.ok, false, '把主忌神水写成喜用神应审计失败');
  assert.ok(g1.issues.some((i) => i.type === 'useful_god_contradiction'));

  const badReport2 = `## 一、命局定性与核心格局
本局忌神为火，需避开火土 [BZ-01]。`;
  const g2 = auditBaziV2Report(badReport2, fireFavBundle, 'zh');
  assert.equal(g2.ok, false, '把主喜用火写成忌神应审计失败');
  assert.ok(g2.issues.some((i) => i.type === 'useful_god_contradiction'));
  console.log('[PASS] 4. 喜用神自相矛盾拦截');
}

// 5. 特例未引用警告
{
  const noOverrideReport = `## 一、命局定性与核心格局
甲木生子月，参考同类案例 [BZ-C01]。
## 二、前事验盘
2018年事业变动。
## 三、性格底色与天赋赛道
务实稳健。
## 四、事业财富与婚恋关系
稳中求进。`;
  const guard = auditBaziV2Report(noOverrideReport, coldWoodBundle, 'zh');
  assert.ok(
    guard.issues.some((i) => i.type === 'override_contradiction' && i.severity === 'warn'),
    '命中 bz.ov.11 但未引用 [BZ-01] 时应触发 override_contradiction warn'
  );
  console.log('[PASS] 5. 特例未引用警告');
}

// 6. 合规 6 段式报告通过
{
  const goodReport = `## 一、命局定性与核心格局
甲木生于子月，水旺木浮，寒气极重，必须以火调候暖局，喜用神为火、土，忌神为水、木 [BZ-01]。可参看同类寒木向阳格局示范 [BZ-C01]。
## 二、前事验盘
结合岁运与流年干支联动，过往关键节点与学业、职场转折高度吻合。
## 三、性格底色与天赋赛道
日主甲木具备独立担当与开拓意识，宜聚焦技术研发或专业表达赛道。
## 四、事业财富与婚恋关系
事业宜借暖局火势以专业输出变现，亲密关系重边界与长期陪伴。
## 五、大运流年趋势
步入火土旺运后，整体行动力与项目变现效率显著提升。
## 六、趋吉避凶与落地建议
若遇水旺寒湿之年，则聚焦核心主线、避免盲目跨界扩张。`;

  const fireFavBundle = {
    ...coldWoodBundle,
    facts: {
      ...coldWoodBundle.facts,
      usefulGods: {
        ...coldWoodBundle.facts.usefulGods,
        favorableElements: ['火', '土'],
        unfavorableElements: ['水', '木'],
      },
    },
  };
  const guard = auditBaziV2Report(goodReport, fireFavBundle, 'zh');
  assert.equal(guard.ok, true, '合规 6 段式报告应审计通过');
  assert.equal(guard.issues.length, 0, `合规报告不应产生任何 issue，实际: ${JSON.stringify(guard.issues)}`);
  console.log('[PASS] 6. 合规 6 段式报告通过');
}

console.log('ALL 6 BAZI-V2-CASES-GUARD TESTS PASSED');
