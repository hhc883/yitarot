import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const OUT_DIR = path.resolve(process.cwd(), 'scratch/bazi-v2-engine-test');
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
const { analyzeBaziV2, analyzeBaziPastEventsV2, buildBaziFactSheet } = await import(
  pathToFileURL(path.join(OUT_DIR, 'kb-v2/bazi/index.js')).href
);

// 1. 完整证据包生成与预算检查
{
  const chart = calculateBaZi(1996, 8, 18, 12, 0, { gender: 'male', sect: 2 });
  const bundle = analyzeBaziV2(chart, { focusArea: 'career', referenceYear: 2026 });

  assert.ok(bundle.allowedRefs.length > 0, 'allowedRefs 不能为空');
  assert.ok(bundle.allowedRefs.every((r) => /^BZ-(?:C)?\d{2}$/.test(r)), 'allowedRefs 格式必须为 BZ-01.. 或 BZ-C01..');
  assert.ok(bundle.adjudicationPromptBlock.includes('【一、确定性盘面事实与喜忌裁决】'));
  assert.ok(bundle.adjudicationPromptBlock.includes('【二、前事验盘硬事实（代码已锁定周岁与喜忌）】'));
  assert.ok(bundle.adjudicationPromptBlock.includes('【三、最高优特例覆写（Priority 100，严禁违背）】'));
  assert.ok(bundle.adjudicationPromptBlock.includes('【四、命中的原子断法规则】'));
  assert.ok(bundle.adjudicationPromptBlock.includes('【五、现代场景十神与五行象意切片】'));
  assert.ok(bundle.adjudicationPromptBlock.length < 8000, `Prompt Block 长度(${bundle.adjudicationPromptBlock.length})应 < 8000`);

  const allTenGodNames = ['比肩', '劫财', '食神', '伤官', '偏财', '正财', '七杀', '正官', '偏印', '正印'];
  const presentTenGodsInSlice = allTenGodNames.filter((tg) => bundle.ontologySlice.includes(`- ${tg}（`));
  assert.ok(presentTenGodsInSlice.length >= 1 && presentTenGodsInSlice.length <= 4, 'ontologySlice 应仅切片 1-4 个核心十神');
  console.log(`[PASS] 1. 完整证据包生成与预算检查 (len=${bundle.adjudicationPromptBlock.length}, refs=${bundle.allowedRefs.length})`);
}

// 2. 前事验盘·年龄段语义对齐（1995 年生人，referenceYear = 2026）
{
  const chart = calculateBaZi(1995, 5, 12, 10, 0, { gender: 'female', sect: 2 });
  const facts = buildBaziFactSheet(chart);
  const events = analyzeBaziPastEventsV2(chart, facts, 2026);
  assert.ok(events.length >= 1 && events.length <= 4, '应精选 1-4 个代表性过往年份');

  const forbiddenMinorWords = ['跳槽', '离婚', '创业', '买房', '职场', '婚恋'];
  for (const ev of events) {
    assert.equal(ev.age, ev.year - 1995, 'age 应为实际周岁');
    if (ev.age <= 17) {
      for (const w of forbiddenMinorWords) {
        assert.ok(!ev.verifiableHintsZh.includes(w), `未成年(${ev.age}岁)提示不应包含成人词「${w}」`);
      }
    }
  }

  // 验证直接构造的未成年与青年年份均符合语义对齐
  const minorChart = calculateBaZi(2012, 6, 1, 10, 0, { gender: 'male', sect: 2 });
  const minorEvents = analyzeBaziPastEventsV2(minorChart, buildBaziFactSheet(minorChart), 2026);
  for (const ev of minorEvents) {
    assert.ok(ev.age <= 14);
    for (const w of forbiddenMinorWords) {
      assert.ok(!ev.verifiableHintsZh.includes(w), `未成年(${ev.age}岁)提示不应包含成人词「${w}」`);
    }
  }
  console.log(`[PASS] 2. 前事验盘·年龄段语义对齐 (events=${events.map((e) => `${e.year}(${e.age}岁)`).join(', ')})`);
}

// 3. 前事验盘·喜忌区分与贪合忘冲
{
  const base = calculateBaZi(1992, 11, 10, 12, 0, { gender: 'male', sect: 2 });
  // 构造日支为午、月支为亥；寻找某流年子冲午的同时与大运丑或原局丑六合
  const customChart = {
    ...base,
    birthSolar: { year: 1992, month: 11, day: 10, hour: 12, minute: 0 },
    dayMaster: { ...base.dayMaster, stem: '甲', element: 'Wood' },
    pillars: {
      ...base.pillars,
      year: { ...base.pillars.year, gan: '壬', zhi: '申', hideGan: ['庚', '壬', '戊'] },
      month: { ...base.pillars.month, gan: '辛', zhi: '亥', hideGan: ['壬', '甲'] },
      day: { ...base.pillars.day, gan: '甲', zhi: '午', hideGan: ['丁', '己'] },
      hour: { ...base.pillars.hour, gan: '乙', zhi: '丑', hideGan: ['己', '癸', '辛'] }, // 原局带丑，与子六合
    },
    yun: {
      ...base.yun,
      gender: 'male',
      daYun: [
        {
          index: 1,
          isXiaoYun: false,
          ganZhi: '壬子',
          startAge: 10,
          endAge: 19,
          startYear: 2002,
          endYear: 2011,
          liuNian: [
            { year: 2008, age: 16, ganZhi: '戊子' }, // 子冲午，但原局有丑，触发贪合忘冲
            { year: 2005, age: 13, ganZhi: '乙酉' },
          ],
        },
        {
          index: 2,
          isXiaoYun: false,
          ganZhi: '癸丑',
          startAge: 20,
          endAge: 29,
          startYear: 2012,
          endYear: 2021,
          liuNian: [
            { year: 2014, age: 22, ganZhi: '甲午' }, // 伏吟日柱 + 甲木喜用
            { year: 2018, age: 26, ganZhi: '戊戌' }, // 干支一气土（财）
          ],
        },
      ],
    },
  };
  const facts = buildBaziFactSheet(customChart);
  const events = analyzeBaziPastEventsV2(customChart, facts, 2026);
  const ev2008 = events.find((e) => e.year === 2008);
  assert.ok(ev2008, '2008 戊子年应入选');
  assert.equal(ev2008.reducedByHe, true, '2008 子冲午遇原局丑应标记 reducedByHe = true');
  assert.ok(ev2008.triggers.some((t) => t.includes('贪合忘冲')));
  assert.ok(['偏吉/突破', '偏凶/承压', '吉凶参半/重大转折'].includes(ev2008.polarity));
  console.log(`[PASS] 3. 前事验盘·喜忌区分与贪合忘冲 (2008 reducedByHe=${ev2008.reducedByHe}, polarity=${ev2008.polarity})`);
}

// 4. 特例覆写优先排序（冬生缺火甲木）
{
  const base = calculateBaZi(1996, 12, 18, 12, 0, { gender: 'male', sect: 2 });
  const coldWoodChart = {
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
  const bundle = analyzeBaziV2(coldWoodChart, { referenceYear: 2026 });
  assert.ok(bundle.matchedOverrides.length > 0, '冬生缺火应命中特例覆写');
  assert.equal(bundle.allEvidence[0].kind, 'override', 'allEvidence[0] 必须为 Priority 100 特例覆写');
  assert.equal(bundle.allEvidence[0].ref, 'BZ-01', '特例覆写应排在 BZ-01');
  assert.ok(bundle.adjudicationPromptBlock.includes('防错铁律'), 'Prompt Block 应包含特例反误判提示');
  console.log(`[PASS] 4. 特例覆写优先排序 (BZ-01=${bundle.allEvidence[0].id})`);
}

console.log('ALL 4 BAZI-V2-ENGINE E2E TESTS PASSED');
