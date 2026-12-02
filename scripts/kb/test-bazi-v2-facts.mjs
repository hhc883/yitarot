import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const OUT_DIR = path.resolve(process.cwd(), 'scratch/bazi-v2-test');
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
];

for (const f of files) {
  transpileFile(f);
}

const { convertToTrueSolarTime } = await import(pathToFileURL(path.join(OUT_DIR, 'metaphysics/true-solar-time.js')).href);
const { calculateBaZi } = await import(pathToFileURL(path.join(OUT_DIR, 'metaphysics/bazi.js')).href);
const { parseBaziBirthInput } = await import(pathToFileURL(path.join(OUT_DIR, 'metaphysics/bazi-input.js')).href);
const { buildBaziFactSheet } = await import(pathToFileURL(path.join(OUT_DIR, 'kb-v2/bazi/facts.js')).href);
const { BAZI_OVERRIDES } = await import(pathToFileURL(path.join(OUT_DIR, 'kb-v2/bazi/overrides.js')).href);

function matchOverrides(flags) {
  const flagSet = new Set(flags);
  return BAZI_OVERRIDES.filter(
    (ov) =>
      ov.requiredFlags.every((f) => flagSet.has(f)) &&
      !(ov.excludedFlags ?? []).some((f) => flagSet.has(f))
  ).map((ov) => ov.id);
}

function makeSyntheticChart({ yearGan, yearZhi, monthGan, monthZhi, dayGan, dayZhi, hourGan, hourZhi, gender = 'male' }) {
  const base = calculateBaZi(1996, 8, 18, 12, 0, { gender });
  const makePillar = (p, gan, zhi) => ({
    ...p,
    gan,
    zhi,
    hideGan: undefined,
  });
  return {
    ...base,
    dayMaster: {
      ...base.dayMaster,
      stem: dayGan,
      element:
        ['甲', '乙'].includes(dayGan) ? 'Wood' :
        ['丙', '丁'].includes(dayGan) ? 'Fire' :
        ['戊', '己'].includes(dayGan) ? 'Earth' :
        ['庚', '辛'].includes(dayGan) ? 'Metal' : 'Water',
    },
    pillars: {
      year: makePillar(base.pillars.year, yearGan, yearZhi),
      month: makePillar(base.pillars.month, monthGan, monthZhi),
      day: makePillar(base.pillars.day, dayGan, dayZhi),
      hour: makePillar(base.pillars.hour, hourGan, hourZhi),
    },
    yun: {
      ...base.yun,
      gender,
    },
  };
}

// 1. 真太阳时校准测试（乌鲁木齐 + 1988 夏令时 + 跨日 + 向后兼容）
{
  const tst = convertToTrueSolarTime({
    year: 1988,
    month: 7,
    day: 15,
    hour: 1,
    minute: 30,
    longitude: 87.62,
  });
  assert.equal(tst.dstOffsetMinutes, -60, '1988-07-15 应识别中国夏令时 -60 分钟');
  assert.ok(tst.longitudeOffsetMinutes < -129 && tst.longitudeOffsetMinutes > -130, '乌鲁木齐经度时差约 -129.52 分钟');
  assert.equal(tst.day, 14, '01:30 扣除约 195 分钟应跨回前一日 14 号');
  assert.equal(tst.hour, 22, '01:30 扣除约 195 分钟应为前一日 22 时');

  const baziNoLon = calculateBaZi(1988, 7, 15, 1, 30, { gender: 'male', sect: 2 });
  assert.equal(baziNoLon.trueSolarTime, undefined, '未传 longitude 不应生成 trueSolarTime');

  const baziWithLon = calculateBaZi(1988, 7, 15, 1, 30, { gender: 'male', sect: 2, longitude: 87.62 });
  assert.ok(baziWithLon.trueSolarTime, '传入 longitude 应生成 trueSolarTime');
  assert.notEqual(baziWithLon.pillars.hour.zhi, baziNoLon.pillars.hour.zhi, '跨时辰后时支应变化');

  const parsed = parseBaziBirthInput({ year: 1988, month: 7, day: 15, hour: 1, minute: 30, gender: 'male', sect: 2, longitude: 87.62 });
  assert.equal(parsed?.longitude, 87.62);
  console.log('[PASS] 1. 真太阳时校准与向后兼容测试');
}

// 2. 冬生寒木调候测试（甲木生子月且原局无火）
{
  const chart = makeSyntheticChart({
    yearGan: '壬', yearZhi: '申',
    monthGan: '壬', monthZhi: '子',
    dayGan: '甲', dayZhi: '辰',
    hourGan: '癸', hourZhi: '酉',
  });
  const facts = buildBaziFactSheet(chart);
  const ovIds = matchOverrides(facts.flags);
  assert.ok(facts.flags.includes('cold-chart-needs-fire'), '应命中 cold-chart-needs-fire');
  assert.ok(facts.flags.includes('tiaohou-missing'), '原局无火应命中 tiaohou-missing');
  assert.equal(facts.usefulGods.tiaoHouElement, '火', '第一调候五行应为火');
  assert.ok(ovIds.includes('bz.ov.11'), '应命中寒暖调候优先律 bz.ov.11');
  console.log('[PASS] 2. 冬生寒木调候测试');
}

// 3. 真从格反转测试（日主失令无根、满盘财官）
{
  const chart = makeSyntheticChart({
    yearGan: '戊', yearZhi: '申',
    monthGan: '庚', monthZhi: '申',
    dayGan: '甲', dayZhi: '戌',
    hourGan: '戊', hourZhi: '戌',
  });
  const facts = buildBaziFactSheet(chart);
  const ovIds = matchOverrides(facts.flags);
  assert.equal(facts.strength.isTrueCong, true, '应判定为真从格');
  assert.ok(facts.flags.includes('true-cong'), '应命中 true-cong');
  assert.ok(ovIds.includes('bz.ov.01'), '应命中真从格反转律 bz.ov.01');
  assert.ok(facts.usefulGods.unfavorableElements.includes('木'), '比劫木应判为忌神');
  assert.ok(facts.usefulGods.unfavorableElements.includes('水'), '印星水应判为忌神');
  console.log('[PASS] 3. 真从格反转测试');
}

// 4. 伤官见官反转测试（金水伤官见丙火正官 / 带财通关）
{
  const chart = makeSyntheticChart({
    yearGan: '丙', yearZhi: '寅',
    monthGan: '庚', monthZhi: '子',
    dayGan: '辛', dayZhi: '亥',
    hourGan: '壬', hourZhi: '辰',
  });
  const facts = buildBaziFactSheet(chart);
  const ovIds = matchOverrides(facts.flags);
  assert.ok(facts.flags.includes('jin-shui-shang-guan'), '应命中 jin-shui-shang-guan');
  assert.ok(facts.flags.includes('shang-guan-jian-guan-resolved'), '应命中 shang-guan-jian-guan-resolved');
  assert.ok(ovIds.includes('bz.ov.04'), '应命中 bz.ov.04');
  console.log('[PASS] 4. 伤官见官反转测试');
}

// 5. 枭神夺食遇财解救 vs 无财警报测试
{
  const rescuedChart = makeSyntheticChart({
    yearGan: '戊', yearZhi: '辰', // 偏财戊土制枭
    monthGan: '壬', monthZhi: '子', // 偏印
    dayGan: '甲', dayZhi: '午',
    hourGan: '丙', hourZhi: '寅', // 食神
  });
  const rescuedFacts = buildBaziFactSheet(rescuedChart);
  assert.ok(rescuedFacts.flags.includes('xiao-shen-duo-shi-resolved'), '有财制枭应命中 xiao-shen-duo-shi-resolved');
  assert.ok(matchOverrides(rescuedFacts.flags).includes('bz.ov.06'), '应命中 bz.ov.06');

  const unrescuedChart = makeSyntheticChart({
    yearGan: '壬', yearZhi: '申', // 偏印
    monthGan: '壬', monthZhi: '子', // 偏印
    dayGan: '甲', dayZhi: '亥',
    hourGan: '丙', hourZhi: '子', // 食神丙火无财解救
  });
  const unrescuedFacts = buildBaziFactSheet(unrescuedChart);
  assert.ok(unrescuedFacts.flags.includes('xiao-shen-duo-shi'), '应命中 xiao-shen-duo-shi');
  assert.ok(!unrescuedFacts.flags.includes('xiao-shen-duo-shi-resolved'), '无财制枭不应命中 resolved');
  assert.ok(matchOverrides(unrescuedFacts.flags).includes('bz.ov.07'), '应命中 bz.ov.07');
  console.log('[PASS] 5. 枭神夺食遇财解救/无财警报测试');
}

// 6. 贪合忘冲与羊刃架杀测试
{
  const chart = makeSyntheticChart({
    yearGan: '庚', yearZhi: '子', // 子午冲，但丑子六合
    monthGan: '辛', monthZhi: '丑', // 子丑合
    dayGan: '甲', dayZhi: '午',
    hourGan: '丁', hourZhi: '卯', // 甲日见卯为羊刃，年干透庚七杀
  });
  const facts = buildBaziFactSheet(chart);
  const ovIds = matchOverrides(facts.flags);
  const mitigated = facts.interactions.find((i) => i.kind === 'branch_liu_chong' && i.status === '贪合忘冲');
  assert.ok(mitigated, '子丑合牵制子午冲应标注贪合忘冲');
  assert.ok(facts.flags.includes('tan-he-wang-chong'), '应命中 tan-he-wang-chong');
  assert.ok(ovIds.includes('bz.ov.10'), '应命中 bz.ov.10');
  assert.ok(facts.extraShenSha.hour.includes('羊刃'), '时支卯应标羊刃');
  assert.ok(facts.flags.includes('yang-ren-jia-sha'), '应命中 yang-ren-jia-sha');
  assert.ok(ovIds.includes('bz.ov.12'), '应命中 bz.ov.12');
  console.log('[PASS] 6. 贪合忘冲与羊刃架杀测试');
}

console.log('ALL 6 BAZI-V2-FACTS BOUNDARY TESTS PASSED');
